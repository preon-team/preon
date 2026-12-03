export const airPremiaPrograms = Object.freeze([
  { id: 'slack', name: 'Slack', use: '요청·중간보고·최종 인계', type: 'api' },
  { id: 'notion', name: 'Notion', use: '업무 가이드와 참고 자료', type: 'api' },
  { id: 'google', name: 'Google Drive', use: '참고 자료·작업본·제출 폴더', type: 'api' },
  { id: 'google-docs', name: 'Google Docs', use: '업무보고서 작성', type: 'api' },
  { id: 'google-sheets', name: 'Google Sheets', use: '고객 문의 데이터 분석', type: 'api' },
  { id: 'gmail', name: 'Gmail', use: '공식 회신·보고서 전달', type: 'api' },
  { id: 'google-calendar', name: 'Google Calendar', use: '검토 일정·참석자 확인', type: 'api' },
  { id: 'jira-service-management', name: 'Jira Service Management', use: '교육용 IT 지원 요청', type: 'api', optional: true },
  { id: 'sap', name: 'SAP ERP 실습', use: '구매 요청·비용처리', type: 'simulation', optional: true },
  { id: 'ehr', name: 'e-HR 실습', use: '근태·휴가·증명서', type: 'simulation' },
  { id: 'groupware', name: '그룹웨어 실습', use: '공지·기안·결재선', type: 'simulation' },
]);

export const airPremiaBrief = Object.freeze({
  title: '고객 문의 현황 분석 및 개선사항 보고',
  description: '이번 주 가상의 고객 문의를 분석해 우선 개선할 항목을 정리하고, 근거와 함께 교육 담당자에게 인계해 주세요.',
  steps: [
    { app: 'notion', label: '업무보고서 작성 기준 확인' },
    { app: 'google', label: '교육 폴더에서 참고 자료와 제출 위치 확인' },
    { app: 'google-sheets', label: '유형별 문의와 반복 원인을 분석하고 근거 남기기' },
    { app: 'slack', label: '배정된 교육 스레드에 중간 진행과 확인할 점 공유' },
    { app: 'google-docs', label: '최종 보고서를 작성하고 지정 폴더에 저장' },
    { app: 'gmail', label: '교육 담당자에게 보고서 링크 전달' },
    { app: 'google-calendar', label: '교육 담당자와 30분 검토 일정 잡기' },
    { app: 'jira-service-management', label: '도구 접근이 막히면 연습용 IT 요청 남기기' },
  ],
});
