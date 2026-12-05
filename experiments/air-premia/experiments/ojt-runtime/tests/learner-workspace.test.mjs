import assert from 'node:assert/strict';
import test from 'node:test';
import { createEducationQuiz } from '../src/education-quiz.mjs';
import { createApp } from '../src/server.mjs';
import { Store } from '../src/store.mjs';

test('an authenticated learner sees only their task and can resume a private mentor conversation', async t => {
  const companyId = 'learner-test-company';
  const own = '00000000-0000-4000-8000-000000000011';
  const other = '00000000-0000-4000-8000-000000000012';
  const store = new Store();
  const projectId = 'education-project';
  const resourceId = 'synthetic-source';
  const sourceRef = { evidenceId: 'education-evidence', resourceId, version: '1' };
  const permission = { read: true, transform: true, disclose: true, ai: true };
  store.put('connections', { id: 'slack', companyId, provider: 'slack', status: 'active', resourceIds: ['CTEST'], approved: permission });
  const reader = { id: 'synthetic-reader', companyId, provider: 'manual', status: 'active', resourceIds: [resourceId], approved: permission };
  store.put('connections', reader);
  store.put('evidence', { id: sourceRef.evidenceId, companyId, projectId, connectionId: reader.id, resourceId, version: sourceRef.version });
  const project = { id: projectId, companyId, status: 'draft', selectedEvidenceIds: [sourceRef.evidenceId],
    design: { components: ['quiz', 'procedure'], units: ['보고 순서'] },
    unitsContent: { 0: { title: '보고 순서', sections: [
      { component: 'quiz', text: '공유 위치를 확인하세요.', sourceRefs: [sourceRef] },
      { component: 'procedure', text: 'WITHDRAWABLE_EDUCATION', sourceRefs: [sourceRef] },
    ] } } };
  store.put('projects', project);
  await createEducationQuiz({ store }).saveBank(companyId, projectId, 0, {
    questions: [{ prompt: '최종본을 어디에 공유하나요?', options: ['교육용 스레드', '전체 채널'], correctIndex: 0 }],
  });
  store.put('projects', { ...project, status: 'published' });
  const task = { id: 'published-task', companyId, projectId, code: 'OJT-16', version: 2, status: 'published', title: '피드백 반영',
    learnerBrief: '초안 위치와 검토가 필요한 내용을 함께 공유해 주세요.',
    starter: { template: '작업본 위치:' }, rubric: [{ id: 'report', label: '검토 요청 사항을 정리했는가' }],
    practiceSteps: [{ stage: 'report', instruction: '작업본 링크를 남겨 주세요.', destination: '교육용 Slack 스레드' }],
    comparison: { text: 'DO_NOT_DISCLOSE_ANSWER' }, successor: { text: 'DO_NOT_DISCLOSE_SUCCESSOR' } };
  store.put('tasks', task);
  for (const [id, slackUserId] of [[own, 'ULEARNER'], [other, 'UOTHER']]) {
    store.put('assignments', { id, companyId, slackUserId, status: 'in_progress', items: [{
      code: task.code, title: task.title, taskId: task.id, taskVersion: 2, actorId: slackUserId, connectionId: 'slack', resourceId: 'CTEST:1.000002',
      status: 'in_progress', handoff: { action: 'message', pattern: '최종 인계' }, delivery: { status: 'sent' },
    }] });
  }
  let role = 'learner';
  let useModel = false;
  const modelRequests = [];
  let onModelAnswer;
  const user = () => ({ id: 'synthetic-user', app_metadata: { ojt_role: role, ojt_company_id: companyId, ojt_slack_user_id: 'ULEARNER' } });
  const app = await createApp({ store, env: { COMPANY_ID: companyId, OJT_SUPABASE_URL: 'https://education.example.invalid', OJT_SUPABASE_PUBLISHABLE_KEY: 'synthetic-key' },
    connectors: {
      assertAudience: async () => ({ teamId: 'TEST' }),
      read: async () => ({ metadata: { messages: [] } }),
    },
    ai: { configured: () => useModel, async help(input) {
      modelRequests.push(input);
      onModelAnswer?.();
      return { feedback: input.evidence.some(row => row.text.includes('WITHDRAWABLE_EDUCATION')) ? 'WITHDRAWABLE_MENTOR_ANSWER' : '승인된 실습 안내를 확인해 주세요.',
        sourceRefs: [input.evidence.at(-1)], held: false };
    } }, supabaseFetch: async (input, options) => {
      const path = new URL(input).pathname;
      if (path.endsWith('/otp')) return Response.json({});
      if (path.endsWith('/verify')) return Response.json({ user: user(), access_token: 'synthetic-access', expires_in: 3600 });
      if (path.endsWith('/user')) {
        assert.equal(options.headers.Authorization, 'Bearer synthetic-access');
        return Response.json(user());
      }
      throw new Error(path);
    },
  });
  t.after(async () => { await app.close(); store.close(); });
  const { port } = await app.start(0);
  const base = 'http://127.0.0.1:' + port;
  let cookie;
  const call = (path, body) => fetch(base + '/api/learner/' + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { ...(cookie && { Cookie: cookie }), ...(body !== undefined && { Origin: base, 'Content-Type': 'application/json' }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  assert.equal((await call('assignments')).status, 401);
  assert.equal((await call('login/code', { email: 'learner@example.invalid' })).status, 202);
  const login = await call('login', { email: 'learner@example.invalid', code: '123456' });
  assert.equal(login.status, 200);
  cookie = login.headers.get('set-cookie').split(';')[0];
  const { authenticated } = await (await call('session')).json();
  assert.equal(authenticated, true);
  assert.deepEqual((await (await call('assignments')).json()).map(row => row.id), [own]);
  assert.equal((await call('assignments/' + other + '/OJT-16')).status, 404);
  const path = 'assignments/' + own + '/OJT-16';
  const answer = await (await call(path + '/mentor', { question: '중간 보고는 어디에 남겨요?' })).json();
  assert.match(answer.answer, /교육용 Slack 스레드/);
  const detail = await (await call(path)).json();
  assert.equal(detail.turns[0].question, '중간 보고는 어디에 남겨요?');
  assert.doesNotMatch(JSON.stringify(detail), /DO_NOT_DISCLOSE|correctIndex/);
  const [quiz] = detail.quizzes;
  const [question] = quiz.questions;
  assert.deepEqual(question.options, ['교육용 스레드', '전체 채널']);
  assert.equal((await call('assignments/' + other + '/OJT-16/quiz', { unitIndex: quiz.unitIndex, answers: { [question.id]: 0 } })).status, 404);
  assert.equal((await call(path + '/quiz', { unitIndex: quiz.unitIndex, answers: {} })).status, 400);
  const attempt = { correct: 1, total: 1, passed: true };
  assert.deepEqual(await (await call(path + '/quiz', { unitIndex: quiz.unitIndex, answers: { [question.id]: 0 } })).json(), attempt);
  assert.deepEqual((await (await call(path)).json()).quizzes[0].lastAttempt, attempt);
  useModel = true;
  const grounded = await (await call(path + '/mentor', { question: '교육 내용에서 보고 순서를 알려 주세요.' })).json();
  assert.equal(grounded.grounded, true);
  assert.match(grounded.answer, /WITHDRAWABLE_MENTOR_ANSWER/);
  onModelAnswer = () => store.put('connections', { ...reader, approved: { ...permission, disclose: false } });
  const afterWithdrawal = await (await call(path + '/mentor', { question: '지금 단계는 무엇인가요?' })).json();
  assert.equal(afterWithdrawal.grounded, false);
  assert.doesNotMatch(afterWithdrawal.answer, /WITHDRAWABLE_MENTOR_ANSWER/);
  onModelAnswer = undefined;
  const restored = await (await call(path)).json();
  assert.doesNotMatch(JSON.stringify(restored.turns), /WITHDRAWABLE_MENTOR_ANSWER|courseVersion/);
  assert.match(restored.turns[1].answer, /현재 승인된 범위/);
  await call(path + '/mentor', { question: '다음에 무엇을 하나요?' });
  assert.equal(modelRequests.length, 3);
  assert.doesNotMatch(JSON.stringify(modelRequests.at(-1)), /WITHDRAWABLE/);
  const slack = store.get('connections', 'slack', companyId);
  store.put('connections', { ...slack, approved: { ...permission, read: false } });
  const masked = await (await call(path)).json();
  assert.match(masked.turns.at(-1).answer, /현재 승인된 범위/);
  assert.equal((await (await call(path + '/mentor', { question: '추가로 확인할 일은 무엇인가요?' })).json()).grounded, false);
  assert.equal(modelRequests.length, 3);
  store.put('connections', slack);
  store.put('connections', { ...reader, approved: { ...permission, disclose: false } });
  assert.deepEqual((await (await call(path)).json()).quizzes, []);
  assert.equal((await call(path + '/quiz', { unitIndex: quiz.unitIndex, answers: { [question.id]: 0 } })).status, 404);
  const reviewHistory = base + '/api/assignments/' + own + '/review-history';
  assert.equal((await fetch(reviewHistory, { headers: { Cookie: cookie } })).status, 401);
  role = 'company_admin';
  assert.equal((await call(path)).status, 401);
  for (const [id, assignmentId] of [['review-a', own], ['review-b', own], ['review-c', other]]) {
    store.put('assessments', { id, companyId, assignmentId, code: task.code, taskId: task.id,
      result: { judgement: 'needs_revision', checks: [], feedback: 'private-feedback' } });
  }
  const admin = await fetch(base + '/api/login', { method: 'POST', headers: { Origin: base, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@example.invalid', code: '123456' }) });
  assert.equal(admin.status, 200);
  const recap = await fetch(reviewHistory, { headers: { Cookie: admin.headers.get('set-cookie').split(';')[0] } });
  assert.equal(recap.status, 200);
  const results = await recap.json();
  assert.equal(results.history.length, 2);
  assert.deepEqual(results.repeated, [{ code: task.code, label: task.rubric[0].label, count: 2 }]);
  assert.doesNotMatch(JSON.stringify(results), /private-feedback/);
});
