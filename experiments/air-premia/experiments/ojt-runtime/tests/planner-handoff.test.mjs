import assert from 'node:assert/strict';
import test from 'node:test';
import { createPlannerHandoff } from '../src/planner-handoff.mjs';

const actorId = '4e98f8f1-bb03-4015-b8e0-19bb370949d8';
const otherId = 'ca2a1df2-e36b-4989-9f6b-0ea462f4eb47';
const taskId = 'task_abc';
const resourceId = `task:${taskId}`;
const taskPath = `/v1.0/planner/tasks/${taskId}`;
const completionTime = '2026-11-29T07:32:11.1234567Z';

function fixture({ taskFields, detailFields, response } = {}) {
  const task = {
    id: taskId, planId: 'plan_abc', title: 'OJT 인계', percentComplete: 100,
    '@odata.etag': 'task-v1', assignments: { [actorId]: {} },
    completedBy: { user: { id: actorId, displayName: '학습자' } },
    completedDateTime: completionTime, ...taskFields,
  };
  const details = {
    id: taskId, '@odata.etag': 'details-v1', description: '최종 작업물과 인계 내용',
    checklist: { check1: { title: '다음 담당자 확인', isChecked: true } },
    references: { 'https%3A//outside.example': {} }, ...detailFields,
  };
  const calls = [];
  const api = createPlannerHandoff({ fetchImpl: async (url, options) => {
    calls.push({ url, options });
    const value = url.pathname.endsWith('/details') ? details : task;
    return response ? response(value, calls.length) : Response.json(value);
  } });
  return { api, calls, task, details };
}

test('receives a completed Planner task with stable task and details versions', async () => {
  const { api, calls, details } = fixture({ taskFields: { assignments: { [otherId]: {}, [actorId]: {} } } });
  const first = await api.check('graph-token', resourceId, { actorId });
  assert.equal(first.status, 'received');
  assert.equal(first.reason, null);
  assert.equal(first.resourceId, resourceId);
  assert.equal(first.version, first.original.version);
  assert.deepEqual(first.evidence, {
    actorId, completedById: actorId, completedDateTime: completionTime, percentComplete: 100,
    assignedTo: [otherId, actorId], checklist: [{ id: 'check1', title: '다음 담당자 확인', checked: true }],
    taskETag: 'task-v1', detailsETag: 'details-v1',
  });
  assert.equal(first.original.metadata.hasReferences, true);
  assert.equal(first.original.metadata.externalLinksRead, false);
  assert.equal(first.original.metadata.record.description, details.description);
  assert.throws(() => { first.evidence.checklist[0].checked = false; }, TypeError);
  assert.throws(() => { first.original.metadata.actor.user.id = otherId; }, TypeError);
  assert.deepEqual(calls.map(({ url }) => url.pathname), [taskPath, `${taskPath}/details`, taskPath, `${taskPath}/details`]);
  for (const { url, options } of calls) {
    assert.equal(url.origin, 'https://graph.microsoft.com');
    assert.equal(options.method, 'GET');
    assert.equal(options.headers.Authorization, 'Bearer graph-token');
  }

  assert.equal((await api.check('graph-token', resourceId, { actorId })).version, first.version);
  details['@odata.etag'] = 'details-v2';
  assert.notEqual((await api.check('graph-token', resourceId, { actorId })).version, first.version);
});

test('waits for an assigned incomplete Planner task and allows completion without optional checklist items', async () => {
  const { api, task } = fixture({ taskFields: { percentComplete: 50 }, detailFields: { checklist: {} } });
  const pending = await api.check('graph-token', resourceId, { actorId });
  assert.equal(pending.status, 'awaiting');
  assert.equal(pending.reason, 'PLANNER_TASK_INCOMPLETE');
  assert.equal(pending.evidence.percentComplete, 50);
  assert.equal(pending.version, pending.original.version);

  task.percentComplete = 100;
  const received = await api.check('graph-token', resourceId, { actorId });
  assert.equal(received.status, 'received');
  assert.deepEqual(received.evidence.checklist, []);
});

test('holds mismatched, malformed, and unfinished completion evidence', async () => {
  const variants = [
    ['PLANNER_ASSIGNEE_MISMATCH', { assignments: { [otherId]: {} } }],
    ['PLANNER_PROGRESS_INVALID', { percentComplete: '100' }],
    ['PLANNER_COMPLETER_MISSING', { completedBy: { application: { id: actorId } } }],
    ['PLANNER_COMPLETER_MISSING', { completedBy: { user: { displayName: actorId } } }],
    ['PLANNER_COMPLETER_MISMATCH', { completedBy: { user: { id: otherId } } }],
    ['PLANNER_COMPLETION_TIME_INVALID', { completedDateTime: null }],
    ['PLANNER_COMPLETION_TIME_INVALID', { completedDateTime: '42' }],
    ['PLANNER_CHECKLIST_INCOMPLETE', {}, { checklist: { check1: { title: '담당자 확인', isChecked: false } } }],
    ['PLANNER_CHECKLIST_INCOMPLETE', {}, { checklist: { check1: { title: '담당자 확인', isChecked: 'true' } } }],
  ];
  for (const [reason, taskFields, detailFields] of variants) {
    const { api } = fixture({ taskFields, detailFields });
    const value = await api.check('graph-token', resourceId, { actorId });
    assert.equal(value.status, 'held', reason);
    assert.equal(value.reason, reason);
    assert.equal(value.version, value.original.version);
  }
});

test('holds unstable and unavailable snapshots without presenting verified evidence', async () => {
  for (const [reason, response] of [
    ['VERSION_CHANGED', (value, count) => Response.json(count === 4 ? { ...value, '@odata.etag': 'details-v2' } : value)],
    ['MICROSOFT_HTTP_403', () => Response.json({ error: 'tenant detail' }, { status: 403 })],
    ['MICROSOFT_HTTP_404', () => Response.json({ error: 'tenant detail' }, { status: 404 })],
    ['PLANNER_READ_FAILED', () => { throw new TypeError('private transport data'); }],
  ]) {
    const { api } = fixture({ response });
    assert.deepEqual(await api.check('graph-token', resourceId, { actorId }), {
      status: 'held', reason, resourceId, version: null, evidence: null, original: null,
    });
  }
});

test('requires an explicit actor, bearer token, and approved Planner resource format', async () => {
  const { api, calls } = fixture();
  assert.equal((await api.check('graph-token', resourceId)).reason, 'PLANNER_ACTOR_REQUIRED');
  assert.equal((await api.check('', resourceId, { actorId })).reason, 'PLANNER_TOKEN_REQUIRED');
  assert.equal((await api.check('graph-token', 'task:../other-task', { actorId })).reason, 'MICROSOFT_RESOURCE');
  assert.equal(calls.length, 0);
});
