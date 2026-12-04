import { createHash, randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { isResourceAllowed } from './connectors.mjs';
import { executionLocation, executionThread } from './execution-location.mjs';
import { microsoftHandoffActor, microsoftHandoffProviders } from './microsoft-native-handoff.mjs';
import { practiceGuide } from './practice-plan.mjs';
import { mentorEvidence, practiceHint } from './mentor-knowledge.mjs';
import { supportsWorkProgress, workProgressActor, workProgressProviderAllowed } from './work-progress.mjs';
import { airPremiaReference } from './air-premia-google.mjs';
import { airPremiaLearnerWorkflow } from '../public/air-premia-profile.js';

const CODES = Array.from({ length: 28 }, (_, i) => `OJT-${String(i + 1).padStart(2, '0')}`);
const END = new Set(['accepted', 'exception_closed']);
const workBinding = item => item?.workProgress || item?.microsoftHandoff;
const eventBinding = event => event?.workProgressBindingId || event?.microsoftBindingId;
export function trainingSchedule(input) {
  if (!input || typeof input !== 'object') return null;
  const schedule = {};
  for (const field of ['startsAt', 'reportAt', 'dueAt']) {
    const value = input[field];
    if (!value) continue;
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{3})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(value) || !Number.isFinite(Date.parse(value))) {
      throw fail('시작일·중간 보고·마감 시간을 확인해 주세요.', 'SCHEDULE');
    }
    schedule[field] = new Date(value).toISOString();
  }
  const ordered = ['startsAt', 'reportAt', 'dueAt'].map(field => schedule[field]).filter(Boolean);
  if (ordered.some((value, i) => i > 0 && value < ordered[i - 1])) throw fail('시작 → 중간 보고 → 마감 순서로 시간을 지정해 주세요.', 'SCHEDULE');
  const conditions = typeof input.conditions === 'string' ? input.conditions.trim() : '';
  if (conditions.length > 1000) throw fail('실습 조건은 1,000자 이내로 적어 주세요.', 'SCHEDULE');
  if (conditions) schedule.conditions = conditions;
  return Object.keys(schedule).length ? schedule : null;
}
const scheduleTime = value => value ? new Intl.DateTimeFormat('ko-KR', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Seoul',
}).format(new Date(value)) : '';
function scheduleText(schedule) {
  if (!schedule) return '';
  return [['시작', schedule.startsAt], ['중간 보고', schedule.reportAt], ['마감', schedule.dueAt]]
    .filter(([, value]) => value).map(([label, value]) => label + ' ' + scheduleTime(value))
    .concat(schedule.conditions ? ['실습 조건 ' + schedule.conditions] : []).join(' · ');
}
const fail = (message, code = 'RUNTIME_HOLD') => Object.assign(new Error(message), { code, status: 409 });
const digest = value => createHash('sha256').update(String(value)).digest('hex');
const uuidFor = value => { const h = digest(value); return `${h.slice(0,8)}-${h.slice(8,12)}-4${h.slice(13,16)}-8${h.slice(17,20)}-${h.slice(20,32)}`; };
const now = () => new Date().toISOString();
const exceptionRule = task => task.exceptionRule?.sourceRefs?.length && typeof task.exceptionRule.text === 'string' ? task.exceptionRule.text.trim() : '';
const publicTask = task => ({ code: task.code, title: task.title, learnerBrief: task.learnerBrief, starter: task.starter, rubric: task.rubric.map(r => ({ id: r.id, label: r.label })), exceptionRule: exceptionRule(task) });
const reportPattern = item => String(item.reportPattern || '').trim() || '중간 보고';
const isLearnerMessage = (message, actorId) => message.user === actorId && !message.bot_id && !message.subtype;
function linksNeedWorkResource(connection, item, message, thread) {
  if (message.files?.length) return true;
  const links = String(message.text || '').match(/https?:\/\/[^\s<>|]+/g) || [];
  const { channel, thread: parent } = executionLocation(connection.provider, item.resourceId);
  return links.some(link => {
    if (connection.provider !== 'slack' || !parent) return true;
    const url = URL.parse(link);
    if (!url || url.protocol !== 'https:' || url.username || url.password || url.port || !/(^|\.)slack\.com$/.test(url.hostname)) return true;
    const [, linkChannel, seconds, fraction] = /^\/archives\/([CGD][A-Z0-9]+)\/p(\d+)(\d{6})$/.exec(url.pathname) || [];
    const linkedTs = seconds && seconds + '.' + fraction;
    return linkChannel !== channel || (url.searchParams.has('thread_ts') && url.searchParams.get('thread_ts') !== parent) ||
      !thread.some(reply => reply.ts === linkedTs && isLearnerMessage(reply, item.actorId) &&
        Number(reply.ts) < Number(message.ts) && Number(reply.edited?.ts || reply.ts) <= Number(message.ts));
  });
}
const escapeSlack = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const sourceRef = evidence => ({ evidenceId: evidence.evidenceId || evidence.id, resourceId: evidence.resourceId, version: evidence.version });
const citationKey = ref => JSON.stringify([ref.evidenceId, ref.resourceId, ref.version]);
const roleLabel = (task, role) => `[교육용 ${task.reviewMode === 'manual' ? 'OJT' : 'AI'} · ${role}]`;
const confirmedRejection = error => /^(HTTP_4\d\d|TEAMS_HTTP_4(?!08)\d\d|SLACK_API|PERMISSION|CREDENTIALS)$/.test(error.code || '');
function exceptionRecord(text) {
  const fields = ['보류 사유', '다음 담당', '재확인 시점'].map(label => {
    const matches = String(text).matchAll(new RegExp('^\\s*' + label + '[ \\t]*[:：][ \\t]*(.+)$', 'gm'));
    const values = [...matches].map(match => match[1].trim());
    return values.length === 1 && /[\p{L}\p{N}]/u.test(values[0]) ? values[0] : '';
  });
  if (fields.some(value => !value || value.length > 500)) return null;
  return { reason: fields[0], nextOwner: fields[1], verifyAt: fields[2] };
}
function isReport(item, text) {
  const message = String(text || '').trimStart();
  const prefix = reportPattern(item);
  if (!message.startsWith(prefix)) return false;
  const body = message.slice(prefix.length);
  return /^[\s:：–—-]/.test(body) && Boolean(body.replace(/^[\s:：–—-]+/, '').trim());
}

