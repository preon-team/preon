import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createApp } from '../src/server.mjs';
import { Store } from '../src/store.mjs';
import { parseDemoCourse } from '../src/demo-course.mjs';

const markdown = await readFile(new URL('../docs/GCS9-공통-OJT-교육자료.md', import.meta.url), 'utf8');
test('common Markdown import requires the canonical 28 sections and separates operator criteria', () => {
  const sections = parseDemoCourse(markdown);
  assert.equal(sections.length, 28);
  assert.equal(sections.at(-1).code, 'OJT-28');
  assert.match(sections.find(row => row.code === 'OJT-12').example, /10:05 A02/);
  assert.throws(() => parseDemoCourse(markdown.replace('### OJT-28', '### OJT-27')), /중복/);
  assert.throws(() => parseDemoCourse(markdown.replace('### OJT-28', '### OJT-99')), /OJT-28/);
});

test('Air Premia keeps 28 sourced drafts unassigned until confirmed and releases the next card after approval', async t => {
  const store = new Store();
  const companyId = 'air-sequence-test';
  const channel = 'CTEST';
  const messages = new Map();
  const cards = [];
  store.put('connections', { id: 'slack', companyId, provider: 'slack', slackInstallId: 'mock-slack-install',
    trainingResourceId: channel, resourceIds: [channel], status: 'active', approved: { read: true, disclose: true } });
  store.put('capabilities', { id: 'slack', companyId, connectionId: 'slack', practiceRead: true, post: true, handoff: true, verifiedAt: new Date().toISOString() });
  const app = await createApp({
    store, demoCardDelayMs: 0,
    env: { COMPANY_ID: companyId, ADMIN_PASSWORD: 'sequence-test-password', OJT_TEST_SLACK_CHANNEL: channel, OJT_AIR_PREMIA: 'true' },
    connectors: {
      demoLearner: async () => 'ULEARN',
      assertAudience: async () => ({ channel, teamId: 'TTEST' }),
      post: async (_, resourceId, message) => {
        if (message.blocks?.[0]?.type === 'header') cards.push(message.blocks[0].text.text.slice(0, 6));
        return { ts: '100.' + String(cards.length).padStart(6, '0') };
      },
      read: async (_, resourceId) => ({ resourceId, version: 'thread-v1', title: '교육 스레드', metadata: { messages: messages.get(resourceId) || [] } }),
    },
  });
  const { port } = await app.start(0);
  t.after(async () => { await app.close(); store.close(); });
  const base = 'http://127.0.0.1:' + port;
  let cookie = '';
  const request = (path, input) => fetch(base + path, input === undefined
    ? { headers: { Cookie: cookie } }
    : { method: 'POST', headers: { Origin: base, Cookie: cookie, 'Content-Type': 'application/json' }, body: JSON.stringify(input) });
  cookie = (await request('/api/login', { password: 'sequence-test-password' })).headers.get('set-cookie').split(';')[0];
  const read = async () => (await request('/api/overview')).json();
  const overview = await read();
  assert.equal(overview.tasks.length, 28);
  assert.equal(overview.airPremia.sequenceSetup.ready, true);
  assert.equal(overview.airPremia.sequenceSetup.channel.id, channel);
  assert.ok(overview.tasks.every(task => task.status === 'draft' && task.practiceSteps.length === 5 && task.trainingLinks[0].url.startsWith('https://')));
  assert.equal(overview.assignments.length, 0);
  assert.deepEqual(cards, []);
  const path = '/api/air-premia/sequential-assignment';
  assert.equal((await request(path, {})).status, 400);
  assert.equal((await request(path, { confirmed: true, channelId: 'COTHER' })).status, 409);
  assert.equal((await read()).assignments.length, 0);
  const launch = await request(path, { confirmed: true });
  assert.equal(launch.status, 202, await launch.clone().text());
  const { assignmentId } = await launch.json();
  assert.equal((await (await request(path, { confirmed: true })).json()).assignmentId, assignmentId);
  await app.jobs.tick();
  assert.deepEqual(cards, ['OJT-01']);
  const learner = { slack: 'ULEARN' };
  assert.deepEqual(app.runtime.learnerAssignments(companyId, learner)[0].items.map(item => item.code), ['OJT-01']);
  const first = store.get('assignments', assignmentId, companyId).items[0];
  const submit = async (id, messageTs, text) => {
    messages.set(first.resourceId, [...(messages.get(first.resourceId) || []), { user: 'ULEARN', ts: messageTs, text }]);
    const event = await app.runtime.handleEvent(companyId, {
      id, connectionId: 'slack', resourceId: first.resourceId, actorId: 'ULEARN',
      action: 'message', text, version: messageTs, messageTs, occurredAt: Number(messageTs) * 1000,
    });
    await app.jobs.tick();
    return event;
  };
  await submit('report', '199.000001', '중간 보고: 안내 조건부터 확인했어요.');
  const firstHandoff = await submit('handoff-1', '200.000001', '최종 인계 · 여객서비스 선임\n교육용 안내의 확인 방법을 정리했습니다.');
  const review = (event, judgement, checked = []) => request('/api/reviews/' + event.id,
    { judgement, checked, feedback: '근거 링크와 담당자를 확인했습니다.' });
  const correction = await review(firstHandoff, 'needs_revision');
  assert.equal(correction.status, 200, await correction.clone().text());
  await app.jobs.tick();
  assert.deepEqual(cards, ['OJT-01']);
  const corrected = await submit('handoff-2', '201.000001', '최종 인계 · 여객서비스 선임\n누락된 담당자와 기한을 수정했습니다.');
  const accepted = await review(corrected, 'accepted', ['OJT-01-review']);
  assert.equal(accepted.status, 200, await accepted.clone().text());
  await app.jobs.tick();
  assert.deepEqual(cards, ['OJT-01', 'OJT-02']);
  assert.equal((await read()).assignments[0].completed, 1);
  assert.deepEqual(app.runtime.learnerAssignments(companyId, learner)[0].items.map(item => item.code), ['OJT-01', 'OJT-02']);
});

