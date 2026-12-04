import Fastify from 'fastify';
import { createCipheriv, createDecipheriv, createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Store } from './store.mjs';
import { PostgresStore } from './postgres-store.mjs';
import { Jobs } from './jobs.mjs';
import { CATALOG } from './catalog.mjs';
import { createAuthoring } from './authoring.mjs';
import { createConnectors, isResourceAllowed, verifySlackSignature } from './connectors.mjs';
import { createAI } from './ai.mjs';
import { createRuntime, trainingSchedule } from './runtime.mjs';
import { createSlackOAuth } from './slack-oauth.mjs';
import { createDocumentOAuth, documentCallbackProviders, documentProviders, documentResource, notionRedirectOverride, trainingGoogleProviders } from './document-oauth.mjs';
import { createGoogleWorkspace } from './google-workspace.mjs';
import { createMicrosoftWorkspace, microsoftWorkspaceProviders } from './microsoft-workspace.mjs';
import { createStorageApps } from './storage-apps.mjs';
import { createTypeform } from './typeform.mjs';
import { createSlackPoller } from './slack-poll.mjs';
import { importDemoTask } from './demo-task.mjs';
import { createAirPremiaCourse, createDemoCourse, publishDemoCourse } from './demo-course.mjs';
import { createGeminiMentor, validateGeminiKey } from './gemini-mentor.mjs';
import { handleAuthoring, getPublishedBundle, saveAuthoringInput } from '../vendor/authoring/server.mjs';
import { importAuthoringPublication } from './authoring-bridge.mjs';
import { createOjtSupabase } from './supabase-ojt.mjs';
import { createSharePointWorkspace, normalizeSharePointSiteUrl } from './sharepoint-workspace.mjs';
import { createMicrosoftLists } from './microsoft-lists.mjs';
import { createPlannerHandoff } from './planner-handoff.mjs';
import { createOutlookExecution } from './outlook-execution.mjs';
import { createMicrosoftNativeHandoff, createMicrosoftHandoffPoller } from './microsoft-native-handoff.mjs';
import { httpsPublicOrigin, preonMountPath } from './public-origin.mjs';
import { readProjectFolder } from './project-folder.mjs';
import { createWorkManagement, WORK_MANAGEMENT_PROVIDERS } from './work-management.mjs';
import { evaluateWorkProgress, progressProviders } from './work-progress.mjs';
import { createKoreanWorkApps, koreanWorkProviders, koreanWorkResource } from './korean-work-apps.mjs';
import { companyEducationFeatures, educationFeatures } from './company-education-features.mjs';
import { createEducationQuiz } from './education-quiz.mjs';
import { createEducationEnrollments } from './education-enrollments.mjs';
import { providerSetupLinks } from './app-connection-setup.mjs';
import { airPremiaPrograms, airPremiaBrief, airPremiaLearnerWorkflow, airPremiaPracticeSteps } from '../public/air-premia-profile.js';
import { createAirPremiaGoogle } from './air-premia-google.mjs';
import { airPremiaGuideText, prepareAirPremiaNotion } from './air-premia-notion.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const safeError = error => String(error.message || '처리하지 못했습니다.').replace(/(?:sk-|xox[baprs]-)[A-Za-z0-9_-]+/g, '[비공개]').slice(0, 700);
const reject = (status, message) => { throw Object.assign(new Error(message), { status }); };
const stamp = () => new Date().toISOString();
const siteProviders = new Set(['sharepoint', 'microsoft-lists']);
const microsoftReadProviders = new Set(['graph', 'forms-workbook', ...siteProviders, ...Object.keys(microsoftWorkspaceProviders)]);
const folderUploadLimit = 12 * 1024 * 1024;
const mailAddress = input => typeof input === 'string' && input.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.trim()) ? input.trim().toLowerCase() : null;

