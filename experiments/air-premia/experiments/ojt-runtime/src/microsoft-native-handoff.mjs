import { createPlannerHandoff } from './planner-handoff.mjs';
import { createOutlookExecution } from './outlook-execution.mjs';

export const microsoftHandoffProviders = new Set(['planner', 'outlook-mail', 'outlook-calendar']);
export const microsoftHandoffActor = (provider, value) => {
  const actor = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return (provider === 'planner' ? /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(actor) : actor.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(actor)) ? actor : null;
};

const invalidPlannerEvidence = new Set([
  'PLANNER_TASK_INCOMPLETE', 'PLANNER_ASSIGNEE_MISMATCH', 'PLANNER_COMPLETER_MISSING', 'PLANNER_COMPLETER_MISMATCH',
  'PLANNER_CHECKLIST_INCOMPLETE', 'PLANNER_CHECKLIST_UNVERIFIED', 'MICROSOFT_HTTP_404',
]);

export function createMicrosoftNativeHandoff({ fetchImpl, getToken }) {
  const planner = createPlannerHandoff({ fetchImpl });
  const outlook = createOutlookExecution({ fetchImpl });
  return async (connection, binding) => {
    try {
      const token = await getToken(connection.documentInstallId);
      const { resourceId, actorId, recipient, startsAt } = binding;
      let original, actionAt, result;
      if (connection.provider === 'planner') {
        result = await planner.check(token, resourceId, { actorId });
        if (result.status !== 'received') return { status: result.status, reason: result.reason, invalidated: invalidPlannerEvidence.has(result.reason) };
        original = result.original;
        actionAt = result.evidence.completedDateTime;
      } else {
        original = await outlook.handoffEvidence(token, connection.provider, resourceId);
        const record = original.metadata.record;
        if (connection.provider === 'outlook-mail') {
          if (original.actor !== actorId || record.from !== actorId || !record.internetMessageId || !record.to.includes(recipient)) return { status: 'awaiting', reason: 'OUTLOOK_EXPECTED_MESSAGE', invalidated: true };
          actionAt = record.sentAt;
        } else {
          const attendee = record.attendees?.find(value => value.address === actorId);
          if (attendee?.response !== 'accepted') return { status: 'awaiting', reason: 'OUTLOOK_EXPECTED_RESPONSE', invalidated: true };
          actionAt = attendee.respondedAt;
        }
      }
      const occurredAt = Date.parse(actionAt);
      if (!Number.isFinite(occurredAt) || occurredAt < startsAt) return { status: 'awaiting', reason: 'MICROSOFT_BEFORE_ASSIGNMENT', invalidated: true };
      return { status: 'received', original, occurredAt, version: original.version };
    } catch (error) { return { status: 'held', reason: error.code || 'MICROSOFT_READ_FAILED', invalidated: ['OUTLOOK_HTTP_404', 'OUTLOOK_EVIDENCE'].includes(error.code) }; }
  };
}

export function createMicrosoftHandoffPoller({ store, companyId, runtime }) {
  let timer, pending, cursor = 0;
  async function tick() {
    if (pending) return pending;
    const run = async () => {
      const targets = store.list('assignments', companyId).filter(a => a.status !== 'revoked').flatMap(a => a.items
        .filter(item => (item.microsoftHandoff || item.workProgress) && item.delivery?.status === 'sent').map(item => [a.id, item.code]));
      for (let i = 0; i < Math.min(targets.length, 4); i++) {
        const [id, code] = targets[cursor++ % targets.length];
        await (runtime.checkWorkProgress || runtime.checkMicrosoftHandoff)(companyId, id, code).catch(() => {});
      }
    };
    pending = run().finally(() => { pending = null; });
    return pending;
  }
  return { tick, start() { timer = setInterval(() => void tick().catch(() => {}), 15000); timer.unref(); }, async stop() { clearInterval(timer); await pending; } };
}
