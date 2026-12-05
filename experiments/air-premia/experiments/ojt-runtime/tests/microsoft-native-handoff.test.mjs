import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Store } from '../src/store.mjs';
import { createRuntime } from '../src/runtime.mjs';
import { createMicrosoftHandoffPoller, createMicrosoftNativeHandoff } from '../src/microsoft-native-handoff.mjs';

const companyId = 'synthetic-company';
const plannerActor = '00000000-0000-0000-0000-000000000001';
const otherActor = '00000000-0000-0000-0000-000000000002';
const learner = 'learner@example.invalid';
const receiver = 'reviewer@example.invalid';
const sentAt = '2026-11-29T01:00:00Z';
const mailAddress = address => ({ emailAddress: { address } });

function fixture(t, { provider, resourceId, actorId, recipient, fetchImpl, reviewHook }) {
  const store = new Store();
  t.after(() => store.close());
  const jobs = [], posts = [];
  const approved = { read: true, ai: true, disclose: true };
  store.put('connections', { id: 'slack', companyId, provider: 'slack', status: 'active', resourceIds: ['CSYNTH'], approved });
  store.put('connections', { id: 'microsoft', companyId, provider, status: 'active', documentInstallId: 'synthetic-install', resourceIds: [resourceId], approved });
  store.put('tasks', { id: 'task', companyId, code: 'OJT-01', version: 1, status: 'published', rubric: [{ id: 'r1', label: '교육용 산출물' }] });
  const assignment = { id: randomUUID(), companyId, learnerId: 'synthetic-learner', status: 'in_progress', completed: 0, createdAt: '2026-11-29T00:00:00Z',
    items: [{ code: 'OJT-01', taskId: 'task', taskVersion: 1, connectionId: 'slack', resourceId: 'CSYNTH:1.00',
      actorId: 'USYNTH', status: 'in_progress', handoff: { action: 'message' }, delivery: { status: 'sent' }, revisionSeq: 0, roleDeliveries: {} }] };
  store.put('assignments', assignment);
  const runtime = createRuntime({ store, readMicrosoftHandoff: createMicrosoftNativeHandoff({ fetchImpl, getToken: async id => {
    assert.equal(id, 'synthetic-install');
    return 'mock-graph-token';
  } }), connectors: {
    assertAudience: async () => ({ teamId: 'TSYNTH' }),
    post: async (...args) => { posts.push(args); },
  }, enqueue: async (type, payload, tenant, key) => { jobs.push({ type, payload, tenant, key }); }, ai: {
    review: async ({ evidence }) => {
      const { evidenceId, resourceId, version } = evidence[0];
      const sourceRefs = [{ evidenceId, resourceId, version }];
      await reviewHook?.();
      return { judgement: 'accepted', feedback: '교육 과제 완료', checks: [{ rubricId: 'r1', met: true, sourceRefs }], sourceRefs };
    },
  } });
  const bind = (id = assignment.id, input = {}) => runtime.bindMicrosoftHandoff(companyId, id, 'OJT-01',
    { connectionId: 'microsoft', resourceId, actorId, recipient, approved: true, ...input });
  return { store, runtime, assignment, jobs, posts, bind,
    tick: createMicrosoftHandoffPoller({ store, companyId, runtime }).tick,
    progress: () => runtime.summary(companyId).find(a => a.id === assignment.id),
    runReview: () => runtime.processHandoff(companyId, jobs.at(-1).payload.eventId),
  };
}

