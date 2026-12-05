export const sampleUrl = 'https://github.com/kubernetes/website/pull/55959';
const merge = '7a313b56005bb1b0cadcbf06e86cc9098e3d5840';

export const stages = {
  request: ['요청', '누가 어떤 결과물을 요청했나요? 요청 원문이나 승인된 발췌를 등록하세요.'],
  review: ['검토', '무엇을 확인하거나 수정하도록 요청했나요? 검토 근거를 등록하세요.'],
  result: ['실제 결과', '실제로 반영된 최종 산출물은 무엇인가요? 버전이 확인되는 원본 또는 승인 사본을 등록하세요.'],
  followup: ['실제 후속', '최종 산출물이 이후 어떤 일에 쓰였나요? 담당자나 사용 기록을 등록하세요.'],
  rules: ['교육용 설정', '학습자가 할 일의 범위, 결과물과 인계 조건을 등록하세요.']
};

export const sampleEvidence = [
  { stage: 'request', resourceId: 'website-pr-55959', url: sampleUrl, locator: 'PR 설명과 연결 이슈 #5004', version: '인계 문서 E01', visibility: 'staff', text: 'DRA 확장 리소스의 GA 전환을 문서에 반영하는 변경이다. 전체 기능 이슈의 완료와 이 문서 변경을 구분한다.' },
  { stage: 'review', resourceId: 'website-pr-55959-review', url: sampleUrl, locator: '6월 11~14일 검토 기록', version: '인계 문서 E02', visibility: 'staff', text: 'CI 수정과 검토 제안 반영이 있었다. GA는 기능 상태 표시로 안내하고, 별도 활성화가 필요해 보이는 문단을 빼자는 제안이 있었다.' },
  { stage: 'result', resourceId: 'website-pr-55959-merge', url: 'https://github.com/kubernetes/website/commit/' + merge, locator: '7월 15일 dev-1.37 병합 기록과 커밋 ' + merge, version: merge, visibility: 'comparison', text: '2026년 7월 15일 dev-1.37에 문서 변경이 병합되었다. 이 기록으로 확인하는 범위는 문서 변경이며 제품 배포일과 사내 공지 게시일은 확인되지 않는다.' },
  { stage: 'followup', resourceId: 'website-pr-55959-followup', url: sampleUrl, locator: '7월 22일 후속 댓글', version: '인계 문서 E04', visibility: 'successor', text: '문서 동결 추적 대상으로 표시됐다. 실제 사내 공지 게시와 수신 확인은 확인되지 않는다.' },
  { stage: 'rules', resourceId: 'example-ojt-10-rules', url: '', locator: 'OJT-10 인계 문서의 교육용 업무 시나리오', version: '교육 설정 v1', visibility: 'learner', text: '플랫폼운영팀 대상. 교육용 공지 시행일 2026-12-07. 변경 문서와 체크리스트를 확인하고 남아 있는 수동 활성화 지침은 플랫폼운영 담당자에게 문의한다. 실제 운영 설정 변경 없이 게시 담당에게 최종 공지를 인계한다.' }
];
export const sampleScenario = {
  learnerBrief: '플랫폼운영팀에 기능 변경 사항을 알릴 공지 초안을 작성해 주세요. 변경 요청과 검토 기록을 참고해 독자가 언제 무엇을 해야 하는지 알 수 있게 써 주세요. 초안은 교육 스레드에서 중간 보고로 남기고, 의견을 반영한 본문을 최종 인계 게시 담당으로 시작해 전달해 주세요.',
  template: '제목:\n대상:\n시행일:\n무엇이 바뀌나요?:\n지금 해야 할 일:\n문의처:\n확인한 근거 번호:',
  reviewText: '대상, 시행일, 할 일, 문의처가 있는지 확인해 주세요. 문서가 반영된 날과 교육용 공지 시행일을 구분했나요?',
  acceptedText: '최종 공지 본문, 시행일, 대상과 문의처를 인수했습니다. 교육용 게시 준비를 이어갑니다.',
  receiver: '게시 담당',
  criterion: '플랫폼운영팀 대상과 제목이 명확하다.\n2026-12-07 교육용 시행일을 문서 병합일과 구분했다.\n문서 변경을 근거 범위 안에서 설명했다.\n해야 할 일과 문의처가 구체적이다.\n피드백을 반영한 본문을 지정 스레드의 게시 담당에게 인계했다.'
};
