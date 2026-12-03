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
