export const companyEducationFeatures = Object.freeze({
  workApps: '업무용 앱 연동', collect: 'AI 자료 수집', authoring: 'AI 교육자료 생성',
  quiz: '이해도 평가', practice: '실습 프로젝트', simulation: 'AI 실무 시뮬레이션',
  mentor: 'AI 사수', review: 'AI 결과물 평가', manualReview: '담당자 직접 평가',
});

export function educationFeatures(store, companyId) {
  const saved = store.get('settings', 'education-features', companyId)?.features || {};
  return Object.fromEntries(Object.keys(companyEducationFeatures).map(key => [key, saved[key] !== false]));
}