export function createRuntime({ store, connectors, ai, quizzes, enqueue, verifyPublication, readMicrosoftHandoff, readWorkProgress, readTrainingWork, prepareLessonWorkspace, learnerOrigin, learnerPath = '/learner',
  featureEnabled = () => true, localSlackTest = () => false, demoCardDelayMs = 1100 }) {
  function get(collection, id, companyId) { const obj = store.get(collection, id, companyId); if (!obj) throw fail('대상을 찾을 수 없습니다.', 'NOT_FOUND'); return obj; }
  function conn(companyId, id, resourceId, purpose = 'read') {
    const value = get('connections', id, companyId);
    if (value.status === 'revoked' || value.status === 'disabled' || !value.approved?.[purpose] || !isResourceAllowed(value, resourceId)) throw fail('승인된 업무 앱과 읽기·공개 범위를 확인해 주세요.', 'PERMISSION');
    return value;
  }
  function capability(companyId, connectionId, resourceId) {
    const connection = store.get('connections', connectionId, companyId);
    const location = executionLocation(connection?.provider, resourceId);
    const cap = store.list('capabilities', companyId).find(c => c.connectionId === connectionId);
    const scoped = Array.isArray(cap?.resources) && cap.resources.length
      ? cap.resources.find(r => r.resourceId === resourceId || (location.thread && r.resourceId === location.channel))
      : cap;
    return scoped;
  }
  function saveAssignment(assignment) {
    assignment.completed = assignment.items.filter(i => END.has(i.status)).length;
    const required = assignment.mode === 'single-task' || (assignment.mode === 'integration-test' && !assignment.demoCourseId) ? 1 : CODES.length;
    assignment.status = assignment.completed === required && assignment.items.length === required ? 'completed' : 'in_progress';
    assignment.updatedAt = now(); return store.put('assignments', assignment);
  }
  function loadTask(companyId, item) {
    const task = get('tasks', item.taskId, companyId);
    if (task.authoringPublication && !verifyPublication?.(task.authoringPublication)) throw fail('제작기에서 이 발행본을 더 이상 사용할 수 없어요.', 'TASK_REVOKED');
    if (task.status !== 'published' || task.version !== item.taskVersion) throw fail('발행 버전이 중지되었거나 변경되어 검토를 보류했습니다.', 'TASK_REVOKED');
    const refs=[...(task.sourceRefs||[]),...(task.roles||[]).flatMap(r=>r.sourceRefs||[]),...(task.rubric||[]).flatMap(r=>r.sourceRefs||[]),...(task.comparison?.sourceRefs||[]),...(task.successor?.sourceRefs||[]),...(task.exceptionRule?.sourceRefs||[]),...(task.practiceSteps||[]).flatMap(step=>step.sourceRefs||[]),...(task.projectHistory||[]).flatMap(entry=>entry.sourceRefs||[])];
    for (const ref of refs) {
      const evidence = get('evidence', ref.evidenceId, companyId);
      if (evidence.version !== ref.version || evidence.revoked || evidence.status === 'revoked') throw fail('과제 근거의 사용 승인이 변경되었습니다.', 'EVIDENCE_REVOKED');
      if (evidence.connectionId) for(const purpose of ['read','transform','ai','disclose'])conn(companyId, evidence.connectionId, evidence.metadata?.approvedParent||evidence.resourceId, purpose);
    }
    return task;
  }
  function evidenceFor(companyId, task) {
    return (task.sourceRefs || []).map(ref => get('evidence', ref.evidenceId, companyId));
  }
  function learnerMessages(original, item) {
    return (original.metadata?.messages || []).filter(message => isLearnerMessage(message, item.actorId));
  }
  function practiceThread(original, messages) {
    const records = messages.map(m => ({ ts: m.ts, version: m.edited?.ts || m.ts, user: m.user, text: m.text || '' }));
    const version = digest(JSON.stringify(records));
    return {
      resourceId: original.resourceId, version, evidenceId: `work:${digest(`${original.resourceId}:${version}`)}`,
      title: original.title, text: records.map(m => `[${m.ts}] ${m.text}`).join('\n'), metadata: { messages: records },
    };
  }
  function evidenceLocations(evidence, refs) {
    const cited = refs && new Set(refs.map(citationKey));
    return evidence.filter(e => !cited || cited.has(citationKey(sourceRef(e))))
      .map(e => `${e.title || e.resourceId} (${e.version})`).join(', ');
  }
  function assertChannelOwnership(companyId,item) {
    const connection=get('connections',item.connectionId,companyId);const team=item.audience?.teamId||connection.slackTeamId||connection.id;
    const channel=executionLocation(connection.provider,item.resourceId).channel;
    // A withdrawn assignment can still have private answers in its history; never reuse that channel for a different learner.
    for(const assignment of store.list('assignments',companyId))for(const prior of assignment.items||[]){
      const c=store.get('connections',prior.connectionId,companyId);const priorTeam=prior.audience?.teamId||c?.slackTeamId||prior.connectionId;
      if(priorTeam===team&&executionLocation(c?.provider,prior.resourceId).channel===channel&&prior.actorId!==item.actorId)throw fail('다른 입사자가 사용한 교육 채널입니다. 입사자별 비공개 교육 채널을 연결해 주세요.','AUDIENCE_CONFLICT');
    }
  }
  async function audience(companyId,item) {
    const connection=conn(companyId,item.connectionId,item.resourceId,'disclose');
    if(typeof connectors.assertAudience!=='function')throw fail('학습자 공개 범위를 직접 확인할 수 없어 보류했습니다.','AUDIENCE');
    const proof=await connectors.assertAudience(connection,item.resourceId,item.actorId);
    item.audience=proof;assertChannelOwnership(companyId,item);return proof;
  }
  function verifiedTasks(companyId) {
    const published = store.list('tasks', companyId).filter(task => task.status === 'published' && task.mode !== 'demo');
    return CODES.map(code => published.filter(task => task.code === code).sort((a, b) => String(b.publishedAt).localeCompare(String(a.publishedAt)))[0]);
  }
  function assertAssessmentMode(task) {
    const manual = task.reviewMode === 'manual';
    if (!featureEnabled(manual ? 'manualReview' : 'review')) {
      throw fail(manual ? '담당자 평가가 회사 설정에서 꺼져 있어요.' : 'AI 결과물 평가가 회사 설정에서 꺼져 있어요.', 'FEATURE_DISABLED');
    }
  }
  function executionTarget(companyId, task, connectionId, resourceId, workResources, teamsPilot = false) {
    loadTask(companyId, { taskId: task.id, taskVersion: task.version });
    assertAssessmentMode(task);
    const connection = conn(companyId, connectionId, resourceId);
    conn(companyId, connectionId, resourceId, 'disclose');
    if (task.reviewMode !== 'manual') {
      conn(companyId, connectionId, resourceId, 'ai');
      if (ai.configured && !ai.configured()) throw fail('정식 OJT AI 모델 연결이 필요합니다.', 'AI_NOT_CONFIGURED');
    }
    if (connection.provider !== 'slack' && !(teamsPilot && connection.provider === 'teams' && task.code === 'OJT-10' && task.reviewMode === 'manual' && connection.teamsPilot?.resourceId === resourceId)) throw fail('승인된 Slack 교육 위치 또는 Teams OJT-10 파일럿이 필요합니다.', 'UNSUPPORTED_RUNTIME');
    const cap = capability(companyId, connectionId, resourceId);
    const verifiedAt = cap?.verifiedAt || store.list('capabilities', companyId).find(c => c.connectionId === connectionId)?.verifiedAt;
    const sequentialDemo = task.demoCourseId && store.get('demoCourses', task.demoCourseId, companyId)?.sequential === true;
    const localHandoff = task.mode === 'demo' && (task.projectTestPublication === true || sequentialDemo) &&
      task.reviewMode === 'manual' && localSlackTest(connection) && cap?.localThreadRead === true;
    if (!cap?.practiceRead || !verifiedAt || (!teamsPilot && (!cap.post || !(cap.handoff || localHandoff)))) throw fail('교육 위치의 읽기·게시·인계 이벤트 확인이 필요합니다.', 'CAPABILITY');
    if (!task.disclosure?.approved || !task.handoff?.pattern || !task.handoff?.action || !task.rubric?.length) throw fail('공개 승인, 인계 조건과 검토 기준을 확인해 주세요.', 'TASK_NOT_READY');
    for (const resource of workResources) {
      conn(companyId, resource.connectionId, resource.resourceId);
      if (!capability(companyId, resource.connectionId, resource.resourceId)?.practiceRead) throw fail('작업본 직접 읽기 검증이 필요합니다.', 'CAPABILITY');
    }
    return connection;
  }
  function readiness(companyId) {
    return verifiedTasks(companyId).map((task, index) => {
      const code = CODES[index];
      if (!task) return { code, ready: false, reason: '정식 발행 버전이 없어요.' };
      try {
        executionTarget(companyId, task, task.runtime?.connectionId || task.handoff?.connectionId,
          task.runtime?.resourceId || task.handoff?.resourceId, task.runtime?.workResources || []);
        return { code, taskId: task.id, ready: true };
      } catch (error) { return { code, taskId: task.id, ready: false, reason: error.message }; }
    });
  }
  async function assign(companyId, input, testChannel, demoCourseId, { airPremiaPilot = false } = {}) {
    if (!featureEnabled('practice')) throw fail('실습 프로젝트가 회사 설정에서 꺼져 있어요.', 'FEATURE_DISABLED');
    const schedule = trainingSchedule(input.schedule);
    const teamsPilot = Boolean(testChannel?.startsWith('channel:') && !demoCourseId && input.teamsUserId);
    const actor = teamsPilot ? input.teamsUserId : input.slackUserId;
    if (!input.learnerId || !actor) throw fail('입사자 이름과 실제 업무 앱 사용자 ID를 입력해 주세요.', 'INPUT');
    const singleTask = !testChannel && input.taskId !== undefined;
    if (singleTask && (typeof input.taskId !== 'string' || !input.taskId.trim() || input.taskIds !== undefined)) {
      throw fail('배정할 과제 한 건을 선택해 주세요.', 'INPUT');
    }
    const dedupeKey = testChannel ? `integration:${demoCourseId || input.taskId}:${testChannel}:${actor}`
      : singleTask ? `single:${JSON.stringify([input.taskId, input.learnerId, actor])}`
      : input.idempotencyKey || `${input.learnerId}:${actor}`;
    const prior = store.list('assignments', companyId).find(a => a.dedupeKey === dedupeKey && a.status !== 'revoked');
    if (prior) return prior;
    const published = store.list('tasks', companyId).filter(t => t.status === 'published' && (testChannel || t.mode !== 'demo'));
    const demoCourse = demoCourseId && get('demoCourses', demoCourseId, companyId);
    if (demoCourse && (!testChannel || demoCourse.status !== 'published' || demoCourse.taskIds.length !== CODES.length)) throw fail('28개 데모 과제를 먼저 테스트 발행해 주세요.', 'TEST_TASK_REQUIRED');
    const tasks = demoCourse ? demoCourse.taskIds.map(id => published.find(task => task.id === id && task.demoCourseId === demoCourseId && task.mode === 'demo'))
      : testChannel
      ? published.filter(task => task.id === input.taskId && !task.demoCourseId &&
        (task.code === 'OJT-10' || (!teamsPilot && task.mode === 'demo' && task.projectTestPublication)))
      : singleTask ? published.filter(task => task.id === input.taskId && CODES.includes(task.code))
      : verifiedTasks(companyId);
    if (demoCourse && tasks.some((task, index) => task?.code !== CODES[index])) throw fail('테스트 발행된 OJT-01~28 과제를 확인해 주세요.', 'TEST_TASK_REQUIRED');
    if (testChannel && !demoCourse && tasks.length !== 1) throw fail('테스트 배정할 발행 과제를 지정해 주세요.', 'TEST_TASK_REQUIRED');
    if (singleTask && tasks.length !== 1) throw fail('배정할 정식 발행본을 확인해 주세요.', 'TASK_NOT_READY');
    if (!testChannel && !singleTask && (tasks.some(t => !t) || (input.taskIds && (input.taskIds.length !== CODES.length || tasks.some(t => !input.taskIds.includes(t.id)))))) throw fail('OJT-01~28 모두 유효한 발행 버전이 있어야 배정할 수 있습니다.', 'CATALOG_INCOMPLETE');
    const items = tasks.map(task => {
      const binding = testChannel ? {} : input.bindings?.[task.code] || input.resourcesByTask?.[task.code] || {};
      const connectionId = binding.connectionId || task.runtime?.connectionId || task.handoff?.connectionId;
      const resourceId = testChannel || binding.resourceId || input.channelId || task.runtime?.resourceId || task.handoff?.resourceId;
      const workResources = binding.workResources || task.runtime?.workResources || [];
      const connection = executionTarget(companyId, task, connectionId, resourceId, workResources, teamsPilot);
      if (testChannel && connection.trainingResourceId !== testChannel) throw fail('발행 과제에 승인된 테스트 교육 채널을 지정해 주세요.', 'TEST_CHANNEL_REQUIRED');
      const handoff = { ...task.handoff, ...binding.handoff };
      if (executionLocation(connection.provider, resourceId).thread && store.list('assignments', companyId).some(a => a.status !== 'revoked' && a.items.some(i => i.connectionId === connectionId && i.resourceId === resourceId))) throw fail('이미 다른 배정에 연결된 스레드입니다. 입사자별 교육 공간을 지정해 주세요.', 'RESOURCE_CONFLICT');
      return { code: task.code, title: task.title, taskId: task.id, taskVersion: task.version, status: 'assigned', connectionId, resourceId, actorId: binding.actorId || actor, handoff, workResources, reportPattern:binding.reportPattern||task.runtime?.reportPattern, delivery: { status: 'pending', key: randomUUID() }, roleDeliveries: {}, revisionSeq: 0 };
    });
    const locationFor = item => executionLocation(get('connections', item.connectionId, companyId).provider, item.resourceId);
    const explicit = items.filter(i => locationFor(i).thread).map(i => `${i.connectionId}:${i.resourceId}`);
    if (new Set(explicit).size !== explicit.length) throw fail('각 과제의 교육 스레드는 서로 달라야 합니다.', 'RESOURCE_CONFLICT');
    const proofs=new Map();
    for(const item of items){const key=`${item.connectionId}:${locationFor(item).channel}:${item.actorId}`;if(!proofs.has(key))proofs.set(key,await audience(companyId,item));else item.audience=proofs.get(key);}
    // Recheck ownership after asynchronous API calls to prevent concurrent cross-learner channel assignment.
    for (const item of items) {
      executionTarget(companyId, loadTask(companyId, item), item.connectionId, item.resourceId, item.workResources, teamsPilot);
      assertChannelOwnership(companyId, item);
    }
    const existing = store.list('assignments', companyId).find(a => a.dedupeKey === dedupeKey && a.status !== 'revoked');
    if (existing) return existing;
    const mode = testChannel ? 'integration-test' : singleTask ? 'single-task' : 'course';
    const assignment = { id: randomUUID(), companyId, learnerId: input.learnerId, ...(teamsPilot ? { provider: 'teams', teamsUserId: actor } : { slackUserId: actor }), dedupeKey, items, mode, ...(demoCourse && { demoCourseId }), ...(demoCourse?.sequential && { sequential: true }), ...(schedule && { schedule }), status: 'in_progress', completed: 0, createdAt: now() };
    if (airPremiaPilot) assignment.airPremiaPilot = true;
    store.put('assignments', assignment); store.audit(companyId, 'assignment.created', { assignmentId: assignment.id, count: items.length, mode });
    await enqueue('dispatch', { assignmentId: assignment.id }, companyId, `dispatch:${assignment.id}`, { availableAt: Date.parse(schedule?.startsAt) || Date.now() });
    return assignment;
  }
  function updateSchedule(companyId, assignmentId, input) {
    const assignment = get('assignments', assignmentId, companyId);
    if (['revoked', 'completed'].includes(assignment.status) || assignment.items.some(item => ['sending', 'uncertain'].includes(item.delivery?.status)) ||
      (assignment.items.some(item => item.delivery?.status === 'sent') && assignment.items.some(item => item.delivery?.status === 'pending'))) {
      throw fail('진행 중이며 발송 상태가 확인된 배정의 일정만 변경할 수 있어요.', 'SCHEDULE');
    }
    const schedule = trainingSchedule(input);
    if ((schedule?.startsAt || null) !== (assignment.schedule?.startsAt || null) && assignment.items.some(item => item.delivery?.status === 'sent')) {
      throw fail('이미 카드가 발송된 배정은 시작일을 바꿀 수 없어요.', 'SCHEDULE');
    }
    return store.transaction(() => {
      const saved = store.put('assignments', { ...assignment, schedule });
      if (assignment.items.some(item => item.delivery?.status === 'pending')) {
        enqueue('dispatch', { assignmentId }, companyId, 'schedule:' + assignmentId + ':' + randomUUID(),
          { availableAt: Date.parse(schedule?.startsAt) || Date.now() });
      }
      store.audit(companyId, 'assignment.schedule_updated', { assignmentId });
      return saved;
    });
  }
  async function dispatch(companyId, assignmentId) {
    let assignment = get('assignments', assignmentId, companyId); if (assignment.status === 'revoked') throw fail('철회된 배정입니다.', 'REVOKED');
    if (Date.parse(assignment.schedule?.startsAt) > Date.now()) return assignment;
    let lastCardAt = 0;
    for (let index = 0; index < assignment.items.length; index++) {
      if (assignment.sequential && assignment.items.slice(0, index).some(previous => !END.has(previous.status))) break;
      let item = assignment.items[index]; let task;
      if (assignment.sequential && item.delivery.status === 'sent') continue;
      try {
        task = loadTask(companyId,item); const connection = conn(companyId,item.connectionId,item.resourceId,'disclose');await audience(companyId,item);
        assignment = get('assignments', assignmentId, companyId);
        if (assignment.status === 'revoked' || Date.parse(assignment.schedule?.startsAt) > Date.now()) return assignment;
        if (assignment.sequential && assignment.items.slice(0, index).some(previous => !END.has(previous.status))) return assignment;
        item = assignment.items[index];
        if (item.delivery.status !== 'sent') {
          if (['sending','uncertain'].includes(item.delivery.status)) continue;
          if (assignment.sequential && prepareLessonWorkspace && !item.lessonWorkspace) {
            const workspace = await prepareLessonWorkspace(assignment, item, task);
            assignment = get('assignments', assignmentId, companyId);
            if (assignment.status === 'revoked' || assignment.items.slice(0, index).some(previous => !END.has(previous.status))) return assignment;
            item = assignment.items[index];
            item.lessonWorkspace = { links: workspace.links };
            item.workResources = workspace.workResources;
            saveAssignment(assignment);
          }
          const wait = assignment.demoCourseId && lastCardAt + demoCardDelayMs - Date.now();
          if (wait > 0) await delay(wait);
          item.delivery.status = 'sending'; saveAssignment(assignment);
          const { channel, thread } = executionLocation(connection.provider, item.resourceId);
          const url = connection.provider === 'slack' ? `slack://channel?id=${channel}` : '';
          const starter = typeof task.starter === 'string' ? task.starter : task.starter?.template || '';
          const label = task.demoCourseId ? '[교육용 OJT · 28개 데모]' : task.reviewMode === 'manual' ? '[교육용 OJT · 과제 안내]' : '[교육용 AI · 과제 안내]';
          const mention = connection.provider === 'slack' && (!task.demoCourseId || assignment.sequential || index === 0) ? ` <@${item.actorId}>` : '';
          const demoRequester = task.demoCourseId && task.roles?.find(role => role.trigger === 'start' && role.role === '요청자');
          const brief = task.demoCourseId
            ? (demoRequester ? roleLabel(task, demoRequester.role) + ' ' : '') + escapeSlack(task.learnerBrief)
            : task.practiceSteps?.length ? escapeSlack(task.learnerBrief) : task.learnerBrief;
          const report = item.handoff.reportBeforeHandoff ? `1. ${reportPattern(item)}: 진행 내용을 먼저 스레드에 남겨 주세요.\n2. ` : '';
          const handoff = item.handoff.signal || [item.handoff.pattern, item.handoff.receiver].filter(Boolean).join(' ');
          const review = task.reviewMode === 'manual'
            ? '관리자가 최종본을 검토해요.' + (task.demoCourseId || task.projectTestPublication ? ' 이 스레드에 ? 질문을 남기면 과제 안내를 받을 수 있어요.' : '')
            : '도움이 필요하면 이 스레드에 ? 질문을 남겨 주세요.';
          const exception = exceptionRule(task) ? '\n예외 인계에는 보류 사유, 다음 담당, 재확인 시점을 한 줄씩 적어 주세요.' : '';
          const schedule = scheduleText(assignment.schedule);
          const direction = `${report}인계: ${handoff}\n${review}${exception}${schedule ? '\n' + schedule : ''}`;
          const learnerLink = learnerOrigin && `${learnerOrigin}${learnerPath}#${assignment.id}/${task.code}`;
          const work = item.workResources?.[0];
          const copy = work && get('connections', work.connectionId, companyId);
          const copyLabel = copy ? [copy.name || copy.provider, copy.sourceLabel || work.resourceId].join(' · ') : '배정 카드의 빈 작업본';
          const threadLabel = '이 과제 카드의 교육 스레드';
          const destinations = { edit: copyLabel, report: threadLabel, revise: copyLabel + ' 수정 후 ' + threadLabel,
            handoff: [threadLabel, item.handoff.receiver].filter(Boolean).join(' → ') };
          const guide = practiceGuide(task.practiceSteps?.map(step => ({ ...step, destination: destinations[step.stage] || step.destination })));
          const links = [...(task.trainingLinks || []), ...(item.lessonWorkspace?.links || [])];
          const resources = links.map(({ label, url }) => `<${url}|${escapeSlack(label)}>`).join('\n');
          const blocks=[{type:'header',text:{type:'plain_text',text:`${task.code} ${task.title}`.slice(0,150)}},{type:'section',text:{type:'mrkdwn',text:`${label}${mention}\n${brief}`.slice(0,2900)}},
            ...(guide ? [{type:'section',text:{type:'plain_text',text:`실습 순서\n${guide}`.slice(0,2900)}}] : []),
            ...(resources ? [{type:'section',text:{type:'mrkdwn',text:resources}}] : []),
            {type:'section',text:{type:'plain_text',text:`작업본\n${starter}`.slice(0,2900)}},{type:'context',elements:[{type:'plain_text',text:direction.slice(0,1900)}]},
            ...(learnerLink ? [{type:'section',text:{type:'mrkdwn',text:`<${learnerLink}|내 실습과 사수 안내 열기>`}}] : [])];
          lastCardAt = Date.now();
          const result = await connectors.post(connection,item.resourceId,{ text: `${label}${mention}\n${task.code} ${task.title}\n${brief}\n${guide ? escapeSlack(guide) + '\n' : ''}${starter}\n${escapeSlack(direction)}\n${url}${learnerLink ? '\n' + learnerLink : ''}`,blocks, idempotencyKey:item.delivery.key });
          if (!thread) item.resourceId = executionThread(connection.provider, channel, result.ts);
          item.delivery = { ...item.delivery,status:'sent',messageTs:result.ts,sentAt:now(), ...(result.webUrl && { webUrl: result.webUrl }) }; saveAssignment(assignment);
        }
        for (const [roleIndex, role] of (task.roles || []).entries()) {
          if (role.trigger !== 'start' || (task.demoCourseId && role.role === '요청자')) continue;
          const key = `start:${roleIndex}`; if (item.roleDeliveries[key]) continue;
          item.roleDeliveries[key] = { status:'sending' }; saveAssignment(assignment);
          await connectors.post(connection,item.resourceId,{text:`${roleLabel(task, role.role)} ${escapeSlack(role.text)}`,idempotencyKey:uuidFor(`${assignment.id}:${item.code}:${key}`)});
          item.roleDeliveries[key] = {status:'sent',sentAt:now()}; saveAssignment(assignment);
        }
        item.status = item.status === 'assigned' ? 'in_progress' : item.status; delete item.delivery.error;
      } catch(error) {
        item.delivery.error = error.message;
        if (item.delivery.status === 'pending') item.delivery.status = 'failed';
        if (item.delivery.status === 'sending') item.delivery.status = confirmedRejection(error) ? 'failed' : 'uncertain';
      }
      saveAssignment(assignment);
    }
    return assignment;
  }
  function matches(item,event) { return item.connectionId === event.connectionId && item.resourceId === event.resourceId && item.actorId === event.actorId; }
  function progressConnection(companyId, task, binding) {
    const connection = conn(companyId, binding.connectionId, binding.resourceId);
    if (connection.status !== 'active' || !supportsWorkProgress(connection.provider) || connection.provider !== binding.provider ||
      !(connection.documentInstallId || connection.managedWorkApp === true)) throw fail('승인된 교육용 업무앱 연결을 확인해 주세요.', 'PERMISSION');
    conn(companyId, binding.connectionId, binding.resourceId, 'disclose');
    if (task.reviewMode !== 'manual') conn(companyId, binding.connectionId, binding.resourceId, 'ai');
    return connection;
  }
  function bindMicrosoftHandoff(companyId, assignmentId, code, input) {
    return bindProgress(companyId, assignmentId, code, input, true);
  }
  function bindWorkProgress(companyId, assignmentId, code, input) {
    return bindProgress(companyId, assignmentId, code, input, false);
  }
  function unbindWorkProgress(companyId, assignmentId, code, bindingId) {
    const assignment = get('assignments', assignmentId, companyId);
    const item = assignment.items.find(value => value.code === code);
    const binding = workBinding(item);
    if (!item || assignment.status === 'revoked' || END.has(item.status)) throw fail('진행 중인 과제의 연결만 해제할 수 있어요.', 'INPUT');
    if (!binding) return { status: 'disconnected' };
    if (binding.id !== bindingId) throw fail('업무 연결이 바뀌었어요. 새로고침한 뒤 다시 확인해 주세요.', 'STALE');
    const nativeEvent = item.currentEventId && eventBinding(store.get('events', item.currentEventId, companyId)) === binding.id;
    if (nativeEvent || (item.status === 'held' && binding.recheckSequence && !item.currentEventId)) {
      delete item.currentEventId;
      delete item.holdReason;
      item.status = 'in_progress';
    }
    delete item.workProgress;
    delete item.microsoftHandoff;
    store.transaction(() => {
      saveAssignment(assignment);
      store.audit(companyId, 'work.progress_unbound', { assignmentId, code, provider: binding.provider });
    });
    return { status: 'disconnected' };
  }
  function bindProgress(companyId, assignmentId, code, input, legacy) {
    const assignment = get('assignments', assignmentId, companyId);
    const item = assignment.items.find(value => value.code === code);
    if (!item || assignment.status === 'revoked' || item.delivery?.status !== 'sent' || END.has(item.status) || input.approved !== true) throw fail('카드가 발송된 진행 과제와 교육 기록 사용 승인을 확인해 주세요.', 'INPUT');
    const connection = conn(companyId, input.connectionId, input.resourceId);
    if (legacy ? !microsoftHandoffProviders.has(connection.provider) : !workProgressProviderAllowed(code, connection.provider)) {
      throw fail('이 과제에서 진도를 확인할 수 있는 업무앱을 선택해 주세요.', 'WORK_PROGRESS_PROVIDER');
    }
    const actorId = workProgressActor(connection.provider, input.actorId);
    const recipient = connection.provider === 'outlook-mail' ? microsoftHandoffActor(connection.provider, input.recipient) : null;
    if (!actorId || (connection.provider === 'outlook-mail' && (!recipient || recipient === actorId))) throw fail('교육용 앱의 사용자와 수신 대상을 확인해 주세요.', 'INPUT');
    const startsAt = Math.max(Date.parse(assignment.createdAt), Date.parse(assignment.schedule?.startsAt) || 0);
    if (!Number.isFinite(startsAt)) throw fail('과제 배정 시각을 확인할 수 없어요.', 'INPUT');
    const task = loadTask(companyId, item);
    const binding = { id: randomUUID(), connectionId: connection.id, provider: connection.provider, resourceId: input.resourceId, actorId, recipient, startsAt, code };
    progressConnection(companyId, task, binding);
    if (store.list('assignments', companyId).some(a => a.status !== 'revoked' && a.items.some(other =>
      (a.id !== assignment.id || other.code !== code) && workBinding(other)?.provider === binding.provider && workBinding(other).resourceId === binding.resourceId))) throw fail('이미 다른 과제에 연결된 인계 위치예요.', 'RESOURCE_CONFLICT');
    const before = workBinding(item);
    if (before && ['connectionId', 'resourceId', 'actorId', 'recipient'].every(key => before[key] === binding[key])) return before;
    if (item.currentEventId && eventBinding(store.get('events', item.currentEventId, companyId))) {
      delete item.currentEventId;
      item.status = 'in_progress';
    }
    delete item.microsoftHandoff;
    delete item.workProgress;
    const field = legacy ? 'microsoftHandoff' : 'workProgress';
    item[field] = { ...binding, status: 'awaiting' };
    store.transaction(() => { saveAssignment(assignment); store.audit(companyId, legacy ? 'microsoft.handoff_bound' : 'work.progress_bound', { assignmentId, code, provider: binding.provider }); });
    return item[field];
  }
  async function observeWorkProgress(companyId, task, binding) {
    if (!featureEnabled('workApps')) return { status: 'held', reason: 'FEATURE_DISABLED' };
    const read = binding && (microsoftHandoffProviders.has(binding.provider) ? readMicrosoftHandoff : readWorkProgress);
    if (!read) throw fail('진도를 확인할 업무를 먼저 연결해 주세요.', 'INPUT');
    return read(progressConnection(companyId, task, binding), binding);
  }
  async function checkWorkProgress(companyId, assignmentId, code) {
    let assignment = get('assignments', assignmentId, companyId);
    let item = assignment.items.find(value => value.code === code);
    const binding = workBinding(item);
    if (!binding || assignment.status === 'revoked') throw fail('진도를 확인할 업무가 연결된 과제를 선택해 주세요.', 'INPUT');
    const task = loadTask(companyId, item);
    const result = await observeWorkProgress(companyId, task, binding);
    assignment = get('assignments', assignmentId, companyId);
    item = assignment.items.find(value => value.code === code);
    if (assignment.status === 'revoked' || workBinding(item)?.id !== binding.id) return { status: 'stale' };
    progressConnection(companyId, loadTask(companyId, item), binding);
    const state = workBinding(item);
    if (result.status !== 'received') {
      const invalidated = result.invalidated && item.currentEventId &&
        eventBinding(store.get('events', item.currentEventId, companyId)) === binding.id;
      if (invalidated || state.status !== result.status || state.reason !== result.reason || (state.observedStatus || null) !== (result.observedStatus || null)) {
        Object.assign(state, { status: result.status, reason: result.reason, observedStatus: result.observedStatus || null });
        if (invalidated) {
          state.recheckSequence = (state.recheckSequence || 0) + 1;
          item.status = 'held'; item.holdReason = '연결한 업무의 인계 기록이 변경됐어요.'; delete item.currentEventId;
        }
        saveAssignment(assignment);
      }
      return { status: result.status, reason: result.reason, observedStatus: result.observedStatus };
    }
    const eventKey = [companyId, assignmentId, code, binding.id, result.version];
    if (state.recheckSequence) eventKey.push(state.recheckSequence);
    const eventId = digest(JSON.stringify(eventKey));
    const prior = store.get('events', eventId, companyId);
    if (prior) {
      if (item.currentEventId === eventId && state.status !== 'received') {
        Object.assign(state, { status: 'received', reason: null, observedStatus: result.observedStatus || null });
        saveAssignment(assignment);
      }
      if (prior.status === 'received' && item.currentEventId === eventId) await enqueue('handoff', { eventId }, companyId, `handoff:${eventId}`);
      return { status: 'received', eventId, observedStatus: result.observedStatus };
    }
    if (item.latestHandoffAt && result.occurredAt < item.latestHandoffAt) return { status: 'stale' };
    Object.assign(state, { status: 'received', reason: null, observedStatus: result.observedStatus || null });
    item.revisionSeq++; item.latestHandoffAt = result.occurredAt; item.currentEventId = eventId; item.status = 'reviewing';
    delete item.holdReason;
    delete item.latestSignalMessageTs;
    const event = { id: eventId, sourceEventId: eventId, companyId, assignmentId, code, revisionSeq: item.revisionSeq, status: 'received',
      connectionId: binding.connectionId, resourceId: binding.resourceId, actorId: binding.actorId,
      ...(item.workProgress ? { action: 'work-progress', workProgressBindingId: binding.id, nativeProvider: binding.provider } :
        { action: 'microsoft-handoff', microsoftBindingId: binding.id }),
      occurredAt: result.occurredAt, version: result.version, receivedAt: now() };
    store.transaction(() => { saveAssignment(assignment); store.put('events', event); });
    await enqueue('handoff', { eventId }, companyId, `handoff:${eventId}`);
    return { status: 'received', eventId, observedStatus: result.observedStatus };
  }
  async function handleEvent(companyId, event) {
    if (!event.id || !event.connectionId || !event.resourceId || !event.actorId) throw fail('업무 앱 이벤트 식별 정보가 없습니다.', 'INPUT');
    const eventId = digest(`${companyId}:${event.connectionId}:${event.id}`);
    const prior = store.get('events',eventId,companyId); if (prior) return prior;
    const assignment = store.list('assignments',companyId).find(a => a.status !== 'revoked' && a.items.some(i => matches(i,event)));
    if (!assignment) return {status:'ignored',reason:'배정된 입사자와 교육 스레드가 아닙니다.'};
    const item = assignment.items.find(i => matches(i,event));
    const record = { ...event,id:eventId,sourceEventId:event.id,companyId,assignmentId:assignment.id,code:item.code,receivedAt:now(),status:'received' };
    store.put('events',record);
    if (item.workProgress && event.action === item.handoff.action && String(event.text || '').trimStart().startsWith(item.handoff.pattern)) {
      record.status = 'ignored';
      record.reason = '연결된 업무앱의 상태로 인계를 확인합니다.';
      return store.put('events', record);
    }
    if(['message_changed','message_deleted'].includes(event.action)&&item.latestSignalMessageTs===event.messageTs){
      item.status='held';item.holdReason='최종 인계 메시지가 수정·삭제되어 현재 완료 상태를 보류했습니다. 원래 업무앱에서 새로 인계해 주세요.';item.revisionSeq++;item.currentEventId=eventId;
      record.status='processed';record.judgement='held';record.holdCode='SIGNAL_RETRACTED';record.feedbackText=item.holdReason;
      store.transaction(()=>{saveAssignment(assignment);store.put('events',record);store.audit(companyId,'handoff.retracted',{eventId,assignmentId:assignment.id,code:item.code});});
      try{await feedback(companyId,assignment,item,item.holdReason,`retracted:${eventId}`);record.feedbackStatus='sent';}catch(error){record.feedbackStatus='failed';record.feedbackError=error.message;}
      store.put('events',record);return record;
    }
    if (event.action !== item.handoff.action || !String(event.text || '').trimStart().startsWith(item.handoff.pattern)) {
      record.status = 'ignored'; record.reason = '최종 인계 조건이 아닙니다.'; store.put('events',record);
      if (event.action === 'message' && /^\s*\?/.test(event.text || '')) await enqueue('help',{assignmentId:assignment.id,code:item.code,actorId:event.actorId,eventId,question:event.text.replace(/^\s*\?/,'')},companyId,`help:${eventId}`);
      else if (event.action === 'message' && isReport(item, event.text)) await enqueue('roleReply',{assignmentId:assignment.id,code:item.code,eventId},companyId,`role:${eventId}`);
      return record;
    }
    const eventTime = Number(event.occurredAt || Number(event.messageTs)*1000);
    if (!Number.isFinite(eventTime)) { record.status = 'held';record.reason='인계 시각을 확인할 수 없습니다.';store.put('events',record);return record; }
    if (item.latestHandoffAt && eventTime < item.latestHandoffAt) {record.status='stale';store.put('events',record);return record;}
    item.revisionSeq++; item.latestHandoffAt=eventTime;item.latestSignalMessageTs=event.messageTs; item.currentEventId=eventId; item.status='reviewing';delete item.holdReason; record.revisionSeq=item.revisionSeq;
    store.transaction(() => {saveAssignment(assignment);store.put('events',record);});
    await enqueue('handoff',{eventId},companyId,`handoff:${eventId}`);
    return record;
  }
  async function readWork(companyId,item,{ useAI = true, event } = {}) {
    const results = [];
    for(const resource of item.workResources || []) {
      const connection=conn(companyId,resource.connectionId,resource.resourceId);
      if (useAI) {
        conn(companyId,resource.connectionId,resource.resourceId,'ai');
        conn(companyId,resource.connectionId,resource.resourceId,'disclose');
      }
      const original=await connectors.read(connection,resource.resourceId);
      if(original.metadata?.needsRecalculation)throw fail('Excel 수식의 저장된 계산 결과가 없습니다. 원래 파일에서 다시 계산하고 저장해 주세요.','EXCEL_RECALCULATION');
      if (event) {
        const signalVersion = event.workVersions?.[original.resourceId];
        const modifiedAt = Date.parse(original.metadata?.modifiedAt || original.metadata?.lastEditedTime || '');
        const eventTime = Number(event.occurredAt || Number(event.messageTs) * 1000);
        if (signalVersion ? signalVersion !== original.version : !Number.isFinite(modifiedAt) || !Number.isFinite(eventTime) || modifiedAt > eventTime) {
          throw fail('해당 메시지 시점의 작업본 버전을 확인할 수 없어 보류했습니다.', 'VERSION_CHANGED');
        }
      }
      results.push({...original,evidenceId:`work:${digest(`${resource.connectionId}:${original.resourceId}:${original.version}`)}`,connectionId:resource.connectionId});
    }
    if (useAI && !event && readTrainingWork) {
      const task = loadTask(companyId, item);
      if (task.googleTraining) results.push(...await readTrainingWork(task.googleTraining).catch(() => []));
    }
    return results;
  }
  function validCitations(result,evidence) {
    const keys=new Set(evidence.map(e=>citationKey(sourceRef(e))));
    const refs=[...(result.sourceRefs||[]),...(result.checks||[]).flatMap(c=>c.sourceRefs||[])];
    return refs.length>0 && refs.every(r=>keys.has(citationKey(r)));
  }
  async function feedback(companyId,assignment,item,text,key,requireWorkApproval = false, role) {
    const c=conn(companyId,item.connectionId,item.resourceId,'disclose');
    await audience(companyId,item);
    const latest = get('assignments', assignment.id, companyId);
    const latestItem = latest.items.find(i => i.code === item.code);
    if (latest.status === 'revoked' || latestItem?.currentEventId !== item.currentEventId) throw fail('현재 배정 또는 최종 인계가 변경되었습니다.','STALE');
    loadTask(companyId,item);
    conn(companyId,item.connectionId,item.resourceId,'disclose');
    if (requireWorkApproval) assertWorkApproval(companyId,latestItem);
    const task = get('tasks', item.taskId, companyId);
    return connectors.post(c,item.resourceId,{text:`${roleLabel(task, role || (task.reviewMode === 'manual' ? '운영자' : '사수'))} ${text}`,idempotencyKey:uuidFor(key)});
  }
  async function processHandoff(companyId,eventId,manual) {
    const event=get('events',eventId,companyId);
    if (event.status === 'manual_pending' && !manual) return event;
    if(event.status==='processed') {
      if(event.feedbackStatus==='failed'&&event.feedbackText) {
        const a=get('assignments',event.assignmentId,companyId);const i=a.items.find(value=>value.code===event.code);
        if(i?.currentEventId===eventId&&a.status!=='revoked') {const task=loadTask(companyId,i);await feedback(companyId,a,i,event.feedbackText,`assessment:${eventId}`,task.reviewMode!=='manual'&&event.judgement!=='held');event.feedbackStatus='sent';store.put('events',event);}
      }
      return store.get('assessments',eventId,companyId)||event;
    }
    let assignment=get('assignments',event.assignmentId,companyId); let item=assignment.items.find(i=>i.code===event.code);
    if(!item || assignment.status==='revoked' || item.currentEventId!==eventId) { event.status='stale';store.put('events',event);return event; }
    let result; let evidence=[];let task;
    delete event.holdCode;
    try {
      task=loadTask(companyId,item);assertAssessmentMode(task);await audience(companyId,item);const connection=conn(companyId,item.connectionId,item.resourceId);if(task.reviewMode !== 'manual' && !connection.approved.ai)throw fail('원문 AI 활용 승인이 필요합니다.','PERMISSION');
      let message, thread;
      if (eventBinding(event)) {
        const binding = workBinding(item);
        if (binding?.id !== eventBinding(event)) throw fail('인계 위치가 변경됐어요.', 'STALE');
        const native = await observeWorkProgress(companyId, task, binding);
        if (native.status !== 'received' || native.version !== event.version) throw fail('업무앱 원문 또는 인계 버전을 다시 확인해 주세요.', 'VERSION_CHANGED');
        if (item.handoff.reportBeforeHandoff) {
          const practice = await connectors.read(connection, item.resourceId);
          const reported = learnerMessages(practice, item).some(report =>
            Number(report.ts) * 1000 < native.occurredAt &&
            Number(report.edited?.ts || report.ts) * 1000 < native.occurredAt && isReport(item, report.text));
          if (!reported) throw fail('배정된 교육 스레드에 중간 보고를 먼저 남기고 다시 인계해 주세요.', 'REPORT_REQUIRED');
        }
        message = { text: native.original.text };
        if ((native.original.metadata?.hasReferences || /https?:\/\//.test(message.text)) && !item.workResources?.length) {
          throw fail('인계에 연결된 파일·링크의 읽기 위치가 설정되지 않았습니다.', 'MISSING_LINK_MAPPING');
        }
        thread = { ...native.original, evidenceId: `work:${digest(`${event.connectionId}:${event.resourceId}:${event.version}`)}` };
      } else {
        const original=await connectors.read(connection,item.resourceId);
        message=original.metadata?.messages?.find(m=>m.ts===event.messageTs);
        if(!message || !isLearnerMessage(message, item.actorId) || (message.edited?.ts||message.ts)!==(event.version||event.messageTs) || !String(message.text||'').trimStart().startsWith(item.handoff.pattern)) throw fail('당시 인계 메시지의 작성자·행동·버전을 확인할 수 없습니다.','VERSION_CHANGED');
        if(item.handoff.receiver && !String(message.text||'').includes(item.handoff.receiver)) throw fail('지정된 인수 대상이 인계 기록에 없습니다.','RECEIVER');
        if (item.handoff.signal && !String(message.text || '').trim().startsWith(item.handoff.signal)) throw fail('발행본에 지정된 인계 문구로 시작해 주세요.', 'HANDOFF_SIGNAL');
        if (item.handoff.requiresBody && !String(message.text || '').trim().slice(item.handoff.signal.length).trim()) throw fail('인계 문구 다음에 최종 작업 내용을 써 주세요.', 'HANDOFF_BODY');
        if (item.handoff.reportBeforeHandoff && !original.metadata.messages.some(m =>
          m.user === item.actorId && !m.bot_id && !m.subtype && Number(m.ts) < Number(message.ts) &&
          Number(m.edited?.ts || m.ts) < Number(message.ts) && isReport(item, m.text))) {
          throw fail(`같은 스레드에 ‘${reportPattern(item)}: 진행 내용’을 먼저 남긴 뒤 새로 인계해 주세요.`, 'REPORT_REQUIRED');
        }
        if (!item.workResources?.length && linksNeedWorkResource(connection, item, message, original.metadata.messages)) {
          throw fail('인계에 연결된 파일·링크의 읽기 위치가 설정되지 않았습니다.', 'MISSING_LINK_MAPPING');
        }
        thread = practiceThread(original, learnerMessages(original, item).filter(m =>
          Number(m.ts) <= Number(message.ts) && Number(m.edited?.ts || m.ts) <= Number(event.version || message.ts)));
      }
      const work = await readWork(companyId, item, { useAI: task.reviewMode !== 'manual', event });
      evidence = [...evidenceFor(companyId, task), thread, ...work];
      if (task.reviewMode === 'manual' && !manual) {
        assertAssessmentMode(task);
        const current = get('assignments', assignment.id, companyId);
        const currentItem = current.items.find(value => value.code === event.code);
        if (currentItem.currentEventId !== eventId || current.status === 'revoked') return event;
        currentItem.status = 'manual_pending';
        event.status = 'manual_pending';
        event.manualReviewText = message.text;
        store.transaction(() => { saveAssignment(current); store.put('events', event); });
        return event;
      }
      // Rubric is authoritative; historical answers are deliberately absent from the model's feedback context.
      const reviewEvidence = [thread, ...work];
      if (task.reviewMode === 'manual') {
        const sourceRefs = [sourceRef(thread)];
        const checks = task.rubric.filter(rule => manual.checked.includes(rule.id)).map(rule => ({ rubricId: rule.id, met: true, reason: '관리자 확인', sourceRefs }));
        result = { judgement: manual.judgement, feedback: manual.feedback, checks, sourceRefs, reviewer: 'admin' };
      } else {
        assertAssessmentMode(task);
        result=await ai.review({task:publicTask(task),evidence:reviewEvidence,signal:{actorId:event.actorId,messageTs:event.messageTs,occurredAt:event.occurredAt},companyId});
        if (eventBinding(event)) {
          const native = await observeWorkProgress(companyId, task, workBinding(item));
          if (native.status !== 'received' || native.version !== event.version) throw fail('검토 중 업무앱 인계 기록이 변경됐어요.', 'VERSION_CHANGED');
        }
      }
      if(!validCitations(result,reviewEvidence)) throw fail('AI 판정의 근거 출처가 확인되지 않습니다.','AI_CITATION');
      if(!['accepted','needs_revision','held','exception_closed'].includes(result.judgement))throw fail('유효하지 않은 AI 판정입니다.','AI_FORMAT');
      if(result.judgement==='accepted' && (!task.rubric?.length || task.rubric.some(r=>!result.checks?.some(c=>c.rubricId===r.id && c.met && c.sourceRefs?.some(ref=>ref.evidenceId.startsWith('work:')))))) throw fail('필수 판정 항목의 실습 기록 충족 근거가 없습니다.','AI_COVERAGE');
      if (result.judgement === 'exception_closed') {
        const record = exceptionRecord(message.text);
        if (!exceptionRule(task) || !record || !result.sourceRefs?.some(ref => citationKey(ref) === citationKey(sourceRef(thread)))) {
          throw fail('회사 예외 종료 기준과 인계 기록의 보류 사유·다음 담당·재확인 시점을 확인해 주세요.', 'AI_EXCEPTION');
        }
        result.exceptionRecord = record;
      }
    }catch(error){result={judgement:'held',feedback:error.message,sourceRefs:[],checks:[]};event.holdCode=error.code||'ERROR';}
    assignment=get('assignments',assignment.id,companyId);item=assignment.items.find(i=>i.code===event.code);
    if (manual && get('events', eventId, companyId).status !== 'manual_pending') throw fail('이미 처리된 검토입니다.', 'ALREADY_REVIEWED');
    if(item.currentEventId!==eventId || assignment.status==='revoked') {event.status='stale';store.put('events',event);return event;}
    // Recheck revocation after the asynchronous model call.
    try {
      loadTask(companyId,item);
      if (task) assertAssessmentMode(task);
      if (task?.reviewMode !== 'manual') assertWorkApproval(companyId,item);
      if (eventBinding(event)) progressConnection(companyId, task, workBinding(item));
    } catch(error) {
      result={judgement:'held',feedback:error.message,sourceRefs:[],checks:[]};
      event.holdCode=error.code||'ERROR';
      evidence=[];
    }
    const assessment={id:eventId,companyId,assignmentId:assignment.id,code:item.code,eventId,taskId:item.taskId,taskVersion:item.taskVersion,result,attempts:[...(store.get('assessments',eventId,companyId)?.attempts||[]),{result,at:now()}],evidence:evidence.map(e=>({evidenceId:e.evidenceId||e.id,resourceId:e.resourceId,version:e.version})),createdAt:now()};
    item.status=result.judgement;item.lastAssessmentId=eventId;
    const firstValid=result.judgement!=='held' && !item.comparisonUnlocked && task?.disclosure?.comparison !== 'admin_only' &&
      !(task?.projectId && store.get('projects', task.projectId, companyId)?.reviewSources);
    if(firstValid)item.comparisonUnlocked=true;
    if(result.judgement==='accepted')item.successorUnlocked=true;
    event.status='processed';event.judgement=result.judgement;
    store.transaction(() => {
      store.put('assessments', assessment);
      store.put('events', event);
      saveAssignment(assignment);
      store.audit(companyId, 'handoff.assessed', { eventId, assignmentId: assignment.id, code: item.code, judgement: result.judgement });
      if (assignment.sequential && END.has(item.status)) {
        const next = assignment.items.find(entry => !END.has(entry.status));
        if (next?.delivery?.status === 'pending') {
          enqueue('dispatch', { assignmentId: assignment.id }, companyId, `sequential:${assignment.id}:${next.code}:${event.id}`);
        }
      }
    });
    let text=(result.judgement === 'exception_closed' ? '교육용 예외 종료\n' : '') + escapeSlack(result.feedback);
    if(evidence.length) text+=`\n확인한 원문: ${escapeSlack(evidenceLocations(evidence.filter(e=>(e.evidenceId||'').startsWith('work:'))))}`;
    if(firstValid&&task?.disclosure?.approved&&task.comparison)text+=`\n실제 결과와 비교: ${task.comparison.text||task.comparison}`;
    if(result.judgement==='accepted'&&task?.disclosure?.approved&&task.successor)text+=`\n후속 업무: ${task.successor.text||task.successor}`;
    event.feedbackText=text;
    try{loadTask(companyId,item);await feedback(companyId,assignment,item,text,`assessment:${eventId}`,task?.reviewMode!=='manual'&&result.judgement!=='held');event.feedbackStatus='sent';}catch(error){event.feedbackStatus='failed';event.feedbackError=error.message;}
    if(result.judgement==='accepted') {
      for(const [index,role]of(task?.roles||[]).entries())if(role.trigger==='accepted'){
        const key=`accepted:${eventId}:${index}`;
        if(item.roleDeliveries[key])continue;
        item.roleDeliveries[key]={status:'sending'};saveAssignment(assignment);
        try{loadTask(companyId,item);await audience(companyId,item);const c=conn(companyId,item.connectionId,item.resourceId,'disclose');await connectors.post(c,item.resourceId,{text:`${roleLabel(task, role.role)} ${escapeSlack(role.text)}`,idempotencyKey:uuidFor(`${assignment.id}:${key}`)});item.roleDeliveries[key]={status:'sent',sentAt:now()};}
        catch(error){item.roleDeliveries[key]={status:'failed',error:error.message};}
        saveAssignment(assignment);
      }
    }
    store.put('events',event);return assessment;
  }
  async function help(companyId,input) {
    if (!featureEnabled('mentor')) return { status: 'disabled' };
    const assignment=get('assignments',input.assignmentId,companyId);const item=assignment.items.find(i=>i.code===input.code);
    if(!item||assignment.status==='revoked'||item.actorId!==input.actorId)throw fail('본인에게 배정된 과제에서만 도움을 요청할 수 있습니다.','PERMISSION');
    const task = loadTask(companyId, item);
    if (task.reviewMode === 'manual') {
      if ((!task.demoCourseId && !task.projectTestPublication) || !input.eventId) return { status: 'manual' };
      const event = get('events', input.eventId, companyId);
      if (!matches(item, event) || event.action !== 'message') return { status: 'ignored' };
      await audience(companyId, item);
      const original = await connectors.read(conn(companyId, item.connectionId, item.resourceId), item.resourceId);
      const question = learnerMessages(original, item).find(message => message.ts === event.messageTs &&
        (message.edited?.ts || message.ts) === (event.version || event.messageTs) && /^\s*\?\s*\S/.test(message.text || ''));
      if (!question) return { status: 'ignored' };
      if (!task.projectTestPublication) {
        const guide = `${task.code} 카드의 요청과 작업본 양식을 먼저 확인해 주세요. 진행을 알리려면 ‘${reportPattern(item)}: 진행 내용’, 작업이 끝나면 ‘${task.handoff.pattern}’으로 시작해 결과와 근거를 남겨 주세요. 이 연습의 최종 판정은 운영자가 확인합니다.`;
        await feedback(companyId, assignment, item, escapeSlack(guide), `help:${event.id}`, false, '사수 안내');
        return { status: 'scripted' };
      }
      input = { ...input, question: question.text.replace(/^\s*\?\s*/, '') };
      if (ai.configured?.() === false || END.has(item.status) || ['reviewing', 'manual_pending'].includes(item.status)) {
        return replyFromGuide(companyId, assignment, item, task, input);
      }
    }
    let text, holdCode;
    let sourceRefs = [];
    try {
      await audience(companyId,item);
      const c=conn(companyId,item.connectionId,item.resourceId);conn(companyId,item.connectionId,item.resourceId,'ai');
      const original=await connectors.read(c,item.resourceId);const work=await readWork(companyId,item);
      const messages = learnerMessages(original, item);
      const evidence = [...(messages.length ? [practiceThread(original, messages)] : []), ...work, mentorEvidence(task)];
      const progress = { status: item.status, receivedReportFeedback: item.reportFeedback?.status === 'sent' };
      const { exceptionRule: _exceptionRule, ...learnerTask } = publicTask(task);
      const result=await ai.help({task:learnerTask,evidence,progress,question:String(input.question||'').slice(0,4000),companyId});
      if (result.held) throw fail('확인한 기록으로 답을 뒷받침할 수 없습니다.', 'AI_HELD');
      if(!result.feedback?.trim() || !validCitations(result,evidence))throw fail('답변의 원문 근거가 확인되지 않아 보류했습니다.','AI_CITATION');
      loadTask(companyId,item);
      assertWorkApproval(companyId,item);
      sourceRefs = result.sourceRefs.map(sourceRef);
      text=escapeSlack(result.feedback.slice(0, 3500))+`\n읽은 위치: ${escapeSlack(evidenceLocations(evidence, sourceRefs))}`;
    } catch (error) {
      if (task.projectTestPublication && ['AI_NOT_CONFIGURED', 'AI_API_ERROR', 'AI_INCOMPLETE'].includes(error.code)) {
        return replyFromGuide(companyId, assignment, item, task, input);
      }
      holdCode = error.code || 'ADVISOR_UNAVAILABLE';
      text = '답변을 보류했어요. 승인된 작업 기록과 검토 기준을 확인해야 합니다. 원래 업무 위치에서 작업을 계속해 주세요.';
      store.audit(companyId,'advisor.held',{assignmentId:assignment.id,code:item.code,holdCode});
    }
    const latest = get('assignments',assignment.id,companyId);
    if (latest.status === 'revoked') return { status: 'revoked' };
    const result = { status: holdCode ? 'held' : 'grounded', holdCode, sourceRefs };
    latest.items.find(i => i.code === item.code).advisorFeedback = result;
    saveAssignment(latest);
    await feedback(companyId,assignment,item,text,`help:${input.eventId||randomUUID()}`,!holdCode);
    return { ...result, feedback: text };
  }
  async function replyFromGuide(companyId, assignment, item, task, input) {
    loadTask(companyId, item);
    const guide = mentorEvidence(task);
    const latest = get('assignments', assignment.id, companyId);
    if (latest.status === 'revoked') return { status: 'revoked' };
    const current = latest.items.find(value => value.code === item.code);
    const hint = practiceHint(task, current, input.question, reportPattern(current));
    const result = { status: 'scripted', sourceRefs: [sourceRef(guide)] };
    const text = escapeSlack(hint) + '\n근거: ' + escapeSlack(guide.title) + ' v' + guide.version;
    await feedback(companyId, latest, current, text, `help:${input.eventId}`, false, '사수 안내');
    const refreshed = get('assignments', latest.id, companyId);
    if (refreshed.status !== 'revoked') {
      refreshed.items.find(value => value.code === item.code).advisorFeedback = result;
      saveAssignment(refreshed);
    }
    return { ...result, feedback: text };
  }
  function assertWorkApproval(companyId, item) {
    for (const purpose of ['read', 'ai', 'disclose']) conn(companyId, item.connectionId, item.resourceId, purpose);
    for (const resource of item.workResources || []) {
      for (const purpose of ['read', 'ai', 'disclose']) conn(companyId, resource.connectionId, resource.resourceId, purpose);
    }
  }
  function currentReportItem(companyId, event) {
    const assignment = get('assignments', event.assignmentId, companyId);
    const item = assignment.items.find(it => it.code === event.code);
    if (assignment.status === 'revoked' || !item || !matches(item, event) || END.has(item.status) ||
      (item.latestHandoffAt && item.latestHandoffAt >= Number(event.occurredAt || Number(event.messageTs) * 1000))) return null;
    return { assignment, item };
  }
  async function readReport(companyId, item, event) {
    const connection = conn(companyId, item.connectionId, item.resourceId);
    const original = await connectors.read(connection, item.resourceId);
    const message = learnerMessages(original, item).find(m => m.ts === event.messageTs && !m.edited &&
      m.ts === (event.version || event.messageTs) && isReport(item, m.text));
    return message && { message, evidence: practiceThread(original, [message]) };
  }
  async function reviewReport(companyId, task, item, event, report, role) {
    const { message, evidence: thread } = report;
    if (task.reviewMode === 'manual') return { outcome: 'scripted', text: role.text, sourceRefs: [sourceRef(thread)] };
    try {
      assertWorkApproval(companyId, item);
      if ((message.files?.length || /https?:\/\//.test(message.text)) && !item.workResources?.length) {
        throw fail('연결된 파일이나 링크의 승인된 읽기 위치가 필요합니다.', 'MISSING_LINK_MAPPING');
      }
      const evidence = [thread, ...await readWork(companyId, item, { event })];
      const result = await ai.help({
        task: publicTask(task), evidence, companyId,
        question: '학습자가 방금 남긴 중간 보고에서 공개 검토 기준에 비추어 확인할 점을 질문해 주세요. 최종 판정이나 완성 문장은 제시하지 마세요.',
      });
      if (result.held) throw fail('현재 기록과 기준으로 확인할 점을 뒷받침할 수 없습니다.', 'AI_HELD');
      if (!result.feedback?.trim() || !validCitations(result, evidence)) throw fail('회신의 원문 근거를 확인할 수 없습니다.', 'AI_CITATION');
      const sourceRefs = result.sourceRefs.map(sourceRef);
      return { outcome: 'grounded', text: result.feedback, sourceRefs, location: evidenceLocations(evidence, sourceRefs) };
    } catch (error) {
      const holdCode = error.code || 'REPORT_REVIEW_UNAVAILABLE';
      const canUseScript = role.text && ['AI_NOT_CONFIGURED', 'AI_API_ERROR', 'AI_INCOMPLETE'].includes(holdCode);
      return {
        outcome: canUseScript ? 'fallback' : 'held', holdCode,
        text: canUseScript
          ? `중간 보고의 근거 기반 검토를 보류했어요. 준비된 확인 질문입니다. ${role.text}`
          : '중간 보고 검토를 보류했어요. 승인된 작업 기록과 기준을 확인한 뒤 다시 검토할 수 있습니다. 원래 업무 위치에서 작업을 계속해 주세요.',
        sourceRefs: [sourceRef(thread)], location: evidenceLocations([thread]),
      };
    }
  }
  async function roleReply(companyId,input) {
    const event = get('events', input.eventId, companyId);
    if (event.assignmentId !== input.assignmentId || event.code !== input.code || event.action !== 'message') return;
    const initial = currentReportItem(companyId, event);
    if (!initial || !isReport(initial.item, event.text)) return;
    const { assignment, item } = initial;
    const task = loadTask(companyId, item);
    const roles = (task.roles || []).flatMap((role, index) => role.trigger === 'report' ? [{ ...role, index }] : []);
    if (!roles.length && task.reviewMode !== 'manual') roles.push({ role: '검토자', index: 'default' });
    if (!roles.length) return;
    await audience(companyId, item);
    const report = await readReport(companyId, item, event);
    if (!report) return;
    function saveDelivery(key, delivery) {
      const current = get('assignments', assignment.id, companyId);
      if (current.status === 'revoked') return;
      const currentItem = current.items.find(i => i.code === input.code);
      (currentItem.roleDeliveries ||= {})[key] = delivery;
      const previous = currentItem.reportFeedback;
      if (!previous || Number(previous.messageTs) <= Number(event.messageTs)) {
        currentItem.reportFeedback = {
          status: delivery.status, outcome: delivery.outcome, holdCode: delivery.holdCode,
          messageTs: event.messageTs, sourceRefs: delivery.sourceRefs,
        };
      }
      saveAssignment(current);
    }
    for (const role of roles) {
      const key = `report:${event.id}:${role.index}`;
      const previous = currentReportItem(companyId, event)?.item.roleDeliveries?.[key]?.status;
      if (previous === 'sent') continue;
      if (['sending', 'uncertain'].includes(previous)) throw fail('이전 역할 응답의 발송 여부를 Slack에서 확인해 주세요.', 'ROLE_DELIVERY_UNCERTAIN');
      if (!currentReportItem(companyId, event)) return;
      const response = await reviewReport(companyId, task, item, event, report, role);
      await audience(companyId, item);
      const latest = await readReport(companyId, item, event);
      const current = currentReportItem(companyId, event);
      if (!current || latest?.evidence.version !== report.evidence.version) return;
      loadTask(companyId, current.item);
      if (response.outcome === 'grounded') assertWorkApproval(companyId, current.item);
      const target = conn(companyId, item.connectionId, item.resourceId, 'disclose');
      const status = current.item.roleDeliveries?.[key]?.status;
      if (status === 'sent') continue;
      if (['sending', 'uncertain'].includes(status)) throw fail('이전 역할 응답의 발송 여부를 Slack에서 확인해 주세요.', 'ROLE_DELIVERY_UNCERTAIN');
      const { outcome, holdCode, sourceRefs } = response;
      const delivery = { outcome, holdCode, sourceRefs };
      const source = response.location ? `\n읽은 위치: ${response.location}` : '';
      const text = `${roleLabel(task, role.role)} ${escapeSlack(response.text.slice(0, 3500) + source)}`;
      saveDelivery(key, { ...delivery, status: 'sending' });
      try {
        await connectors.post(target, item.resourceId, { text, idempotencyKey: uuidFor(`${assignment.id}:${key}`) });
        saveDelivery(key, { ...delivery, status: 'sent', sentAt: now() });
        if (holdCode) store.audit(companyId, 'report.review_held', { assignmentId: assignment.id, code: item.code, eventId: event.id, holdCode });
      } catch (error) {
        saveDelivery(key, { ...delivery, status: confirmedRejection(error) ? 'failed' : 'uncertain', error: error.message });
        throw error;
      }
    }
  }
  async function retryHandoff(companyId,eventId) {
    const event=get('events',eventId,companyId);const a=get('assignments',event.assignmentId,companyId);const item=a.items.find(i=>i.code===event.code);
    if(!item||a.status==='revoked'||item.currentEventId!==eventId)throw fail('현재 인계만 다시 확인할 수 있습니다.','STALE');
    if(event.judgement!=='held'&&event.feedbackStatus!=='failed')throw fail('보류된 검토 또는 실패한 결과 안내만 다시 처리합니다.','NOT_RETRYABLE');
    if(event.judgement==='held'){event.status='received';item.status='reviewing';saveAssignment(a);}
    event.retryCount=(event.retryCount||0)+1;store.put('events',event);
    await enqueue('handoff',{eventId},companyId,`handoff:${eventId}:retry:${event.retryCount}`);return event;
  }
  function reconcile(companyId) {
    for(const assignment of store.list('assignments',companyId)) {
      if(assignment.status==='revoked')continue;let changed=false;
      for(const item of assignment.items){
        try {
          const task = loadTask(companyId, item);
          const purposes = task.reviewMode === 'manual' ? ['read', 'disclose'] : ['read', 'ai', 'disclose'];
          for (const purpose of purposes) conn(companyId, item.connectionId, item.resourceId, purpose);
          for (const r of item.workResources || []) conn(companyId, r.connectionId, r.resourceId);
          if (workBinding(item) && (!END.has(item.status) || (item.currentEventId && eventBinding(store.get('events', item.currentEventId, companyId))))) {
            progressConnection(companyId, task, workBinding(item));
          }
          if (task.reviewMode === 'manual' && item.status === 'held' && !item.currentEventId &&
              item.holdReason === '승인된 업무 앱과 읽기·공개 범위를 확인해 주세요.') {
            item.status = item.delivery?.status === 'sent' ? 'in_progress' : 'assigned';
            delete item.holdReason;
            changed = true;
          }
        }
        catch(error){
          if(item.status==='held'&&item.holdReason===error.message)continue;
          item.status='held';item.holdReason=error.message;changed=true;
          if(item.currentEventId){const event=store.get('events',item.currentEventId,companyId);if(event){event.status='received';event.judgement='held';event.holdCode='PERMISSION_CHANGED';store.put('events',event);}}
        }
      }
      if(changed){saveAssignment(assignment);store.audit(companyId,'assignment.permission_hold',{assignmentId:assignment.id});}
    }
    return store.list('assignments',companyId);
  }
  function summary(companyId) {return reconcile(companyId).map(a=>({id:a.id,learnerId:a.learnerId,status:a.status,completed:a.items.filter(i=>END.has(i.status)).length,total:a.items.length,delivered:a.items.filter(i=>i.delivery.status==='sent').length,held:a.items.filter(i=>i.status==='held').length,items:a.items.map(i=>({code:i.code,title:i.title,status:i.status,delivery:i.delivery,resourceId:i.resourceId,reportFeedback:i.reportFeedback,advisorFeedback:i.advisorFeedback}))}));}
  function manualReview(companyId, eventId, input) {
    if (!featureEnabled('manualReview')) throw fail('담당자 평가가 회사 설정에서 꺼져 있어요.', 'FEATURE_DISABLED');
    const event = get('events', eventId, companyId);
    const assignment = get('assignments', event.assignmentId, companyId);
    const item = assignment.items.find(value => value.currentEventId === eventId);
    if (!item || event.status !== 'manual_pending' || assignment.status === 'revoked') throw fail('수동 검토 대기 중인 인계가 아닙니다.', 'MANUAL_PENDING');
    const task = loadTask(companyId, item);
    if (task.reviewMode !== 'manual') throw fail('수동 검토 대상이 아닙니다.', 'MANUAL_PENDING');
    const feedbackText = typeof input?.feedback === 'string' ? input.feedback.trim() : '';
    const checked = Array.isArray(input?.checked) ? input.checked : [];
    if (!['accepted', 'needs_revision'].includes(input?.judgement) || !feedbackText || feedbackText.length > 1500 ||
      (input.judgement === 'accepted' && task.rubric.some(rule => !checked.includes(rule.id)))) throw fail('판정과 피드백을 입력하고 완료 시 모든 기준을 확인해 주세요.', 'MANUAL_INPUT');
    return processHandoff(companyId, eventId, { judgement: input.judgement, feedback: feedbackText, checked });
  }
  function learnerAssignment(companyId, id, identity) {
    const assignment = store.get('assignments', id, companyId);
    if (!assignment || assignment.status === 'revoked' || !(
      assignment.provider === 'teams' ? identity.teams && identity.teams === assignment.teamsUserId :
        identity.slack && identity.slack === assignment.slackUserId
    )) throw Object.assign(new Error('배정된 교육을 찾을 수 없어요.'), { status: 404 });
    return assignment;
  }
  function learnerAssignments(companyId, identity) {
    return store.list('assignments', companyId).filter(assignment => assignment.status !== 'revoked' &&
      (assignment.provider === 'teams' ? identity.teams && assignment.teamsUserId === identity.teams : identity.slack && assignment.slackUserId === identity.slack))
      .flatMap(assignment => {
        const actor = assignment.provider === 'teams' ? identity.teams : identity.slack;
        const items = assignment.items.filter(item => item.actorId === actor);
        const accessible = assignment.sequential ? items.filter(item => item.delivery?.status !== 'pending' || item === items.find(entry => !END.has(entry.status))) : items;
        return items.length ? [{ id: assignment.id, completed: items.filter(item => END.has(item.status)).length, total: items.length, schedule: assignment.schedule,
          items: accessible.map(item => ({ code: item.code, title: item.title, status: item.status, available: item.delivery?.status === 'sent' })) }] : [];
      });
  }
  function learnerContext(companyId, identity, id, code) {
    const assignment = learnerAssignment(companyId, id, identity);
    const item = assignment.items.find(value => value.code === code);
    const actor = assignment.provider === 'teams' ? identity.teams : identity.slack;
    if (!item || item.actorId !== actor || item.delivery?.status !== 'sent') throw fail('발송된 본인 과제를 먼저 선택해 주세요.', 'LEARNER_TASK');
    const task = loadTask(companyId, item);
    const connection = conn(companyId, item.connectionId, item.resourceId, 'disclose');
    const chatId = digest(JSON.stringify([identity.subject, assignment.id, item.code, task.version]));
    const turns = store.get('learnerMentorChats', chatId, companyId)?.turns || [];
    return { assignment, item, task, connection, chatId, turns };
  }
  function currentLearnerAssessment(companyId, item) {
    return item.lastAssessmentId && item.lastAssessmentId === item.currentEventId &&
      (END.has(item.status) || ['held', 'needs_revision'].includes(item.status))
      ? store.get('assessments', item.lastAssessmentId, companyId)?.result : null;
  }
  function learnerCourse(companyId, project, useAI = false) {
    if (project?.status !== 'published') return null;
    const standalone = !project.design?.components?.some(component => ['practice', 'simulation'].includes(component));
    const components = !useAI && standalone ? ['concepts', 'procedure', 'example'] : ['concepts', 'procedure'];
    const allowSection = section => components.includes(section.component) && !section.needsSourceReview && section.sourceRefs?.length &&
      section.sourceRefs.every(ref => {
        const record = store.get('evidence', ref.evidenceId, companyId);
        const reader = record && store.get('connections', record.connectionId, companyId);
        return record?.projectId === project?.id && record.version === ref.version && record.resourceId === ref.resourceId &&
          record.status !== 'revoked' && !record.revoked && record.approved?.disclose !== false && reader?.status === 'active' && reader.approved?.read &&
          reader.approved.disclose && (!useAI || (record.approved?.ai !== false && reader.approved.ai)) &&
          isResourceAllowed(reader, record.metadata?.approvedParent || record.resourceId);
      });
    return { topic: project.design?.topic, goal: project.design?.goal,
      units: Object.entries(project.unitsContent || {}).map(([index, unit]) => ({ unitIndex: Number(index), title: unit.title, sections: unit.sections
        .filter(allowSection).map(({ component, text }) => ({ component, text })) }))
        .filter(unit => unit.sections.length) };
  }
  function mentorCourseEvidence(companyId, task, guide) {
    const project = task.projectId && store.get('projects', task.projectId, companyId);
    const units = learnerCourse(companyId, project, true)?.units || [];
    const text = units.slice(0, 8).map(unit => [unit.title, ...unit.sections.map(section => section.text.slice(0, 1600))].join('\n')).join('\n\n').slice(0, 8000);
    return text ? { evidenceId: guide.evidenceId + ':units', resourceId: task.code + ':units', version: digest(text), title: '발행된 교육 단원', text } : null;
  }
  function mentorWorkScope(item) {
    const resources = (item.workResources || []).map(resource => JSON.stringify([resource.connectionId, resource.resourceId])).sort();
    return digest(JSON.stringify([item.connectionId, item.resourceId, resources]));
  }
  function learnerMentorTurns(companyId, context, forModel = false) {
    if (!featureEnabled('mentor')) return [];
    const { task, item, turns } = context;
    const course = mentorCourseEvidence(companyId, task, mentorEvidence(task));
    const scope = mentorWorkScope(item);
    let canRead = true;
    try { assertWorkApproval(companyId, item); }
    catch { canRead = false; }
    return turns.flatMap(turn => {
      const { grounded, basis, ...safe } = turn;
      if (grounded && (!canRead || !basis || basis.scope !== scope || basis.courseVersion !== (course?.version || null) ||
        (basis.eventId && basis.eventId !== item.currentEventId))) {
        return forModel ? [] : [{ ...safe, answer: '현재 승인된 범위에서 이 답변을 다시 확인할 수 없어요.', grounded: false }];
      }
      if (grounded && forModel && (basis.eventId !== item.currentEventId || basis.status !== item.status)) return [];
      return [{ ...safe, grounded }];
    });
  }
  function learnerTask(companyId, identity, id, code) {
    const context = learnerContext(companyId, identity, id, code);
    const { assignment, item, task, connection } = context;
    const { channel, thread } = executionLocation(connection.provider, item.resourceId);
    const slackUrl = connection.provider === 'slack' && /^[CGD][A-Z0-9]+$/.test(channel || '') && /^\d+\.\d+$/.test(thread || '')
      ? 'https://app.slack.com/archives/' + channel + '/p' + thread.replace('.', '') : null;
    const assessment = currentLearnerAssessment(companyId, item);
    const project = task.projectId && store.get('projects', task.projectId, companyId);
    const communication = assignment.airPremiaPilot && store.get('settings', 'air-comms:' + assignment.id, companyId);
    const workflow = task.workflow || (assignment.airPremiaPilot && code === 'OJT-16' ? airPremiaLearnerWorkflow : null);
    return { code, title: task.title, version: task.version, status: item.status, provider: connection.provider,
      brief: task.learnerBrief, guide: practiceGuide(task.practiceSteps),
      ...(workflow && { workflow }),
      steps: (task.practiceSteps || []).map(({ stage, instruction, destination }) => ({ stage, instruction, destination })),
      starter: typeof task.starter === 'string' ? task.starter : task.starter?.template || task.starter?.text || '',
      rubric: task.rubric.map(rule => rule.label), deadline: assignment.schedule?.dueAt, reportAt: assignment.schedule?.reportAt,
      conditions: assignment.schedule?.conditions,
      holdReason: item.status === 'held' ? '교육 담당자가 연결된 기록을 다시 확인하고 있어요.' : null,
      workUrl: item.delivery?.webUrl || slackUrl, reportStatus: item.reportFeedback?.status || null,
      trainingLinks: [...(task.trainingLinks || []), ...(item.lessonWorkspace?.links || [])],
      ...(task.lessonTools?.simulations?.length && { simulations: task.lessonTools.simulations }),
      ...(communication && { communication: {
        reference: airPremiaReference(assignment.id), apps: communication.enabled,
      } }),
      feedback: assessment?.feedback || '', handoff: { pattern: item.handoff.pattern, receiver: item.handoff.receiver,
        ...(item.handoff.signal && { signal: item.handoff.signal }) },
      mentorEnabled: featureEnabled('mentor'),
      course: learnerCourse(companyId, project), turns: learnerMentorTurns(companyId, context),
      quizzes: featureEnabled('quiz') ? quizzes?.learnerQuizzes(companyId, project, { assignment, item, identity }) || [] : [],
    };
  }
  function learnerQuiz(companyId, identity, id, code, input) {
    if (!featureEnabled('quiz') || !quizzes) throw fail('이해도 평가가 회사 설정에서 꺼져 있어요.', 'FEATURE_DISABLED');
    const { assignment, item, task } = learnerContext(companyId, identity, id, code);
    const project = task.projectId && store.get('projects', task.projectId, companyId);
    return quizzes.learnerSubmit(companyId, project, { assignment, item, identity }, input);
  }
  async function learnerAsk(companyId, identity, id, code, input) {
    if (!featureEnabled('mentor')) throw fail('AI 사수 기능이 회사 설정에서 꺼져 있어요.', 'FEATURE_DISABLED');
    const question = typeof input === 'string' ? input.trim() : '';
    if (!question || question.length > 1200) throw fail('질문을 1,200자 이내로 입력해 주세요.', 'LEARNER_QUESTION');
    const initial = learnerContext(companyId, identity, id, code);
    const { assignment, item, task, connection, chatId } = initial;
    const guide = mentorEvidence(task);
    let answer = practiceHint(task, item, question, reportPattern(item));
    let grounded = false;
    let basis;
    if (typeof ai.help === 'function' && ai.configured?.() !== false && connection.approved?.ai && !END.has(item.status)) {
      try {
        await audience(companyId, item);
        assertWorkApproval(companyId, item);
        const original = await connectors.read(connection, item.resourceId);
        const messages = learnerMessages(original, item).slice(-30);
        const work = await readWork(companyId, item);
        const fresh = learnerContext(companyId, identity, assignment.id, code);
        assertWorkApproval(companyId, fresh.item);
        if (featureEnabled('mentor') && !END.has(fresh.item.status) && mentorWorkScope(item) === mentorWorkScope(fresh.item)) {
          const sharedUnits = mentorCourseEvidence(companyId, task, guide);
          const feedbackText = currentLearnerAssessment(companyId, fresh.item)?.feedback;
          const priorFeedback = feedbackText ? String(feedbackText).slice(0, 1000) : '';
          const evidence = [...(messages.length ? [practiceThread(original, messages)] : []), ...work, guide, ...(sharedUnits ? [sharedUnits] : [])];
          const result = await ai.help({ task: { code, title: task.title }, evidence, companyId, question,
            progress: { status: fresh.item.status, receivedReportFeedback: fresh.item.reportFeedback?.status === 'sent', priorFeedback },
            conversation: learnerMentorTurns(companyId, fresh, true).slice(-5).map(({ question, answer }) => ({ question, answer })),
          });
          if (!result.held && result.feedback?.trim() && validCitations(result, evidence)) {
            answer = result.feedback.trim().slice(0, 3000) + '\n근거: ' + evidenceLocations(evidence, result.sourceRefs);
            grounded = true;
            basis = { courseVersion: sharedUnits?.version || null, scope: mentorWorkScope(fresh.item),
              eventId: fresh.item.currentEventId, status: fresh.item.status };
          }
        }
      } catch { /* The published guide is still available when a live provider is unavailable. */ }
    }
    const current = learnerContext(companyId, identity, assignment.id, code);
    if (!featureEnabled('mentor')) throw fail('AI 사수 기능이 회사 설정에서 꺼져 있어요.', 'FEATURE_DISABLED');
    if (grounded) {
      let canRead = true;
      try { assertWorkApproval(companyId, current.item); }
      catch { canRead = false; }
      if (!canRead || mentorWorkScope(current.item) !== basis.scope || current.item.currentEventId !== basis.eventId || current.item.status !== basis.status ||
        (mentorCourseEvidence(companyId, current.task, guide)?.version || null) !== basis.courseVersion) {
        answer = practiceHint(current.task, current.item, question, reportPattern(current.item));
        grounded = false;
      }
    }
    const turn = { id: randomUUID(), question, answer, grounded, at: now() };
    store.transaction(() => {
      const before = store.get('learnerMentorChats', chatId, companyId)?.turns || [];
      store.put('learnerMentorChats', { id: chatId, companyId, turns: [...before, grounded ? { ...turn, basis } : turn].slice(-40) });
    });
    return turn;
  }
  return {assign,dispatch,handleEvent,processHandoff,retryHandoff,help,roleReply,reconcile,summary,manualReview,readiness,
    bindMicrosoftHandoff, checkMicrosoftHandoff: checkWorkProgress, bindWorkProgress, unbindWorkProgress, checkWorkProgress, updateSchedule,
    learnerAssignments, learnerTask, learnerAsk, learnerQuiz, learnerCourse};
}
