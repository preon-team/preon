import { createHash, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { sampleEvidence, sampleScenario, sampleUrl, stages } from './sample.mjs';
import { applyTrainingPlan, planIssues, sourceKey, trainingPlan, validateAssignment } from './revised.mjs';

export const catalog = JSON.parse(readFileSync(new URL('./catalog.json', import.meta.url), 'utf8'));
export const digest = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
export const now = () => new Date().toISOString();
export const clean = (value, max = 3000) => typeof value === 'string' ? value.trim().slice(0, max) : '';
export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
export const bad = (message) => { throw new ApiError(400, message); };
const fields = ['learnerBrief', 'template', 'reviewText', 'acceptedText', 'receiver', 'criterion'];
const types = new Set(['approved-excerpt', 'original', 'owner-confirmation', 'training']);
const visibility = { request: ['staff', 'learner'], review: ['staff', 'learner'], result: ['comparison'], followup: ['successor'], rules: ['staff', 'learner'] };
const runtime = { connectionId: 'local-sandbox', resourceId: 'local-training-thread' };

function httpsUrl(input) {
  let parsed;
  try { parsed = new URL(input); } catch { bad('올바른 https URL을 입력하세요.'); }
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password) bad('올바른 https URL을 입력하세요.');
  return parsed.href;
}

export function normalizeEvidence(row) {
  if (!row || typeof row !== 'object') bad('근거 항목의 형식을 확인하세요.');
  const evidence = {
    stage: row.stage, kind: row.kind, visibility: row.visibility,
    resourceId: clean(row.resourceId, 180), locator: clean(row.locator, 300), version: clean(row.version, 180),
    text: clean(row.text, 6500), url: row.url ? httpsUrl(row.url) : '', approved: row.approved === true
  };
  if (!Object.hasOwn(visibility, evidence.stage) || !visibility[evidence.stage].includes(evidence.visibility) || !types.has(evidence.kind)) {
    bad('자료 유형과 공개 범위를 확인하세요.');
  }
  if (![evidence.resourceId, evidence.locator, evidence.version, evidence.text].every(Boolean)) bad('자료 ID, 위치, 버전, 본문은 필수입니다.');
  if ((evidence.stage === 'rules') !== (evidence.kind === 'training')) bad('교육 설정의 근거 유형은 training이어야 합니다.');
  return { ...evidence, bodyHash: digest(evidence.text), evidenceId: 'ev-' + digest(evidence).slice(0, 24), collectedAt: now() };
}

export const isRevoked = (state, source) => Object.hasOwn(state.revoked, sourceKey(source));
export const isRestricted = (state, entry) => entry.bundle.assignment.sourceRefs.some((source) => isRevoked(state, source));

export function draftFor(task, input, previous, state) {
  const projectUrl = httpsUrl(input.projectUrl);
  const sample = input.loadSample === true;
  if (sample && (task.code !== 'OJT-10' || projectUrl !== sampleUrl)) bad('OJT-10 예제의 프로젝트 URL을 확인하세요.');
  const sameProject = previous?.projectUrl === projectUrl;
  const entries = input.evidence || [];
  if (!sample && (!Array.isArray(entries) || entries.length > 30)) bad('근거는 최대 30개까지 저장할 수 있어요.');
  if (!sample && previous && !sameProject &&
      (entries.length || fields.some((key) => clean(input.scenario?.[key])) || Object.values(input.plan || {}).some((value) => clean(value)))) {
    bad('새 프로젝트 URL을 먼저 저장한 뒤 근거와 구성을 작성하세요.');
  }
  const rows = sample ? sampleEvidence.filter((entry) => !isRevoked(state, entry)).map((entry) => ({
    ...entry, approved: true, kind: entry.stage === 'rules' ? 'training' : 'approved-excerpt',
    visibility: ['request', 'review'].includes(entry.stage) ? 'learner' : entry.visibility
  })) : entries;
  const saved = new Map(previous?.evidence.map((entry) => [entry.evidenceId, entry]));
  const evidence = new Map();
  for (const value of rows) {
    const entry = normalizeEvidence(value);
    if (isRevoked(state, entry)) bad('승인이 철회된 근거 버전은 등록할 수 없어요.');
    evidence.set(entry.evidenceId, saved.get(entry.evidenceId) || entry);
  }
  return {
    ...task, id: sameProject ? previous.id : randomUUID(), projectUrl,
    sourceMode: sample || (sameProject && previous.sourceMode === 'sample') ? 'sample' : 'manual',
    revision: (previous?.revision || 0) + 1, updatedAt: now(), evidence: [...evidence.values()],
    scenario: sample ? sampleScenario : Object.fromEntries(fields.map((key) => [key, clean(input.scenario?.[key], 4500)])),
    plan: trainingPlan(input.plan || (sameProject ? previous.plan : {}), sample)
  };
}

