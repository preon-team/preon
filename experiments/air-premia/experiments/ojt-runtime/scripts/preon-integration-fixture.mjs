import { randomBytes } from 'node:crypto';
import { createApp } from '../src/server.mjs';
import { Store } from '../src/store.mjs';
import { createEducationQuiz } from '../src/education-quiz.mjs';
import { airPremiaBrief, airPremiaLearnerWorkflow, airPremiaPracticeSteps } from '../public/air-premia-profile.js';

export const previewPublicUrl = 'https://preon-ojt-demo.invalid';
export const syntheticNotionCode = 'preon-demo-notion';
const notionPage = '00000000-0000-4000-8000-000000000016';
const notionResource = notionPage.replaceAll('-', '');
const notionTitle = '합성 교육 프로젝트 인계 기록';

export async function startIntegratedOjtPreview() {
  const companyId = 'preon-v4-integration-demo';
  const employeeEmail = 'learner@example.invalid';
  const adminEmail = 'admin@example.invalid';
  const training = 'CPREONOJT';
  const thread = training + ':120.000001';
  const actor = 'ULEARNER';
  const message = { user: actor, ts: '121.000001', text: '최종 인계: 요청 범위를 확인하고 교육 담당에게 최신 버전을 넘겼습니다.' };
  const store = new Store();
  const contacts = new Map([
    ['synthetic-employee', { id: 'example-learner', email: employeeEmail, app_metadata: {
      ojt_role: 'learner', ojt_company_id: companyId, ojt_slack_user_id: actor,
    } }],
    ['synthetic-admin', { id: 'example-admin', email: adminEmail, app_metadata: {
      ojt_role: 'company_admin', ojt_company_id: companyId,
    } }],
  ]);
  const app = await createApp({
    store,
    env: { COMPANY_ID: companyId, HOST: '127.0.0.1', PUBLIC_URL: previewPublicUrl, OJT_PREON_EMBEDDED: 'true', OJT_AIR_PREMIA: 'true',
      NOTION_CLIENT_ID: 'synthetic-preview', NOTION_CLIENT_SECRET: 'synthetic-preview',
      OAUTH_TOKEN_ENCRYPTION_KEY: randomBytes(32).toString('hex'), OJT_SUPABASE_URL: 'https://auth.example.invalid',
      OJT_SUPABASE_PUBLISHABLE_KEY: 'synthetic-preview' },
    documentFetch: async (url, request) => {
      if (url === 'https://api.notion.com/v1/oauth/token' && JSON.parse(request.body).code === syntheticNotionCode) {
        return Response.json({ access_token: 'synthetic-notion-session' });
      }
      if (url === 'https://api.notion.com/v1/search' && request.headers.Authorization === 'Bearer synthetic-notion-session') {
        return Response.json({ results: [{ object: 'page', id: notionPage,
          properties: { title: { type: 'title', title: [{ plain_text: notionTitle }] } } }] });
      }
      return Response.json({}, { status: 404 });
    },
    ai: { configured: () => false },
    supabaseFetch: async (url, request) => {
      if (url.endsWith('/otp')) return Response.json({});
      if (url.endsWith('/verify')) {
        const { email, token } = JSON.parse(request.body);
        const account = [...contacts].find(([, user]) => user.email === email);
        if (token !== '123456' || !account) return Response.json({}, { status: 400 });
        return Response.json({ access_token: account[0], expires_in: 3600,
          user: { ...account[1], email_confirmed_at: '2026-01-01T00:00:00Z' } });
      }
      if (url.endsWith('/user')) {
        const user = contacts.get(request.headers.Authorization?.replace(/^Bearer /, ''));
        if (user) return Response.json({ ...user, email_confirmed_at: '2026-01-01T00:00:00Z' });
      }
      return Response.json({}, { status: 404 });
    },
    connectors: {
      async probe(connection) {
        return { sourceRead: connection.provider === 'notion' && connection.resourceIds.includes(notionResource), errors: [] };
      },
      async collect(connection, resourceId) {
        if (connection.provider !== 'notion' || resourceId !== notionResource) throw new Error('합성 Notion 페이지를 선택해 주세요.');
        return [{ resourceId, title: notionTitle, version: 'v1', text: '초안을 읽고 수정 이유를 정리한 후, 최신 작업본을 교육 담당자에게 인계해 주세요.' }];
      },
      async assertAudience() { return { teamId: 'TPREON', memberIds: [actor, 'UBOT'], botUserId: 'UBOT' }; },
      async read(connection, resourceId) {
        if (connection.id !== 'training' || ![training, thread].includes(resourceId)) throw new Error('합성 실습 위치를 선택해 주세요.');
        return { resourceId, title: '합성 교육 스레드', version: message.ts, metadata: { messages: [message] } };
      },
      async post() { return { ts: '122.000001' }; },
    },
  });
  try {
    store.put('connections', { id: 'training', companyId, provider: 'slack', slackInstallId: 'synthetic-slack',
      slackTeamId: 'TPREON', status: 'active', name: '합성 Slack 교육 공간', trainingResourceId: training, resourceIds: [training],
      approved: { read: true, disclose: true, ai: false, transform: true } });
    const project = app.authoring.createFolderProject(companyId, { reviewSources: true }, {
      title: '공통 OJT 교육 예시', fingerprint: 'preon-v4-integration-fixture', errors: [], excluded: 0,
      documents: [{ path: '실습 인계 안내.md', version: 'v1', text: '수정 이유와 작업본 위치를 지정된 교육 스레드에 남겨요.' }],
    });
    const [evidence] = store.list('evidence', companyId);
    const sourceRefs = [{ evidenceId: evidence.id, resourceId: evidence.resourceId, version: evidence.version }];
    app.authoring.saveDesign(companyId, project.id, { topic: '피드백 반영과 인계', goal: '후속 담당자가 최신 작업본을 찾을 수 있게 합니다.',
      assessment: '이해도 확인', duration: '5분', units: ['인계 방법'], components: ['procedure', 'quiz'], evidenceIds: [evidence.id] });
    await app.authoring.generateUnit(companyId, project.id, 0, { sections: [
      { component: 'procedure', text: evidence.text, sourceRefs },
      { component: 'quiz', text: '인계할 때 전달할 내용을 확인해요.', sourceRefs },
    ] });
    await createEducationQuiz({ store }).saveBank(companyId, project.id, 0, { questions: [
      { prompt: '최종 인계에 넣을 내용은 무엇인가요?', options: ['수정 이유와 작업본 위치', '업무와 관계없는 개인 메모'], correctIndex: 0 },
    ] });
    app.authoring.publish(companyId, project.id, { approved: true });
    const task = { id: 'preview-ojt-01', companyId, projectId: project.id, code: 'OJT-01', title: '업무 요청 확인과 인계',
      version: 1, status: 'published', reviewMode: 'manual', learnerBrief: '요청 범위를 확인하고 최신 작업본을 교육 담당에게 인계해 주세요.',
      practiceSteps: [{ stage: 'report', instruction: '변경 내용과 검토할 부분을 알려 주세요.', destination: '교육 스레드' }],
      rubric: [{ id: 'handoff', label: '수정 내용과 최종 작업본을 넘겼는가' }], starter: { template: '수정 내용 / 작업본 위치' } };
    store.put('tasks', task);
    const assignmentId = '00000000-0000-4000-8000-000000000001';
    const eventId = 'a'.repeat(64);
    const common = { companyId, connectionId: 'training', resourceId: thread, actorId: actor, code: task.code };
    store.put('assignments', { id: assignmentId, companyId, mode: 'course', learnerId: '합성 입사자', slackUserId: actor,
      status: 'in_progress', completed: 0, items: [{ ...common, taskId: task.id, taskVersion: task.version,
        status: 'manual_pending', title: task.title, currentEventId: eventId, revisionSeq: 1,
        handoff: { pattern: '최종 인계', action: 'message', receiver: '교육 담당' }, delivery: { status: 'sent' } }] });
    store.put('events', { ...common, id: eventId, assignmentId, status: 'manual_pending', action: 'message',
      manualReviewText: message.text, version: message.ts, messageTs: message.ts, revisionSeq: 1 });
    const reviewTask = { id: 'preview-ojt-16', companyId, code: 'OJT-16', title: airPremiaBrief.title, version: 1,
      status: 'published', mode: 'demo', reviewMode: 'manual', learnerBrief: airPremiaBrief.description, workflow: airPremiaLearnerWorkflow,
      practiceSteps: airPremiaPracticeSteps(true), starter: { template: '개선안 / 근거 수치 / 수정 내역 / 다음 조치', containsAnswer: false },
      rubric: [{ id: 'evidence', label: '개선안에 근거 수치와 해석의 한계가 있는지 확인' },
        { id: 'revision', label: '중간 보고 후 수정 사항과 다음 담당을 인계했는지 확인' }] };
    store.put('tasks', reviewTask);
    store.put('assignments', { id: '00000000-0000-4000-8000-000000000016', companyId, mode: 'integration-test',
      airPremiaPilot: true, learnerId: '교육용 입사자', slackUserId: actor, status: 'in_progress', completed: 0,
      items: [{ ...common, resourceId: training + ':130.000016', code: reviewTask.code, title: reviewTask.title,
        taskId: reviewTask.id, taskVersion: reviewTask.version, status: 'in_progress', revisionSeq: 0,
        handoff: { pattern: '최종 인계', signal: '최종 인계 교육 담당자', action: 'message', receiver: airPremiaBrief.recipient },
        delivery: { status: 'sent' } }] });
    const { port } = await app.start(0);
    const origin = 'http://127.0.0.1:' + port;
    return {
      origin,
      async openSession(role, cookie, previewOrigin) {
        const learner = role === 'learner';
        const prefix = previewOrigin + '/ojt-runtime/api' + (learner ? '/learner' : '');
        if (cookie) {
          const session = await fetch(prefix + '/session', { headers: { Cookie: cookie } });
          if (session.ok && (await session.json()).authenticated) return [];
        }
        const login = await fetch(prefix + '/login', {
          method: 'POST',
          headers: { Origin: previewOrigin, 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: learner ? employeeEmail : adminEmail, code: '123456' }),
        });
        if (!login.ok) throw new Error('Could not start the synthetic OJT session.');
        return login.headers.getSetCookie();
      },
      async close() { await app.close(); store.close(); },
    };
  } catch (error) {
    await app.close().catch(() => {});
    store.close();
    throw error;
  }
}