test('Planner polls an assigned task, rejects wrong completer, advances once, and reopens progress', async t => {
  const task = { id: 'planner123', title: '합성 업무', '@odata.etag': 'v1', assignments: { [plannerActor]: {} }, percentComplete: 50,
    checklistItemCount: 1, activeChecklistItemCount: 0 };
  const details = { id: task.id, '@odata.etag': 'd1', description: '합성 산출물 인계', checklist: { sample: { title: '교육 기록', isChecked: true } } };
  const f = fixture(t, { provider: 'planner', resourceId: 'task:planner123', actorId: plannerActor, fetchImpl: async input => {
    const url = new URL(input);
    assert.equal(url.origin, 'https://graph.microsoft.com');
    assert.ok(['/v1.0/planner/tasks/planner123', '/v1.0/planner/tasks/planner123/details'].includes(url.pathname));
    return Response.json(url.pathname.endsWith('/details') ? details : task);
  } });
  assert.throws(() => f.bind(f.assignment.id, { approved: false }), { code: 'INPUT' });
  f.bind();
  const duplicate = { ...f.assignment, id: randomUUID() };
  f.store.put('assignments', duplicate);
  f.store.put('connections', { ...f.store.get('connections', 'microsoft', companyId), id: 'duplicate-install' });
  assert.throws(() => f.bind(duplicate.id, { connectionId: 'duplicate-install' }), { code: 'RESOURCE_CONFLICT' });
  await f.tick();
  assert.equal(f.jobs.length, 0);
  Object.assign(task, { '@odata.etag': 'v2', percentComplete: 100, completedBy: { user: { id: otherActor } }, completedDateTime: sentAt });
  await f.tick();
  assert.equal(f.jobs.length, 0);
  Object.assign(task, { '@odata.etag': 'v3', completedBy: { user: { id: plannerActor } } });
  await f.tick();
  assert.equal(f.jobs.length, 1);
  assert.equal(f.progress().completed, 0);
  await f.runReview();
  assert.equal(f.progress().completed, 1);
  assert.equal(f.posts.length, 1);
  await f.tick();
  assert.equal(f.jobs.length, 1);
  Object.assign(task, { '@odata.etag': 'v4', percentComplete: 0 });
  await f.tick();
  assert.equal(f.progress().completed, 0);
  assert.equal(f.progress().items[0].status, 'held');
});

test('Outlook requires the exact post-assignment mail and recipient before progress advances', async t => {
  const message = { id: 'mail123', changeKey: 'v1', isDraft: false, from: mailAddress(learner), sender: mailAddress(learner),
    toRecipients: [mailAddress('other@example.invalid')], sentDateTime: sentAt, internetMessageId: '<synthetic@example.invalid>',
    uniqueBody: { contentType: 'text', content: '교육 결과와 후속 업무를 인계합니다.' } };
  const f = fixture(t, { provider: 'outlook-mail', resourceId: 'message:mail123', actorId: learner, recipient: receiver, fetchImpl: async input => {
    assert.equal(new URL(input).pathname, '/v1.0/me/messages/mail123');
    return Response.json(message);
  } });
  assert.throws(() => f.bind(f.assignment.id, { resourceId: 'message:other' }), { code: 'PERMISSION' });
  f.bind();
  await f.tick();
  assert.equal(f.jobs.length, 0);
  Object.assign(message, { changeKey: 'v2', toRecipients: [mailAddress(receiver)], sentDateTime: '2026-11-28T23:00:00Z' });
  await f.tick();
  assert.equal(f.jobs.length, 0);
  Object.assign(message, { changeKey: 'v3', sentDateTime: sentAt });
  await f.tick();
  await f.runReview();
  assert.equal(f.progress().completed, 1);
  const connection = f.store.get('connections', 'microsoft', companyId);
  f.store.put('connections', { ...connection, status: 'revoked' });
  assert.equal(f.progress().completed, 0);
});

test('Outlook calendar verifies attendee acceptance and detects a response changed during review', async t => {
  const event = { id: 'event123', changeKey: 'v1', isCancelled: false, isDraft: false, organizer: mailAddress(receiver),
    start: { dateTime: '2026-11-30T10:00:00', timeZone: 'UTC' }, end: { dateTime: '2026-11-30T11:00:00', timeZone: 'UTC' },
    attendees: [{ ...mailAddress(learner), status: { response: 'accepted', time: sentAt } }],
    body: { contentType: 'text', content: '교육 일정 확인 및 인계' } };
  const f = fixture(t, { provider: 'outlook-calendar', resourceId: 'event:event123', actorId: learner, fetchImpl: async input => {
    assert.equal(new URL(input).pathname, '/v1.0/me/events/event123');
    return Response.json(event);
  }, reviewHook: () => {
    event.changeKey = 'v2';
    event.attendees[0].status.response = 'declined';
  } });
  f.bind();
  await f.tick();
  assert.equal(f.jobs.length, 1);
  await f.runReview();
  assert.equal(f.progress().completed, 0);
  assert.equal(f.progress().items[0].status, 'held');
});
