import assert from 'node:assert/strict';
import test from 'node:test';
import { Store } from '../src/store.mjs';
import { createRuntime } from '../src/runtime.mjs';
import { evaluateWorkProgress } from '../src/work-progress.mjs';

test('connected Jira advances only with the assigned actor, then reopens if the record changes', async t => {
  const store = new Store();
  t.after(() => store.close());
  const companyId = 'work-progress-test';
  const approved = { read: true, disclose: true, ai: true };
  const code = 'OJT-28';
  const happenedAt = Date.now() - 60_000;
  store.put('connections', { id: 'jira', companyId, provider: 'jira', documentInstallId: 'jira-install', status: 'active', approved, resourceIds: ['site:JR-1'] });
  store.put('connections', { id: 'slack', companyId, provider: 'slack', status: 'active', approved, resourceIds: ['CTEST'] });
  store.put('tasks', { id: 'task', companyId, code, version: 1, status: 'published', reviewMode: 'manual', rubric: [{ id: 'check', label: '종료 조건' }] });
  store.put('assignments', { id: 'assignment', companyId, mode: 'integration-test', status: 'in_progress', completed: 0, createdAt: new Date(happenedAt - 60_000).toISOString(),
    items: [{ code, taskId: 'task', taskVersion: 1, status: 'in_progress', connectionId: 'slack', resourceId: 'CTEST:1.000001',
      actorId: 'ULEARNER', handoff: { action: 'message', pattern: '최종 인계' }, revisionSeq: 0, delivery: { status: 'sent' } }] });
  const jobs = [];
  let evidence = { status: '진행 중', actorId: 'someone', occurredAt: happenedAt, terminal: false };
  const runtime = createRuntime({ store, ai: {}, enqueue: (type, value) => jobs.push([type, value]),
    connectors: { assertAudience: async () => ({ teamId: 'TTEST' }), post: async () => {} },
    readWorkProgress: async (_connection, binding) => evaluateWorkProgress({ resourceId: binding.resourceId, version: JSON.stringify(evidence),
      text: '교육 기록의 종료 조건이 충족됨', metadata: { progress: evidence } }, binding),
  });
  const input = { connectionId: 'jira', resourceId: 'site:JR-1', actorId: 'trainee-id', approved: true };
  const bind = runtime.bindWorkProgress(companyId, 'assignment', code, input);
  assert.equal(bind.provider, 'jira');
  assert.equal((await runtime.checkWorkProgress(companyId, 'assignment', code)).reason, 'WORK_STATUS_PENDING');
  evidence = { ...evidence, terminal: true, status: '완료' };
  assert.equal((await runtime.checkWorkProgress(companyId, 'assignment', code)).reason, 'WORK_ACTOR_UNVERIFIED');
  const slackEvent = await runtime.handleEvent(companyId, { id: 'slack-shortcut', action: 'message', actorId: 'ULEARNER', connectionId: 'slack',
    resourceId: 'CTEST:1.000001', text: '최종 인계', messageTs: '2.000001' });
  assert.equal(slackEvent.status, 'ignored');
  evidence = { ...evidence, actorId: 'trainee-id' };
  const confirmed = await runtime.checkWorkProgress(companyId, 'assignment', code);
  assert.equal(confirmed.status, 'received');
  assert.equal(jobs.length, 1);
  assert.equal((await runtime.processHandoff(companyId, confirmed.eventId)).status, 'manual_pending');
  await runtime.manualReview(companyId, confirmed.eventId, { judgement: 'accepted', checked: ['check'], feedback: '완료했습니다.' });
  assert.equal(runtime.summary(companyId)[0].completed, 1);
  await runtime.checkWorkProgress(companyId, 'assignment', code);
  assert.equal(jobs.length, 1);
  const acceptedEvidence = evidence;
  evidence = { ...evidence, terminal: false, status: '재개' };
  await runtime.checkWorkProgress(companyId, 'assignment', code);
  assert.equal(runtime.summary(companyId)[0].completed, 0);
  evidence = acceptedEvidence;
  const restored = await runtime.checkWorkProgress(companyId, 'assignment', code);
  assert.equal(restored.status, 'received');
  assert.notEqual(restored.eventId, confirmed.eventId);
  assert.equal(jobs.length, 2);
  assert.equal((await runtime.processHandoff(companyId, restored.eventId)).status, 'manual_pending');
  await runtime.manualReview(companyId, restored.eventId, { judgement: 'accepted', checked: ['check'], feedback: '변경 기록을 다시 확인했습니다.' });
  assert.equal(runtime.summary(companyId)[0].completed, 1);
});

test('approval checks distinguish submission, resubmission and an unrelated attendance record', () => {
  const binding = { provider: 'naver-works-approval', code: 'OJT-20', resourceId: '21', actorId: 'trainee', startsAt: 1000 };
  const record = { resourceId: '21', version: '1', metadata: { progress: { status: 'pending', actorId: 'trainee', occurredAt: 2000, terminal: false } } };
  assert.equal(evaluateWorkProgress(record, binding).status, 'received');
  const approved = { ...record, metadata: { progress: { ...record.metadata.progress, status: 'approved', terminal: true } } };
  assert.equal(evaluateWorkProgress(approved, { ...binding, code: 'OJT-21' }).reason, 'WORK_RESUBMISSION_UNVERIFIED');
  assert.equal(evaluateWorkProgress(approved, { ...binding, code: 'OJT-22', provider: 'naver-works-attendance' }).reason, 'WORK_APPLICATION_REQUIRED');
});

