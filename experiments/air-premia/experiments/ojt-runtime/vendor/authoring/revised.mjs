import { readFileSync } from 'node:fs';
import { trainingDefaults } from './practice.mjs';

export const contract = JSON.parse(readFileSync(new URL('./contracts/ojt-assignment.schema.json', import.meta.url), 'utf8'));
const trim = (input) => typeof input === 'string' ? input.trim().slice(0, 2500) : '';
export const planFields = Object.keys(trainingDefaults);

export function trainingPlan(value, sample) {
  if (sample) return { ...trainingDefaults };
  return Object.fromEntries(planFields.map((key) => [key, trim(value?.[key])]));
}

export function planIssues(draft) {
  if (!draft) return [];
  const plan = draft.plan;
  if (!plan || planFields.some((key) => !key.startsWith('exception') && !plan[key]) ||
      !['permission-link', 'approved-excerpt'].includes(plan.sourcePolicy) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(plan.transferDate) || Boolean(plan.exceptionReason) !== Boolean(plan.exceptionOwner)) {
    return [{ id: 'training-plan', label: '실습 운영 설정', question: '실습 앱, 열람 위치, 자료 제공 방식, 세 단계 도움과 재실습의 확인 기준을 작성하세요.' }];
  }
  if (draft.evidence.some((entry) => entry.approved && entry.visibility === 'learner' &&
      entry.kind !== 'training' && entry.kind !== 'approved-excerpt')) {
    return [{ id: 'source-disclosure', label: '시작 자료 공개 범위', question: '실습 시작에 보여줄 실제 기록을 승인 발췌로 등록하세요. 원문은 제작자용으로 유지합니다.' }];
  }
  const blockedUrls = draft.evidence.filter((entry) => entry.approved && entry.url &&
    ['comparison', 'successor'].includes(entry.visibility)).map((entry) => entry.url);
  if ([draft.scenario.learnerBrief, draft.scenario.template, ...(draft.evidence
    .filter((entry) => entry.approved && entry.visibility === 'learner').map((entry) => entry.text))]
    .some((entry) => blockedUrls.some((url) => entry.includes(url)))) {
    return [{ id: 'early-comparison', label: '복기 자료의 조기 노출', question: '최초 요청, 빈 양식 또는 시작 발췌에 복기·후속 원문 URL이 들어 있어요. 해당 링크를 제거하세요.' }];
  }
  return [];
}

const ref = ({ evidenceId, resourceId, version }) => ({ evidenceId, resourceId, version });
export const sourceKey = ({ resourceId, version }) => JSON.stringify([resourceId, version]);

export function applyTrainingPlan(assignment, draft) {
  const { plan } = draft;
  const approved = draft.evidence.filter((entry) => entry.approved);
  const learningExcerpts = approved.filter((entry) => entry.visibility === 'learner').map((entry) => ({
    ref: ref(entry), text: entry.text, type: entry.kind === 'training' ? 'training' : 'historical-excerpt'
  }));
  const historical = approved.filter((entry) => entry.kind !== 'training');
  const instructional = approved.filter((entry) => entry.kind === 'training');
  const resolveAtAssignment = { learnerId: true, threadId: true };
  const signal = '최종 인계 ' + assignment.handoff.receiver;
  return {
    ...assignment,
    roles: assignment.roles.map((role) => ({ ...role, appBinding: 'education-chat' })),
    runtime: { ...assignment.runtime, resolveAtAssignment },
    handoff: { ...assignment.handoff, signal, requiresBody: true, reportBeforeHandoff: true, requiresAuthorAndThread: true },
    appBindings: [
      { id: 'education-chat', app: plan.app, location: plan.location, verification: 'pending' },
      { id: 'author-preview', app: '제작 검수 화면', location: '격리된 로컬 미리보기', verification: 'local_only' }
    ],
    provenance: { historical: historical.map(ref), training: instructional.map(ref) },
    learnerMaterials: learningExcerpts,
    education: {
      hints: [plan.hintSource, plan.hintPrinciple, plan.hintConcrete],
      transfer: {
        brief: plan.transferBrief, audience: plan.transferAudience, date: plan.transferDate,
        action: plan.transferAction, contact: plan.transferContact, after: 'accepted', independent: true
      },
      exception: { operationalHoldCompletes: false, approvedExceptionCanComplete: Boolean(plan.exceptionReason && plan.exceptionOwner),
        reason: plan.exceptionReason, owner: plan.exceptionOwner, exposeComparison: false, exposeSuccessor: false }
    },
    publication: {
      testOnly: true, requiredCourseCount: 28,
      sourcePolicy: plan.sourcePolicy, onRevocation: 'restrict_affected_version',
      verification: ['open', 'author_read', 'learner_read', 'post', 'detect_handoff'].map((action) => ({ action, status: 'pending' }))
    }
  };
}

