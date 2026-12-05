import { executionLocation } from './execution-location.mjs';

export function createSlackPoller({ store, companyId, connectors, enqueue, allowSlack = true, allowTeams = false, localSlackTest = () => false }) {
  let timer;
  let pending;
  let cursor = 0;
  async function poll() {
    const targets = [];
    for (const assignment of store.list('assignments', companyId)) {
      if (assignment.status === 'revoked') continue;
      for (const item of assignment.items || []) {
        const connection = store.get('connections', item.connectionId, companyId);
        if (!connection || connection.status !== 'active' || !connection.approved?.read || item.delivery?.status !== 'sent') continue;
        const task = store.get('tasks', item.taskId, companyId);
        const demoCourseTask = task?.mode === 'demo' && Boolean(task.demoCourseId) &&
          assignment.sequential === true && task.demoCourseId === assignment.demoCourseId;
        const localTest = connection.provider === 'slack' && assignment.mode === 'integration-test' &&
          task?.reviewMode === 'manual' && (task.projectTestPublication === true || demoCourseTask) && localSlackTest(connection);
        const enabled = connection.provider === 'teams' ? allowTeams : allowSlack && (!connection.provider || connection.provider === 'slack');
        const { channel, thread } = executionLocation(connection?.provider, item.resourceId);
        if ((localTest || (enabled && connection.handoffMode === 'poll')) &&
          task?.status === 'published' && thread && channel === connection.trainingResourceId) targets.push({ connection, item, localTest });
      }
    }
    if (!targets.length) return;
    for (let i = 0; i < Math.min(targets.length, 4); i++) {
      const { connection, item, localTest } = targets[cursor++ % targets.length];
      try {
        if (localTest || connection.provider === 'teams') await connectors.assertAudience(connection, item.resourceId, item.actorId);
        const evidence = await connectors.read(connection, item.resourceId);
        const messages = evidence.metadata?.messages || [];
        const latest = messages.find(message => message.ts === item.latestSignalMessageTs);
        const activeEvent = item.currentEventId && store.get('events', item.currentEventId, companyId);
        const notify = (message, action) => {
          const version = message.edited?.ts || message.ts;
          const id = ['poll', item.resourceId, message.ts, version, action].join(':');
          const event = { id, action, connectionId: connection.id, resourceId: item.resourceId, actorId: item.actorId,
            text: message.text || '', messageTs: message.ts, version, occurredAt: connection.provider === 'teams' ? (message.occurredAt || Number(message.ts)) : Number(message.ts) * 1000 };
          enqueue('runtime.event', { event }, companyId, id);
        };
        if (item.latestSignalMessageTs && activeEvent?.action === 'message') {
          if (!latest) notify({ ts: item.latestSignalMessageTs }, 'message_deleted');
          else if ((latest.edited?.ts || latest.ts) !== activeEvent.version) notify(latest, 'message_changed');
        }
        for (const message of messages) {
          if (message.user !== item.actorId || message.bot_id || message.subtype || message.edited || Number(message.ts) <= Number(item.delivery.messageTs)) continue;
          notify(message, 'message');
        }
      } catch {
        // A transient failure is retried on the next cycle without advancing a cursor in Slack.
      }
    }
  }
  return {
    tick: poll,
    start() {
      timer = setInterval(() => {
        if (!pending) pending = poll().catch(() => {}).finally(() => { pending = null; });
      }, 15000);
      timer.unref();
    },
    async stop() { clearInterval(timer); await pending; },
  };
}
