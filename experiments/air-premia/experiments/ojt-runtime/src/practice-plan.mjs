export const practiceStages = ['inspect', 'edit', 'report', 'revise', 'handoff'];
export const historyStages = ['request', 'draft', 'feedback', 'revision', 'handoff'];
const stageLabels = { inspect: '자료 확인', edit: '작업본 작성', report: '중간 보고', revise: '수정·재보고', handoff: '최종 인계' };

export function practiceGuide(steps) {
  return (steps || []).map(({ stage, instruction, destination }, i) =>
    `${i + 1}. ${stageLabels[stage]} · ${destination}\n${instruction}`).join('\n');
}