function schemaErrors(data, schema, path = '$') {
  if (schema.$ref) {
    const name = schema.$ref.split('/').at(-1);
    return schemaErrors(data, contract.$defs[name], path);
  }
  const errors = [];
  const passes = {
    object: () => Boolean(data && typeof data === 'object' && !Array.isArray(data)),
    array: () => Array.isArray(data), string: () => typeof data === 'string', integer: () => Number.isInteger(data),
    boolean: () => typeof data === 'boolean'
  };
  if (schema.type && !passes[schema.type]()) return [path + ' 형식'];
  if (Object.hasOwn(schema, 'const') && data !== schema.const) errors.push(path + ' 고정값');
  if (schema.enum && !schema.enum.includes(data)) errors.push(path + ' 허용값');
  if (schema.minimum !== undefined && data < schema.minimum) errors.push(path + ' 최솟값');
  if (schema.minLength && data.length < schema.minLength) errors.push(path + ' 빈 값');
  if (schema.pattern && !new RegExp(schema.pattern).test(data)) errors.push(path + ' 패턴');
  if (schema.minItems && data.length < schema.minItems) errors.push(path + ' 최소 개수');
  if (schema.items) data.forEach((item, index) => errors.push(...schemaErrors(item, schema.items, path + '[' + index + ']')));
  if (schema.required) {
    for (const key of schema.required) if (!Object.hasOwn(data, key)) errors.push(path + '.' + key + ' 필수');
  }
  for (const [key, rule] of Object.entries(schema.properties || {})) {
    if (Object.hasOwn(data, key)) errors.push(...schemaErrors(data[key], rule, path + '.' + key));
  }
  return errors;
}

export function validateAssignment(value) {
  const errors = schemaErrors(value, contract);
  if (errors.length) return errors;
  const sources = new Set(value.sourceRefs.map((item) => JSON.stringify(item)));
  const bindings = new Set(value.appBindings.map((item) => item.id));
  const referenced = [value.comparison, value.successor, ...value.roles, ...value.rubric,
    { sourceRefs: [...value.provenance.historical, ...value.provenance.training, ...value.learnerMaterials.map((item) => item.ref)] }];
  if (referenced.some((item) => item.sourceRefs.some((entry) => !sources.has(JSON.stringify(entry))))) errors.push('일치하지 않는 근거 버전');
  if (value.roles.some((role) => !bindings.has(role.appBinding))) errors.push('미등록 역할 위치');
  if (value.handoff.signal !== value.handoff.pattern + ' ' + value.handoff.receiver) errors.push('인계 문구 불일치');
  return errors;
}

export const metricFields = [
  ['days', '첫 실무 투입까지 걸린 일수'],
  ['prepare', '선임이 준비한 시간 (분)'],
  ['explain', '선임이 설명·지도한 시간 (분)'],
  ['review', '선임이 검토·피드백한 시간 (분)'],
  ['resolve', '선임이 예외를 처리한 시간 (분)']
];

export function pilotMetrics(input) {
  const number = (value) => value === '' || value === null || value === undefined ? null : Number(value);
  const run = (variant) => Object.fromEntries(metricFields.map(([key]) => [key, number(input?.[variant]?.[key])]));
  const baseline = run('baseline');
  const revised = run('revised');
  const authoring = number(input?.authoring);
  const numeric = [...Object.values(baseline), ...Object.values(revised), authoring];
  if (numeric.some((value) => value !== null && (!Number.isFinite(value) || value < 0))) return null;
  return { criterion: trim(input?.criterion), baseline, revised, authoring };
}