test('unlink rejects a stale binding and returns final handoff to the assigned Slack thread', async t => {
  const store = new Store();
  t.after(() => store.close());
  const companyId = 'unlink-progress-test';
  const approved = { read: true, disclose: true };
  const code = 'OJT-28';
  const resourceId = 'CTEST:1.000001';
  const occurredAt = Date.now() - 60_000;
  const messageTs = (occurredAt / 1000).toFixed(6);
  const message = { ts: messageTs, user: 'ULEARNER', text: '최종 인계 교육 기록과 후속 작업을 정리했어요.' };
  const event = { id: 'slack-handoff', action: 'message', actorId: message.user, connectionId: 'slack', resourceId,
    text: message.text, messageTs, occurredAt };
  store.put('connections', { id: 'jira', companyId, provider: 'jira', documentInstallId: 'jira-install', status: 'active', approved,
    resourceIds: ['site:JR-1', 'site:JR-2'] });
  store.put('connections', { id: 'slack', companyId, provider: 'slack', status: 'active', approved, resourceIds: ['CTEST'] });
  store.put('tasks', { id: 'task', companyId, code, version: 1, status: 'published', reviewMode: 'manual', rubric: [{ id: 'check', label: '종료 조건' }] });
  store.put('assignments', { id: 'assignment', companyId, mode: 'integration-test', status: 'in_progress', completed: 0,
    createdAt: new Date(occurredAt - 60_000).toISOString(), items: [{ code, taskId: 'task', taskVersion: 1, status: 'in_progress',
      connectionId: 'slack', resourceId, actorId: message.user, handoff: { action: 'message', pattern: '최종 인계' },
      revisionSeq: 0, delivery: { status: 'sent' } }] });
  const jobs = [];
  const runtime = createRuntime({ store, ai: {}, enqueue: (kind, payload) => jobs.push([kind, payload]),
    connectors: {
      assertAudience: async () => ({ teamId: 'TTEST' }),
      read: async () => ({ resourceId, version: 'thread-v1', text: message.text, metadata: { messages: [message] } }),
    },
  });
  const input = { connectionId: 'jira', resourceId: 'site:JR-1', actorId: 'trainee-id', approved: true };
  const first = runtime.bindWorkProgress(companyId, 'assignment', code, input);
  const current = runtime.bindWorkProgress(companyId, 'assignment', code, { ...input, resourceId: 'site:JR-2' });
  assert.throws(() => runtime.unbindWorkProgress(companyId, 'assignment', code, first.id), { code: 'STALE' });
  assert.equal((await runtime.handleEvent(companyId, event)).status, 'ignored');
  assert.deepEqual(jobs, []);
  assert.deepEqual(runtime.unbindWorkProgress(companyId, 'assignment', code, current.id), { status: 'disconnected' });
  const sent = await runtime.handleEvent(companyId, { ...event, id: 'slack-handoff-after-unlink' });
  assert.equal(sent.status, 'received');
  assert.deepEqual(jobs, [['handoff', { eventId: sent.id }]]);
  assert.equal((await runtime.processHandoff(companyId, sent.id)).status, 'manual_pending');
});

test('work progress requires the exact versioned record and an event inside the assigned period', () => {
  const binding = { provider: 'jira', code: 'OJT-28', resourceId: 'site:JR-1', actorId: 'learner', startsAt: 2000 };
  const progress = { status: 'done', actorId: 'learner', occurredAt: 2500, terminal: true };
  const original = { resourceId: binding.resourceId, version: 'v1', metadata: { progress } };
  assert.equal(evaluateWorkProgress(original, binding, 3000).status, 'received');
  for (const record of [{ ...original, resourceId: 'site:JR-2' }, { ...original, version: ' ' }, { ...original, metadata: {} }]) {
    assert.deepEqual(evaluateWorkProgress(record, binding, 3000), {
      status: 'awaiting', reason: 'WORK_EVIDENCE_UNVERIFIED', observedStatus: record.metadata.progress?.status || null, invalidated: true,
    });
  }
  for (const occurredAt of [1999, 3001, 'invalid']) {
    const record = { ...original, metadata: { progress: { ...progress, occurredAt } } };
    assert.equal(evaluateWorkProgress(record, binding, 3000).reason, 'WORK_DATE_UNVERIFIED');
  }
  assert.equal(evaluateWorkProgress(original, { ...binding, startsAt: null }, 3000).reason, 'WORK_DATE_UNVERIFIED');
});

test('editing a future assignment reschedules delivery and rejects an out-of-order deadline', async t => {
  const store = new Store();
  t.after(() => store.close());
  const companyId = 'schedule-test';
  const assignment = store.put('assignments', { id: 'queued-assignment', companyId, status: 'in_progress', items: [{ delivery: { status: 'pending' } }] });
  const calls = [];
  const runtime = createRuntime({ store, connectors: {}, ai: {}, enqueue: (...args) => calls.push(args) });
  const startsAt = new Date(Date.now() + 3600000).toISOString();
  const dueAt = new Date(Date.now() + 7200000).toISOString();
  assert.throws(() => runtime.updateSchedule(companyId, assignment.id, { startsAt: dueAt, dueAt: startsAt }), { code: 'SCHEDULE' });
  const edited = runtime.updateSchedule(companyId, assignment.id, { startsAt, dueAt, conditions: '비공개 교육 스레드에 보고' });
  assert.deepEqual(edited.schedule, { startsAt, dueAt, conditions: '비공개 교육 스레드에 보고' });
  assert.equal(calls[0][4].availableAt, Date.parse(startsAt));
  assert.equal((await runtime.dispatch(companyId, assignment.id)).items[0].delivery.status, 'pending');
});
