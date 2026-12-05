import { createHash } from 'node:crypto';
import { isResourceAllowed } from './connectors.mjs';

const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const fail = (status, code, message) => { throw Object.assign(new Error(message), { status, code }); };
const clean = value => typeof value === 'string' ? value.trim().normalize('NFC') : '';
const key = ref => JSON.stringify([ref?.evidenceId, ref?.resourceId, ref?.version]);

function quizContext(project, index) {
  const unit = project?.unitsContent?.[index];
  const section = unit?.sections?.find(section => section.component === 'quiz');
  if (!project?.design?.components.includes('quiz') || !unit || project.design.units[index] !== unit.title ||
    section?.needsSourceReview || !Array.isArray(section?.sourceRefs) || !section.sourceRefs.length) return null;
  return { id: hash([project.id, unit.title]), revision: hash([unit.title, section.text, section.sourceRefs.map(key).sort()]),
    title: unit.title, text: section.text, refs: section.sourceRefs };
}

function currentSources(store, companyId, project, context, useAI) {
  const selected = new Set(project.selectedEvidenceIds || []);
  return context.refs.flatMap(ref => {
    const source = store.get('evidence', ref.evidenceId, companyId);
    if (!source || source.status === 'revoked' || source.revoked || source.projectId !== project.id ||
      !selected.has(source.id) || source.version !== ref.version || source.resourceId !== ref.resourceId) return [];
    const connection = store.get('connections', source.connectionId, companyId);
    const permissions = useAI ? ['read', 'transform', 'disclose', 'ai'] : ['read', 'transform', 'disclose'];
    return connection?.status === 'active' && permissions.every(permission => connection.approved?.[permission] === true &&
      source.approved?.[permission] !== false) && isResourceAllowed(connection, source.metadata?.approvedParent || source.resourceId) ? [source] : [];
  });
}

function currentQuizBank(store, companyId, project, index) {
  const context = quizContext(project, index);
  if (!context || project.status === 'revoked') return null;
  const bank = store.get('educationQuizBanks', context.id, companyId);
  if (!bank || bank.revision !== context.revision || !bank.questions.length) return null;
  const sources = currentSources(store, companyId, project, context, false);
  const valid = new Set(sources.map(source => key({ evidenceId: source.id, resourceId: source.resourceId, version: source.version })));
  return bank.questions.every(question => question.sourceRefs.every(ref => valid.has(key(ref)))) ? bank : null;
}

export function hasCurrentQuizBank(store, companyId, project, index) {
  return Boolean(currentQuizBank(store, companyId, project, index));
}

