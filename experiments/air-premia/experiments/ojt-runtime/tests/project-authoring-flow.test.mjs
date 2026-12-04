import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../src/server.mjs';
import { createAuthoring } from '../src/authoring.mjs';
import { createRuntime } from '../src/runtime.mjs';
import { Store } from '../src/store.mjs';
import { historyStages, practiceGuide, practiceStages } from '../src/practice-plan.mjs';

const companyId = 'synthetic-project';
const password = 'project-flow-test-password';
const instructions = [
  '요청에 적힌 업무 범위와 기한을 확인하세요.',
  '요청 요약과 확인 항목을 작업본에 작성하세요.',
  '작업 범위 및 확인을 요청할 부분을 중간 보고하세요.',
  '피드백을 기준으로 확인 항목을 수정해 다시 보고하세요.',
  '최종 인계에 작업본 위치와 버전을 적어 교육 담당에게 넘기세요.',
];
const reference = source => ({ evidenceId: source.id, resourceId: source.resourceId, version: source.version });

test('original Markdown and a Slack thread must both be collected before a keyless draft is generated', async t => {
  const store = new Store();
  t.after(() => store.close());
  const approved = { read: true, transform: true, ai: true, disclose: true };
  const thread = 'CTRAIN:1500.123456';
  const review = 'https://github.com/example/project/pull/7#issuecomment-1';
  const original = [
    '# OJT-16 검토 요청과 피드백 반영', '## 원래 업무 기록',
    '| 요청 | 교육용 안내의 수정 요청이 접수됐다. | 공개 요청 |',
    '| 초안 | 교육용 안내 초안이 작성됐다. | 공개 초안 |',
    '| 검토 | 검토자가 문장을 나누도록 요청했다. | [검토](' + review + ') |',
    '| 수정·재검토 | 작성자가 피드백을 반영했다. | 수정본 |',
    '| 인계·종료 | 유지보수 담당이 최종안을 받았다. | 종료 기록 |',
    '## 입사자용 실습 지시', ...instructions.map((line, i) => (i + 1) + '. ' + line),
    '### 빈 작업본', '- 검토 요청:', '- 최종본 위치:',
    '### 검토 기준', '- 검토 의견을 반영한 내용을 적는다.',
    '## 복기용 최종본', '최종본에서는 두 문장을 각각 나눴다.',
  ].join('\n');
  const drive = { id: 'drive', companyId, provider: 'google', status: 'active', resourceIds: ['original-file'], approved };
  const slack = { id: 'slack', companyId, provider: 'slack', status: 'active', name: 'Test Slack',
    trainingResourceId: 'CTRAIN', resourceIds: ['CTRAIN'], approved };
  store.put('connections', drive);
  store.put('connections', slack);
  store.put('capabilities', { id: slack.id, companyId, practiceRead: true, post: true, handoff: true, verifiedAt: new Date().toISOString() });
  let slackAvailable = false;
  const queued = [];
  const authoring = createAuthoring({ store, enqueue: type => queued.push(type), ai: { generate() { assert.fail('Must use the original documents without AI'); } },
    connectors: { async collect(connection, resourceId) {
      if (connection.id === drive.id) return [{ resourceId, title: 'completed.md', version: '5', text: original }];
      assert.equal(resourceId, thread);
      if (!slackAvailable) throw new Error('Slack reading temporarily failed');
      return [{ resourceId, title: 'Slack ' + thread, version: '1', text: '검토자가 남긴 의견', metadata: { messages: [
        { blocks: [{ type: 'context', elements: [{ text: '<' + review + '|공개 원문>' }] }] },
      ] } }];
    } },
  });
  const project = await authoring.createProject(companyId, { connectionId: drive.id, resourceId: 'original-file',
    projectWorkflow: true, fromOriginal: true, additionalSource: { connectionId: slack.id, resourceId: thread },
    runtime: { connectionId: slack.id, resourceId: 'CTRAIN' } });
  await authoring.collectProject(companyId, project.id);
  assert.deepEqual(queued, ['authoring.collect']);
  await assert.rejects(authoring.generateProject(companyId, project.id), { code: 'sources_incomplete' });
  slackAvailable = true;
  await authoring.collectProject(companyId, project.id);
  assert.deepEqual(queued, ['authoring.collect', 'authoring.generate']);
  await authoring.generateProject(companyId, project.id);
  const draft = store.list('tasks', companyId).find(row => row.projectId === project.id && row.status === 'draft');
  store.put('tasks', { ...draft, id: 'other-draft', code: 'OJT-15', learnerBrief: '' });
  const reviewState = authoring.validatePublish(companyId, project.id);
  assert.equal(reviewState.ready, false);
  assert.deepEqual(reviewState.taskBlockers[draft.id], []);
  assert.ok(reviewState.taskBlockers['other-draft'].length > 0);
  const { tasks: [task] } = authoring.publish(companyId, project.id, {
    approved: true, taskId: draft.id, expectedReview: reviewState.reviewRevision,
  }, { test: true });
  assert.equal(store.get('tasks', 'other-draft', companyId).status, 'draft');
  assert.notEqual(store.get('projects', project.id, companyId).status, 'published');
  assert.equal(task.code, 'OJT-16');
  assert.equal(task.reviewMode, 'manual');
  assert.equal(task.projectTestPublication, true);
  assert.equal(task.sourceRefs.length, 2);
  assert.equal(task.projectHistory.find(entry => entry.stage === 'feedback').sourceRefs.length, 2);
  assert.doesNotMatch(practiceGuide(task.practiceSteps), /최종본에서는/);
  assert.equal(task.mentorKnowledge.version, String(task.version));
  assert.equal(task.mentorKnowledge.steps.length, 5);
  assert.doesNotMatch(JSON.stringify(task.mentorKnowledge), /최종본에서는|유지보수 담당이 최종안을 받았다/);

  const practiceThread = 'CTRAIN:1600.123456';
  const question = { ts: '1601.123456', user: 'ULEARNER', text: '? 중간 보고는 어디에 남겨요?' };
  const responses = [];
  let configured = false;
  let modelInput;
  const runtime = createRuntime({ store, enqueue: () => {},
    connectors: {
      async assertAudience() { return { teamId: 'TEAM', memberIds: ['ULEARNER', 'UBOT'] }; },
      async read(_connection, resourceId) {
        assert.equal(resourceId, practiceThread);
        return { resourceId, title: '교육 스레드', metadata: { messages: [question] } };
      },
      async post(_connection, resourceId, message) {
        assert.equal(resourceId, practiceThread);
        responses.push(message.text);
      },
    },
    ai: { configured: () => configured, async help(input) {
      modelInput = input;
      const { evidenceId, resourceId, version } = input.evidence.find(source => source.evidenceId.startsWith('rubric:'));
      return { feedback: '교육 스레드에 작업 범위와 확인이 필요한 부분을 남겨 주세요.', sourceRefs: [{ evidenceId, resourceId, version }], held: false };
    } },
  });
  store.put('assignments', { id: 'ojt16-test', companyId, status: 'in_progress', mode: 'integration-test', completed: 0,
    items: [{ code: task.code, taskId: task.id, taskVersion: task.version, status: 'in_progress', connectionId: slack.id,
      resourceId: practiceThread, actorId: question.user, handoff: task.handoff }] });
  const event = await runtime.handleEvent(companyId, { id: 'actual-learner-question', action: 'message',
    resourceId: practiceThread, connectionId: slack.id, actorId: question.user, text: question.text, messageTs: question.ts, version: question.ts });
  const helpRequest = { assignmentId: 'ojt16-test', code: task.code, actorId: question.user, eventId: event.id };
  assert.equal((await runtime.help(companyId, helpRequest)).status, 'scripted');
  assert.match(responses[0], /작업 범위 및 확인을 요청할 부분을 중간 보고하세요/);
  assert.match(responses[0], /OJT-16 발행된 실습 안내·검토 기준 v1/);
  assert.equal(modelInput, undefined);
  configured = true;
  assert.equal((await runtime.help(companyId, helpRequest)).status, 'grounded');
  assert.match(modelInput.evidence.find(source => source.evidenceId.startsWith('rubric:')).text, /작업 범위 및 확인을 요청할 부분을 중간 보고하세요/);
  assert.doesNotMatch(JSON.stringify(modelInput), /최종본에서는|유지보수 담당이 최종안을 받았다/);
  assert.equal(store.get('assignments', 'ojt16-test', companyId).completed, 0);
});

