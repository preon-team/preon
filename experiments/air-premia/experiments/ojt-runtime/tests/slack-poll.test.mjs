import test from 'node:test';
import assert from 'node:assert/strict';
import { Store } from '../src/store.mjs';
import { createSlackPoller } from '../src/slack-poll.mjs';

test('local polling checks only assigned approved Slack threads and ignores other authors', async t => {
  const store = new Store();
  t.after(() => store.close());
  const companyId = 'test';
  store.put('connections', { id: 'slack', companyId, status: 'active', approved: { read: true }, trainingResourceId: 'CTRAIN', handoffMode: 'poll' });
  store.put('tasks', { id: 'task', companyId, status: 'published' });
  const item = { connectionId: 'slack', taskId: 'task', actorId: 'ULEARN', resourceId: 'CTRAIN:1.00', delivery: { status: 'sent', messageTs: '1.00' } };
  store.put('assignments', { id: 'assignment', companyId, items: [item, { ...item, resourceId: 'COTHER:1.00' }] });
  const queued = [];
  const poller = createSlackPoller({ store, companyId, enqueue: (type, event) => queued.push({ type, ...event }),
    connectors: { read: async (connection, resourceId) => {
      assert.equal(resourceId, item.resourceId);
      return { metadata: { messages: [
        { user: 'UBOT', bot_id: 'B123', ts: '1.00', text: '카드' },
        { user: 'UOTHER', ts: '2.00', text: '최종 인계' },
        { user: 'ULEARN', ts: '3.00', text: '최종 인계' },
      ] } };
    } } });
  await poller.tick();
  assert.deepEqual(queued.map(job => [job.type, job.event.actorId, job.event.messageTs]), [['runtime.event', 'ULEARN', '3.00']]);
});

test('loopback project tests can watch a private Slack assignment while ordinary Slack polling stays off', async t => {
  const store = new Store();
  t.after(() => store.close());
  const companyId = 'test';
  const connection = { id: 'slack', companyId, provider: 'slack', status: 'active', approved: { read: true }, trainingResourceId: 'CTRAIN' };
  store.put('connections', connection);
  store.put('tasks', { id: 'demo', companyId, status: 'published', projectTestPublication: true, reviewMode: 'manual' });
  store.put('tasks', { id: 'formal', companyId, status: 'published' });
  const item = { connectionId: connection.id, taskId: 'demo', actorId: 'ULEARN', resourceId: 'CTRAIN:1.00',
    delivery: { status: 'sent', messageTs: '1.00' } };
  store.put('assignments', { id: 'demo-assignment', companyId, mode: 'integration-test', items: [item, { ...item, resourceId: 'COTHER:1.00' }] });
  store.put('assignments', { id: 'formal-assignment', companyId, mode: 'course', items: [{ ...item, taskId: 'formal', resourceId: 'CTRAIN:1.01' }] });
  const reads = [];
  const queued = [];
  let privateAudience = false;
  const poller = createSlackPoller({ store, companyId, allowSlack: false, localSlackTest: value => value.id === connection.id,
    enqueue: (_type, payload) => queued.push(payload.event),
    connectors: {
      async assertAudience(_connection, _resourceId, actor) {
        assert.equal(actor, item.actorId);
        if (!privateAudience) throw new Error('Unexpected viewer');
      },
      async read(_connection, resourceId) {
        reads.push(resourceId);
        return { metadata: { messages: [
          { user: 'UOTHER', ts: '2.00', text: '최종 인계' },
          { user: item.actorId, ts: '3.00', text: '중간 보고: 초안 작성' },
        ] } };
      },
    },
  });
  await poller.tick();
  assert.deepEqual(reads, []);
  privateAudience = true;
  await poller.tick();
  assert.deepEqual(reads, [item.resourceId]);
  assert.deepEqual(queued.map(event => event.messageTs), ['3.00']);
});