test('admin imports 28 drafts without AI, publishes and assigns once, and manually reviews a native handoff', async t => {
  const store = new Store();
  const companyId = 'course-demo-test';
  const channel = 'CTEST';
  const emitted = [];
  const messages = new Map();
  store.put('connections', { id: 'slack', companyId, provider: 'slack', slackInstallId: 'mock-slack-install', trainingResourceId: channel, resourceIds: [channel],
    status: 'active', approved: { read: true, ai: false, disclose: true } });
  store.put('capabilities', { id: 'slack', companyId, connectionId: 'slack', practiceRead: true, post: true, handoff: true, verifiedAt: new Date().toISOString() });
  const app = await createApp({ store, demoCardDelayMs: 0,
    env: { COMPANY_ID: companyId, ADMIN_PASSWORD: 'course-demo-test-password', OJT_TEST_SLACK_CHANNEL: channel },
    ai: { generate() { assert.fail('offline draft calls AI'); }, review() { assert.fail('manual review calls AI'); } },
    connectors: {
      demoLearner: async () => 'ULEARN',
      assertAudience: async () => ({ channel, teamId: 'TTEST' }),
      post: async (connection, resourceId, message) => {
        emitted.push({ resourceId, message });
        return { ts: '100.' + String(emitted.length).padStart(6, '0') };
      },
      read: async (connection, resourceId) => ({ resourceId, version: 'thread-v1', title: 'Slack thread',
        metadata: { messages: messages.get(resourceId) || [] } }),
    } });
  const address = await app.start(0);
  t.after(async () => { await app.close(); store.close(); });
  const base = 'http://127.0.0.1:' + address.port;
  let cookie = '';
  const request = (path, body) => fetch(base + path, body === undefined
    ? { headers: { Cookie: cookie } }
    : { method: 'POST', headers: { Origin: base, 'Content-Type': 'application/json', Cookie: cookie }, body: JSON.stringify(body) });
  const login = await request('/api/login', { password: 'course-demo-test-password' });
  cookie = login.headers.get('set-cookie').split(';')[0];
  const imported = await request('/api/demo/courses', { markdown });
  assert.equal(imported.status, 201);
  const { id, taskIds, status } = await imported.json();
  assert.equal(status, 'draft');
  assert.equal(taskIds.length, 28);
  assert.equal((await (await request('/api/demo/courses', { markdown })).json()).id, id);
  const path = '/api/demo/courses/' + id;
  assert.equal((await request(path + '/assign', { approved: true })).status, 409);
  assert.equal((await request(path + '/publish', {})).status, 400);
  assert.equal((await request(path + '/publish', { approved: true })).status, 200);
  assert.equal((await request('/api/assignments', { learnerId: 'regular', slackUserId: 'ULEARN' })).status, 409);
  assert.equal((await request('/api/test-assignments', { taskId: taskIds[9], learnerId: 'legacy', slackUserId: 'ULEARN' })).status, 409);
  const assigned = await request(path + '/assign', { approved: true });
  assert.equal(assigned.status, 202);
  const { assignmentId } = await assigned.json();
  assert.equal((await (await request(path + '/assign', { approved: true })).json()).assignmentId, assignmentId);
  await app.jobs.tick();
  const assignment = store.get('assignments', assignmentId, companyId);
  assert.equal(new Set(assignment.items.map(item => item.resourceId)).size, 28);
  assert.equal(assignment.items.filter(item => item.delivery.status === 'sent').length, 28);
  assert.equal(emitted.filter(item => item.message.text.includes('<@ULEARN>')).length, 1);
  const first = assignment.items[0];
  const task = store.get('tasks', first.taskId, companyId);
  assert.deepEqual(task.roles.map(role => [role.role, role.trigger]), [['요청자', 'start'], ['검토자', 'report'], ['수신자', 'accepted']]);
  assert.ok(!emitted[0].message.text.includes(task.rubric[0].label));
  const reportTs = '190.000001';
  const reportText = '중간 보고: 진행 증거를 정리하고 있어요.';
  messages.set(first.resourceId, [{ user: 'ULEARN', ts: reportTs, text: reportText }]);
  await app.runtime.handleEvent(companyId, { id: 'report-1', connectionId: 'slack', resourceId: first.resourceId, actorId: 'ULEARN',
    action: 'message', text: reportText, version: reportTs, messageTs: reportTs, occurredAt: Number(reportTs) * 1000 });
  await app.jobs.tick();
  assert.ok(emitted.some(item => item.message.text.startsWith('[교육용 OJT · 검토자]')));
  const questionTs = '191.000001';
  const questionText = '? 어떻게 인계하나요?';
  messages.set(first.resourceId, [{ user: 'ULEARN', ts: questionTs, text: questionText }]);
  await app.runtime.handleEvent(companyId, { id: 'question-1', connectionId: 'slack', resourceId: first.resourceId,
    actorId: 'ULEARN', action: 'message', text: questionText, version: questionTs, messageTs: questionTs });
  await app.jobs.tick();
  assert.ok(emitted.some(item => item.message.text.startsWith('[교육용 OJT · 사수 안내]')));
  const ts = '200.000001';
  const text = '최종 인계\n목적과 담당자를 확인했습니다.';
  messages.set(first.resourceId, [{ user: 'ULEARN', ts, text }]);
  const event = await app.runtime.handleEvent(companyId, { id: 'handoff-1', connectionId: 'slack', resourceId: first.resourceId, actorId: 'ULEARN',
    action: 'message', text, version: ts, messageTs: ts, occurredAt: Number(ts) * 1000 });
  await app.jobs.tick();
  const reviewed = await request('/api/demo/reviews/' + event.id, {
    judgement: 'accepted', checked: task.rubric.map(rule => rule.id), feedback: '근거와 인계를 확인했어요.',
  });
  assert.equal(reviewed.status, 200, await reviewed.clone().text());
  const overview = await (await request('/api/overview')).json();
  assert.equal(overview.assignments.find(a => a.id === assignmentId).completed, 1);
  assert.equal(overview.summary.ready, 0);
  assert.equal(overview.summary.published, 0);
  assert.equal(overview.summary.assigned, 0);
  assert.ok(emitted.some(item => item.message.text.startsWith('[교육용 OJT · 수신자]')));
  assert.equal(emitted.length, 32);
});