test('project folder supports evidence, scoped gaps, a work location, and an explicitly approved execution publication', async t => {
  const store = new Store();
  const approved = { read: true, transform: true, ai: true, disclose: true };
  const verifiedAt = new Date().toISOString();
  store.put('connections', { id: 'training', companyId, provider: 'slack', status: 'active', name: '#ojt-training',
    trainingResourceId: 'CTRAIN', resourceIds: ['CTRAIN'], slackInstallId: 'synthetic-slack', approved });
  store.put('capabilities', { id: 'training', companyId, connectionId: 'training', practiceRead: true, post: true, handoff: true, verifiedAt });
  store.put('connections', { id: 'work-copy', companyId, provider: 'google', status: 'active', name: 'Google Drive', sourceLabel: '교육용 빈 작업본',
    resourceIds: ['blank-copy'], documentInstallId: 'synthetic-google', approved });
  store.put('capabilities', { id: 'work-copy', companyId, connectionId: 'work-copy', practiceRead: true, verifiedAt });
  store.put('connections', { id: 'archive', companyId, provider: 'google', status: 'active', name: '완료 프로젝트 저장소',
    resourceIds: ['archive-folder'], documentInstallId: 'synthetic-archive', approved });
  const seen = [];
  const messages = [];
  const app = await createApp({ store, env: { COMPANY_ID: companyId, ADMIN_PASSWORD: password },
    connectors: {
      async collect(connection, resourceId) {
        assert.equal(connection.id, 'archive', 'local snapshots must never use the connectors');
        assert.equal(resourceId, 'archive-folder');
        return [{ resourceId: 'archive-request', version: 'source-1', text: '요청·초안의 승인된 합성 문서', metadata: { approvedParent: resourceId } },
          { resourceId: 'archive-result', version: 'source-2', text: '최종 인계의 승인된 합성 문서', metadata: { approvedParent: resourceId } }];
      },
      async assertAudience() { return { teamId: 'synthetic-team' }; },
      async post(_connection, _resource, payload) { messages.push(payload); return { ts: '1.10' }; },
    },
    ai: { async generate({ project, catalog, evidence }) {
      assert.equal(project.projectWorkflow, true);
      assert.ok(catalog.some(task => task.code === 'OJT-01'));
      const refs = evidence.filter(source => source.kind !== 'owner_confirmation').map(reference);
      assert.equal(refs.length, 2);
      assert.ok(evidence.every(source => !source.text.includes('제외할 문자열')));
      seen.push(evidence.map(source => [source.metadata?.path, source.version]));
      return {
        tasks: [{ code: 'OJT-01', sourceRefs: refs, learnerBrief: '신규 요청의 업무 범위를 확인하고 결과를 보고하세요.',
          starter: { template: '목적: ___\n범위: ___\n기한: ___', containsAnswer: false },
          roles: [{ role: 'requester', trigger: 'start', text: '요청을 확인해 주세요.', sourceRefs: refs },
            { role: 'reviewer', trigger: 'report', text: '누락 사항을 확인해 주세요.', sourceRefs: refs },
            { role: 'receiver', trigger: 'accepted', text: '인계 확인을 마쳤어요.', sourceRefs: refs }],
          rubric: [{ id: 'scope', label: '업무 범위 확인', sourceRefs: refs }],
          handoff: { action: 'message', pattern: '최종 인계', receiver: '교육 담당' },
          comparison: { text: '비공개 실제 완료본에만 들어 있는 문장입니다.', sourceRefs: [refs[1]] },
          successor: { text: '비공개 후속 업무로 계획을 확정했습니다.', sourceRefs: [refs[1]] },
          practiceSteps: practiceStages.map((stage, index) => ({ stage, instruction: instructions[index], sourceRefs: refs })),
          projectHistory: historyStages.map(stage => ({ stage, summary: '보관된 기록에서 확인된 ' + stage, sourceRefs: refs })),
        }],
        gaps: evidence.some(source => source.kind === 'owner_confirmation') ? [] : [
          { code: 'OJT-01', fact: '담당 부서', question: '교육 인계 대상 부서를 확인해 주세요.', required: true },
        ],
      };
    } },
  });
  t.after(async () => { await app.close(); store.close(); });
  const { port } = await app.start(0);
  const base = 'http://127.0.0.1:' + port;
  let cookie;
  const request = (path, body) => fetch(base + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { ...(cookie && { Cookie: cookie }), ...(body !== undefined && { Origin: base, 'Content-Type': 'application/json' }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const result = async (path, status, data) => {
    const response = await request(path, data);
    const text = await response.text();
    assert.equal(response.status, status, text);
    return JSON.parse(text);
  };
  const upload = '/api/projects/from-folder';
  assert.equal((await request(upload, {})).status, 401);
  const login = await request('/api/login', { password });
  assert.equal(login.status, 200);
  cookie = login.headers.get('set-cookie').split(';')[0];
  const files = [
    ['완료 사례/01-요청.md', '요청과 초안의 교육용 합성 사례'],
    ['완료 사례/02-인계.txt', '의견 반영본과 최종 인계·후속 업무의 합성 기록'],
    ['완료 사례/.env', '제외할 문자열'],
  ].map(([path, text]) => ({ path, base64: Buffer.from(text).toString('base64') }));
  await result(upload, 400, { files });
  const { project } = await result(upload, 201, { files, approved: true, owner: '교육 담당' });
  assert.equal(project.sourceProvider, 'local-folder');
  assert.equal(project.collection.read, 2);
  assert.equal(project.collection.excluded, 1);
  assert.equal((await result(upload, 201, { files, approved: true })).project.id, project.id);
  const basePath = '/api/projects/' + project.id;
  await app.jobs.tick();
  const before = await result(basePath, 200);
  assert.deepEqual(before.tasks.map(task => task.code), ['OJT-01']);
  assert.equal(before.evidence[0].text, undefined);
  assert.equal(before.evidence[0].metadata.path, files[0].path);
  assert.match(before.evidence[0].version, /^[a-f0-9]{64}$/);
  assert.match(before.tasks[0].practiceSteps[2].destination, /지정 대기/);
  const gap = before.gaps.find(row => row.status === 'open');
  await result(basePath + '/publish', 409, { approved: true });
  await result(basePath + '/training-location', 200, { connectionId: 'training', resourceId: 'CTRAIN',
    workLocation: { connectionId: 'work-copy', resourceId: 'blank-copy' } });
  await result(basePath + '/gaps/' + gap.id, 200, { text: '교육운영팀이 인계받습니다.', confirmedBy: '교육 담당', educationApproved: true });
  await app.jobs.tick();
  await app.jobs.tick();
  store.put('gaps', { id: 'different-task-gap', companyId, projectId: project.id, required: true, status: 'open',
    question: '다른 과제에 필요한 기록을 확인해 주세요.', codes: ['OJT-02'] });
  const ready = await result(basePath, 200);
  assert.equal(ready.validation.ready, true, JSON.stringify(ready.validation.blockers));
  await result(basePath + '/publish', 400, {});
  await result(basePath + '/publish', 400, { approved: true, reviewMode: 'unrecognized' });
  const { tasks } = await result(basePath + '/publish', 200, { approved: true, reviewMode: 'manual' });
  const task = tasks[0];
  assert.equal(task.status, 'published');
  assert.equal(task.reviewMode, 'manual');
  assert.equal(task.mode, undefined);
  assert.equal(task.disclosure.approved, true);
  assert.equal(task.handoff.reportBeforeHandoff, true);
  assert.match(practiceGuide(task.practiceSteps), /Google Drive · 교육용 빈 작업본/);
  assert.match(practiceGuide(task.practiceSteps), /#ojt-training · 배정 카드 스레드/);
  assert.doesNotMatch(practiceGuide(task.practiceSteps), /비공개/);
  assert.equal(task.starter.containsAnswer, false);
  assert.equal(task.projectHistory.length, 5);
  assert.equal(store.get('gaps', 'different-task-gap', companyId).status, 'open');
  assert.equal(app.runtime.readiness(companyId).find(row => row.code === 'OJT-01').ready, true);
  assert.equal(seen[0].length, 2);
  const assignment = store.put('assignments', { id: 'synthetic-assignment', companyId, status: 'in_progress', mode: 'course',
    items: [{ taskId: task.id, taskVersion: task.version, code: task.code, connectionId: 'training', resourceId: 'CTRAIN',
      actorId: 'ULEARNER', status: 'assigned', delivery: { key: 'synthetic-delivery', status: 'pending' }, handoff: task.handoff,
      workResources: task.runtime.workResources, roleDeliveries: {} }] });
  const sent = await app.runtime.dispatch(companyId, assignment.id);
  assert.equal(sent.items[0].delivery.status, 'sent', sent.items[0].delivery.error);
  assert.match(messages[0].text, /Google Drive · 교육용 빈 작업본/);
  for (const instruction of instructions) assert.ok(messages[0].text.includes(instruction));
  assert.doesNotMatch(messages[0].text, /비공개 실제 완료본|보관된 기록에서 확인된/);

  const { project: linked } = await result('/api/projects', 201, {
    projectWorkflow: true, connectionId: 'archive', location: 'archive-folder', runtime: { connectionId: 'training', resourceId: 'CTRAIN' },
    autoAssign: { approved: true, learnerId: 'synthetic-learner', slackUserId: 'ULEARNER' },
  });
  await app.jobs.tick();
  await app.jobs.tick();
  const fromApp = await result('/api/projects/' + linked.id, 200);
  assert.equal(fromApp.project.sourceProvider, 'google');
  assert.deepEqual(fromApp.evidence.map(row => row.version), ['source-1', 'source-2']);
  assert.deepEqual(fromApp.tasks.map(row => row.code), ['OJT-01']);
  assert.equal(store.get('coursePlans', linked.id, companyId), null);
  await result('/api/projects/' + linked.id + '/training-location', 409, {
    connectionId: 'training', resourceId: 'CTRAIN', workLocation: { connectionId: 'archive', resourceId: 'archive-folder' },
  });
});