export function createEducationQuiz({ store, ai }) {
  function getBank(companyId, project, index) {
    return currentQuizBank(store, companyId, project, index) || { questions: [], version: null };
  }

  async function saveBank(companyId, projectId, index, input = {}) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) fail(400, 'QUIZ_QUESTIONS', '문항 입력을 확인해 주세요.');
    const project = store.get('projects', projectId, companyId);
    const context = quizContext(project, index);
    if (!context || ['published', 'revoked'].includes(project.status)) {
      fail(409, 'QUIZ_UNIT_LOCKED', '발행 전에 이해도 평가를 포함한 단원을 먼저 저장해 주세요.');
    }
    const previousStoredVersion = store.get('educationQuizBanks', context.id, companyId)?.version ?? null;
    if (Object.hasOwn(input, 'expectedVersion') && input.expectedVersion !== getBank(companyId, project, index).version) {
      fail(409, 'QUIZ_CHANGED', '다른 화면에서 문항을 수정했어요. 최신 문항을 다시 불러와 주세요.');
    }
    const manual = Object.hasOwn(input, 'questions');
    const sources = currentSources(store, companyId, project, context, !manual);
    const sourceRefs = sources.map(source => ({ evidenceId: source.id, resourceId: source.resourceId, version: source.version }));
    if (!sourceRefs.length) fail(409, 'QUIZ_SOURCE', '문항에 사용할 승인된 원문을 확인해 주세요.');
    if (!manual && typeof ai.generateEducationQuiz !== 'function') fail(409, 'AI_NOT_CONFIGURED', '문항 추천에 사용할 AI를 먼저 연결해 주세요.');
    const raw = manual ? input.questions : (await ai.generateEducationQuiz({ companyId, title: context.title, scope: context.text, evidence: sources }))?.questions;
    if (!Array.isArray(raw) || !raw.length || raw.length > 12) fail(400, 'QUIZ_QUESTIONS', '문항을 1개 이상, 12개 이하로 저장해 주세요.');
    const allowed = new Set(sourceRefs.map(key));
    const questions = raw.map(question => {
      const prompt = clean(question?.prompt);
      const options = Array.isArray(question?.options) ? question.options.map(clean) : [];
      const correctIndex = question?.correctIndex;
      const refs = manual && question?.sourceRefs === undefined ? sourceRefs : question?.sourceRefs;
      if (!prompt || prompt.length > 800 || options.length < 2 || options.length > 5 ||
        options.some(option => !option || option.length > 400) || new Set(options.map(text => text.toLowerCase())).size !== options.length ||
        !Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex >= options.length ||
        !Array.isArray(refs) || !refs.length || refs.some(ref => !allowed.has(key(ref)))) {
        fail(422, 'QUIZ_QUESTION', '질문, 서로 다른 보기, 정답 위치와 근거 자료를 확인해 주세요.');
      }
      return { id: hash([prompt, options]).slice(0, 24), prompt, options, correctIndex, sourceRefs: refs };
    });
    if (new Set(questions.map(question => question.prompt.toLowerCase())).size !== questions.length) {
      fail(422, 'QUIZ_QUESTION', '각 문항의 질문을 서로 다르게 작성해 주세요.');
    }
    return store.transaction(() => {
      const latest = store.get('projects', projectId, companyId);
      const updated = quizContext(latest, index);
      if (!updated || updated.id !== context.id || updated.revision !== context.revision || ['published', 'revoked'].includes(latest.status)) {
        fail(409, 'QUIZ_CHANGED', '문항을 만드는 동안 단원이 바뀌었어요. 최신 단원에서 다시 시도해 주세요.');
      }
      if ((store.get('educationQuizBanks', context.id, companyId)?.version ?? null) !== previousStoredVersion) {
        fail(409, 'QUIZ_CHANGED', '다른 화면에서 문항을 수정했어요. 최신 문항을 다시 불러와 주세요.');
      }
      const current = new Set(currentSources(store, companyId, latest, updated, !manual).map(source =>
        key({ evidenceId: source.id, resourceId: source.resourceId, version: source.version })));
      if (questions.some(question => question.sourceRefs.some(ref => !current.has(key(ref))))) {
        fail(409, 'QUIZ_CHANGED', '문항에 사용한 자료 또는 권한이 바뀌었어요.');
      }
      return store.put('educationQuizBanks', { id: context.id, companyId, projectId, title: context.title, revision: context.revision,
        version: hash(questions), questions });
    });
  }

  const attemptKey = ({ assignment, item, enrollment, identity }, bank) => enrollment
    ? hash([enrollment.id, identity.subject, bank.id, bank.version])
    : hash([assignment.id, item.code, item.taskVersion, identity.subject, bank.id, bank.version]);
  function learnerQuizzes(companyId, project, owner) {
    if (project?.status !== 'published') return [];
    return (project.design?.units || []).flatMap((_, unitIndex) => {
      const bank = currentQuizBank(store, companyId, project, unitIndex);
      if (!bank) return [];
      const prior = store.get('educationQuizAttempts', attemptKey(owner, bank), companyId);
      return [{ unitIndex, title: bank.title,
        questions: bank.questions.map(({ id, prompt, options }) => ({ id, prompt, options })),
        ...(prior && { lastAttempt: { correct: prior.correct, total: prior.total, passed: prior.passed } }) }];
    });
  }

  function learnerSubmit(companyId, project, owner, input) {
    if (project?.status !== 'published' || !Number.isInteger(input?.unitIndex)) fail(404, 'QUIZ_UNAVAILABLE', '배정된 교육의 평가를 찾을 수 없어요.');
    const bank = currentQuizBank(store, companyId, project, input.unitIndex);
    if (!bank) fail(404, 'QUIZ_UNAVAILABLE', '배정된 교육의 평가를 찾을 수 없어요.');
    const answers = input.answers;
    if (!answers || Array.isArray(answers) || typeof answers !== 'object' || Object.keys(answers).length !== bank.questions.length ||
      bank.questions.some(question => !Object.hasOwn(answers, question.id) ||
        !Number.isInteger(answers[question.id]) || answers[question.id] < 0 || answers[question.id] >= question.options.length)) {
      fail(400, 'QUIZ_ANSWERS', '모든 문항에 보기 하나씩을 선택해 주세요.');
    }
    const id = attemptKey(owner, bank);
    const total = bank.questions.length;
    const correct = bank.questions.filter(question => answers[question.id] === question.correctIndex).length;
    const result = { correct, total, passed: correct === total };
    const target = owner.enrollment ? { enrollmentId: owner.enrollment.id } : { assignmentId: owner.assignment.id, code: owner.item.code };
    store.put('educationQuizAttempts', { id, companyId, ...target, unitIndex: input.unitIndex, ...result });
    return result;
  }

  return { getBank, saveBank, learnerQuizzes, learnerSubmit };
}
