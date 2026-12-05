export const onboardingPlan = [
  { milestone: "첫 출근", dayOffset: 0, title: "입사 등록과 공통교육", place: "에어프레미아 본사", events: [{ time: "09:00", name: "피플팀에서 출입 절차와 장비 수령 확인" }], outcome: "첫날 교육 및 소속팀 일정 확인" },
  { milestone: "2일차", dayOffset: 1, title: "출발 안내와 팀 협업", place: "공항 여객서비스 실습 공간", events: [{ time: "10:00", name: "탑승구 변경 시 유관 부서에 안내하는 방법 확인" }], outcome: "운영센터와 여객서비스의 전달 항목 구분" },
  { milestone: "3일차", dayOffset: 2, title: "업무 요청 처리 실습", place: "요청·연락 OJT", events: [{ time: "14:00", name: "사수 요청을 읽고 결과물과 마감 시점 확인" }], outcome: "처리 내용과 남은 조치 기록" },
  { milestone: "2주차", dayOffset: 7, title: "운항 변경 사항 보고", place: "표·설문·보고 OJT", events: [{ time: "10:00", name: "확정된 항공편 변경 사항과 미확정 항목 나누기" }], outcome: "후속 안내를 위한 보고 자료 정리" },
  { milestone: "첫 달", dayOffset: 14, title: "남은 조치 인계", place: "협조·인계 OJT", events: [{ time: "15:00", name: "다음 담당자에게 완료 내용과 후속 조치 전달" }], outcome: "후속 담당자와 수신 여부 확인" },
] as const;