export async function createApp(options = {}) {
  const env = { ...(options.env || process.env) };
  if (env.PUBLIC_URL) {
    const origin = httpsPublicOrigin(env.PUBLIC_URL);
    if (!origin) throw new Error('PUBLIC_URL에는 경로 없는 HTTPS 주소를 설정해 주세요.');
    env.PUBLIC_URL = origin;
  }
  const companyId = env.COMPANY_ID || 'local-company';
  const host = env.HOST || '127.0.0.1';
  const mountPath = preonMountPath(env);
  const adminReturnPath = mountPath ? '/admin/ojt' : '/';
  const jiraServiceLocalOrigin = !env.PUBLIC_URL && host === '127.0.0.1' &&
    env.JIRA_SERVICE_MANAGEMENT_LOCAL_ORIGIN === `http://127.0.0.1:${Number(env.PORT || 5189)}`
    ? env.JIRA_SERVICE_MANAGEMENT_LOCAL_ORIGIN : null;
  if (!jiraServiceLocalOrigin) delete env.JIRA_SERVICE_MANAGEMENT_LOCAL_ORIGIN;
  const microsoftLocalOrigin = !env.PUBLIC_URL && ['127.0.0.1', 'localhost'].includes(host) && env.MICROSOFT_LOCAL_ORIGIN === `http://localhost:${Number(env.PORT || 5189)}` ? env.MICROSOFT_LOCAL_ORIGIN : null;
  if (!microsoftLocalOrigin) delete env.MICROSOFT_LOCAL_ORIGIN;
  const supabase = createOjtSupabase(env, options.supabaseFetch);
  const localMvp = env.OJT_LOCAL_MVP === 'true' && !env.PUBLIC_URL && !supabase && host === '127.0.0.1';
  let mvpDeliveryInProgress = false;
  if (supabase?.storageEnabled && !/^[\w-]{1,100}$/.test(companyId)) throw new Error('교육 파일 저장소에 사용할 회사 ID를 확인해 주세요.');
  const notionRelay = !env.PUBLIC_URL && notionRedirectOverride(env.NOTION_OAUTH_CALLBACK_URL);
  const notionLocalOrigin = !env.PUBLIC_URL && !notionRelay &&
    ['127.0.0.1', 'localhost'].includes(host) && env.NOTION_LOCAL_ORIGIN === 'http://localhost:' + Number(env.PORT || 5189) ? env.NOTION_LOCAL_ORIGIN : null;
  if (!notionLocalOrigin) delete env.NOTION_LOCAL_ORIGIN;
  const notionStartOrigin = notionLocalOrigin || (notionRelay ? 'http://127.0.0.1:' + Number(env.PORT || 5189) : null);
  if (!options.env && !env.PUBLIC_URL && ['127.0.0.1', 'localhost'].includes(host)) {
    const googleFile = resolve(ROOT, '.local/google-oauth-client.json');
    let client;
    try { client = JSON.parse(await readFile(googleFile, 'utf8')).installed; }
    catch (error) { if (error.code !== 'ENOENT') throw new Error('로컬 Google OAuth 설정 파일을 확인해 주세요.'); }
    if (client && /^[0-9A-Za-z-]+\.apps\.googleusercontent\.com$/.test(client.client_id || '') && client.client_secret) {
      env.GOOGLE_CLIENT_ID = client.client_id;
      env.GOOGLE_CLIENT_SECRET = client.client_secret;
      env.GOOGLE_LOCAL_ORIGIN = 'http://127.0.0.1:' + Number(env.PORT || 5189);
    }
    if (env.GOOGLE_CLIENT_ID || env.NOTION_CLIENT_ID) {
      const path = resolve(ROOT, '.local/oauth-encryption.key');
      if (!env.OAUTH_TOKEN_ENCRYPTION_KEY) {
        await mkdir(dirname(path), { recursive: true });
        try { env.OAUTH_TOKEN_ENCRYPTION_KEY = (await readFile(path, 'utf8')).trim(); }
        catch (error) {
          if (error.code !== 'ENOENT') throw error;
          env.OAUTH_TOKEN_ENCRYPTION_KEY = randomBytes(32).toString('base64url');
          await writeFile(path, env.OAUTH_TOKEN_ENCRYPTION_KEY, { mode: 0o600, flag: 'wx' });
        }
      }
    }
  }
  const store = options.store || (env.OJT_DATABASE_URL ? new PostgresStore(env.OJT_DATABASE_URL) : new Store(env.DATABASE_PATH || resolve(ROOT, '.local/gcs9.sqlite')));
  const featureEnabled = key => educationFeatures(store, companyId)[key] !== false;
  const ensureFeature = key => {
    if (!featureEnabled(key)) throw Object.assign(new Error(companyEducationFeatures[key] + ' 기능이 회사 설정에서 꺼져 있어요.'), {
      status: 409, code: 'FEATURE_DISABLED', retryable: false,
    });
  };
  let password = env.ADMIN_PASSWORD;
  if (!supabase && !password) {
    const passwordFile = resolve(ROOT, '.local/admin-password.txt');
    try { password = (await readFile(passwordFile, 'utf8')).trim(); }
    catch {
      password = randomBytes(18).toString('base64url');
      await mkdir(dirname(passwordFile), { recursive: true });
      await writeFile(passwordFile, password + '\n', { mode: 0o600, flag: 'wx' });
    }
  }
  const localDemoPassword = password === '0000' && !env.PUBLIC_URL && ['127.0.0.1', '::1', 'localhost'].includes(host);
  if (!supabase && password.length < 12 && !localDemoPassword) throw new Error('관리자 비밀번호는 12자 이상으로 설정해 주세요.');
  const salt = randomBytes(16); const passwordHash = supabase ? null : scryptSync(password, salt, 32);
  const sessions = new Map(); const attempts = new Map();
  const learnerSessions = new Map();
  const mentorSessions = new Map();
  const mentorLocal = !env.PUBLIC_URL && ['127.0.0.1', '::1', 'localhost'].includes(host);
  const slackOAuth = createSlackOAuth({ env, store, companyId, fetchImpl: options.slackFetch });
  const documents = createDocumentOAuth({ env, store, companyId, fetchImpl: options.documentFetch });
  const googleWorkspace = createGoogleWorkspace({ fetchImpl: options.documentFetch });
  const airPremia = env.OJT_AIR_PREMIA === 'true';
  const airPremiaNotionParent = env.AIR_PREMIA_NOTION_PARENT_PAGE_ID?.replaceAll('-', '').toLowerCase();
  const trainingGoogle = createAirPremiaGoogle({ companyId, trainingEmail: mailAddress(env.AIR_PREMIA_GOOGLE_TRAINING_EMAIL),
    fetchImpl: options.documentFetch });
  let preparingTraining = false;
  const selectedTrainingPrograms = () => store.get('settings', 'air-premia-programs', companyId)?.providers ||
    airPremiaPrograms.filter(program => !program.optional).map(program => program.id);
  const microsoftWorkspace = createMicrosoftWorkspace({ fetchImpl: options.documentFetch });
  const sharepoint = createSharePointWorkspace({ fetchImpl: options.documentFetch });
  const microsoftLists = createMicrosoftLists({ fetchImpl: options.documentFetch, resolveSite: sharepoint.site });
  const plannerHandoff = createPlannerHandoff({ fetchImpl: options.documentFetch });
  const outlook = createOutlookExecution({ fetchImpl: options.documentFetch });
  const trainingMailbox = mailAddress(env.OJT_OUTLOOK_TRAINING_MAILBOX);
  const trainingRecipient = mailAddress(env.OJT_OUTLOOK_TRAINING_RECIPIENT);
  const outlookPilot = env.OJT_OUTLOOK_PILOT === 'true' && trainingMailbox && trainingRecipient && trainingMailbox !== trainingRecipient;
  const storage = createStorageApps({ fetchImpl: options.documentFetch });
  const typeform = createTypeform({ fetchImpl: options.documentFetch });
  const workManagement = createWorkManagement({ fetchImpl: options.documentFetch });
  const koreanWorkApps = createKoreanWorkApps({ fetchImpl: options.documentFetch });
  const connectors = options.connectors || createConnectors({ env, fetchImpl: options.connectorFetch, slackToken: slackOAuth.token, documentToken: documents.token });
  const mentorKeyFile = resolve(ROOT, '.local/mentor-encryption.key');
  async function mentorEncryptionKey() {
    try { return await readFile(mentorKeyFile); }
    catch (error) {
      if (error.code !== 'ENOENT') throw error;
      await mkdir(dirname(mentorKeyFile), { recursive: true });
      const bytes = randomBytes(32);
      try { await writeFile(mentorKeyFile, bytes, { mode: 0o600, flag: 'wx' }); return bytes; }
      catch (writeError) { if (writeError.code !== 'EEXIST') throw writeError; return readFile(mentorKeyFile); }
    }
  }
  let managedKey;
  let mentorKeyError = false;
  const savedMentor = store.get('settings', 'gemini-mentor', companyId);
  if (savedMentor?.encrypted) {
    try {
      const encrypted = Buffer.from(savedMentor.encrypted, 'base64');
      const decipher = createDecipheriv('aes-256-gcm', await readFile(mentorKeyFile), encrypted.subarray(0, 12));
      decipher.setAuthTag(encrypted.subarray(12, 28));
      managedKey = Buffer.concat([decipher.update(encrypted.subarray(28)), decipher.final()]).toString('utf8');
    } catch { mentorKeyError = true; }
  }
  const ai = options.ai || createAI({
    env, fetchImpl: options.aiFetch, geminiFetchImpl: options.geminiFetch, getGeminiKey: () => managedKey,
    getProvider: () => store.get('settings', 'ojt-ai-provider', companyId)?.provider || env.OJT_AI_PROVIDER,
  });
  const aiStatus = () => ai.status?.() || { provider: 'openai', model: env.OPENAI_MODEL || null,
    configured: Boolean(env.OPENAI_API_KEY && env.OPENAI_MODEL) };
  const mentor = createGeminiMentor({
    apiKey: env.GEMINI_API_KEY, getManagedKey: () => managedKey, fetchImpl: options.geminiFetch,
    loadDemo: async () => JSON.parse(await readFile(resolve(ROOT, 'docs/OJT-10-Codex-데모.json'), 'utf8')),
  });
  const jobs = new Jobs({ store, companyId });
  const authoring = createAuthoring({ store, connectors, ai, enqueue: jobs.enqueue });
  const quizzes = createEducationQuiz({ store, ai });
  const readMicrosoftHandoff = createMicrosoftNativeHandoff({ fetchImpl: options.documentFetch, getToken: documents.token });
  const readWorkProgress = async (connection, binding) => {
    try {
      return evaluateWorkProgress(await connectors.read(connection, binding.resourceId, undefined, { statusOnly: true, code: binding.code }), binding);
    } catch (error) {
      const reason = error.code || 'WORK_READ_FAILED';
      return { status: 'held', reason, invalidated: /(?:_404|_403|PERMISSION|ACCESS_REVOKED)$/.test(reason) };
    }
  };
  const localSlackTestEnabled = !env.PUBLIC_URL && ['127.0.0.1', '::1', 'localhost'].includes(host) && /^[CG][A-Z0-9]+$/.test(env.OJT_TEST_SLACK_CHANNEL || '');
  const localSlackTest = connection => localSlackTestEnabled && connection.id === findDemoSlackConnection()?.id;
  const realAirPremia = airPremia && env.OJT_AIR_PREMIA_REAL === 'true';
  const practiceOrigin = httpsPublicOrigin(env.PUBLIC_URL) || (localMvp && /^http:\/\/127\.0\.0\.1:\d{4,5}$/.test(env.GOOGLE_LOCAL_ORIGIN || '') ? env.GOOGLE_LOCAL_ORIGIN : null);
  async function prepareAirPremiaLesson(assignment, item, task) {
    const tools = task.lessonTools || {};
    const links = [];
    if (tools.gmail) links.push({ label: '가상 회신 작성 · Gmail', url: 'https://mail.google.com/mail/u/0/#drafts' });
    if (tools.calendar) links.push({ label: '교육 일정 작성 · Google Calendar', url: 'https://calendar.google.com/calendar/' });
    for (const simulation of tools.simulations || []) {
      if (practiceOrigin) links.push({ label: simulation.label, url: practiceOrigin + '/employee/practice/' + simulation.id + '?mode=' + simulation.mode });
    }
    if (!realAirPremia) return { links, workResources: [] };
    const email = mailAddress(assignment.learnerId);
    if (!email || !/^[UW][A-Z0-9]+$/.test(item.actorId || '') || assignment.slackUserId !== item.actorId) {
      reject(409, '지정한 Slack 입사자와 별도의 Google 교육 실습자 계정을 확인해 주세요.');
    }
    const installId = authorizedApps()['google-training']?.installId;
    if (!installId) reject(409, '관리자 설정에서 Google 교육 운영 계정을 먼저 연결해 주세요.');
    if (tools.notion) {
      const connection = store.list('connections', companyId).find(row => row.provider === 'notion' &&
        row.status === 'active' && row.approved?.disclose && row.approved?.read &&
        row.resourceIds?.length === 1 && /^[a-f0-9]{32}$/i.test(row.resourceIds[0]));
      if (!connection) reject(409, '입사자가 열람할 Notion 교육 페이지를 연결해 주세요.');
      await connectors.read(connection, connection.resourceIds[0]);
      const guide = store.get('settings', 'air-premia-notion-guide', companyId);
      const url = guide?.connectionId === connection.id ? guide.guide.url : 'https://www.notion.so/' + connection.resourceIds[0];
      links.push({ label: '공통교육 참고 페이지 · Notion', url });
    }
    if (tools.jira) {
      const issue = store.list('connections', companyId).find(row => row.provider === 'jira-service-management' &&
        row.status === 'active' && row.approved?.read && row.approved?.disclose &&
        row.resourceIds?.length === 1 && store.get('capabilities', row.id, companyId)?.sourceRead);
      const site = URL.parse(issue?.sourceLocation || '');
      const key = issue?.resourceIds[0].split(':').at(-1);
      if (!site || site.protocol !== 'https:' || site.port || site.username || site.password ||
        !/^[a-z0-9-]+\.atlassian\.net$/.test(site.hostname) || !/^[A-Z][A-Z0-9_]*-\d+$/.test(key || '')) {
        reject(409, '입사자가 볼 수 있는 Jira Service Management 교육 요청을 먼저 연결해 주세요.');
      }
      const resource = await connectors.read(issue, issue.resourceIds[0]);
      const portal = URL.parse(resource.metadata?.portalUrl || '');
      const portalRoot = portal?.origin === site.origin && /^\/servicedesk\/customer\/portal\/\d+\//.test(portal.pathname)
        ? portal.origin + portal.pathname.replace(/\/[^/]+\/?$/, '') : null;
      links.push({ label: '교육용 지원 요청·상태 확인 · Jira', url: portalRoot ? portal.href : site.origin + '/browse/' + key });
      if (task.code === 'OJT-19' && portalRoot) links.push({ label: '교육용 IT 지원 요청 열기 · Jira', url: portalRoot });
    }
    const token = await documents.token(installId);
    let materials = store.get('settings', 'air-premia-materials', companyId)?.materials;
    if (!materials?.folders?.[4]?.id) {
      materials = await trainingGoogle.prepare(token, []);
      store.put('settings', { id: 'air-premia-materials', companyId, materials });
    }
    const files = await trainingGoogle.lessonWorkspace(token, materials, email, assignment.id, task);
    const resources = await Promise.all([files.doc, files.sheet].filter(Boolean).map(async resourceId => {
      const id = createHash('sha256').update(JSON.stringify([companyId, assignment.id, item.code, resourceId])).digest('hex');
      const connection = { id, companyId, provider: 'google', name: task.title + ' 작업본', status: 'active',
        documentInstallId: installId, resourceIds: [resourceId], approved: { read: true, transform: false, ai: false, disclose: false } };
      const capabilities = await connectors.probe(connection);
      if (!capabilities.practiceRead) reject(409, '생성한 Google 작업본의 읽기 권한을 확인해 주세요.');
      return { connection, capabilities, resourceId };
    }));
    store.transaction(() => {
      for (const { connection, capabilities } of resources) {
        store.put('connections', connection);
        store.put('capabilities', { ...capabilities, id: connection.id, companyId, connectionId: connection.id });
      }
    });
    return { links: [...files.resources, ...links], workResources: resources.map(({ connection, resourceId }) => ({ connectionId: connection.id, resourceId })) };
  }
  const runtime = createRuntime({ store, connectors, ai, quizzes, enqueue: jobs.enqueue, readMicrosoftHandoff, readWorkProgress, localSlackTest,
    prepareLessonWorkspace: prepareAirPremiaLesson,
    readTrainingWork: async training => trainingGoogle.mentorEvidence(await documents.token(training.installId), training),
    learnerOrigin: supabase && env.PUBLIC_URL, learnerPath: mountPath ? '/employee/ojt' : '/learner',
    featureEnabled, demoCardDelayMs: options.demoCardDelayMs, verifyPublication: ref => {
    try { return getPublishedBundle(ref.code, ref.version).assignment.id === ref.id; } catch { return false; }
  } });
  const enrollments = createEducationEnrollments({ store, quizzes, learnerCourse: runtime.learnerCourse, featureEnabled });
  const teamsPilot = env.OJT_TEAMS_PILOT === 'true';
  const poller = createSlackPoller({ store, companyId, connectors, enqueue: jobs.enqueue, allowSlack: false, allowTeams: teamsPilot,
    localSlackTest,
  });
  const microsoftPoller = createMicrosoftHandoffPoller({ store, companyId, runtime });
  function recipient(input) {
    const learnerId = typeof input?.learnerId === 'string' ? input.learnerId.trim() : '';
    const slackUserId = typeof input?.slackUserId === 'string' ? input.slackUserId.trim() : '';
    if (!learnerId || learnerId.length > 120 || !/^[UW][A-Z0-9]+$/.test(slackUserId)) reject(400, '입사자 식별자와 Slack 사용자 ID를 입력해 주세요.');
    return { learnerId, slackUserId };
  }
  function queueCourse(projectId, company, target) {
    return jobs.enqueue('course.publish-assign', { projectId, target }, company, `course:${projectId}:${target.learnerId}:${target.slackUserId}`);
  }
  jobs.handlers = {
    'authoring.collect': (p, c) => {
      ensureFeature('workApps'); ensureFeature('collect');
      return authoring.collectProject(c, p.projectId);
    },
    'authoring.generate': async (p, c) => {
      const project = store.get('projects', p.projectId, c);
      ensureFeature('practice');
      if (project?.design?.components.includes('simulation')) ensureFeature('simulation');
      if (!p.fromOriginal && project?.draftMethod !== 'original') ensureFeature('authoring');
      const result = await authoring.generateProject(c, p.projectId, { retryDraft: p.retryDraft, fromOriginal: p.fromOriginal });
      const plan = store.get('coursePlans', p.projectId, c);
      if (plan) queueCourse(p.projectId, c, plan.target);
      return result;
    },
    'course.publish-assign': async ({ projectId, target }, c) => {
      const validation = authoring.validatePublish(c, projectId);
      const project = store.get('projects', projectId, c);
      if (!validation.ready && !(project?.status === 'published' && validation.tasks.length === 0)) {
        throw Object.assign(new Error(validation.blockers[0]?.message || '발행 조건을 확인해 주세요.'), { retryable: false });
      }
      const codes = new Set([
        ...store.list('tasks', c).filter(task => task.status === 'published' && task.mode !== 'demo').map(task => task.code),
        ...validation.tasks.map(task => task.code),
      ]);
      if (CATALOG.some(task => !codes.has(task.code))) {
        throw Object.assign(new Error('정식 과정은 28개 과제가 준비되면 배정할 수 있어요. 현재 준비: ' + codes.size + '/28'), { retryable: false });
      }
      if (validation.ready) authoring.publish(c, projectId);
      const assignment = await runtime.assign(c, target);
      return { assignmentId: assignment.id };
    },
    'runtime.dispatch': (p, c) => runtime.dispatch(c, p.assignmentId),
    'runtime.handoff': (p, c) => runtime.processHandoff(c, p.eventId),
    'runtime.event': (p, c) => runtime.handleEvent(c, p.event),
    'runtime.help': (p, c) => runtime.help(c, p),
    dispatch: (p, c) => runtime.dispatch(c, p.assignmentId),
    handoff: (p, c) => runtime.processHandoff(c, p.eventId),
    help: (p, c) => runtime.help(c, p),
    roleReply: (p, c) => runtime.roleReply(c, p),
    'connection.probe': async (p, c) => {
      const connection = store.get('connections', p.connectionId, c);
      const capabilities = await connectors.probe({ ...connection, probePost: false });
      // Read/event verification must not erase independently verified posting.
      const previous = store.get('capabilities', connection.id, c);
      capabilities.resources = capabilities.resources?.map(r => ({ ...r, post: previous?.resources?.find(old => old.resourceId === r.resourceId)?.post || false }));
      capabilities.post = capabilities.resources?.some(r => r.post) || false;
      return store.put('capabilities', { ...capabilities, id: connection.id, companyId: c, connectionId: connection.id, verifiedAt: stamp() });
    },
  };

  const projectConnection = c => Boolean(c.slackInstallId || c.documentInstallId ||
    (!env.PUBLIC_URL && ['127.0.0.1', '::1', 'localhost'].includes(host) &&
      env.SLACK_BOT_TOKEN && env.OJT_TEST_SLACK_CHANNEL && c.provider === 'slack' &&
      c.credentialEnv === 'SLACK_BOT_TOKEN' && c.trainingResourceId === env.OJT_TEST_SLACK_CHANNEL &&
      c.resourceIds?.length === 1 && c.resourceIds[0] === c.trainingResourceId));
  const managedWorkApp = provider => Object.hasOwn(koreanWorkProviders, provider) && koreanWorkProviders[provider].credentialEnv;
  const managedReady = provider => Boolean(managedWorkApp(provider) && env[managedWorkApp(provider)]?.trim());
  function resourceInstallation(id) {
    const record = store.get('documentInstalls', id, companyId);
    if (record?.managedWorkApp === true && !record.revokedAt) {
      if (!managedReady(record.provider)) reject(409, '서비스 운영자가 업무앱 연결을 먼저 설정해야 해요.');
      return record;
    }
    return { provider: documents.provider(id) };
  }
  const publicConnection = c => {
    const { credentialEnv, readCredentialEnv, ...rest } = c;
    return { ...rest, capabilities: store.get('capabilities', c.id, companyId) || null };
  };
  function startAppConnection(provider, sessionId, incoming) {
    if (provider === 'slack') return slackOAuth.start(sessionId);
    if (!documentProviders.includes(provider) && !(airPremia && trainingGoogleProviders.includes(provider))) reject(404, '이 업무앱 연결은 아직 지원하지 않아요.');
    const providerLocalOrigins = { notion: notionStartOrigin, 'jira-service-management': jiraServiceLocalOrigin };
    const localOrigin = microsoftReadProviders.has(provider) ? microsoftLocalOrigin : providerLocalOrigins[provider];
    if (localOrigin && `http://${incoming}` !== localOrigin) reject(409, '등록한 로컬 관리자 주소에서 연결을 시작해 주세요.');
    return documents.start(provider, sessionId);
  }
  const metadata = e => { const { text, ...rest } = e; return rest; };
  const observerIds = input => {
    if (input === undefined) return [];
    if (!Array.isArray(input) || input.length > 50 || input.some(id => typeof id !== 'string' || !/^[UW][A-Z0-9]+$/.test(id))) reject(400, '운영자 ID는 Slack 사용자 ID로 최대 50개 지정해 주세요.');
    return [...new Set(input)];
  };
  function authorizedApps() {
    const installs = store.list('documentInstalls', companyId).filter(record => !record.revokedAt &&
      (record.managedWorkApp ? managedReady(record.provider) : documents.enabled(record.provider)));
    const apps = Object.fromEntries(installs.map(({ provider, id }) => [provider, { installId: id }]));
    const slack = slackOAuth.configured && store.list('slackInstalls', companyId).filter(record => !record.revokedAt).at(-1);
    if (slack) apps.slack = { installId: slack.id };
    return apps;
  }
  function disconnectAllApps() {
    const result = store.transaction(() => {
      const revokedAt = stamp();
      const connections = store.list('connections', companyId)
        .filter(c => c.status !== 'revoked' && (projectConnection(c) || Object.hasOwn(providerSetupLinks, c.provider)));
      let installations = 0;
      for (const collection of ['documentInstalls', 'slackInstalls']) {
        for (const row of store.list(collection, companyId)) {
          if (row.revokedAt) continue;
          const { sealed, ...remaining } = row;
          store.put(collection, { ...remaining, revokedAt });
          installations++;
        }
      }
      for (const connection of connections) {
        store.put('connections', { ...connection, status: 'revoked',
          approved: { read: false, transform: false, ai: false, disclose: false },
          handoffVerifiedAt: null, handoffVerifiedResourceId: null });
        store.put('capabilities', { id: connection.id, connectionId: connection.id, companyId,
          sourceRead: false, practiceRead: false, post: false, handoff: false });
      }
      const counts = { connections: connections.length, installations };
      store.audit(companyId, 'app_connections.disconnected_all', counts);
      return counts;
    });
    documents.cancelPending();
    slackOAuth.cancelPending();
    runtime.reconcile(companyId);
    return result;
  }
  function overview() {
    runtime.reconcile(companyId);
    const sequentialCourse = airPremia && createAirPremiaCourse(store, companyId);
    const apps = authorizedApps();
    const tasks = store.list('tasks', companyId);
    const assignments = store.list('assignments', companyId);
    const events = store.list('events', companyId);
    const published = new Set(tasks.filter(t => t.status === 'published' && t.mode !== 'demo').map(t => t.code)).size;
    const readiness = runtime.readiness(companyId);
    const agentAI = aiStatus();
    const pilot = airPremia && assignments.filter(row => row.airPremiaPilot && row.status !== 'revoked').at(-1);
    return {
      companyId, catalog: CATALOG, progressProviders, projects: store.list('projects', companyId), tasks,
      companyApps: store.get('settings', 'company-apps', companyId)?.providers || [],
      ...(airPremia && { airPremia: { selected: selectedTrainingPrograms(), preparing: preparingTraining,
        sequentialCourseId: sequentialCourse.id,
        sequenceSetup: sequenceSetup(apps),
        pilot: pilot ? { status: pilot.status, completed: pilot.completed, total: pilot.items.length,
          pendingReview: pilot.items.some(item => item.status === 'manual_pending') } : null,
        slackChannelSetup: env.AIR_PREMIA_SLACK_AUTO_CHANNEL === 'true' && !env.AIR_PREMIA_SLACK_CHANNEL_ID,
        materials: store.get('settings', 'air-premia-materials', companyId)?.materials || null,
        notionGuide: store.get('settings', 'air-premia-notion-guide', companyId)?.guide || null } }),
      educationFeatures: educationFeatures(store, companyId), educationFeatureLabels: companyEducationFeatures,
      quizAttempts: store.list('educationQuizAttempts', companyId).map(({ assignmentId, code, unitIndex, correct, total, passed, updatedAt }) =>
        ({ assignmentId, code, unitIndex, correct, total, passed, updatedAt })),
      gaps: store.list('gaps', companyId), assignments, demoCourses: store.list('demoCourses', companyId),
      connections: store.list('connections', companyId).filter(projectConnection).map(publicConnection), authorizedApps: apps,
      jobs: store.list('jobs', companyId).slice(-100).map(({ payload, result, ...j }) => j),
      events: events.filter((e, index) => e.status === 'manual_pending' || index >= events.length - 30).map(({ text, evidence, ...e }) => e),
      readiness,
      summary: { published, ready: readiness.filter(entry => entry.ready).length, assigned: assignments.filter(a => a.mode !== 'integration-test').length, completed: assignments.filter(a => a.mode !== 'integration-test' && a.status === 'completed').length,
        blocked: store.list('projects', companyId).filter(p => /failed|blocked|gap|hold/.test(p.status)).length },
      setup: { localMvp, aiConfigured: agentAI.configured, aiModel: agentAI.model, aiProvider: agentAI.provider, mentorConfigured: mentor.configured(), mentorKeyError, slackEventsConfigured: Boolean(env.SLACK_SIGNING_SECRET && env.PUBLIC_URL), slackOAuthConfigured: slackOAuth.configured, ojtStorage: Boolean(supabase?.storageEnabled),
        documentOAuth: Object.fromEntries([...documentProviders, ...(airPremia ? trainingGoogleProviders : [])].map(p => [p, documents.enabled(p)])), teamsPilot: teamsPilot && documents.enabled('teams'), outlookPilot: Boolean(outlookPilot && documents.enabled('outlook-mail')),
        managedWorkApps: Object.fromEntries(Object.keys(koreanWorkProviders).filter(managedWorkApp).map(provider => [provider, managedReady(provider)])),
        slackTestConnectionId: findDemoSlackConnection()?.id || null,
        notionSetup: { oauthApp: Boolean(env.NOTION_CLIENT_ID && env.NOTION_CLIENT_SECRET), localOrigin: notionLocalOrigin, startOrigin: notionStartOrigin, httpsCallback: Boolean(env.PUBLIC_URL?.startsWith('https://') || notionRelay) } },
    };
  }
  function findDemoSlackConnection() {
    const channel = env.OJT_TEST_SLACK_CHANNEL;
    if (!/^[CG][A-Z0-9]+$/.test(channel || '')) return null;
    return store.list('connections', companyId).find(c => c.provider === 'slack' && projectConnection(c) && c.status === 'active' && c.trainingResourceId === channel);
  }
  function demoSlackConnection() {
    const connection = findDemoSlackConnection();
    if (!connection) reject(409, 'Slack 테스트 채널을 먼저 연결해 주세요.');
    return connection;
  }
  function sequenceSetup(apps = authorizedApps()) {
    const channel = findDemoSlackConnection();
    const problems = [];
    if (!featureEnabled('practice') || !featureEnabled('manualReview')) {
      problems.push('회사 설정에서 실습 과제와 담당자 직접 평가를 켜 주세요.');
    }
    if (!channel) problems.push('Slack 비공개 교육 채널을 먼저 연결해 주세요.');
    const recipient = realAirPremia && channel ? configuredSequenceRecipient(channel, apps) : null;
    if (realAirPremia) {
      if (!recipient) {
        problems.push('지정된 Slack 실습자와 Google 실습자 계정을 확인해 주세요.');
      }
      if (!apps['google-training']?.installId) problems.push('Google 교육 운영 계정을 연결해 주세요.');
    }
    return {
      ready: !problems.length, problems,
      channel: channel ? { label: channel.sourceLabel || channel.name || '비공개 교육 채널', id: channel.trainingResourceId } : null,
      recipient: recipient?.slackUserId || null,
      requiresRecipientEmail: Boolean(realAirPremia && recipient && !recipient.email),
    };
  }
  function configuredSequenceRecipient(channel, apps) {
    const slackUserId = env.AIR_PREMIA_SLACK_LEARNER_ID;
    const email = mailAddress(env.AIR_PREMIA_GOOGLE_LEARNER_EMAIL);
    if (slackUserId) return /^[UW][A-Z0-9]+$/.test(slackUserId) ? { slackUserId, email } : null;
    const previous = store.list('assignments', companyId).findLast(assignment => assignment.airPremiaPilot &&
      assignment.status !== 'revoked' && /^[UW][A-Z0-9]+$/.test(assignment.slackUserId || '') &&
      assignment.items?.some(item => item.code === 'OJT-16' && item.connectionId === channel.id &&
        item.delivery?.status === 'sent' && item.resourceId?.startsWith(channel.trainingResourceId + ':')));
    const item = previous?.items.find(row => row.code === 'OJT-16' && row.connectionId === channel.id);
    const training = item && store.get('tasks', item.taskId, companyId)?.googleTraining;
    return training?.folderId && training.installId === apps['google-training']?.installId
      ? { slackUserId: previous.slackUserId, email, training } : null;
  }
  async function session(req) {
    const id = req.headers.cookie?.split(';').map(x => x.trim()).find(x => x.startsWith('gcs_session='))?.slice(12);
    const value = sessions.get(id);
    if (value && value.expires > Date.now() && (!supabase || await supabase.allowed(value.accessToken, companyId))) return { ...value, id };
    if (id) { sessions.delete(id); mentor.clearKey(id); }
    return null;
  }
  function json(res, status, data, headers = {}) { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers }); res.end(JSON.stringify(data)); }
  async function body(req, raw = false, limit = 1024 * 1024) {
    let length = 0; const buffers = [];
    for await (const part of req) { length += part.length; if (length > limit) reject(413, '요청이 너무 큽니다.'); buffers.push(part); }
    const value = Buffer.concat(buffers).toString('utf8');
    if (raw) return value;
    if (!value) return {};
    if (!String(req.headers['content-type'] || '').startsWith('application/json')) reject(415, 'JSON 요청만 지원합니다.');
    try { return JSON.parse(value); } catch { reject(400, '요청 형식을 확인해 주세요.'); }
  }
  function locationResource(connection, location) {
    if (connection.resourceIds.includes(location)) return location;
    if (connection.provider === 'notion') {
      const id = documentResource('notion', location);
      const approved = connection.resourceIds.find(r => r.replaceAll('-', '').toLowerCase() === id);
      if (!approved) reject(403, '이 Notion 페이지는 승인 목록에 없습니다. Notion 연결에서 페이지를 추가해 주세요.');
      return approved;
    }
    let url;
    try { url = new URL(location); } catch { reject(400, '승인된 리소스 ID 또는 업무앱 링크를 입력해 주세요.'); }
    let resource;
    if (connection.provider === 'slack' && url.protocol === 'https:' && !url.username && !url.password && /(^|\.)slack\.com$/.test(url.hostname)) {
      const match = url.pathname.match(/^\/archives\/([CGD][A-Z0-9]+)(?:\/p(\d{7,}))?\/?$/);
      if (match) {
        const thread = url.searchParams.get('thread_ts') || (match[2] ? `${match[2].slice(0, -6)}.${match[2].slice(-6)}` : null);
        if (!thread || /^\d+\.\d{6}$/.test(thread)) resource = thread ? `${match[1]}:${thread}` : match[1];
      }
    }
    if (['google', 'teams'].includes(connection.provider)) resource = documentResource(connection.provider, location);
    if (location === connection.sourceLocation && connection.resourceIds.length === 1) resource = connection.resourceIds[0];
    if (!resource || !isResourceAllowed(connection, resource)) reject(403, '이 위치는 승인 목록에 없습니다. 연결 설정에서 읽을 위치를 먼저 지정해 주세요.');
    return resource;
  }
  function additionalProjectSource(input) {
    if (!input) return null;
    const connection = store.get('connections', input.connectionId, companyId);
    if (!connection || connection.status !== 'active' || !projectConnection(connection)) reject(400, '추가 자료를 읽을 연결을 먼저 선택해 주세요.');
    const location = typeof input.location === 'string' ? input.location.trim() : '';
    return { connectionId: connection.id, resourceId: locationResource(connection, location), location, period: sourcePeriod(input.period) };
  }
  function sourcePeriod(input) {
    if (!input?.from && !input?.to) return null;
    function kstDay(value) {
      if (value == null || value === '') return null;
      if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) reject(400, '수집할 시작일과 종료일을 확인해 주세요.');
      const time = Date.parse(value + 'T00:00:00+09:00');
      if (!Number.isFinite(time) || new Date(time + 9 * 3600000).toISOString().slice(0, 10) !== value) reject(400, '수집할 날짜를 확인해 주세요.');
      return time;
    }
    const from = kstDay(input.from);
    const end = kstDay(input.to);
    if (from != null && end != null && from > end) reject(400, '수집 시작일은 종료일보다 늦을 수 없어요.');
    return { from, until: end == null ? null : end + 86400000 };
  }
  function additionalProjectSources(input) {
    const sources = input.additionalSources ?? (input.additionalSource ? [input.additionalSource] : []);
    if (!Array.isArray(sources) || sources.length > 8 || sources.some(source => !source || typeof source !== 'object')) {
      reject(400, '프로젝트마다 추가 자료 위치를 최대 8곳 선택해 주세요.');
    }
    return sources.map(additionalProjectSource);
  }
  async function slackWebhook(req, res) {
    const raw = await body(req, true);
    if (!env.SLACK_SIGNING_SECRET || !verifySlackSignature(raw, req.headers, env.SLACK_SIGNING_SECRET)) reject(401, 'Slack 서명을 확인하지 못했습니다.');
    let data; try { data = JSON.parse(raw); } catch { reject(400, '이벤트 형식이 올바르지 않습니다.'); }
    if (data.type === 'url_verification') return json(res, 200, { challenge: data.challenge });
    if (data.type !== 'event_callback') return json(res, 200, { received: true });
    const ev = data.event || {};
    const retracted = ['message_changed', 'message_deleted'].includes(ev.subtype);
    const message = ev.subtype === 'message_changed' ? ev.message : ev.subtype === 'message_deleted' ? ev.previous_message : ev;
    const actorId = message?.user;
    const messageTs = message?.ts || ev.deleted_ts;
    const threadTs = message?.thread_ts || messageTs;
    if (message?.bot_id || (ev.subtype && !retracted) || ev.type !== 'message' || !actorId || !ev.channel || !messageTs) return json(res, 200, { received: true });
    const connections = store.list('connections', companyId).filter(c => c.provider === 'slack' && c.slackInstallId && c.status === 'active' && c.slackTeamId === data.team_id);
    const connection = connections.find(c => c.resourceIds.includes(ev.channel) || c.resourceIds.includes(`${ev.channel}:${threadTs}`));
    if (!connection) return json(res, 200, { received: true, ignored: true });
    if (!data.event_id) reject(400, '이벤트 ID가 없습니다.');
    if (!connection.handoffVerifiedAt && !retracted && connection.trainingResourceId === ev.channel) {
      store.transaction(() => {
        store.put('connections', { ...connection, handoffVerifiedAt: stamp(), handoffVerifiedResourceId: ev.channel });
        const cap = store.get('capabilities', connection.id, companyId);
        if (cap) store.put('capabilities', { ...cap, handoff: true, resources: (cap.resources || []).map(r => r.resourceId === ev.channel ? { ...r, handoff: true } : r) });
        store.audit(companyId, 'connection.handoff_verified', { connectionId: connection.id, resourceId: ev.channel });
      });
    }
    const normalized = { id: data.event_id, connectionId: connection.id, resourceId: `${ev.channel}:${threadTs}`, actorId,
      action: retracted ? ev.subtype : 'message', text: message?.text || '', messageTs, version: message?.edited?.ts || messageTs,
      occurredAt: Number(ev.event_ts || ev.ts || messageTs) * 1000 };
    jobs.enqueue('runtime.event', { event: normalized }, companyId, `slack-event:${normalized.id}`);
    json(res, 200, { received: true });
  }
  const web = Fastify({ bodyLimit: 1024 * 1024, exposeHeadRoutes: false, routerOptions: { maxParamLength: 1024 } });
  web.removeAllContentTypeParsers();
  web.addContentTypeParser('*', { parseAs: 'buffer' }, (_request, bytes, done) => done(null, bytes));
  web.setErrorHandler((error, _request, reply) => {
    const status = error.statusCode || 500;
    return reply.code(status).header('Cache-Control', 'no-store').send({
      error: status === 413 ? '요청이 너무 큽니다.' : status >= 500 ? '요청을 처리하지 못했습니다.' : '요청 형식을 확인해 주세요.',
      code: 'request_failed',
    });
  });
  const handleRequest = async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
    try {
      const expectedHost = env.PUBLIC_URL ? new URL(env.PUBLIC_URL).host : null;
      const incoming = String(req.headers.host || '');
      if (expectedHost ? incoming !== expectedHost : !/^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(incoming)) reject(403, '허용되지 않은 호스트입니다.');
      const url = new URL(req.url, `http://${incoming}`); const path = url.pathname; const method = req.method;
      if (path === '/api/webhooks/slack' && method === 'POST') return await slackWebhook(req, res);
      const documentCallback = path.match(/^\/api\/document-oauth\/([a-z-]+)\/callback$/);
      if (documentCallback && documentCallbackProviders.has(documentCallback[1]) && method === 'GET') {
        const auth = await session(req);
        let fragment = 'document-error';
        if (auth) {
          try {
            const result = await documents.finishCallback(documentCallback[1], auth.id, url.searchParams);
            fragment = 'document-install=' + result.id + '&provider=' + result.provider;
          } catch { /* Retry with a fresh authorization. */ }
        }
        res.writeHead(303, { Location: adminReturnPath + '#' + fragment, 'Cache-Control': 'no-store' });
        return res.end();
      }
      if (path === '/api/slack/oauth/callback' && method === 'GET') {
        const auth = await session(req);
        let fragment = 'slack-error';
        if (auth) {
          try { fragment = 'slack-install=' + await slackOAuth.finish(auth.id, url.searchParams); } catch { /* A new approval attempt issues a fresh state. */ }
        }
        res.writeHead(303, { Location: adminReturnPath + '#' + fragment, 'Cache-Control': 'no-store' });
        return res.end();
      }
      if (path === '/api/health') return json(res, 200, { ok: true, service: 'gcs9-ojt' });
      if (['POST', 'PATCH', 'DELETE', 'PUT'].includes(method)) {
        const origin = req.headers.origin;
        const expected = env.PUBLIC_URL ? new URL(env.PUBLIC_URL).origin : `http://${incoming}`;
        if (origin !== expected) reject(403, '관리자 화면에서 다시 시도해 주세요.');
      }
      if (path === '/api/session') return json(res, 200, { authenticated: Boolean(await session(req)), companyId, ...(supabase ? { loginMethod: 'email-otp' } : {}) });
      if (path.startsWith('/api/learner/')) {
        const learnerId = req.headers.cookie?.match(/(?:^|;\s*)gcs_learner=([\w-]+)(?:;|$)/)?.[1];
        const loginRoute = ['/api/learner/login/code', '/api/learner/login'].includes(path);
        const time = Date.now();
        for (const [id, entry] of learnerSessions) if (entry.expires <= time) learnerSessions.delete(id);
        const attempt = (key, limit, duration) => {
          for (const [id, entry] of attempts) if (entry.until <= time) attempts.delete(id);
          const entry = attempts.get(key);
          if (entry?.count >= limit) reject(429, '잠시 뒤 다시 시도해 주세요.');
          attempts.set(key, { count: (entry?.count || 0) + 1, until: entry?.until || time + duration });
        };
        if (loginRoute && method === 'POST') {
          if (!supabase) reject(409, '입사자 이메일 인증이 아직 설정되지 않았어요.');
          attempt(req.socket.remoteAddress + ':' + path, 6, 300000);
          const input = await body(req);
          const email = mailAddress(input.email);
          if (!email) reject(400, '교육에 등록된 이메일을 입력해 주세요.');
          if (path.endsWith('/code')) {
            await supabase.sendCode(email);
            return json(res, 202, { requested: true });
          }
          if (!/^\d{6,10}$/.test(input.code || '')) reject(400, '이메일로 받은 인증 코드를 입력해 주세요.');
          const credential = await supabase.verifyLearner(email, input.code, companyId);
          if (!credential) reject(401, '인증 코드와 입사자 교육 계정을 확인해 주세요.');
          const id = randomBytes(32).toString('base64url');
          learnerSessions.set(id, credential);
          return json(res, 200, { authenticated: true }, { 'Set-Cookie': `gcs_learner=${id}; HttpOnly; SameSite=Strict; Path=${mountPath}/api/learner; Max-Age=${Math.max(0, Math.floor((credential.expires - time) / 1000))}${env.PUBLIC_URL ? '; Secure' : ''}` });
        }
        const credential = learnerSessions.get(learnerId);
        const identity = credential ? await supabase.currentLearner(credential.accessToken, companyId) : null;
        if (!identity && learnerId) learnerSessions.delete(learnerId);
        if (path === '/api/learner/session' && method === 'GET') return json(res, 200, { configured: Boolean(supabase), authenticated: Boolean(identity), ...(airPremia && { airPremia }) });
        if (!identity) reject(401, '입사자 계정으로 로그인해 주세요.');
        if (airPremia && path === '/api/learner/air-premia' && method === 'GET') {
          const selected = selectedTrainingPrograms();
          return json(res, 200, { selected, brief: {
            ...airPremiaBrief, steps: airPremiaBrief.steps.filter(step => selected.includes(step.app)),
          } });
        }
        if (path === '/api/learner/logout' && method === 'POST') {
          learnerSessions.delete(learnerId);
          return json(res, 200, { ok: true }, { 'Set-Cookie': `gcs_learner=; HttpOnly; SameSite=Strict; Path=${mountPath}/api/learner; Max-Age=0` + (env.PUBLIC_URL ? '; Secure' : '') });
        }
        if (path === '/api/learner/assignments' && method === 'GET') return json(res, 200, runtime.learnerAssignments(companyId, identity));
        if (path === '/api/learner/courses' && method === 'GET') return json(res, 200, enrollments.learnerList(companyId, identity));
        const course = path.match(/^\/api\/learner\/courses\/([a-f0-9]{64})(?:\/(quiz|complete))?$/);
        if (course && method === 'GET' && !course[2]) return json(res, 200, enrollments.learnerDetail(companyId, course[1], identity));
        if (course && method === 'POST' && course[2]) {
          if (course[2] === 'quiz') {
            ensureFeature('quiz');
            attempt('learner-quiz:' + identity.subject, 12, 60000);
          }
          return json(res, 200, enrollments.learnerDetail(companyId, course[1], identity, course[2], await body(req)));
        }
        const assigned = path.match(/^\/api\/learner\/assignments\/([a-f0-9-]{36})\/(OJT-\d{2})(?:\/(mentor|quiz))?$/);
        if (assigned && method === 'GET' && !assigned[3]) return json(res, 200, runtime.learnerTask(companyId, identity, assigned[1], assigned[2]));
        if (assigned && method === 'POST' && assigned[3] === 'mentor') {
          ensureFeature('mentor');
          attempt('learner-mentor:' + identity.subject, 12, 60000);
          return json(res, 200, await runtime.learnerAsk(companyId, identity, assigned[1], assigned[2], (await body(req)).question));
        }
        if (assigned && method === 'POST' && assigned[3] === 'quiz') {
          ensureFeature('quiz');
          attempt('learner-quiz:' + identity.subject, 12, 60000);
          return json(res, 200, runtime.learnerQuiz(companyId, identity, assigned[1], assigned[2], await body(req)));
        }
        reject(404, '입사자 교육에서 지원하지 않는 기능입니다.');
      }
      if (path === '/api/mentor') {
        if (!mentorLocal) reject(403, '사수 AI 데모는 이 PC에서 열어 주세요.');
        ensureFeature('mentor');
        for (const [id, expires] of mentorSessions) {
          if (expires <= Date.now()) { mentorSessions.delete(id); mentor.clearKey(id); }
        }
        let id = req.headers.cookie?.match(/(?:^|;\s*)gcs_mentor=([\w-]+)(?:;|$)/)?.[1];
        if (path === '/api/mentor' && method === 'GET') {
          const headers = {};
          if (!mentorSessions.has(id)) {
            if (mentorSessions.size >= 100) reject(429, '사수 AI 이용 세션이 많아요. 잠시 후 다시 열어 주세요.');
            id = randomBytes(32).toString('base64url');
            mentorSessions.set(id, Date.now() + 28800000);
            headers['Set-Cookie'] = `gcs_mentor=${id}; HttpOnly; SameSite=Strict; Path=/api/mentor; Max-Age=28800`;
          }
          return json(res, 200, { configured: mentor.configured(id) }, headers);
        }
        if (!mentorSessions.has(id)) reject(409, '사수 AI 페이지를 새로고침해 주세요.');
        if (path === '/api/mentor' && method === 'POST') return json(res, 200, await mentor.respond(id, await body(req)));
        reject(405, '지원하지 않는 요청입니다.');
      }
      if (['/api/login', '/api/login/code'].includes(path) && method === 'POST') {
        const now = Date.now();
        for (const [id, expires] of attempts) if (expires.until <= now) attempts.delete(id);
        const key = `${req.socket.remoteAddress}:${path}`; const current = attempts.get(key);
        if (current?.count >= 5) reject(429, '잠시 후 다시 로그인해 주세요.');
        const input = await body(req);
        attempts.set(key, { count: (current?.count || 0) + 1, until: current?.until || now + 300000 });
        let credential;
        if (supabase) {
          const email = String(input.email || '').trim().toLowerCase();
          if (email.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) reject(400, '관리자 이메일을 확인해 주세요.');
          if (path.endsWith('/code')) { await supabase.sendCode(email); return json(res, 202, { requested: true }); }
          const code = String(input.code || '').trim();
          if (!/^\d{6,10}$/.test(code)) reject(400, '메일의 인증 코드를 입력해 주세요.');
          credential = await supabase.verify(email, code, companyId);
          if (!credential) reject(401, '인증 코드와 OJT 관리자 권한을 확인해 주세요.');
        } else {
          if (path.endsWith('/code')) reject(404, '이메일 로그인이 설정되지 않았어요.');
          const testHash = scryptSync(String(input.password || '').slice(0, 1024), salt, 32);
          if (!timingSafeEqual(passwordHash, testHash)) reject(401, '관리자 비밀번호를 확인해 주세요.');
        }
        attempts.delete(key);
        const expires = credential?.expires || Date.now() + 8 * 3600000;
        const id = randomBytes(32).toString('base64url'); sessions.set(id, { companyId, ...credential, expires });
        return json(res, 200, { authenticated: true, companyId }, { 'Set-Cookie': `gcs_session=${id}; HttpOnly; SameSite=Lax; Path=${mountPath}/; Max-Age=${Math.max(0, Math.floor((expires - Date.now()) / 1000))}${env.PUBLIC_URL?.startsWith('https:') ? '; Secure' : ''}` });
      }
      if (path.startsWith('/api/')) {
        const auth = await session(req); if (!auth) reject(401, '관리자 로그인이 필요합니다.');
        if (path === '/api/settings/education-features' && method === 'POST') {
          const input = await body(req);
          if (!Object.hasOwn(companyEducationFeatures, input.feature) || typeof input.enabled !== 'boolean') reject(400, '설정할 교육 기능을 선택해 주세요.');
          const features = { ...educationFeatures(store, companyId), [input.feature]: input.enabled };
          store.put('settings', { id: 'education-features', companyId, features });
          store.audit(companyId, 'education.feature_changed', { feature: input.feature, enabled: input.enabled });
          return json(res, 200, { features });
        }
        if (path === '/api/app-connections/disconnect-all' && method === 'POST') {
          if ((await body(req))?.confirmed !== true) reject(400, '전체 업무앱 연결 해제를 확인해 주세요.');
          return json(res, 200, disconnectAllApps());
        }
        if (/^\/api\/(?:app-connections\/|document-oauth\/|slack\/installations\/|slack\/oauth\/start|microsoft\/handoff-check)/.test(path)) ensureFeature('workApps');
        if (path === '/api/settings/company-apps' && method === 'POST') {
          const input = await body(req);
          if (typeof input.used !== 'boolean' || !['slack', ...documentProviders, ...Object.keys(koreanWorkProviders)].includes(input.provider)) {
            reject(400, '회사에서 쓰는 업무앱을 선택해 주세요.');
          }
          const providers = new Set(store.get('settings', 'company-apps', companyId)?.providers || []);
          if (input.used) providers.add(input.provider);
          else providers.delete(input.provider);
          store.put('settings', { id: 'company-apps', companyId, providers: [...providers] });
          return json(res, 200, { providers: [...providers] });
        }
        if (path === '/api/ojt/files' && method === 'GET') {
          if (!supabase?.storageEnabled) reject(409, '비공개 교육 파일 저장소를 먼저 설정해 주세요.');
          return json(res, 200, { files: store.list('ojtFiles', companyId).filter(file => file.status === 'ready') });
        }
        if (path === '/api/ojt/files' && method === 'POST') {
          if (!supabase?.storageEnabled) reject(409, '비공개 교육 파일 저장소를 먼저 설정해 주세요.');
          const input = await body(req);
          const types = { pdf: 'application/pdf', txt: 'text/plain', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };
          const name = String(input.name || '');
          const extension = /\.(pdf|txt|docx|xlsx)$/i.exec(name)?.[1]?.toLowerCase();
          if (!extension || name.length > 160 || /[\x00-\x1f/\\]/.test(name) || typeof input.content !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(input.content)) reject(400, '교육 파일 이름과 내용을 확인해 주세요.');
          const content = Buffer.from(input.content, 'base64');
          if (!content.length || content.length > 700000 || content.toString('base64') !== input.content) reject(400, '700KB 이하의 교육 파일을 선택해 주세요.');
          const id = randomUUID();
          const record = store.put('ojtFiles', { id, companyId, name, size: content.length, status: 'pending' });
          try { await supabase.upload(companyId, id, content, types[extension]); }
          catch (error) { store.put('ojtFiles', { ...record, status: 'failed' }); throw error; }
          return json(res, 201, store.put('ojtFiles', { ...record, status: 'ready' }));
        }
        const ojtFile = /^\/api\/ojt\/files\/([a-f0-9-]{36})$/.exec(path);
        if (ojtFile && method === 'GET') {
          const record = store.get('ojtFiles', ojtFile[1], companyId);
          if (!supabase?.storageEnabled || record?.status !== 'ready') reject(404, '교육 파일을 찾을 수 없어요.');
          const file = await supabase.download(companyId, record.id);
          const bytes = Buffer.from(await file.arrayBuffer());
          if (bytes.length !== record.size) reject(502, '교육 파일 크기가 변경됐어요.');
          res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(record.name).replace(/[!'()*]/g, char => `%${char.charCodeAt(0).toString(16)}`)}`, 'Cache-Control': 'private, no-store' });
          return res.end(bytes);
        }
        if (path === '/api/authoring/import-location' && method === 'POST') {
          const input = await body(req);
          const file = resolve(ROOT, 'docs/OJT-10-제작자료.json');
          const location = typeof input.location === 'string' ? input.location.trim().replace(/^"|"$/g, '') : '';
          const matches = process.platform === 'win32' ? resolve(location).toLowerCase() === file.toLowerCase() : resolve(location) === file;
          if (!location || !matches) reject(400, '안내한 OJT-10 제작자료 파일의 전체 경로를 입력해 주세요.');
          const document = JSON.parse(await readFile(file, 'utf8'));
          if (document.format !== 'gcs9-authoring-input-v1' || document.code !== 'OJT-10') reject(422, 'OJT-10 제작자료 파일 형식을 확인해 주세요.');
          const { projectUrl, evidence, scenario, plan } = document;
          return json(res, 200, saveAuthoringInput('OJT-10', { revision: input.revision, projectUrl, evidence, scenario, plan }, { preserveExisting: true }));
        }
        if (path.startsWith('/api/authoring/')) return await handleAuthoring(req, res, '/api/' + path.slice('/api/authoring/'.length));
        if (path === '/api/ai/provider' && method === 'POST') {
          const input = await body(req);
          if (!['openai', 'gemini'].includes(input.provider) || input.approved !== true) {
            reject(400, 'AI 모델과 승인된 업무 자료 처리 범위를 확인해 주세요.');
          }
          store.transaction(() => {
            store.put('settings', { id: 'ojt-ai-provider', companyId, provider: input.provider });
            store.audit(companyId, 'agents.provider_selected', { provider: input.provider });
          });
          return json(res, 200, aiStatus());
        }
        if (path === '/api/mentor/key' && method === 'POST') {
          if (!mentorLocal) reject(403, '이 PC에서 사수 AI를 설정해 주세요.');
          const input = await body(req);
          if (input.remove === true) {
            store.put('settings', { id: 'gemini-mentor', companyId, encrypted: null });
            managedKey = undefined;
          } else {
            const value = validateGeminiKey(input.key);
            const iv = randomBytes(12);
            const cipher = createCipheriv('aes-256-gcm', await mentorEncryptionKey(), iv);
            const ciphertext = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
            const encrypted = Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString('base64');
            store.put('settings', { id: 'gemini-mentor', companyId, encrypted });
            managedKey = value;
          }
          mentorKeyError = false;
          return json(res, 200, { configured: mentor.configured() });
        }
        const appConnectionStart = /^\/api\/app-connections\/([a-z-]+)\/start$/.exec(path);
        if (appConnectionStart && method === 'POST') {
          const provider = appConnectionStart[1];
          const setupProvider = airPremia && trainingGoogleProviders.includes(provider) ? 'google' : provider;
          if (!Object.hasOwn(providerSetupLinks, setupProvider)) reject(404, '이 업무앱 연결은 아직 지원하지 않아요.');
          const setupUrl = providerSetupLinks[setupProvider];
          if (!(managedWorkApp(provider) ? managedReady(provider) : provider === 'slack' ? slackOAuth.configured : documents.enabled(provider))) {
            return json(res, 200, { status: 'setup_required', url: setupUrl });
          }
          if (managedWorkApp(provider)) {
            const account = authorizedApps()[provider];
            if (account) return json(res, 200, { status: 'connected', installId: account.installId });
            const id = randomBytes(18).toString('hex');
            store.put('documentInstalls', { id, companyId, provider, managedWorkApp: true });
            return json(res, 200, { status: 'connected', installId: id });
          }
          const input = await body(req);
          const account = input?.force === true ? null : authorizedApps()[provider];
          const service = provider === 'slack' ? slackOAuth : documents;
          if (account && await service.canReuse(account.installId)) {
            return json(res, 200, { status: 'connected', installId: account.installId });
          }
          return json(res, 200, { status: 'authorization_required', url: startAppConnection(provider, auth.id, incoming) });
        }
        const documentStart = /^\/api\/document-oauth\/([a-z-]+)\/start$/.exec(path);
        if (documentStart && documentProviders.includes(documentStart[1]) && method === 'POST') {
          return json(res, 200, { url: startAppConnection(documentStart[1], auth.id, incoming) });
        }
        const documentInstall = path.match(/^\/api\/document-oauth\/installations\/([a-f0-9]{36})\/resource$/);
        if (documentInstall && method === 'GET') {
          const id = documentInstall[1];
          const { provider, managedWorkApp: managed } = resourceInstallation(id);
          if (Object.hasOwn(koreanWorkProviders, provider)) {
            const access = managed ? env[managedWorkApp(provider)] : await documents.token(id);
            return json(res, 200, { files: await koreanWorkApps.list(provider, access, url.searchParams.get('site')) });
          }
          if (Object.hasOwn(WORK_MANAGEMENT_PROVIDERS, provider)) {
            const access = await documents.token(id);
            const site = url.searchParams.get('site');
            if (provider === 'asana' && !site) return json(res, 200, { files: [] });
            if (provider !== 'asana' && !site) return json(res, 200, { files: [], sites: await workManagement.sites(provider, access) });
            return json(res, 200, { files: await workManagement.list(provider, access, site) });
          }
          if (siteProviders.has(provider)) {
            const siteUrl = normalizeSharePointSiteUrl(url.searchParams.get('site'));
            const access = await documents.token(id);
            if (provider === 'microsoft-lists') return json(res, 200, await microsoftLists.list(access, siteUrl, url.searchParams.get('list')));
            const files = await sharepoint.list(access, siteUrl);
            return json(res, 200, { files });
          }
          const files = ['graph', 'forms-workbook'].includes(provider) ? (await documents.graphFiles(id)).filter(file => provider !== 'forms-workbook' || /\.xlsx$/i.test(file.name))
            : provider === 'notion' ? await documents.notionPages(id)
            : microsoftWorkspaceProviders[provider] ? await microsoftWorkspace.list(provider, await documents.token(id))
            : provider === 'typeform' ? await typeform.list(await documents.token(id))
            : ['google', 'gmail', 'google-calendar'].includes(provider) ? await googleWorkspace.list(provider, await documents.token(id))
            : ['dropbox', 'box'].includes(provider) ? await storage.list(provider, await documents.token(id)) : [];
          return json(res, 200, { files: files.map(({ id, name }) => ({ id, name })) });
        }
        if (documentInstall && method === 'POST') {
          const input = await body(req);
          if (input.approved !== true) reject(400, '교육 자료 사용 범위를 확인해 주세요.');
          const documentInstallId = documentInstall[1];
          const { provider, managedWorkApp: managed } = resourceInstallation(documentInstallId);
          const resourceId = Object.hasOwn(WORK_MANAGEMENT_PROVIDERS, provider)
            ? await workManagement.resolve(provider, await documents.token(documentInstallId), input.location, input.siteUrl)
            : Object.hasOwn(koreanWorkProviders, provider) ? koreanWorkResource(provider, input.location) : documentResource(provider, input.location);
          if (env.OJT_AIR_PREMIA_REAL === 'true' && provider === 'notion' && resourceId !== airPremiaNotionParent) {
            reject(403, '서버에 지정한 교육용 Notion 상위 페이지만 연결할 수 있어요.');
          }
          let siteUrl;
          if (siteProviders.has(provider)) {
            siteUrl = normalizeSharePointSiteUrl(input.siteUrl);
            const access = await documents.token(documentInstallId);
            const files = provider === 'sharepoint' ? await sharepoint.list(access, siteUrl) : (await microsoftLists.list(access, siteUrl, input.listId || null)).files;
            if (!files?.some(file => file.id === resourceId)) reject(403, '지정한 사이트에서 승인할 교육 자료를 다시 선택해 주세요.');
          }
          const educationAllowed = provider !== 'notion' || input.educationApproved === true;
          const connection = { id: randomUUID(), companyId, provider, documentInstallId, sourceLocation: String(input.location).trim(),
            ...(managed && { managedWorkApp: true, credentialEnv: managedWorkApp(provider) }),
            ...(siteUrl && { siteUrl }),
            sourceLabel: typeof input.sourceLabel === 'string' ? input.sourceLabel.trim().slice(0, 160) : '',
            name: WORK_MANAGEMENT_PROVIDERS[provider]?.name || koreanWorkProviders[provider]?.name || microsoftWorkspaceProviders[provider]?.name || { notion: 'Notion', graph: 'OneDrive', sharepoint: 'SharePoint', 'microsoft-lists': 'Microsoft Lists', 'forms-workbook': 'Microsoft Forms 응답 문서', google: 'Google Drive', gmail: 'Gmail', 'google-calendar': 'Google Calendar', dropbox: 'Dropbox', box: 'Box', typeform: 'Typeform' }[provider], resourceIds: [resourceId], status: 'active',
            approved: { read: true, transform: educationAllowed, ai: educationAllowed, disclose: educationAllowed }, observerIds: [] };
          const capabilities = await connectors.probe(connection);
          if (!capabilities.sourceRead) reject(409, capabilities.errors?.[0] || '이 자료를 읽을 수 없어요. 앱에서 승인한 페이지 또는 교육 자료를 선택해 주세요.');
          resourceInstallation(documentInstallId);
          store.put('connections', connection);
          store.put('capabilities', { ...capabilities, id: connection.id, connectionId: connection.id, companyId });
          return json(res, 201, publicConnection(connection));
        }
        if (path === '/api/slack/oauth/start' && method === 'POST') return json(res, 200, { url: startAppConnection('slack', auth.id, incoming) });
        const installation = path.match(/^\/api\/slack\/installations\/([a-f0-9]{36})\/channels$/);
        if (installation && method === 'GET') return json(res, 200, await slackOAuth.channels(installation[1]));
        if (installation && method === 'POST') {
          const input = await body(req);
          if (input.approved !== true) reject(400, '교육 자료 사용 범위를 확인해 주세요.');
          if (airPremia && env.AIR_PREMIA_SLACK_CHANNEL_ID && input.channelId !== env.AIR_PREMIA_SLACK_CHANNEL_ID) {
            reject(403, '설정에 지정된 비공개 교육 채널을 선택해 주세요.');
          }
          const connection = await slackOAuth.select(installation[1], input.channelId);
          return json(res, 200, publicConnection(connection));
        }
        if (path === '/api/logout' && method === 'POST') { sessions.delete(auth.id); mentor.clearKey(auth.id); return json(res, 200, { ok: true }, { 'Set-Cookie': `gcs_session=; HttpOnly; SameSite=Lax; Path=${mountPath}/; Max-Age=0${env.PUBLIC_URL ? '; Secure' : ''}` }); }
        if (path === '/api/microsoft/handoff-check' && method === 'POST') {
          const input = await body(req);
          const connection = store.get('connections', input.connectionId, companyId);
          if (!connection?.documentInstallId || connection.status !== 'active' || !connection.approved?.read || !connection.resourceIds.includes(input.resourceId) || !['planner', 'outlook-mail', 'outlook-calendar'].includes(connection.provider)) reject(403, '승인된 Microsoft 교육 자료를 다시 선택해 주세요.');
          const access = await documents.token(connection.documentInstallId);
          if (connection.provider === 'planner') {
            const result = await plannerHandoff.check(access, input.resourceId, { actorId: input.actorId });
            return json(res, 200, { status: result.status, reason: result.reason, version: result.version });
          }
          const expectedActor = mailAddress(input.actorId);
          if (!expectedActor) reject(400, '교육용 메일 주소를 확인해 주세요.');
          const evidence = await outlook.handoffEvidence(access, connection.provider, input.resourceId);
          const record = evidence.metadata.record;
          const accepted = connection.provider === 'outlook-mail'
            ? evidence.actor === expectedActor && Boolean(record.sentAt && record.internetMessageId)
            : record.attendees?.some(attendee => attendee.address === expectedActor && attendee.response === 'accepted' && Boolean(attendee.respondedAt));
          return json(res, 200, { status: accepted ? 'received' : 'awaiting', reason: accepted ? null : 'EXPECTED_PARTICIPANT_ACTION_NOT_FOUND', version: evidence.version });
        }
        if (path === '/api/microsoft/outlook-pilot/reply' && method === 'POST') {
          const input = await body(req);
          const connection = store.get('connections', input.connectionId, companyId);
          if (!outlookPilot || input.approved !== true || connection?.provider !== 'outlook-mail' || !connection.documentInstallId || connection.status !== 'active' || !connection.approved?.disclose || !connection.resourceIds.includes(input.resourceId)) reject(403, '승인된 Outlook 교육 계정과 메일을 선택하고 발송을 확인해 주세요.');
          if (typeof input.text !== 'string' || !input.text.trim() || input.text.length > 1300) reject(400, '교육 답글을 1300자 이하로 입력해 주세요.');
          const access = await documents.token(connection.documentInstallId);
          if ((await outlook.mailboxIdentity(access)).address !== trainingMailbox) reject(403, '등록된 교육 발송 계정으로 다시 연결해 주세요.');
          const key = `outlook-reply:${trainingMailbox}:${input.resourceId}`;
          const prepared = store.transaction(() => {
            const prior = store.get('microsoftPilotSends', key, companyId);
            if (prior) return prior;
            store.put('microsoftPilotSends', { id: key, companyId, status: 'sending' });
            return null;
          });
          if (prepared) return json(res, 202, { status: prepared.status });
          try {
            await outlook.sendTrainingReply(access, input.resourceId, { text: `[교육용 OJT] ${input.text.trim()}`, expectedRecipient: trainingRecipient, checkApproved: () => {
              const current = store.get('connections', connection.id, companyId);
              if (current?.status !== 'active' || current.updatedAt !== connection.updatedAt) throw Object.assign(new Error('메일 연결이 변경됐어요. 교육용 발송을 다시 확인해 주세요.'), { status: 409, code: 'OUTLOOK_APPROVAL_CHANGED' });
            } });
            store.put('microsoftPilotSends', { id: key, companyId, status: 'accepted' });
            return json(res, 202, { status: 'accepted' });
          } catch (error) {
            const httpStatus = error.httpStatus;
            const definitive = ['OUTLOOK_RECIPIENT', 'OUTLOOK_EVIDENCE', 'OUTLOOK_MESSAGE', 'OUTLOOK_APPROVAL_CHANGED'].includes(error.code) || (Number.isInteger(httpStatus) && httpStatus >= 400 && httpStatus < 500 && httpStatus !== 408);
            store.put('microsoftPilotSends', { id: key, companyId, status: definitive ? 'failed' : 'uncertain' });
            throw error;
          }
        }
        if (path === '/api/teams/pilot' && method === 'POST') {
          if (!teamsPilot || !documents.enabled('teams')) reject(409, 'Teams 교육 파일럿과 Microsoft 승인을 먼저 설정해 주세요.');
          const input = await body(req);
          const learnerId = String(input.learnerId || '').trim();
          const actorId = String(input.teamsUserId || '').trim().toLowerCase();
          if (input.approved !== true || !learnerId || learnerId.length > 120 || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(actorId)) reject(400, '교육 채널 승인과 입사자의 Teams 사용자 ID를 확인해 주세요.');
          if (input.version != null && (!Number.isSafeInteger(input.version) || input.version < 1)) reject(400, '제작기의 테스트 발행 버전을 확인해 주세요.');
          const existing = store.get('connections', input.connectionId, companyId);
          const resourceId = input.resourceId;
          if (existing?.provider !== 'teams' || existing.status !== 'active' || !existing.documentInstallId || !existing.approved?.read || !existing.approved?.disclose || !existing.resourceIds.includes(resourceId)) reject(403, '회사에서 승인한 Teams 교육 채널을 먼저 연결해 주세요.');
          if (existing.teamsPilot && (existing.teamsPilot.actorId !== actorId || existing.teamsPilot.resourceId !== resourceId)) reject(409, '이 연결은 다른 파일럿 참여자에게 지정되어 있어요.');
          const connection = { ...existing, teamsPilot: { resourceId, actorId }, trainingResourceId: resourceId, handoffMode: 'poll' };
          try { await connectors.assertAudience(connection, resourceId, actorId); }
          catch (error) { if (error.code === 'AUDIENCE') reject(409, error.message); throw error; }
          const cap = await connectors.probe(connection);
          if (!cap.resources?.some(item => item.resourceId === resourceId && item.practiceRead)) reject(409, 'Teams 교육 채널의 승인된 내용을 읽을 수 없어요.');
          const bundle = input.version && getPublishedBundle('OJT-10', input.version);
          const demo = !bundle && JSON.parse(await readFile(resolve(ROOT, 'docs/OJT-10-Codex-데모.json'), 'utf8'));
          const task = store.transaction(() => {
            const current = store.get('connections', connection.id, companyId);
            if (current?.updatedAt !== existing.updatedAt || current?.status !== 'active') reject(409, 'Teams 연결이 변경됐어요. 새로고침하고 다시 확인해 주세요.');
            store.put('connections', connection);
            store.put('capabilities', { ...cap, id: connection.id, connectionId: connection.id, companyId });
            return bundle ? importAuthoringPublication(store, companyId, bundle, connection) : importDemoTask(store, companyId, demo, connection);
          });
          const assignment = await runtime.assign(companyId, { taskId: task.id, learnerId, teamsUserId: actorId }, resourceId);
          const item = assignment.items[0];
          return json(res, 202, { assignmentId: assignment.id, assignment, reading: 'verified', posting: item.delivery.status === 'pending' ? 'queued' : item.delivery.status, handoff: item.currentEventId ? 'received' : 'awaiting' });
        }
        if (path === '/api/overview' && method === 'GET') return json(res, 200, overview());
        const airPremiaCheck = /^\/api\/air-premia\/assignments\/([a-f0-9-]{36})\/check$/.exec(path);
        if (airPremia && airPremiaCheck && method === 'POST') {
          const assignment = store.get('assignments', airPremiaCheck[1], companyId);
          const task = assignment?.airPremiaPilot && store.get('tasks', assignment.items[0]?.taskId, companyId);
          const email = mailAddress(assignment?.learnerId);
          if (!task?.googleTraining || !email) reject(404, '확인할 교육용 배정을 찾지 못했어요.');
          const checks = await trainingGoogle.inspect(await documents.token(task.googleTraining.installId), task.googleTraining, email);
          const comms = store.get('settings', 'air-comms:' + assignment.id, companyId);
          const commsInstall = authorizedApps()['google-training-comms']?.installId;
          if (comms && commsInstall) {
            const extra = await trainingGoogle.checkComms(await documents.token(commsInstall), assignment, email, task.googleTraining.doc)
              .catch(() => [{ id: 'comms-unavailable', label: 'Gmail·Calendar 기록을 다시 연결해 주세요', met: false }]);
            checks.push(...extra.filter(check => check.id === 'comms-unavailable' || comms.enabled.includes(check.id === 'gmail' ? 'gmail' : 'google-calendar')));
          }
          const result = { checks, checkedAt: stamp() };
          store.put('settings', { id: 'air-checks:' + assignment.id, companyId, ...result });
          return json(res, 200, result);
        }
        const airPremiaComms = /^\/api\/air-premia\/assignments\/([a-f0-9-]{36})\/google-comms$/.exec(path);
        if (airPremia && airPremiaComms && method === 'POST') {
          const { confirmed } = await body(req);
          if (confirmed !== true) reject(400, 'Google 교육 계정에만 안내를 전송하는 것을 확인해 주세요.');
          const assignment = store.get('assignments', airPremiaComms[1], companyId);
          const task = assignment?.airPremiaPilot && store.get('tasks', assignment.items[0]?.taskId, companyId);
          const email = mailAddress(assignment?.learnerId);
          const commsInstall = authorizedApps()['google-training-comms']?.installId;
          const enabled = ['gmail', 'google-calendar'].filter(id => selectedTrainingPrograms().includes(id));
          if (!task?.googleTraining || !email || email !== mailAddress(env.AIR_PREMIA_GOOGLE_LEARNER_EMAIL) || !commsInstall || !enabled.length ||
            assignment.status === 'revoked') reject(409, '지정된 Google 교육 계정과 배정을 먼저 확인해 주세요.');
          if (Date.parse(assignment.schedule?.startsAt) > Date.now()) reject(409, '과제 시작 시각 이후에 안내를 전송할 수 있어요.');
          const key = 'air-comms:' + assignment.id;
          const prior = store.get('settings', key, companyId);
          if (prior) return json(res, 200, { status: prior.status, reference: trainingGoogle.reference(assignment.id) });
          const token = await documents.token(commsInstall);
          const active = store.transaction(() => {
            if (store.get('settings', key, companyId)) return null;
            return store.put('settings', { id: key, companyId, enabled, status: 'sending', results: [] });
          });
          if (!active) reject(409, '이미 교육 안내를 전송하고 있어요.');
          const results = [];
          for (const service of enabled) {
            try {
              if (service === 'gmail') await trainingGoogle.sendTrainingMail(token, assignment, email, task.trainingLinks.find(link => link.label === '지정 제출 폴더')?.url);
              else await trainingGoogle.reserveTrainingSlot(token, assignment);
              results.push({ service, status: 'sent' });
            } catch {
              results.push({ service, status: 'confirm_in_app' });
            }
          }
          const status = results.every(result => result.status === 'sent') ? 'sent' : 'confirm_in_app';
          store.put('settings', { ...active, status, results });
          return json(res, 200, { status, reference: trainingGoogle.reference(assignment.id) });
        }
        if (airPremia && path === '/api/air-premia/programs' && method === 'POST') {
          const { providers } = await body(req);
          if (!Array.isArray(providers) || providers.length > airPremiaPrograms.length ||
            providers.some(id => !airPremiaPrograms.some(program => program.id === id))) reject(400, '교육 프로그램을 다시 선택해 주세요.');
          if (preparingTraining) reject(409, '교육 자료 준비를 마친 뒤 설정을 수정해 주세요.');
          store.put('settings', { id: 'air-premia-programs', companyId, providers: [...new Set(providers)] });
          return json(res, 200, { selected: selectedTrainingPrograms() });
        }
        if (airPremia && path === '/api/air-premia/google-materials' && method === 'POST') {
          if (!selectedTrainingPrograms().includes('google')) reject(409, '교육 프로그램에서 Google Drive를 먼저 선택해 주세요.');
          const { confirmed } = await body(req);
          if (confirmed !== true) reject(400, '교육용 공간에만 합성 자료를 만들도록 확인해 주세요.');
          if (preparingTraining) reject(409, '이미 교육 자료를 준비하고 있어요.');
          const installId = authorizedApps()['google-training']?.installId;
          if (!installId || !documents.enabled('google-training')) reject(409, 'Google 교육 계정을 먼저 승인해 주세요.');
          preparingTraining = true;
          try {
            const materials = await trainingGoogle.prepare(await documents.token(installId), selectedTrainingPrograms());
            if (authorizedApps()['google-training']?.installId !== installId) reject(409, '연결 상태가 바뀌었어요. 교육 공간을 확인해 주세요.');
            store.put('settings', { id: 'air-premia-materials', companyId, materials });
            store.audit(companyId, 'air_premia.google_materials_prepared', { folderCount: materials.folders.length });
            return json(res, 200, { materials });
          } finally { preparingTraining = false; }
        }
        if (airPremia && path === '/api/air-premia/notion-guide' && method === 'POST') {
          const { confirmed } = await body(req);
          if (confirmed !== true || !selectedTrainingPrograms().includes('notion')) reject(400, 'Notion 교육 자료 생성 범위를 확인해 주세요.');
          const parent = airPremiaNotionParent;
          const connection = store.list('connections', companyId).find(c => c.provider === 'notion' && c.documentInstallId &&
            c.status === 'active' && c.approved?.transform && c.approved?.disclose && c.resourceIds?.includes(parent));
          if (!connection) reject(409, '설정에 지정한 교육 전용 Notion 페이지를 교육 자료로 승인해 주세요.');
          if (preparingTraining) reject(409, '다른 교육 자료를 준비 중이에요.');
          preparingTraining = true;
          try {
            const guide = await prepareAirPremiaNotion(await documents.token(connection.documentInstallId), parent, options.documentFetch);
            store.put('settings', { id: 'air-premia-notion-guide', companyId, guide, connectionId: connection.id });
            return json(res, 200, { guide });
          } finally { preparingTraining = false; }
        }
        if (airPremia && path === '/api/air-premia/slack-channel' && method === 'POST') {
          const { confirmed } = await body(req);
          if (confirmed !== true || !selectedTrainingPrograms().includes('slack') || env.AIR_PREMIA_SLACK_CHANNEL_ID ||
            env.AIR_PREMIA_SLACK_AUTO_CHANNEL !== 'true') reject(400, 'Slack 교육 공간 준비 범위를 확인해 주세요.');
          const installId = authorizedApps().slack?.installId;
          if (!installId || preparingTraining) reject(409, 'Slack 교육 계정을 승인하고 다른 자료 준비가 끝날 때까지 기다려 주세요.');
          preparingTraining = true;
          try {
            const id = 'air-premia-slack';
            const previous = store.get('settings', id, companyId);
            const name = previous?.name || 'preon-ap-' + randomBytes(8).toString('hex');
            if (!previous) store.put('settings', { id, companyId, name });
            const connection = await slackOAuth.createTrainingChannel(installId, name, env.AIR_PREMIA_SLACK_LEARNER_ID, previous?.channel);
            store.put('settings', { id, companyId, name, channel: connection.trainingResourceId });
            return json(res, 200, publicConnection(connection));
          } finally { preparingTraining = false; }
        }
        if (airPremia && path === '/api/air-premia/pilot-assignment' && method === 'POST') {
          const input = await body(req);
          if (input.confirmed !== true) reject(400, '합성 자료와 승인된 교육 위치를 확인해 주세요.');
          const selected = selectedTrainingPrograms();
          if (!['slack', 'google', 'google-docs', 'google-sheets'].every(id => selected.includes(id))) {
            reject(409, 'Slack·Google Drive·Docs·Sheets를 교육 프로그램에서 선택해 주세요.');
          }
          const team = env.AIR_PREMIA_SLACK_TEAM_ID;
          const channel = env.AIR_PREMIA_SLACK_CHANNEL_ID || (env.AIR_PREMIA_SLACK_AUTO_CHANNEL === 'true' &&
            store.get('settings', 'air-premia-slack', companyId)?.channel);
          const learner = env.AIR_PREMIA_SLACK_LEARNER_ID;
          const email = mailAddress(env.AIR_PREMIA_GOOGLE_LEARNER_EMAIL);
          if (!/^T[A-Z0-9]+$/.test(team || '') || !/^[CG][A-Z0-9]+$/.test(channel || '') ||
            !/^[UW][A-Z0-9]+$/.test(learner || '') || !email) reject(409, '서버에 Slack 교육 공간과 테스트 입사자 정보를 설정해 주세요.');
          const schedule = trainingSchedule(input.schedule);
          if (!schedule?.dueAt || Date.parse(schedule.dueAt) <= Date.now()) reject(400, '앞으로의 제출 마감 시간을 지정해 주세요.');
          const connection = store.list('connections', companyId).find(c => c.provider === 'slack' && c.status === 'active' &&
            c.slackTeamId === team && c.trainingResourceId === channel && c.approved?.disclose);
          if (!connection) reject(409, '지정한 Slack 비공개 교육 채널을 연결해 주세요.');
          const caps = store.get('capabilities', connection.id, companyId);
          if (!(caps?.verifiedAt && caps.practiceRead && caps.post && caps.handoff)) reject(409, 'Slack 승인 채널에서 읽기·게시·인계 확인을 먼저 완료해 주세요.');
          const materials = store.get('settings', 'air-premia-materials', companyId)?.materials;
          const installId = authorizedApps()['google-training']?.installId;
          if (!materials?.reportUrl || !materials?.datasetUrl || !installId) reject(409, 'Google 교육 계정 승인 후 자료를 먼저 준비해 주세요.');
          if (preparingTraining) reject(409, '이미 실습 환경을 준비하고 있어요.');
          const taskId = 'air-premia-' + createHash('sha256').update(JSON.stringify([companyId, team, channel, learner, email])).digest('hex').slice(0, 24);
          const previous = store.list('assignments', companyId).find(row => row.status !== 'revoked' && row.items?.some(item => item.taskId === taskId));
          if (previous) return json(res, 200, { assignmentId: previous.id, existing: true });
          preparingTraining = true;
          try {
            const { resources, folderId, doc, sheet } = await trainingGoogle.learnerSpace(await documents.token(installId), materials, email);
            const notion = selected.includes('notion') && store.list('connections', companyId).find(c => c.provider === 'notion' &&
              c.status === 'active' && c.approved?.disclose && c.resourceIds?.length === 1 && /^[a-f0-9]{32}$/i.test(c.resourceIds[0]));
            const notionGuide = notion && store.get('settings', 'air-premia-notion-guide', companyId);
            if (notion) resources.unshift({ label: '업무보고 참고 자료 · Notion',
              url: notionGuide?.connectionId === notion.id ? notionGuide.guide.url : 'https://www.notion.so/' + notion.resourceIds[0] });
            const jiraExample = selected.includes('jira-service-management') && store.list('connections', companyId).find(c =>
              c.provider === 'jira-service-management' && c.status === 'active' && c.approved?.disclose &&
              c.resourceIds?.length === 1 && store.get('capabilities', c.id, companyId)?.sourceRead);
            if (jiraExample) {
              const site = URL.parse(jiraExample.sourceLocation || '');
              const key = jiraExample.resourceIds[0].split(':').at(-1);
              if (site?.protocol === 'https:' && !site.port && /^[a-z0-9-]+\.atlassian\.net$/.test(site.hostname) &&
                /^[A-Z][A-Z0-9_]*-\d+$/.test(key)) {
                resources.push({ label: 'IT 접근 요청 예시 · Jira', url: site.origin + '/browse/' + key });
              }
            }
            if (!store.get('tasks', taskId, companyId)) {
              const workFiles = await Promise.all([[doc, 'Docs 보고서'], [sheet, 'Sheets 분석표']].map(async ([resourceId, name]) => {
                const workConnection = { id: randomUUID(), companyId, provider: 'google', name, status: 'active',
                  documentInstallId: installId, resourceIds: [resourceId],
                  approved: { read: true, transform: false, ai: false, disclose: false } };
                const capabilities = await connectors.probe(workConnection);
                if (!capabilities.practiceRead) reject(409, '교육용 Docs·Sheets 작업본을 다시 읽을 수 있는지 확인해 주세요.');
                return { workConnection, capabilities, resourceId };
              }));
              const workResources = workFiles.map(({ workConnection, resourceId }) => ({ connectionId: workConnection.id, resourceId }));
              const target = { connectionId: connection.id, resourceId: channel, reportPattern: '중간 보고', workResources };
              const publishedTask = { id: taskId, companyId, title: airPremiaBrief.title, code: 'OJT-16', version: 1,
                status: 'published', publishedAt: stamp(), mode: 'demo', projectTestPublication: true, reviewMode: 'manual',
                learnerBrief: airPremiaBrief.description, workflow: airPremiaLearnerWorkflow, disclosure: { approved: true }, runtime: target,
                handoff: { ...target, action: 'message', pattern: '최종 인계', signal: '최종 인계 교육 담당자',
                  receiver: airPremiaBrief.recipient, requiresBody: true, reportBeforeHandoff: true },
                trainingLinks: resources, googleTraining: { folderId, doc, sheet, installId },
                ...(notionGuide?.connectionId === notion?.id && notionGuide?.guide ? { trainingMentorGuide: airPremiaGuideText } : {}),
                starter: { template: '분석 범위 / 발견한 문제 / 우선순위 / 후속 요청', containsAnswer: false },
                practiceSteps: airPremiaPracticeSteps(Boolean(notion)),
                rubric: [
                  { id: 'analysis', label: '문의 유형과 개선 우선순위의 근거를 제시했는가' },
                  { id: 'report', label: '중간 보고 내용과 피드백 반영 내용이 확인되는가' },
                  { id: 'handoff', label: '지정 제출 위치의 최신 보고서와 분석 작업본을 넘겼는가' },
                ],
              };
              store.transaction(() => {
                for (const { workConnection, capabilities } of workFiles) {
                  const id = workConnection.id;
                  store.put('connections', workConnection);
                  store.put('capabilities', { ...capabilities, id, companyId, connectionId: id });
                }
                store.put('tasks', publishedTask);
              });
            }
            const assignment = await runtime.assign(companyId, { taskId, learnerId: email, slackUserId: learner, schedule }, channel, undefined, { airPremiaPilot: true });
            return json(res, 202, { assignmentId: assignment.id });
          } finally { preparingTraining = false; }
        }
        if (path === '/api/audit' && method === 'GET') return json(res, 200, store.list('audit', companyId).slice(-200));
        let match = path.match(/^\/api\/connections\/([^/]+)(?:\/(probe|revoke))?$/);
        if (match && method === 'POST') {
          let c = store.get('connections', match[1], companyId); if (!c) reject(404, '연결을 찾을 수 없습니다.');
          if (match[2] === 'probe') {
            const input = await body(req); c = { ...c, probePost: input.verifyPosting === true };
            const capabilities = await connectors.probe(c);
            if (input.verifyLocalThread === true && localSlackTest(c)) {
              const slot = capabilities.resources.find(item => item.resourceId === c.trainingResourceId);
              if (slot?.practiceRead && c.approved?.disclose) {
                const proof = await connectors.verifySlackTrainingChannel(c, c.trainingResourceId);
                capabilities.post = capabilities.post || proof.postVerified;
                slot.post = slot.post || proof.postVerified;
                slot.localThreadRead = proof.threadVerified;
              }
            }
            store.put('capabilities', { ...capabilities, id: c.id, companyId, connectionId: c.id, verifiedAt: stamp() });
            store.audit(companyId, 'connection.probed', { connectionId: c.id });
            return json(res, 200, publicConnection(c));
          }
          if (match[2] === 'revoke') {
            c = store.put('connections', { ...c, status: 'revoked', approved: { read: false, transform: false, ai: false, disclose: false } });
            store.audit(companyId, 'connection.revoked', { connectionId: c.id });
            return json(res, 200, publicConnection(c));
          }
          const input = await body(req);
          const next = { ...c, approved: input.approved ? Object.fromEntries(['read','transform','ai','disclose'].map(k => [k, input.approved[k] === true])) : c.approved,
            trainingResourceId: input.trainingResourceId ?? c.trainingResourceId, slackTeamId: input.slackTeamId ?? c.slackTeamId,
            observerIds: input.observerIds ? observerIds(input.observerIds) : c.observerIds || [] };
          if (next.trainingResourceId !== c.trainingResourceId || next.slackTeamId !== c.slackTeamId) { next.handoffVerifiedAt = null; next.handoffVerifiedResourceId = null; }
          if (next.trainingResourceId && !c.resourceIds.includes(next.trainingResourceId)) reject(400, '승인된 교육 위치를 선택해 주세요.');
          store.put('connections', next); store.put('capabilities', { id: c.id, companyId, sourceRead: false, practiceRead: false, post: false, handoff: false, reason: '설정 변경 후 다시 확인해 주세요.' });
          return json(res, 200, publicConnection(next));
        }
        if (path === '/api/projects/from-folder' && method === 'POST') {
          const input = await body(req, false, folderUploadLimit);
          if (input?.approved !== true) reject(400, '선택한 자료의 읽기·교육자료 변환·AI 활용 범위를 승인해 주세요.');
          const folder = await readProjectFolder(input.files);
          const project = authoring.createFolderProject(companyId, { ...input, additionalSources: additionalProjectSources(input) }, folder);
          return json(res, 201, { project });
        }
        if (path === '/api/projects' && method === 'POST') {
          ensureFeature('workApps'); ensureFeature('collect');
          const input = await body(req);
          const target = input.projectWorkflow !== true && input.autoAssign?.approved === true ? recipient(input.autoAssign) : null;
          const connections = store.list('connections', companyId).filter(c => c.status === 'active' && projectConnection(c));
          const c = input.connectionId ? connections.find(c => c.id === input.connectionId) : connections.find(c => { try { locationResource(c, input.location); return true; } catch { return false; } });
          if (!c) reject(400, '프로젝트를 읽을 연결을 먼저 선택해 주세요.');
          const location = input.location || input.resourceId || (c.documentInstallId && c.resourceIds.length === 1 ? c.sourceLocation || c.resourceIds[0] : '');
          const resourceId = locationResource(c, location);
          const additionalSources = additionalProjectSources(input);
          if (additionalSources.length && input.projectWorkflow !== true) reject(400, '완료 프로젝트에서 추가 자료를 선택해 주세요.');
          const project = await authoring.createProject(companyId, { ...input, location, connectionId: c.id, resourceId, additionalSources, period: sourcePeriod(input.period) });
          if (target) {
            store.put('coursePlans', { id: project.id, companyId, target });
            store.audit(companyId, 'course.auto_assign_requested', { projectId: project.id, target });
            if (project.generatedAt || project.status === 'published') queueCourse(project.id, companyId, target);
          }
          return json(res, 201, { ...project, project });
        }
        const enrollmentRoute = path.match(/^\/api\/projects\/([^/]+)\/enrollments(?:\/([a-f0-9]{64})\/revoke)?$/);
        if (enrollmentRoute) {
          const project = store.get('projects', enrollmentRoute[1], companyId);
          if (!project) reject(404, '프로젝트를 찾을 수 없어요.');
          if (method === 'GET' && !enrollmentRoute[2]) return json(res, 200, enrollments.adminList(companyId, project));
          if (method === 'POST' && enrollmentRoute[2]) return json(res, 200, enrollments.revoke(companyId, project, enrollmentRoute[2]));
          if (method === 'POST') {
            if (!supabase) reject(409, '입사자 이메일 인증을 먼저 설정해 주세요.');
            const email = mailAddress((await body(req))?.email);
            if (!email) reject(400, '등록된 입사자 이메일을 확인해 주세요.');
            return json(res, 201, enrollments.enroll(companyId, project, email));
          }
        }
        match = path.match(/^\/api\/projects\/([^/]+)(?:\/(collect|generate|publish|test-assign|training-location))?$/);
        if (match) {
          const id = match[1]; const project = store.get('projects', id, companyId); if (!project) reject(404, '프로젝트를 찾을 수 없습니다.');
          if (method === 'GET' && !match[2]) return json(res, 200, { project, evidence: store.list('evidence', companyId).filter(e => e.projectId === id && e.status !== 'revoked').map(metadata),
            tasks: store.list('tasks', companyId).filter(t => t.projectId === id), gaps: store.list('gaps', companyId).filter(g => g.projectId === id), validation: authoring.validatePublish(companyId, id) });
          if (method === 'POST' && match[2] === 'publish') {
            const input = await body(req);
            if (!input || typeof input !== 'object' || Array.isArray(input) ||
              (input.reviewMode !== undefined && !['manual', 'ai'].includes(input.reviewMode))) reject(400, '평가 방식을 확인해 주세요.');
            const test = input.testOnly === true;
            const destination = test && demoSlackConnection();
            if (test && (!project.projectWorkflow || project.runtime?.connectionId !== destination.id || project.runtime?.resourceId !== destination.trainingResourceId)) reject(409, '테스트 발행은 지정된 Slack 테스트 채널에서만 할 수 있어요.');
            const practice = !project.reviewSources || project.design?.components.some(component => ['practice', 'simulation'].includes(component));
            if (practice && project.status !== 'published') ensureFeature(test || input.reviewMode === 'manual' ? 'manualReview' : 'review');
            return json(res, 200, authoring.publish(companyId, id, input, { test }));
          }
          if (method === 'POST' && match[2] === 'test-assign') {
            const input = await body(req);
            const destination = demoSlackConnection();
            const task = store.get('tasks', input.taskId, companyId);
            if (task?.projectId !== id || task.status !== 'published' || task.mode !== 'demo' || !task.projectTestPublication ||
              task.runtime?.connectionId !== destination.id || task.runtime?.resourceId !== destination.trainingResourceId) reject(409, '이 프로젝트의 테스트 발행 과제를 선택해 주세요.');
            const channel = destination.trainingResourceId;
            const actor = await connectors.demoLearner(destination, channel);
            const assignment = await runtime.assign(companyId, { taskId: task.id, learnerId: 'Slack 테스트 입사자', slackUserId: actor }, channel);
            return json(res, 202, { assignmentId: assignment.id });
          }
          if (method === 'POST' && match[2] === 'training-location') return json(res, 200, authoring.setTrainingLocation(companyId, id, await body(req)));
          if (method === 'POST' && ['collect', 'generate'].includes(match[2])) {
            const input = match[2] === 'generate' ? await body(req) : {};
            if (input.fromOriginal === true && (!project.projectWorkflow || ['published', 'revoked'].includes(project.status))) {
              reject(409, '발행 전 프로젝트에서만 원본으로 초안을 만들 수 있어요.');
            }
            return json(res, 202, jobs.enqueue(`authoring.${match[2]}`,
              { projectId: id, ...(match[2] === 'generate' && project.projectWorkflow && { retryDraft: true, fromOriginal: input.fromOriginal === true }) },
              companyId, `${match[2]}:${id}:${randomUUID()}`));
          }
        }
        match = path.match(/^\/api\/projects\/([^/]+)\/design(?:\/(recommend))?$/);
        if (match && method === 'POST') {
          const input = await body(req);
          if (match[2]) { ensureFeature('authoring'); return json(res, 200, await authoring.recommendDesign(companyId, match[1], input)); }
          const sections = Array.isArray(input.components) ? input.components : [];
          for (const feature of ['quiz', 'practice', 'simulation']) if (sections.includes(feature)) ensureFeature(feature);
          return json(res, 200, authoring.saveDesign(companyId, match[1], input));
        }
        match = path.match(/^\/api\/projects\/([^/]+)\/sources\/([^/]+)(?:\/(remove))?$/);
        if (match && method === 'GET' && !match[3]) return json(res, 200, authoring.sourceDetails(companyId, match[1], match[2]));
        if (match && method === 'POST' && match[3]) return json(res, 200, authoring.removeProjectSource(companyId, match[1], match[2], await body(req)));
        match = path.match(/^\/api\/projects\/([^/]+)\/units\/(\d{1,2})$/);
        if (match && method === 'POST') {
          const input = await body(req);
          if (!input.sections) ensureFeature('authoring');
          return json(res, 200, await authoring.generateUnit(companyId, match[1], Number(match[2]), input));
        }
        match = path.match(/^\/api\/projects\/([^/]+)\/units\/(\d{1,2})\/quiz$/);
        if (match && (method === 'GET' || method === 'POST')) {
          ensureFeature('quiz');
          const project = store.get('projects', match[1], companyId);
          if (!project) reject(404, '프로젝트를 찾을 수 없어요.');
          if (method === 'GET') return json(res, 200, quizzes.getBank(companyId, project, Number(match[2])));
          const input = await body(req);
          if (!input || typeof input !== 'object' || Array.isArray(input)) reject(400, '문항 입력을 확인해 주세요.');
          if (!Object.hasOwn(input, 'questions')) ensureFeature('authoring');
          return json(res, 200, await quizzes.saveBank(companyId, project.id, Number(match[2]), input));
        }
        match = path.match(/^\/api\/projects\/([^/]+)\/gaps\/([^/]+)$/);
        if (match && method === 'POST') return json(res, 200, await authoring.answerGap(companyId, match[1], match[2], await body(req)));
        match = path.match(/^\/api\/tasks\/([^/]+)\/revoke$/);
        if (match && method === 'POST') { const input = await body(req); return json(res, 200, authoring.revoke(companyId, match[1], input.reason)); }
        if (path === '/api/assignments' && method === 'POST') return json(res, 201, await runtime.assign(companyId, await body(req)));
        const reviewHistory = /^\/api\/assignments\/([a-f0-9-]{36})\/review-history$/.exec(path);
        if (reviewHistory && method === 'GET') {
          const assignment = store.get('assignments', reviewHistory[1], companyId);
          if (!assignment) reject(404, '교육 배정을 찾을 수 없어요.');
          const rows = store.list('assessments', companyId).filter(row => row.assignmentId === assignment.id);
          const repeated = new Map();
          const history = rows.map(row => {
            const task = store.get('tasks', row.taskId, companyId);
            const missing = row.result.judgement === 'needs_revision'
              ? (task?.rubric || []).filter(rule => row.result.checks?.find(check => check.rubricId === rule.id)?.met !== true)
              : [];
            for (const { id, label } of missing) {
              const key = JSON.stringify([row.code, id, label]);
              const prior = repeated.get(key);
              repeated.set(key, { code: row.code, label, count: (prior?.count || 0) + 1 });
            }
            return { code: row.code, judgement: row.result.judgement, at: row.updatedAt || row.createdAt, checks: missing.map(rule => rule.label) };
          }).sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 12);
          return json(res, 200, { history, repeated: [...repeated.values()].filter(row => row.count > 1).sort((a, b) => b.count - a.count).slice(0, 8) });
        }
        const scheduleRoute = /^\/api\/assignments\/([a-f0-9-]{36})\/schedule$/.exec(path);
        if (scheduleRoute && method === 'POST') return json(res, 200, runtime.updateSchedule(companyId, scheduleRoute[1], await body(req)));
        const microsoftAssignment = /^\/api\/assignments\/([a-f0-9-]{36})\/items\/(OJT-\d{2})\/microsoft-handoff$/.exec(path);
        if (microsoftAssignment && method === 'POST') {
          ensureFeature('workApps');
          const [, id, code] = microsoftAssignment;
          const binding = runtime.bindMicrosoftHandoff(companyId, id, code, await body(req));
          const result = await runtime.checkMicrosoftHandoff(companyId, id, code);
          return json(res, 202, { ...binding, ...result });
        }
        const workAssignment = /^\/api\/assignments\/([a-f0-9-]{36})\/items\/(OJT-\d{2})\/work-progress$/.exec(path);
        if (workAssignment && method === 'POST') {
          ensureFeature('workApps');
          const [, id, code] = workAssignment;
          const binding = runtime.bindWorkProgress(companyId, id, code, await body(req));
          const result = await runtime.checkWorkProgress(companyId, id, code);
          return json(res, 202, { ...binding, ...result });
        }
        const disconnectWork = /^\/api\/assignments\/([a-f0-9-]{36})\/items\/(OJT-\d{2})\/work-progress\/disconnect$/.exec(path);
        if (disconnectWork && method === 'POST') {
          const input = await body(req);
          return json(res, 200, runtime.unbindWorkProgress(companyId, disconnectWork[1], disconnectWork[2], input?.bindingId));
        }
        if (path === '/api/demo/courses' && method === 'POST') {
          const input = await body(req);
          return json(res, 201, createDemoCourse(store, companyId, input.markdown));
        }
        if (airPremia && path === '/api/air-premia/sequential-assignment' && method === 'POST') {
          const input = await body(req);
          if (input.confirmed !== true) reject(400, '교육 자료와 비공개 Slack 채널을 확인해 주세요.');
          ensureFeature('practice');
          ensureFeature('manualReview');
          const schedule = trainingSchedule(input.schedule);
          const setup = sequenceSetup();
          if (!setup.ready) reject(409, setup.problems[0]);
          const connection = demoSlackConnection();
          if (input.channelId && input.channelId !== connection.trainingResourceId) {
            reject(409, '교육 채널이 바뀌었어요. 수신 위치를 다시 확인해 주세요.');
          }
          const actorId = await connectors.demoLearner(connection, connection.trainingResourceId);
          let learnerId = '에어프레미아 교육용 입사자';
          if (realAirPremia) {
            const recipient = configuredSequenceRecipient(connection, authorizedApps());
            if (!recipient || actorId !== recipient.slackUserId) {
              reject(409, '현재 교육 채널에 있는 Slack 입사자가 교육용 계정과 일치하는지 확인해 주세요.');
            }
            const suppliedEmail = mailAddress(input.learnerEmail);
            if (input.learnerEmail !== undefined && !suppliedEmail) reject(400, 'Google 실습자 이메일을 확인해 주세요.');
            if (recipient.email && suppliedEmail && recipient.email !== suppliedEmail) reject(409, '등록된 Google 실습자 이메일과 일치해야 해요.');
            learnerId = recipient.email || suppliedEmail || (recipient.training && await trainingGoogle.approvedLessonRecipient(
              await documents.token(recipient.training.installId), recipient.training.folderId));
            if (!learnerId || learnerId === mailAddress(env.AIR_PREMIA_GOOGLE_TRAINING_EMAIL)) {
              reject(409, 'Google 운영 계정과 다른 실습자 이메일을 입력해 주세요.');
            }
          }
          const course = createAirPremiaCourse(store, companyId);
          publishDemoCourse(store, companyId, course.id, connection);
          const assignment = await runtime.assign(companyId, { learnerId, slackUserId: actorId, schedule },
            connection.trainingResourceId, course.id);
          return json(res, 202, { assignmentId: assignment.id });
        }
        const demoCourseAction = path.match(/^\/api\/demo\/courses\/(course-demo-[a-f0-9]{32})\/(publish|assign)$/);
        if (demoCourseAction && method === 'POST') {
          const [, courseId, action] = demoCourseAction;
          const input = await body(req);
          if (input.approved !== true) reject(400, '테스트 자료 공개 범위와 Slack 교육 채널을 확인해 주세요.');
          const connection = demoSlackConnection();
          if (action === 'publish') return json(res, 200, publishDemoCourse(store, companyId, courseId, connection));
          const course = store.get('demoCourses', courseId, companyId);
          if (course?.status !== 'published' || course.connectionId !== connection.id) reject(409, '28개 데모 과제를 먼저 테스트 발행해 주세요.');
          const actorId = await connectors.demoLearner(connection, connection.trainingResourceId);
          const assignment = await runtime.assign(companyId, { learnerId: '공통 OJT 28개 데모', slackUserId: actorId }, connection.trainingResourceId, courseId);
          return json(res, 202, { assignmentId: assignment.id });
        }
        if ((path === '/api/demo/ojt10' || path === '/api/authoring-assign') && method === 'POST') {
          const input = await body(req);
          if (input.approved !== true) reject(400, '데모 자료의 공개와 테스트 카드 발송을 확인해 주세요.');
          const connection = demoSlackConnection();
          const channel = connection.trainingResourceId;
          const actorId = await connectors.demoLearner(connection, channel);
          let task;
          if (path === '/api/authoring-assign') {
            if (!Number.isSafeInteger(input.version) || input.version < 1) reject(400, '발행 버전을 선택해 주세요.');
            task = importAuthoringPublication(store, companyId, getPublishedBundle('OJT-10', input.version), connection);
          } else {
            const document = input.document || JSON.parse(await readFile(resolve(ROOT, 'docs/OJT-10-Codex-데모.json'), 'utf8'));
            task = importDemoTask(store, companyId, document, connection);
          }
          const assignment = await runtime.assign(companyId, { taskId: task.id, learnerId: 'OJT-10 데모', slackUserId: actorId }, channel);
          return json(res, 202, { assignmentId: assignment.id });
        }
        const manual = path.match(/^\/api\/(?:demo\/)?reviews\/([a-f0-9]+)$/);
        if (manual && method === 'POST') return json(res, 200, await runtime.manualReview(companyId, manual[1], await body(req)));
        if (path === '/api/test-assignments' && method === 'POST') {
          const channel = env.OJT_TEST_SLACK_CHANNEL;
          if (!/^[CG][A-Z0-9]+$/.test(channel || '')) reject(409, '서버에 비공개 통합 테스트 채널을 먼저 설정해 주세요.');
          return json(res, 201, await runtime.assign(companyId, await body(req), channel));
        }
        if (localMvp && airPremia && path === '/api/local-mvp/assignment' && method === 'POST') {
          const input = await body(req);
          if (mvpDeliveryInProgress) reject(409, '업무앱에 발송하고 있어요. 결과를 확인한 후 다시 눌러 주세요.');
          if (input.retryId !== undefined && (typeof input.retryId !== 'string' || !/^[a-f0-9-]{36}$/.test(input.retryId))) reject(400, '발송 기록을 확인해 주세요.');
          const previous = input.retryId && store.get('mvpDeliveries', input.retryId, companyId);
          if (input.retryId && !previous) reject(404, '재시도할 발송 기록을 찾을 수 없어요.');
          const destination = demoSlackConnection();
          const assignment = store.list('assignments', companyId).findLast(row =>
            row.airPremiaPilot && row.status !== 'revoked' && (!previous || row.id === previous.assignmentId) &&
            row.items?.some(item => item.code === 'OJT-16' && item.connectionId === destination.id && item.delivery?.status === 'sent'));
          const item = assignment?.items.find(entry => entry.code === 'OJT-16' && entry.connectionId === destination.id);
          const task = item && store.get('tasks', item.taskId, companyId);
          const training = task?.googleTraining;
          const commsId = authorizedApps()['google-training-comms']?.installId;
          if (!training || task.status !== 'published' || task.version !== item.taskVersion || !commsId) reject(409, '발송한 교육용 OJT-16 배정과 Google 교육 계정 승인을 확인해 주세요.');
          const [channel, thread] = item.resourceId.split(':');
          if (channel !== destination.trainingResourceId || !/^\d+\.\d+$/.test(thread || '')) reject(409, '승인된 교육 스레드를 확인해 주세요.');
          mvpDeliveryInProgress = true;
          try {
            await connectors.assertAudience(destination, item.resourceId, item.actorId);
            const notionId = env.AIR_PREMIA_MVP_NOTION_PAGE_ID?.replaceAll('-', '').toLowerCase();
            const notion = /^[a-f0-9]{32}$/.test(notionId || '') && store.list('connections', companyId).find(c =>
              c.provider === 'notion' && c.status === 'active' && c.approved?.read && c.resourceIds?.includes(notionId));
            if (!notion) reject(409, '승인된 OJT Notion 교육 가이드를 지정해 주세요.');
            await connectors.read(notion, notionId);
            const word = await trainingGoogle.prepareWordCopy(await documents.token(training.installId), training);
            const slackUrl = 'https://app.slack.com/archives/' + channel + '/p' + thread.replace('.', '');
            const links = [
              ['Notion 교육 가이드', 'https://www.notion.so/' + notionId],
              ['Drive 실습 폴더', 'https://drive.google.com/drive/folders/' + training.folderId],
              ['Docs 보고서', 'https://docs.google.com/document/d/' + training.doc + '/edit'],
              ['Word 작업본', word],
              ['Sheets 분석 작업본', 'https://docs.google.com/spreadsheets/d/' + training.sheet + '/edit'],
            ];
            const jira = store.list('connections', companyId).find(c => c.provider === 'jira-service-management' &&
              c.status === 'active' && c.approved?.read && store.get('capabilities', c.id, companyId)?.sourceRead &&
              c.resourceIds?.length === 1 && task.trainingLinks?.some(link =>
                URL.parse(link.url)?.pathname.endsWith('/' + c.resourceIds[0].split(':').at(-1))));
            const jiraSite = jira && URL.parse(jira.sourceLocation || '');
            const jiraKey = jira?.resourceIds[0].split(':').at(-1);
            if (jiraSite?.protocol === 'https:' && !jiraSite.port && /^[a-z0-9-]+\.atlassian\.net$/.test(jiraSite.hostname) &&
              /^[A-Z][A-Z0-9_]*-\d+$/.test(jiraKey || '')) links.push(['Jira IT 지원 요청 예시', jiraSite.origin + '/browse/' + jiraKey]);
            const message = '11월 23~29일 고객 문의를 분석해 먼저 개선할 한 가지를 골라 주세요. Notion에서 기준을 확인하고 Sheets의 지표 두 가지를 근거로 보고서를 작성하세요. 같은 Slack 스레드에 중간 보고를 남기고 피드백 반영 후 최종 인계하세요.';
            const id = previous?.id || randomUUID();
            const deliveries = { slack: previous?.slack || 'pending', gmail: previous?.gmail || 'pending' };
            const save = () => store.put('mvpDeliveries', { id, companyId, assignmentId: assignment.id, ...deliveries });
            save();
            const operations = {
              slack: () => connectors.post(destination, item.resourceId, { idempotencyKey: id,
                text: '[교육용 OJT · 선임 요청] <@' + item.actorId + '> OJT-16 과제를 보내드려요.\n' + message +
                  '\n' + links.map(([label, url]) => '<' + url + '|' + label + '>').join('\n') }),
              gmail: async () => trainingGoogle.sendSelfAssignmentMail(await documents.token(commsId),
                message + '\n\nSlack 교육 스레드 · ' + slackUrl + '\n' + links.map(([label, url]) => label + ' · ' + url).join('\n')),
            };
            await Promise.all(Object.entries(operations).map(async ([provider, send]) => {
              if (deliveries[provider] === 'sent') return;
              try { await send(); deliveries[provider] = 'sent'; } catch { deliveries[provider] = 'failed'; }
              save();
            }));
            return json(res, 200, { assignmentId: assignment.id, id, ...deliveries, slackUrl, links });
          } finally {
            mvpDeliveryInProgress = false;
          }
        }
        match = path.match(/^\/api\/assignments\/([^/]+)\/retry$/);
        if (match && method === 'POST') {
          if (!store.get('assignments', match[1], companyId)) reject(404, '배정을 찾을 수 없습니다.');
          return json(res, 202, jobs.enqueue('runtime.dispatch', { assignmentId: match[1] }, companyId, `dispatch:${match[1]}:${randomUUID()}`));
        }
        match = path.match(/^\/api\/jobs\/([^/]+)\/retry$/);
        if (match && method === 'POST') return json(res, 202, jobs.retry(match[1]));
        match = path.match(/^\/api\/events\/([^/]+)\/retry$/);
        if (match && method === 'POST') return json(res, 202, await runtime.retryHandoff(companyId, match[1]));
        reject(404, '요청한 기능을 찾을 수 없습니다.');
      }
      if (method !== 'GET' && method !== 'HEAD') reject(405, '지원하지 않는 요청입니다.');
      const assets = { '/': ['index.html', 'text/html'], '/index.html': ['index.html', 'text/html'], '/app.js': ['app.js', 'text/javascript'], '/styles.css': ['styles.css', 'text/css'],
        '/mentor': ['mentor.html', 'text/html'], '/mentor.css': ['mentor.css', 'text/css'],
        '/authoring': ['authoring.html', 'text/html'], '/learner': ['learner.html', 'text/html'] };
      const bundle = /^\/assets\/[\w-]+\.(js|css)$/.exec(path);
      const asset = bundle ? [path.slice(1), bundle[1] === 'css' ? 'text/css' : 'text/javascript'] : Object.hasOwn(assets, path) ? assets[path] : null;
      if (!asset) reject(404, '페이지를 찾을 수 없습니다.');
      const distPages = new Set(['/', '/index.html', '/mentor', '/authoring', '/learner']);
      const content = await readFile(resolve(ROOT, distPages.has(path) || bundle ? 'dist' : 'public', asset[0]));
      res.writeHead(200, { 'Content-Type': `${asset[1]}; charset=utf-8`, 'Cache-Control': 'no-cache' }); res.end(method === 'HEAD' ? undefined : content);
    } catch (error) { if (!res.headersSent) json(res, error.status || 400, { error: safeError(error), code: error.code || 'request_failed', details: error.details }); else res.end(); }
  };
  const handler = async (request, reply) => {
    // Keep the original bytes for Slack signatures and the authoring import contract.
    const req = {
      method: request.raw.method,
      url: request.raw.url,
      headers: request.raw.headers,
      socket: request.raw.socket,
      async *[Symbol.asyncIterator]() { if (request.body?.length) yield request.body; },
    };
    reply.hijack();
    await handleRequest(req, reply.raw);
  };
  web.route({ method: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'], url: '/', handler });
  web.route({ method: 'POST', url: '/api/projects/from-folder', bodyLimit: folderUploadLimit, handler });
  web.route({ method: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'], url: '/*', handler });
  const server = web.server;
  return { server, store, jobs, authoring, runtime, poller, microsoftPoller, companyId, overview,
    async start(port = Number(env.PORT || 5189)) { await web.listen({ port, host }); jobs.start(); if (teamsPilot || localSlackTestEnabled) poller.start(); microsoftPoller.start(); return server.address(); },
    async close() { await poller.stop(); await microsoftPoller.stop(); await jobs.stop(); await web.close(); if (!options.store) store.close(); },
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const app = await createApp();
  const address = await app.start();
  console.log(`GCS9 관리자: http://127.0.0.1:${address.port}`);
  if (!process.env.ADMIN_PASSWORD && !process.env.OJT_SUPABASE_URL) console.log('관리자 비밀번호: .local/admin-password.txt 파일을 확인하세요.');
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => { void app.close().then(() => process.exit(0)); });
}
