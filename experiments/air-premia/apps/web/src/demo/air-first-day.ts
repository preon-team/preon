export const onboardingPlan = [
  {
    milestone: "첫 출근",
    dayOffset: 0,
    title: "본사 도착, 입사 행정 및 회사·팀 소개",
    place: "에어프레미아 본사 (서울특별시 강서구 공항대로 248, 4층)",
    events: [
      {
        time: "09:00",
        name: "본사 도착 및 환영",
        place: "에어프레미아 본사 4층",
        person: "정민호 · 입사 담당자",
      },
    ],
    outcome: "입사 준비사항 확인 및 팀 리더와 초기 역할·학습 방향 논의",
  },
  {
    milestone: "2일차",
    dayOffset: 1,
    title: "업무 도구와 소속팀 협업 방식 익히기",
    place: "에어프레미아 본사 4층",
    events: [
      {
        time: "10:00",
        name: "사내 협업 도구 및 인사 시스템 안내 확인",
        place: "본사 4층 인사팀",
        person: "박도현 · HR Operations 선임",
      },
    ],
    outcome: "소속팀 문서·커뮤니케이션 채널과 협업 기준 파악",
  },
  {
    milestone: "3일차",
    dayOffset: 2,
    title: "업무 요청 접수 및 절차 확인",
    place: "소속팀 업무 공간",
    events: [
      {
        time: "14:00",
        name: "선임과 함께 업무 요청 확인·산출물·기한 합의 절차 익히기",
        place: "본사 4층 인사팀",
        person: "박도현 · HR Operations 선임",
      },
    ],
    outcome: "처리 범위와 확인이 필요한 항목을 구분해 기록하기",
  },
  {
    milestone: "2주차",
    dayOffset: 7,
    title: "데이터·문서 정리 및 유관 부서 협업",
    place: "소속팀 및 유관 부서",
    events: [
      {
        time: "10:00",
        name: "확정 사항과 확인 필요 항목을 구분해 협업 부서와 공유하기",
        place: "본사 4층 회의실",
        person: "윤하늘 · 노무팀 협업 담당",
      },
    ],
    outcome: "업무 진행 현황과 근거 자료를 일관되게 정리하기",
  },
  {
    milestone: "첫 달",
    dayOffset: 14,
    title: "초기 업무 회고 및 인계 기준 정착",
    place: "소속팀 회의실",
    events: [
      {
        time: "15:00",
        name: "팀 리더·선임과 초기 업무 피드백 및 다음 학습 목표 점검",
        place: "본사 4층 회의실",
        person: "서유진 · 인사팀 리더",
      },
    ],
    outcome: "담당 업무의 완료 내역과 후속 조치를 명확히 인계하기",
  },
] as const;
