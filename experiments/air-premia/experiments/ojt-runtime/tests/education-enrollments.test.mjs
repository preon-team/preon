import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../src/server.mjs';
import { createEducationQuiz } from '../src/education-quiz.mjs';
import { Store } from '../src/store.mjs';

test('an administrator assigns a course without a work app and a verified learner completes it privately', async t => {
  const store = new Store();
  const companyId = 'synthetic-curriculum';
  const email = 'learner@example.invalid';
  const other = 'other@example.invalid';
  const admin = 'admin@example.invalid';
  const approved = { read: true, transform: true, disclose: true, ai: true };
  const ref = { evidenceId: 'source', resourceId: 'lesson-file', version: 'v1' };
  const reader = { id: 'uploaded', companyId, provider: 'local-folder', status: 'active', resourceIds: [ref.resourceId], approved };
  store.put('connections', reader);
  store.put('evidence', { id: ref.evidenceId, companyId, projectId: 'course', connectionId: reader.id,
    resourceId: ref.resourceId, version: ref.version, text: '교육 채널에서 중간 보고합니다.' });
  const project = { id: 'course', companyId, status: 'collected', reviewSources: true, projectWorkflow: true, connectionId: reader.id,
    resourceId: ref.resourceId, selectedEvidenceIds: [ref.evidenceId], title: '보고 원칙 과정',
    design: { topic: '보고 원칙', goal: '교육 채널에서 보고할 수 있어요.', components: ['concepts', 'quiz'], units: ['보고 위치'] },
    unitsContent: { 0: { title: '보고 위치', sections: [
      { component: 'concepts', text: '교육 채널에서 중간 보고합니다.', sourceRefs: [ref] },
      { component: 'quiz', text: '보고할 위치를 확인합니다.', sourceRefs: [ref] },
    ] } } };
  store.put('projects', project);
  await createEducationQuiz({ store }).saveBank(companyId, project.id, 0, { questions: [
    { prompt: '어디에서 보고하나요?', options: ['교육 채널', '공용 채널'], correctIndex: 0 },
  ] });
  const user = address => ({ id: 'subject-for-' + address, email: address, email_confirmed_at: '2026-01-01T00:00:00Z',
    app_metadata: { ojt_role: address === admin ? 'company_admin' : 'learner', ojt_company_id: companyId } });
  const app = await createApp({ store, env: { COMPANY_ID: companyId, OJT_SUPABASE_URL: 'https://education.example.invalid', OJT_SUPABASE_PUBLISHABLE_KEY: 'synthetic-key' },
    supabaseFetch: async (url, options) => {
      if (url.endsWith('/verify')) {
        const { email: address } = JSON.parse(options.body);
        return Response.json({ user: user(address), access_token: address, expires_in: 3600 });
      }
      if (url.endsWith('/user')) return Response.json(user(options.headers.Authorization.slice(7)));
      throw new Error(url);
    },
  });
  t.after(async () => { await app.close(); store.close(); });
  const { port } = await app.start(0);
  const base = 'http://127.0.0.1:' + port;
  const request = (path, cookie, fields) => fetch(base + path, {
    method: fields === undefined ? 'GET' : 'POST',
    headers: { ...(cookie && { Cookie: cookie }), ...(fields !== undefined && { Origin: base, 'Content-Type': 'application/json' }) },
    body: fields === undefined ? undefined : JSON.stringify(fields),
  });
  const login = async (address, learner) => {
    const response = await request(learner ? '/api/learner/login' : '/api/login', null, { email: address, code: '123456' });
    assert.equal(response.status, 200);
    return response.headers.get('set-cookie').split(';')[0];
  };
  const adminSession = await login(admin, false);
  const enrollmentPath = '/api/projects/course/enrollments';
  assert.equal((await request(enrollmentPath, adminSession, { email })).status, 409);
  const publication = await request('/api/projects/course/publish', adminSession, { approved: true });
  assert.equal(publication.status, 200, await publication.text());
  const added = await request(enrollmentPath, adminSession, { email: email.toUpperCase() });
  assert.equal(added.status, 201);
  const { id } = await added.json();
  assert.deepEqual(await (await request(enrollmentPath, adminSession, { email })).json(), { id });
  const learnerSession = await login(email, true);
  const otherSession = await login(other, true);
  const courses = '/api/learner/courses';
  const detail = courses + '/' + id;
  assert.deepEqual(await (await request(courses, otherSession)).json(), []);
  assert.equal((await request(detail, otherSession)).status, 404);
  assert.deepEqual(await (await request(courses, learnerSession)).json(), [{ id, title: '보고 원칙', completed: 0, total: 1 }]);
  const lesson = await (await request(detail, learnerSession)).json();
  assert.match(lesson.units[0].sections[0].text, /중간 보고/);
  assert.doesNotMatch(JSON.stringify(lesson), /correctIndex|@example|sourceRefs/);
  const [question] = lesson.units[0].quiz.questions;
  const complete = { unitIndex: 0 };
  assert.equal((await request(detail + '/complete', learnerSession, complete)).status, 409);
  assert.deepEqual(await (await request(detail + '/quiz', learnerSession, { ...complete, answers: { [question.id]: 0 } })).json(),
    { correct: 1, total: 1, passed: true });
  assert.deepEqual(await (await request(detail + '/complete', learnerSession, complete)).json(), { completed: true });
  assert.equal((await (await request(courses, learnerSession)).json())[0].completed, 1);
  assert.equal((await (await request(enrollmentPath, adminSession)).json())[0].completed, 1);
  store.put('connections', { ...reader, approved: { ...approved, disclose: false } });
  const locked = await (await request(detail, learnerSession)).json();
  assert.equal(locked.units[0].available, false);
  assert.deepEqual(locked.units[0].sections, []);
  assert.equal(locked.units[0].quiz, undefined);
  assert.equal((await request(enrollmentPath + '/' + id + '/revoke', adminSession, {})).status, 200);
  assert.equal((await request(detail, learnerSession)).status, 404);
});
