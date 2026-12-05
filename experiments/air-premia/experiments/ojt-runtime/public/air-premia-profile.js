export const airPremiaPrograms = Object.freeze([
  { id: 'slack', name: 'Slack', use: '요청·중간보고·최종 인계', type: 'api' },
  { id: 'notion', name: 'Notion', use: '업무 가이드와 참고 자료', type: 'api' },
  { id: 'google', name: 'Google Drive', use: '참고 자료·작업본·제출 폴더', type: 'api' },
  { id: 'google-docs', name: 'Google Docs', use: '업무보고서 작성', type: 'api' },
  { id: 'google-sheets', name: 'Google Sheets', use: '고객 문의 데이터 분석', type: 'api' },
  { id: 'gmail', name: 'Gmail', use: '공식 회신·보고서 전달', type: 'api' },
  { id: 'google-calendar', name: 'Google Calendar', use: '검토 일정·참석자 확인', type: 'api' },
  { id: 'jira-service-management', name: 'Jira Service Management', use: 'IT 요청 접수·상태 확인', type: 'api' },
  { id: 'sap', name: 'SAP ERP 실습', use: '구매 요청·비용처리', type: 'simulation' },
  { id: 'ehr', name: 'e-HR 실습', use: '근태·휴가·증명서', type: 'simulation' },
  { id: 'groupware', name: '그룹웨어 실습', use: '공지·기안·결재선', type: 'simulation' },
]);

export const airPremiaBrief = Object.freeze({
  title: '에어프레미아 고객 문의 개선안 검토와 인계',
  description: '공항 여객서비스 선임이 남긴 요청을 확인하고, 사전 수하물·체크인·일정 변경 문의를 비교해 다음 주 개선 과제 한 가지를 제안하세요.',
  requester: '공항 여객서비스 선임',
  recipient: '교육 담당자',
  deliverable: '분석표, 개선 제안 1쪽, 검토 의견과 수정 기록',
  steps: [
    { app: 'slack', label: '선임 요청 확인', destination: '배정 카드의 스레드',
      instruction: '선임이 요청한 비교 기간과 결과물을 확인하고, 기준이 모호하면 같은 스레드에서 한 가지를 질문하세요.' },
    { app: 'notion', label: 'VOC 개선 기록 찾기', destination: '교육용 VOC 가이드',
      instruction: '배경, 개선 목표, 현재 상태와 검토 중인 대안을 확인하세요. 이번 보고서에서 답할 질문을 한 문장으로 정하세요.' },
    { app: 'google', label: '내 작업 위치 확인', destination: '지정된 Drive 제출 폴더',
      instruction: '원본과 내 작업본을 구분하고 보고서와 분석표가 같은 제출 폴더에 있는지 확인하세요.' },
    { app: 'google-sheets', label: '문의 데이터 검산', destination: 'Sheets 분석 작업본',
      instruction: '문의 ID 중복은 한 건만 세고, 처리 시간 누락은 평균에서만 제외하세요. 유형별 건수·평균 처리 시간·재문의율을 비교하세요.' },
    { app: 'google-docs', label: '초안과 수정 이력 작성', destination: 'Docs 개선안 작업본',
      instruction: '추천 개선안 한 가지, 근거 수치 두 가지, 해석의 한계를 적으세요. 선임에게 Slack으로 중간 보고를 보내고, 받은 의견과 수정한 위치를 문서에 남기세요.' },
    { app: 'google-calendar', label: '검토 시간 제안', destination: 'Calendar와 배정 스레드',
      instruction: '30분 검토 후보를 찾아 안건과 함께 스레드에 제안하세요. 참석자는 선임과 확인한 후에만 초대하세요.' },
    { app: 'gmail', label: '공식 회신과 최종 인계', destination: '교육 메일과 Slack 스레드',
      instruction: '교육 요청 메일의 회신 초안에 최신 보고서, 결정할 내용 한 가지, 다음 담당을 담으세요. Slack에서 최종 자료와 다음 조치를 교육 담당자에게 넘기세요.' },
    { app: 'jira-service-management', label: '접근이 막힐 때 IT 지원 요청', destination: '교육용 Jira 지원 포털',
      instruction: '열리지 않는 파일, 필요한 권한, 오류 문구, 업무 영향만 적으세요. 접수 번호를 기존 Slack 스레드에 남기고 상태를 확인하세요.', optional: true },
  ],
});

export function airPremiaPracticeSteps(hasNotion) {
  return [
    { stage: 'inspect', destination: hasNotion ? 'Slack 요청과 Notion VOC 가이드' : 'Slack 요청과 Drive 교육 자료',
      instruction: '공항 여객서비스 선임이 요청한 비교 기간과 결과물을 확인하세요. 자료에서 배경·개선 목표·현재 상태·대안을 찾아 이번에 답할 질문을 한 문장으로 정리하세요.' },
    { stage: 'edit', destination: 'Sheets 분석표와 Docs 작업본',
      instruction: 'Drive의 지정 작업본을 열고 원본은 보존하세요. 중복 문의는 한 건만 세고, 처리 시간 누락은 평균에서만 제외합니다. Docs에 개선안 하나, 근거 수치 두 가지, 해석 한계를 적으세요.' },
    { stage: 'report', destination: '이 과제의 Slack 스레드',
      instruction: '공항 여객서비스 선임에게 “중간 보고:”로 시작해 잠정 결론과 검토받을 항목, 작업본 위치를 남기세요. 자료 접근이 막히면 교육용 Jira 요청 번호와 막힌 이유를 함께 적으세요.' },
    { stage: 'revise', destination: 'Docs 수정 기록과 Slack 스레드',
      instruction: '의견의 반영·보류 이유와 변경 위치를 기록하고 Sheets 수치와 다시 대조하세요. Calendar에서 검토 후보를 찾아 안건과 함께 제안하세요.' },
    { stage: 'handoff', destination: 'Slack과 교육용 Gmail 회신',
      instruction: '같은 스레드에서 “최종 인계 교육 담당자”로 시작해 최신 분석표·보고서, 수정 사항, 다음 담당과 조치를 넘기세요. 교육용 Gmail 회신에도 결정할 점을 적으세요.' },
  ];
}

export const airPremiaLearnerWorkflow = Object.freeze({
  requester: airPremiaBrief.requester,
  reportRecipient: airPremiaBrief.requester,
  handoffRecipient: airPremiaBrief.recipient,
  deliverable: airPremiaBrief.deliverable,
});
