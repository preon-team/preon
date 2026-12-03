export const educationComponents = Object.freeze({
  concepts: '개념 및 핵심 지식', procedure: '실제 업무 절차', example: '실무 사례',
  quiz: '이해도 평가', practice: '실습 과제', simulation: 'AI 실무 시뮬레이션',
});

const invalid = message => { throw Object.assign(new Error(message), { status: 400, code: 'EDUCATION_DESIGN' }); };
const str = value => typeof value === 'string' ? value.trim() : '';

export function educationDesign(input) {
  const topic = str(input?.topic);
  const goal = str(input?.goal);
  const assessment = str(input?.assessment);
  const duration = str(input?.duration);
  const units = Array.isArray(input?.units) ? input.units.map(str).filter(Boolean) : [];
  const components = Array.isArray(input?.components) ? [...new Set(input.components)] : [];
  if (!topic || topic.length > 160 || !goal || goal.length > 1000 || !assessment || assessment.length > 160 || duration.length > 80 ||
    !units.length || units.length > 20 || units.some(unit => unit.length > 160) || new Set(units).size !== units.length ||
    !components.length || components.some(component => !Object.hasOwn(educationComponents, component))) {
    invalid('교육 주제, 목표, 평가 방식과 목차를 입력하고 교육자료에 넣을 항목을 선택해 주세요.');
  }
  return { scope: 'company-common', topic, goal, duration, assessment, units, components };
}