export function checks(draft) {
  if (!draft) return [];
  const approved = draft.evidence.filter((entry) => entry.approved);
  const issues = Object.entries(stages).flatMap(([stage, [label, question]]) => approved.some((entry) =>
    entry.stage === stage && (stage !== 'result' || ['original', 'approved-excerpt'].includes(entry.kind))) ? [] : [{ id: stage, label, question }]);
  const versions = new Map();
  for (const entry of approved) {
    const key = JSON.stringify([entry.stage, entry.resourceId, entry.version, entry.locator]);
    if (versions.has(key) && versions.get(key) !== entry.bodyHash) {
      issues.push({ id: 'source-conflict', label: '같은 버전의 근거 충돌', question: entry.locator + '에서 원문과 버전을 다시 확인하세요.' });
      break;
    }
    versions.set(key, entry.bodyHash);
  }
  if (fields.some((key) => !draft.scenario[key])) {
    issues.push({ id: 'scenario', label: '실습 구성', question: '최초 요청, 빈 작업본, 검토·인수 메시지, 수신 역할, 판정 기준을 채우세요.' });
  }
  return [...issues, ...planIssues(draft)];
}

const ref = ({ evidenceId, resourceId, version }) => ({ evidenceId, resourceId, version });

export function publication(draft, version) {
  const selected = draft.evidence.filter((entry) => entry.approved);
  const refs = (...accepted) => selected.filter((row) => accepted.includes(row.stage)).map(ref);
  const text = (stage) => selected.filter((row) => row.stage === stage).map((row) => row.text).join('\n');
  const { scenario } = draft;
  const ids = ['audience', 'effective-date', 'accurate-change', 'next-action-contact', 'revision-handoff'];
  const templateRefs = [refs('rules'), refs('rules', 'result'), refs('request', 'review', 'result'), refs('rules', 'review'), refs('rules', 'review')];
  const criteria = scenario.criterion.split('\n').map((label) => label.trim()).filter(Boolean);
  const assignment = applyTrainingPlan({
    id: randomUUID(), companyId: 'local-training', projectId: draft.id, code: draft.code, title: draft.title, version,
    schemaVersion: 'ojt-0.7', status: 'published', publishedAt: now(), sourceRefs: selected.map(ref), learnerBrief: scenario.learnerBrief,
    starter: { template: scenario.template, containsAnswer: false },
    roles: [
      { role: '요청자', trigger: 'start', text: scenario.learnerBrief, sourceRefs: refs('request', 'rules') },
      { role: '검토자', trigger: 'report', text: scenario.reviewText, sourceRefs: refs('review', 'rules') },
      { role: '수신자', trigger: 'accepted', text: scenario.acceptedText, sourceRefs: refs('followup', 'rules') }
    ],
    rubric: criteria.map((label, index) => ({
      label, id: (draft.sourceMode === 'sample' && ids[index]) || 'criterion-' + (index + 1),
      sourceRefs: (draft.sourceMode === 'sample' && templateRefs[index]) || refs('rules', 'review')
    })),
    runtime, handoff: { ...runtime, action: 'message', pattern: '최종 인계', receiver: scenario.receiver },
    comparison: { text: text('result'), sourceRefs: refs('result') },
    successor: { text: text('followup'), sourceRefs: refs('followup') },
    disclosure: { comparison: 'after_first_valid_judgement', successor: 'after_accepted', approved: true }
  }, draft);
  const invalid = validateAssignment(assignment);
  if (invalid.length) bad('인계 규격 검사 실패 · ' + invalid.join(', '));
  return {
    assignment, evidence: selected, contract: 'ojt-assignment.schema.json', environment: 'local-pilot',
    runtimeVerified: false, assignmentReady: false,
    unconfirmed: ['실제 회사 앱 권한과 카드 게시', '서명 이벤트·원문 재조회', '실행 v0.7 배정과 실제 AI 모델 판정']
  };
}

export function publicVersions(state, code) {
  return (state.versions[code] || []).map((entry) => {
    const { id, version, publishedAt } = entry.bundle.assignment;
    return { id, version, publishedAt, restricted: isRestricted(state, entry) };
  });
}
