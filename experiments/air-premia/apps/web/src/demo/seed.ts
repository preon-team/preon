import type {
  AuditoriumCourseConfig,
  DemoState,
  JourneyActivity,
  LearningContent,
  OjtCatalogEntry,
  OnboardingCohort,
  OnboardingProgram,
  PreboardingConfig,
  ProgramStage,
  SyntheticHire,
  SyntheticSource,
  VirtualSpaceOverride,
  VirtualSpaceState,
} from "./contracts";

export const SYNTHETIC_SOURCES: SyntheticSource[] = [
  {
    id: "src-collab",
    title: "2026 에어프레미아 신규입사자 협업 핸드북",
    classification: "approved_education",
    excerpt:
      "일정·산출물·결정 사항은 개인 메모가 아닌 팀 공유 보드에 기록하고, 승인된 기준과 미결 항목을 분리해 공유합니다.",
  },
  {
    id: "src-security",
    title: "사내 문서 공유 및 보안 수칙 가이드",
    classification: "approved_education",
    excerpt:
      "입사 서류·처우·개인정보는 HR 전용 경로로만 제출하며 교육 콘텐츠나 외부 도구에 고객·직원 개인정보를 포함하지 않습니다.",
  },
  {
    id: "src-ojt-ops",
    title: "온보딩 요청 접수 및 업무 인계 표준",
    classification: "approved_education",
    excerpt:
      "모호한 요청은 목적·산출물·기한·담당을 확인한 뒤 착수하고, 인계 시에는 최종본·남은 과제·수신 확인을 함께 남깁니다.",
  },
];

export const INITIAL_PREBOARDING_CONFIG: PreboardingConfig = {
  welcomeHeadline: "새로운 프레미안이 되신 것을 축하합니다.",
  welcomeSubcopy:
    "에어프레미아와 함께 새로운 항공 여행의 가치를 만들어갈 여러분을 환영합니다. 고객에게 꼭 필요한 프리미엄을 제공하기 위해 서로의 전문성을 존중하고 함께 성장하는 여정이 시작됩니다. 첫 출근 전 필요한 준비사항과 앞으로 함께 일하게 될 조직을 만나보세요.",
  companyIntro:
    "에어프레미아는 중장거리 항공 여행에서 합리적인 비용과 차별화된 서비스의 가치를 함께 제공하는 하이브리드 항공사입니다. 보잉 787-9 드림라이너를 기반으로 고객이 필요로 하는 편안한 좌석과 기내 서비스에 집중하며, 미주와 아시아를 연결하는 항공 네트워크를 발전시켜 나가고 있습니다. 여객 운송뿐 아니라 항공기 화물 공간을 활용한 화물 운송 사업을 통해 글로벌 항공 시장에서 새로운 경쟁력을 만들어가고 있습니다.",
  mission: "사람 중심의 HSC모델을 개척해 고객의 모든 여정을 혁신합니다.",
  vision: "필요한 것만 담은 프리미엄 서비스로 사랑받는 항공사",
  teamIntroTitle: "함께 일하게 될 인사팀을 소개합니다.",
  teamIntroSummary:
    "인사팀은 에어프레미아의 구성원이 각자의 전문성을 발휘하며 성장할 수 있는 업무 환경을 만들어가는 조직입니다. HR Operations 담당자는 인사 운영의 기반을 관리하고 구성원 경험을 개선하는 역할을 수행합니다.",
  teamDuties: [
    {
      title: "HR 데이터 및 시스템 운영",
      detail:
        "인사정보 입력·검증 및 최신 상태 관리, 인사 데이터 분석 및 보고자료 작성, HR 대시보드 관리를 수행합니다.",
    },
    {
      title: "구성원 라이프사이클 관리",
      detail:
        "신규 입사자 및 퇴사자 관련 프로세스 운영, 구성원 경험 개선, 평가·교육·조직문화 제도의 운영을 지원합니다.",
    },
    {
      title: "HR 프로젝트",
      detail:
        "전사 인사 프로젝트의 기획 및 실행 지원, 반복 업무 자동화 기회 탐색, 인사 운영 프로세스 효율성 개선을 함께합니다.",
    },
  ],
  departments: [
    {
      name: "인사 및 경영 지원",
      teams: [
        {
          name: "인사팀",
          description: "인사 운영, 구성원 경험, 교육 및 조직문화",
        },
        {
          name: "노무팀",
          description: "노사관계, 노무 관리, 총무 및 복리후생",
        },
        {
          name: "Payroll (업무 기능)",
          description: "급여, 사회보험, 인건비 관련 업무",
        },
        {
          name: "경영혁신실",
          description: "경영관리 시스템 및 업무 환경의 개선",
        },
        {
          name: "정보보안실",
          description: "전사 정보보호 정책, 보안교육 및 시스템 보안",
        },
      ],
    },
    {
      name: "여객 사업 및 고객 경험",
      teams: [
        {
          name: "여객판매팀",
          description: "항공권 판매, 매출 및 영업 전략",
        },
        {
          name: "RM 파트",
          description: "노선 및 좌석 판매 수익 분석, 운임 운영",
        },
        {
          name: "퍼포먼스 마케팅",
          description: "온라인 광고 및 고객 유입 성과 관리",
        },
        {
          name: "Sales",
          description: "여행사 및 항공권 판매 대리점 협력",
        },
        {
          name: "BX팀",
          description: "브랜드 경험 및 브랜드 관련 프로젝트",
        },
        {
          name: "CX 기능",
          description: "고객 경험 분석과 개선",
        },
      ],
    },
    {
      name: "항공 운영",
      teams: [
        {
          name: "운영센터(OCC)",
          description: "항공편 운영 지원 및 유관 조직 협업",
        },
        {
          name: "운항승무원 (직군)",
          description: "항공기 운항을 담당하는 전문 직군",
        },
        {
          name: "객실승무원 (직군)",
          description: "객실 안전과 기내 서비스를 담당하는 전문 직군",
        },
        {
          name: "공항 여객운송",
          description: "공항에서의 여객 운송 및 고객 서비스",
        },
      ],
    },
    {
      name: "정비",
      teams: [
        {
          name: "정비본부",
          description: "항공기 정비 및 정비 운영",
        },
        {
          name: "정비기획",
          description: "정비 관련 계획 및 관리",
        },
        {
          name: "정비기술",
          description: "항공기 정비 기술 지원",
        },
        {
          name: "정비품질",
          description: "정비 품질 관리",
        },
        {
          name: "정비통제",
          description: "정비 운영 및 관련 조정",
        },
        {
          name: "운항정비",
          description: "항공기 정비 업무",
        },
        {
          name: "정비자재",
          description: "정비 관련 자재 운영",
        },
      ],
    },
    {
      name: "화물 사업",
      teams: [
        {
          name: "화물사업팀",
          description: "화물사업 전략 및 사업 운영",
        },
        {
          name: "화물영업팀",
          description: "화물 판매 및 영업 활동",
        },
        {
          name: "화물운송팀",
          description: "항공화물 운송 관련 운영",
        },
      ],
    },
    {
      name: "IT 및 디지털",
      teams: [
        {
          name: "IT 기획",
          description: "업무 및 항공 관련 IT 서비스 기획",
        },
        {
          name: "IT 운영",
          description: "사내 시스템 운영 및 기술 지원",
        },
        {
          name: "항공시스템",
          description: "항공 관련 업무 시스템 지원",
        },
      ],
    },
  ],
  floors: [
    {
      floor: "4층",
      title: "인사 · 교육 공간",
      places: "인사팀 · 공통 교육 및 OJT 공간 · 총무·IT 지원",
    },
    {
      floor: "3층",
      title: "프로젝트 · 회의 공간",
      places: "프로젝트룸 · 협업 회의실 · 운영센터(OCC) · 화물사업팀",
    },
    {
      floor: "2층",
      title: "협업 · 업무 공간",
      places: "현업 협업 공간 · 집중 업무 존",
    },
    {
      floor: "1층",
      title: "입구 · 라운지",
      places: "안내 데스크 · 휴게 라운지",
    },
  ],
  teamMembers: [
    {
      id: "mem-lead",
      name: "서유진",
      relation: "팀장",
      jobTitle: "인사팀 · 팀 리더",
      level: "팀장",
      department: "인사팀",
      photo: "/media/member-lead.jpg",
      workSummary:
        "인사팀의 업무 방향과 우선순위를 조율하고 구성원의 성장과 역할 안착을 지원합니다.",
      helpWhen: "초기 역할과 팀 업무 목표, 우선순위를 함께 확인하고 싶을 때",
      firstDayTime: "15:00",
      firstDayPlace: "본사 4층 회의실",
      officeSpotId: "team-library",
    },
    {
      id: "mem-mentor",
      name: "박도현",
      relation: "사수",
      jobTitle: "인사팀 · HR Operations 선임",
      level: "선임 매니저",
      department: "인사팀",
      photo: "/media/member-mentor.jpg",
      workSummary:
        "인사 데이터 관리, 온·오프보딩 절차, HR 대시보드 및 프로세스 효율화 실무를 함께 이끕니다.",
      helpWhen: "첫 업무 절차, 인사 데이터 검증 기준, 실무 적응이 필요할 때",
      firstDayTime: "13:30",
      firstDayPlace: "본사 4층 인사팀",
      officeSpotId: "ops-board",
    },
    {
      id: "mem-buddy",
      name: "윤하늘",
      relation: "버디",
      jobTitle: "노무팀 · 급여·복리후생 지원",
      level: "매니저",
      department: "노무팀",
      photo: "/media/member-buddy.jpg",
      workSummary:
        "급여·사회보험 인계, 복리후생 안내, 사무환경 및 첫 주 적응 일정을 함께 돕습니다.",
      helpWhen: "급여정보·입퇴사 인계, 사무환경이나 복리후생이 궁금할 때",
      firstDayTime: "12:00",
      firstDayPlace: "본사 인근 점심 교류",
      officeSpotId: "break-lounge",
    },
    {
      id: "mem-hr",
      name: "정민호",
      relation: "인사 담당자",
      jobTitle: "인사팀 · 온보딩 운영",
      level: "매니저",
      department: "인사팀",
      photo: "/media/member-hr.jpg",
      workSummary:
        "입사 서류 확인, 첫 출근 환영 및 공통교육·학습 계획 안내를 지원합니다.",
      helpWhen: "입사일 안내, 제출 서류 확인, 첫날 행정 절차가 궁금할 때",
      firstDayTime: "09:00",
      firstDayPlace: "본사 4층 도착 안내",
      officeSpotId: "hr-office",
    },
  ],
  firstDayLocation: "에어프레미아 본사 · 서울특별시 강서구 공항대로 248, 4층",
  firstDayTime: "오전 09:00",
  firstDayDirections: [
    "본사 주소는 서울특별시 강서구 공항대로 248, 4층(대방빌딩)입니다.",
    "서울 지하철 5호선 발산역 인근에 위치해 있습니다.",
    "세부 집결 안내와 준비물은 인사 담당자의 최신 안내를 확인해 주세요.",
  ],
  firstDayPrepItems:
    "입사 안내 및 일정 확인 · 필요 준비서류 · 본사 이동 경로 · 담당자 안내 준비물",
  firstDaySchedule: [
    {
      id: "evt-1",
      time: "09:00",
      title: "본사 도착 및 환영",
      place: "에어프레미아 본사 4층",
      personName: "정민호 · 입사 담당자",
      tasks: ["입사 담당자 만나기 및 첫날 일정 안내"],
    },
    {
      id: "evt-2",
      time: "09:30",
      title: "입사 준비사항 확인",
      place: "에어프레미아 본사 4층",
      personName: "정민호 · 입사 담당자",
      tasks: ["입사 서류와 행정 업무 확인"],
    },
    {
      id: "evt-3",
      time: "10:30",
      title: "에어프레미아 알아보기",
      place: "에어프레미아 본사 4층",
      personName: "정민호 · 입사 담당자",
      tasks: ["HSC 사업 모델, 미션·비전, 핵심가치 소개"],
    },
    {
      id: "evt-4",
      time: "11:30",
      title: "업무 환경 안내",
      place: "에어프레미아 본사 4층",
      personName: "인사팀 · IT 담당",
      tasks: ["사내 업무 도구 및 시스템 이용 준비"],
    },
    {
      id: "evt-5",
      time: "12:00",
      title: "점심시간",
      place: "본사 인근",
      personName: "소속팀 동료",
      tasks: ["소속팀 동료와 인사 및 교류"],
    },
    {
      id: "evt-6",
      time: "13:30",
      title: "소속팀 및 업무 소개",
      place: "인사팀 업무 공간",
      personName: "박도현 · HR Operations 선임",
      tasks: ["주요 역할, 팀의 목표, 협업 관계 안내"],
    },
    {
      id: "evt-7",
      time: "15:00",
      title: "초기 역할 및 기대치 확인",
      place: "본사 회의실",
      personName: "서유진 · 인사팀 리더",
      tasks: ["팀 리더와 입사 초기의 업무 및 학습 목표 논의"],
    },
    {
      id: "evt-8",
      time: "16:00",
      title: "입사 후 학습 계획 안내",
      place: "인사팀 업무 공간",
      personName: "정민호 · 입사 담당자",
      tasks: ["공통교육과 직무교육 일정 확인"],
    },
    {
      id: "evt-9",
      time: "17:00",
      title: "첫날 정리",
      place: "인사팀 업무 공간",
      personName: "인사팀",
      tasks: ["남은 준비사항과 궁금한 내용 확인"],
    },
  ],
  welcomeKitEnabled: true,
  welcomeKitTitle: "새로운 여정을 위한 웰컴 키트",
  welcomeKitDescription:
    "에어프레미아에서의 새로운 시작을 환영합니다. 앞으로 함께할 여정의 첫 순간을 기념하고, 소속팀과 함께 새로운 경험을 만들어가세요.",
};

export const INITIAL_OJT_CATALOG: OjtCatalogEntry[] = [
  {
    code: "OJT-01",
    title: "모호한 요청 접수",
    phase1Target: true,
    linkedContentId: "cnt-ojt-01",
  },
  {
    code: "OJT-02",
    title: "담당 부서와 담당자 찾기",
    phase1Target: false,
    linkedContentId: null,
  },
  {
    code: "OJT-03",
    title: "최신 규정과 양식 찾기",
    phase1Target: false,
    linkedContentId: null,
  },
  {
    code: "OJT-04",
    title: "메신저에 맞는 질문 작성",
    phase1Target: false,
    linkedContentId: null,
  },
  {
    code: "OJT-05",
    title: "업무 메일과 회신",
    phase1Target: false,
    linkedContentId: null,
  },
  {
    code: "OJT-06",
    title: "우선순위와 일정 조정",
    phase1Target: false,
    linkedContentId: null,
  },
  {
    code: "OJT-07",
    title: "회의 일정 잡기",
    phase1Target: false,
    linkedContentId: null,
  },
  {
    code: "OJT-08",
    title: "회의 안건 사전 공유",
    phase1Target: false,
    linkedContentId: null,
  },
  {
    code: "OJT-09",
    title: "회의록과 후속 작업",
    phase1Target: false,
    linkedContentId: null,
  },
  {
    code: "OJT-10",
    title: "사내 공지 작성",
    phase1Target: false,
    linkedContentId: null,
  },
  {
    code: "OJT-11",
    title: "한 페이지 보고서",
    phase1Target: false,
    linkedContentId: null,
  },
  {
    code: "OJT-12",
    title: "표와 응답 취합",
    phase1Target: false,
    linkedContentId: null,
  },
  {
    code: "OJT-13",
    title: "설문과 참석 조사",
    phase1Target: false,
    linkedContentId: null,
  },
  {
    code: "OJT-14",
    title: "중간 진행 보고",
    phase1Target: false,
    linkedContentId: null,
  },
  {
    code: "OJT-15",
    title: "지연과 문제 조기 공유",
    phase1Target: false,
    linkedContentId: null,
  },
  {
    code: "OJT-16",
    title: "검토 요청과 피드백 반영",
    phase1Target: true,
    linkedContentId: "cnt-ojt-16",
  },
  {
    code: "OJT-17",
    title: "내부 문서 공유와 권한",
    phase1Target: false,
    linkedContentId: null,
  },
  {
    code: "OJT-18",
    title: "외부 자료 공유 요청",
    phase1Target: false,
    linkedContentId: null,
  },
  {
    code: "OJT-19",
    title: "오발송과 보안 이슈 공유",
    phase1Target: false,
    linkedContentId: null,
  },
  {
    code: "OJT-20",
    title: "전자결재 올리기",
    phase1Target: false,
    linkedContentId: null,
  },
  {
    code: "OJT-21",
    title: "비용 정산 반려 보완",
    phase1Target: false,
    linkedContentId: null,
  },
  {
    code: "OJT-22",
    title: "휴가·외근·출장 신청",
    phase1Target: false,
    linkedContentId: null,
  },
  {
    code: "OJT-23",
    title: "다른 팀에 협조 요청",
    phase1Target: false,
    linkedContentId: null,
  },
  {
    code: "OJT-24",
    title: "대체 담당자와 결정권자 확인",
    phase1Target: false,
    linkedContentId: null,
  },
  {
    code: "OJT-25",
    title: "서로 다른 규칙과 의견 조율",
    phase1Target: false,
    linkedContentId: null,
  },
  {
    code: "OJT-26",
    title: "존중과 고충 지원 경로",
    phase1Target: false,
    linkedContentId: null,
  },
  {
    code: "OJT-27",
    title: "업무 인계와 수신 확인",
    phase1Target: true,
    linkedContentId: "cnt-ojt-27",
  },
  {
    code: "OJT-28",
    title: "업무 종료와 기록 보관",
    phase1Target: false,
    linkedContentId: null,
  },
];

export const INITIAL_CONTENTS: LearningContent[] = [
  {
    id: "cnt-welcome",
    title: "에어프레미아 신규 입사자 환영식 · 공통교육",
    kind: "A",
    sourceId: "src-collab",
    sourceTitle: "2026 에어프레미아 신규입사자 협업 핸드북",
    generatedByMockAi: false,
    status: "published",
    version: 1,
    editRevision: 1,
    summaryCards: [
      "원칙 1 · 모든 일정 변경과 결정 근거는 개인 메신저가 아닌 팀 공유 보드에 1차 기록합니다.",
      "원칙 2 · HR 개인정보·서류는 전용 보안 경로로만 제출하며 외부 도구에 입력하지 않습니다.",
      "원칙 3 · 불명확한 요청은 추측으로 시작하지 않고 목적·산출물·기한을 먼저 확인합니다.",
    ],
    steps: [
      {
        id: "welcome-s1",
        prompt:
          "업무 진행 중 중요한 의사결정 사항이 변경되었습니다. 에어프레미아의 협업 방식에 따르면 어떻게 행동하는 것이 좋을까요?",
        contextCard:
          "신규 입사자 환영식 · SESSION 04 우리가 일하는 방식 — 사내 협업 및 정보 공유 기준 적용",
        choices: [
          {
            id: "confirm-read",
            label:
              "변경된 의사결정 배경과 최신 기준을 팀 공유 보드에 1차 기록하고 관련 동료와 공유한다.",
            correct: true,
            feedback:
              "정확합니다! 팀 공유 보드에 1차 기록해야 모든 협업 구성원이 동일한 맥락으로 일할 수 있습니다.",
          },
          {
            id: "personal-chat-only",
            label:
              "내 개인 메모에만 적어 두고, 나중에 물어보는 동료에게만 구두로 전달한다.",
            correct: false,
            feedback:
              "개인 메모나 구두 전달만 남기면 다른 팀원이 이전 기준으로 작업할 위험이 있어요. 공유 보드 기록 원칙을 떠올려 보세요.",
          },
          {
            id: "external-paste",
            label:
              "사내 문서와 관련자 연락처를 외부 개인 메신저 방에 복사해 빠르게 공유한다.",
            correct: false,
            feedback:
              "사내 문서 및 개인정보는 승인된 사내 협업 공간과 전용 보안 경로에서만 다루어야 해요.",
          },
        ],
      },
    ],
    updatedAt: "2026-11-29 09:00",
  },
  {
    id: "cnt-collab",
    title: "팀의 협업 방식",
    kind: "B",
    sourceId: "src-collab",
    sourceTitle: "2026 에어프레미아 신규입사자 협업 핸드북",
    generatedByMockAi: false,
    status: "published",
    version: 1,
    editRevision: 1,
    summaryCards: [
      "변경 사항은 관련 팀 모두가 즉시 추적할 수 있는 단일 공유 위치에 남깁니다.",
    ],
    steps: [
      {
        id: "collab-s1",
        prompt:
          "일정이 하루 밀렸어요. 관련 팀 모두가 변경 사항을 확인하려면 어디에 남기는 게 좋을까요?",
        contextCard: "팀 협업 상황 · 출발 일정 변경과 고객 안내",
        choices: [
          {
            id: "shared-board",
            label: "공유 작업 보드에 변경 사유와 새 일정을 남긴다",
            correct: true,
            feedback:
              "정답입니다! 공유 작업 보드에 기록해야 모든 이해관계자가 최신 일정을 확인합니다.",
          },
          {
            id: "private-note",
            label: "나만 보는 개인 메모에 먼저 적어둔다",
            correct: false,
            feedback:
              "개인 메모만 남기면 다른 팀이 변경 사실을 알 수 없어요. 다시 선택해 보세요.",
          },
        ],
      },
    ],
    updatedAt: "2026-11-29 09:10",
  },
  {
    id: "cnt-ojt-01",
    title: "OJT-01 · 모호한 요청 접수",
    kind: "C",
    ojtCode: "OJT-01",
    sourceId: "src-ojt-ops",
    sourceTitle: "온보딩 요청 접수 및 업무 인계 표준",
    generatedByMockAi: false,
    status: "published",
    version: 1,
    editRevision: 1,
    summaryCards: [
      "박도현 사수의 메신저 요청: “이번 주 금요일까지 신규 캠페인 관련 자료를 정리해 주세요.” (목적·결과물 형태·상세 범위 누락)",
    ],
    steps: [
      {
        id: "ojt01-s1",
        prompt:
          "1단계 · 요청 해석: 목적과 산출물 형태가 비어 있는 요청을 받았을 때 첫 행동은 무엇일까요?",
        contextCard:
          "참고 자료 · 팀 공유 폴더(신규 캠페인 초안 v1)와 금요일 주간 리뷰 일정만 확인되는 상태",
        requesterReply:
          "박도현 사수 회신: “좋은 질문이에요! 팀 주간 리뷰용 1페이지 요약본이 필요하고, 목요일 오후 3시까지 초안을 먼저 공유해 주세요.”",
        choices: [
          {
            id: "start-guess",
            label: "네! 공유 폴더를 확인하고 바로 정리하겠습니다.",
            correct: false,
            feedback:
              "확인 없이 추측해 시작하면 산출물 형식과 중간 검토 시점이 어긋날 수 있어요. 먼저 사용 목적과 결과물 형태를 확인해 보세요.",
          },
          {
            id: "ask-clarify",
            label:
              "자료의 사용 목적과 필요한 결과물의 형태를 먼저 확인해도 될까요?",
            correct: true,
            feedback:
              "확인 질문이 정확했습니다! 사수로부터 구체적 목적·산출물·중간 기한을 회신받았습니다.",
          },
          {
            id: "ask-vague",
            label: "어떤 자료를 정리하면 될까요?",
            correct: false,
            feedback:
              "자료 위치만 묻기보다는 사용 목적, 필요한 결과물 형태, 중간 공유 시점을 함께 확인해야 재작업을 줄일 수 있어요.",
          },
        ],
      },
      {
        id: "ojt01-s2",
        prompt:
          "2단계 · 합의 회신: 사수가 알려준 조건을 어떻게 회신하고 착수할까요?",
        contextCard:
          "확인된 조건 · 팀 주간 리뷰용 1페이지 요약본 · 목요일 15:00 초안 공유",
        choices: [
          {
            id: "reply-confirmed",
            label:
              "‘주간 리뷰용 1페이지 요약본, 목요일 15시 초안 공유’로 요약 확인 후 착수를 회신한다",
            correct: true,
            feedback:
              "완벽합니다! 확인된 목적·산출물·기한으로 합의를 완료해 OJT-01을 이수했습니다.",
          },
          {
            id: "reply-friday",
            label: "금요일 오전 최종본 전달로 임의 변경해 회신한다",
            correct: false,
            feedback:
              "요청자가 지정한 중간 공유 기한·형태를 임의로 바꾸면 안 됩니다. 확인된 내용을 다시 확인하세요.",
          },
        ],
      },
    ],
    updatedAt: "2026-11-29 09:20",
  },
  {
    id: "cnt-ojt-16",
    title: "OJT-16 · 검토 요청과 피드백 반영",
    kind: "B",
    ojtCode: "OJT-16",
    sourceId: "src-ojt-ops",
    sourceTitle: "온보딩 요청 접수 및 업무 인계 표준",
    generatedByMockAi: false,
    status: "published",
    version: 1,
    editRevision: 1,
    summaryCards: [
      "사내 행사 공지 v1(09:00 표기) → 확정 일정 09:30, 박도현 사수 의견: ‘시간은 확정 일정으로, 장소는 재확인 필요’",
    ],
    steps: [
      {
        id: "ojt16-s1",
        prompt:
          "1단계 · 검토 요청: 검토자에게 초안을 보낼 때 어떤 정보를 함께 제시할까요?",
        contextCard: "v1·v2 비교본과 처리 대상 의견 2건",
        choices: [
          {
            id: "scoped-review",
            label:
              "v1 문서와 함께 검토 범위(시간·장소) 및 응답 희망 시점을 명시해 요청한다",
            correct: true,
            feedback:
              "좋습니다! 검토 범위와 시점을 명시하면 피드백 왕복을 줄일 수 있습니다.",
          },
          {
            id: "vague-review",
            label: "“확인 부탁드립니다” 한 줄만 남기고 파일을 보낸다",
            correct: false,
            feedback:
              "검토 초점이 모호합니다. 확인할 항목과 응답 시점을 좁혀 요청해 보세요.",
          },
        ],
      },
      {
        id: "ojt16-s2",
        prompt:
          "2단계 · 수정·재보고: 장소는 아직 미확정이고 시작 시각만 09:30으로 확정되었습니다. 어떻게 보고할까요?",
        contextCard: "수정본 v2 작성 중 · 확정 시각 09:30 / 장소 확인 대기",
        choices: [
          {
            id: "report-v2-pending",
            label:
              "v2에 09:30 확정 일정만 반영하고, 장소는 ‘확인 대기’ 미결로 표시해 최신본을 전달한다",
            correct: true,
            feedback:
              "정확합니다! 최신본(v2)과 미확정 사항을 분리 보고해 OJT-16을 이수했습니다.",
          },
          {
            id: "report-v1-guess",
            label:
              "구버전 v1을 다시 보내거나 미확정 장소를 임의로 채워 보고한다",
            correct: false,
            feedback:
              "구버전 전달 및 근거 없는 확정은 오류를 유발합니다. 다시 선택해 주세요.",
          },
        ],
      },
    ],
    updatedAt: "2026-11-29 09:25",
  },
  {
    id: "cnt-ojt-27",
    title: "OJT-27 · 업무 인계와 수신 확인",
    kind: "C",
    ojtCode: "OJT-27",
    sourceId: "src-ojt-ops",
    sourceTitle: "온보딩 요청 접수 및 업무 인계 표준",
    generatedByMockAi: false,
    status: "published",
    version: 1,
    editRevision: 1,
    summaryCards: [
      "신규 입사 준비 문서 v3 완성, 단 ‘장소 확인’은 윤하늘 매니저가 익일 오전까지 후속 진행 필요",
    ],
    steps: [
      {
        id: "ojt27-s1",
        prompt:
          "1단계 · 최종 인계: 윤하늘 매니저에게 업무를 넘길 때 무엇을 포함해야 할까요?",
        contextCard: "문서 v3 + 남은 업무(장소 확인 · 익일 오전 기한)",
        requesterReply:
          "윤하늘 매니저 회신: “v3 최종본과 익일 오전 장소 확인 일정 확인했습니다. 인수 완료할게요!”",
        choices: [
          {
            id: "handoff-full",
            label:
              "v3 최종본, 목적, 기한과 남은 ‘장소 확인(익일 오전)’ 항목을 함께 인계한다",
            correct: true,
            feedback: "최종본과 남은 책임이 명확히 전달되었습니다.",
          },
          {
            id: "handoff-link-only",
            label: "구버전 링크나 파일만 공유 드라이브에 저장해 두고 종료한다",
            correct: false,
            feedback:
              "단순 저장·공유만으로는 인계가 완료되지 않습니다. 다시 선택해 주세요.",
          },
        ],
      },
      {
        id: "ojt27-s2",
        prompt:
          "2단계 · 수신 확인: 전송 완료 표시만 떴을 때 인계를 마무리하는 올바른 기준은?",
        contextCard: "수신 담당자가 남은 책임과 기한을 이해했는지 최종 점검",
        choices: [
          {
            id: "confirm-ack",
            label:
              "수신 담당자가 담당·기한을 이해했다는 명시적 수신 확인 회신을 확인하고 마친다",
            correct: true,
            feedback:
              "정확합니다! 단순 전송과 수신 확인을 구분해 OJT-27을 완료했습니다.",
          },
          {
            id: "sent-only",
            label: "발송됨 표시만 확인하고 바로 완료 처리한다",
            correct: false,
            feedback:
              "발송 상태만으로는 상대방의 인수 확인을 보장할 수 없습니다. 다시 선택하세요.",
          },
        ],
      },
    ],
    updatedAt: "2026-11-29 09:30",
  },
];

export const INITIAL_PROGRAM_STAGES: ProgramStage[] = [
  {
    id: "stg-day1",
    title: "Day 1 · 회사 이해",
    dayOffset: 0,
    durationDays: 1,
    legacyStageId: "day1",
  },
  {
    id: "stg-day2",
    title: "Day 2 · 조직 적응",
    dayOffset: 1,
    durationDays: 1,
    legacyStageId: "week1",
  },
  {
    id: "stg-day3",
    title: "Day 3 · 실무 경험",
    dayOffset: 2,
    durationDays: 2,
    legacyStageId: "week1",
  },
  {
    id: "stg-week2",
    title: "Week 2 · 협업 심화",
    dayOffset: 7,
    durationDays: 5,
    legacyStageId: "month1",
  },
  {
    id: "stg-month1",
    title: "Month 1 · 인계·마무리",
    dayOffset: 14,
    durationDays: 14,
    legacyStageId: "month1",
  },
];

export const INITIAL_JOURNEY_V1_ACTIVITIES: JourneyActivity[] = [
  {
    id: "act-1",
    stageId: "day1",
    stageKey: "stg-day1",
    contentId: "cnt-welcome",
    title: "신규 입사자 환영식 · 공통교육",
    kind: "A",
    required: true,
    zoneId: "auditorium",
    activityType: "auditorium",
    deliveryMode: "online",
    dayOffset: 0,
    startTime: "09:30",
    durationMinutes: 60,
    ownerName: "정민호 매니저 (HR)",
    locationLabel: "가상 대강의장",
    completionPolicy: "auditorium_sessions",
    auditoriumCourseId: "course-welcome",
    description:
      "가상 대강의장에서 회사 미션·비전·핵심가치와 일하는 방식을 함께 익히는 공통교육입니다.",
  },
  {
    id: "act-5",
    stageId: "day1",
    stageKey: "stg-day1",
    contentId: "cnt-collab",
    title: "팀장 및 버디 만나기",
    kind: "B",
    required: false,
    zoneId: "team-library",
    activityType: "team_meeting",
    deliveryMode: "offline",
    dayOffset: 0,
    startTime: "14:00",
    durationMinutes: 45,
    ownerName: "서유진 팀장 · 윤하늘 버디",
    locationLabel: "본사 3층 미팅룸",
    completionPolicy: "admin_attendance",
    description:
      "소속 팀장·버디와 대면으로 첫 인사를 나누고 첫 주 적응 일정을 함께 조율합니다.",
  },
  {
    id: "act-2",
    stageId: "week1",
    stageKey: "stg-day2",
    contentId: "cnt-collab",
    title: "팀의 협업 방식",
    kind: "B",
    required: true,
    zoneId: "team-library",
    activityType: "office_explore",
    deliveryMode: "online",
    dayOffset: 1,
    startTime: "10:00",
    durationMinutes: 30,
    ownerName: "서유진 팀장",
    locationLabel: "가상 오피스 · 소속팀 업무 공간",
    completionPolicy: "office_visit_pass",
    description:
      "가상 오피스 소속팀 공간을 둘러보고 공유 보드 기반 협업 기준을 확인합니다.",
  },
  {
    id: "act-3",
    stageId: "week1",
    stageKey: "stg-day3",
    contentId: "cnt-ojt-01",
    title: "OJT-01 · 모호한 요청 접수",
    kind: "C",
    ojtCode: "OJT-01",
    required: true,
    zoneId: "ops-board",
    activityType: "ojt_mission",
    deliveryMode: "online",
    dayOffset: 2,
    startTime: "14:00",
    durationMinutes: 40,
    ownerName: "박도현 사수",
    locationLabel: "프로젝트룸 · 요청 보드",
    completionPolicy: "ojt_pass",
    description:
      "박도현 사수의 실무 요청을 해석하고 목적·산출물·중간 일정을 합의하는 실무 OJT입니다.",
  },
  {
    id: "act-4",
    stageId: "month1",
    stageKey: "stg-month1",
    contentId: "cnt-ojt-27",
    title: "OJT-27 · 업무 인계와 수신 확인",
    kind: "C",
    ojtCode: "OJT-27",
    required: false,
    zoneId: "handoff-lounge",
    activityType: "ojt_mission",
    deliveryMode: "online",
    dayOffset: 14,
    startTime: "15:00",
    durationMinutes: 40,
    ownerName: "윤하늘 버디",
    locationLabel: "교육 라운지 · 회의실",
    completionPolicy: "ojt_pass",
    description:
      "최종본과 남은 과제를 정리해 다음 담당자의 명시적 수신 확인까지 마무리하는 OJT입니다.",
  },
];

export const INITIAL_HYBRID_TEMPLATE_ACTIVITIES: JourneyActivity[] = [
  {
    id: "hyb-1",
    stageId: "day1",
    stageKey: "stg-day1",
    contentId: "cnt-welcome",
    title: "신규 입사자 환영식 · 공통교육",
    kind: "A",
    required: true,
    zoneId: "auditorium",
    activityType: "auditorium",
    deliveryMode: "online",
    dayOffset: 0,
    startTime: "09:30",
    durationMinutes: 60,
    ownerName: "정민호 매니저 (HR)",
    locationLabel: "가상 대강의장",
    completionPolicy: "auditorium_sessions",
    auditoriumCourseId: "course-welcome",
    description:
      "에어프레미아 비전·미션·핵심가치 및 협업 기준을 대강의장 세션으로 학습합니다.",
  },
  {
    id: "hyb-2",
    stageId: "day1",
    stageKey: "stg-day1",
    contentId: "cnt-collab",
    title: "팀장 및 버디 오프라인 미팅",
    kind: "B",
    required: true,
    zoneId: "team-library",
    activityType: "team_meeting",
    deliveryMode: "offline",
    dayOffset: 0,
    startTime: "14:00",
    durationMinutes: 45,
    ownerName: "서유진 팀장 · 윤하늘 버디",
    locationLabel: "본사 3층 미팅룸",
    completionPolicy: "admin_attendance",
    description:
      "대면 팀장·버디 미팅 참석 후 담당자의 확인을 통해 완료 반영됩니다.",
  },
  {
    id: "hyb-3",
    stageId: "week1",
    stageKey: "stg-day2",
    contentId: "cnt-collab",
    title: "가상 오피스 탐험 및 팀 협업 방식",
    kind: "B",
    required: true,
    zoneId: "team-library",
    activityType: "office_explore",
    deliveryMode: "online",
    dayOffset: 1,
    startTime: "10:00",
    durationMinutes: 35,
    ownerName: "서유진 팀장",
    locationLabel: "가상 오피스 · 소속팀 업무 공간",
    completionPolicy: "office_visit_pass",
    description:
      "2.5D 가상 오피스의 주요 공간과 소속팀 협업 방식을 직접 탐험하며 익힙니다.",
  },
  {
    id: "hyb-4",
    stageId: "week1",
    stageKey: "stg-day2",
    contentId: "cnt-welcome",
    title: "사내 보안·협업 핸드북 집합 워크숍",
    kind: "A",
    required: false,
    zoneId: "handoff-lounge",
    activityType: "offline_training",
    deliveryMode: "offline",
    dayOffset: 1,
    startTime: "15:00",
    durationMinutes: 60,
    ownerName: "정민호 매니저 (HR)",
    locationLabel: "본사 4층 교육 라운지",
    completionPolicy: "admin_attendance",
    description:
      "기수 입사자들이 함께 참여하는 오프라인 Q&A 및 보안 가이드 워크숍입니다.",
  },
  {
    id: "hyb-5",
    stageId: "week1",
    stageKey: "stg-day3",
    contentId: "cnt-ojt-01",
    title: "OJT-01 · 모호한 요청 접수",
    kind: "C",
    ojtCode: "OJT-01",
    required: true,
    zoneId: "ops-board",
    activityType: "ojt_mission",
    deliveryMode: "online",
    dayOffset: 2,
    startTime: "14:00",
    durationMinutes: 40,
    ownerName: "박도현 사수",
    locationLabel: "프로젝트룸 · 요청 보드",
    completionPolicy: "ojt_pass",
    description: "실무 메신저 시뮬레이션으로 요청 해석과 합의 회신을 익힙니다.",
  },
  {
    id: "hyb-6",
    stageId: "month1",
    stageKey: "stg-week2",
    contentId: "cnt-ojt-16",
    title: "OJT-16 · 검토 요청과 피드백 반영",
    kind: "B",
    ojtCode: "OJT-16",
    required: true,
    zoneId: "team-library",
    activityType: "ojt_mission",
    deliveryMode: "online",
    dayOffset: 7,
    startTime: "11:00",
    durationMinutes: 35,
    ownerName: "박도현 사수",
    locationLabel: "소속팀 업무 공간",
    completionPolicy: "ojt_pass",
    description: "초안 검토 요청과 확정/미결 항목 분리 보고를 연습합니다.",
  },
  {
    id: "hyb-7",
    stageId: "month1",
    stageKey: "stg-month1",
    contentId: "cnt-ojt-27",
    title: "첫 달 적응 미니 프로젝트 정리",
    kind: "C",
    ojtCode: "OJT-27",
    required: false,
    zoneId: "handoff-lounge",
    activityType: "project_task",
    deliveryMode: "hybrid",
    dayOffset: 14,
    startTime: "15:00",
    durationMinutes: 60,
    ownerName: "서유진 팀장 · 박도현 사수",
    locationLabel: "프로젝트룸 / 공유 보드",
    completionPolicy: "admin_review",
    description:
      "첫 달 학습 내용을 1페이지 요약으로 제출하고 담당자 검토 확인을 받습니다.",
  },
];

export function createInitialVirtualSpaceRooms(): Record<
  string,
  VirtualSpaceOverride
> {
  return {
    lobby: {
      roomId: "lobby",
      label: "웰컴 로비 · 리셉션",
      shortTag: "로비",
      detail:
        "에어프레미아의 일하는 방식과 온보딩 시작 안내를 확인할 수 있는 메인 리셉션 공간입니다.",
      npcName: "안내 리셉션 데스크",
      linkedContentId: "cnt-welcome",
      linkedOjtCode: null,
      guideMessage:
        "첫 출근 날 로비 데스크에서 출입증과 웰컴 키트를 수령하고 온보딩을 시작해요.",
      visible: true,
    },
    "hr-office": {
      roomId: "hr-office",
      label: "HR 오피스",
      shortTag: "HR 오피스",
      detail:
        "입사 서류, 장비 지급, 전자근로계약 등 온보딩 행정 문의를 지원하는 전용 오피스입니다.",
      npcName: "정민호 매니저 (인사 담당자)",
      linkedContentId: null,
      linkedOjtCode: null,
      guideMessage:
        "피플팀 정민호 매니저가 입사 첫 달 적응과 행정 절차를 전담 지원해요.",
      visible: true,
    },
    "team-library": {
      roomId: "team-library",
      label: "소속팀 업무 공간",
      shortTag: "팀 공간",
      detail:
        "팀의 협업 방식과 문서 검토·피드백 반영 등 실무 협업 미션을 진행하는 업무 공간입니다.",
      npcName: "서유진 팀장",
      linkedContentId: "cnt-collab",
      linkedOjtCode: "OJT-16",
      guideMessage:
        "서유진 팀장과 함께 공유 보드 기반 협업 기준과 검토 요청 방식을 확인해 보세요.",
      visible: true,
    },
    "break-lounge": {
      roomId: "break-lounge",
      label: "휴게 라운지 · 커피 바",
      shortTag: "휴게 라운지",
      detail:
        "동료들과 가볍게 커피를 나누며 팀 문화를 익히는 편안한 라운지 공간입니다.",
      npcName: "윤하늘 매니저 (버디)",
      linkedContentId: null,
      linkedOjtCode: null,
      guideMessage:
        "버디 윤하늘 매니저와 웰컴 커피챗을 나누며 사내 생활 팁을 편하게 물어보세요.",
      visible: true,
    },
    "ops-board": {
      roomId: "ops-board",
      label: "프로젝트룸 · 요청 보드",
      shortTag: "프로젝트룸",
      detail:
        "모호한 요청 접수(OJT-01) 등 실제 업무 요청을 해석하고 합의하는 유리 벽면 프로젝트룸입니다.",
      npcName: "박도현 사수",
      linkedContentId: "cnt-ojt-01",
      linkedOjtCode: "OJT-01",
      guideMessage:
        "프로젝트룸에서 박도현 사수와 함께 첫 실무 업무 요청 대응(OJT-01)을 경험해 보세요.",
      visible: true,
    },
    "handoff-lounge": {
      roomId: "handoff-lounge",
      label: "교육 라운지 · 회의실",
      shortTag: "교육 라운지",
      detail:
        "업무 인계와 수신 확인(OJT-27) 및 심화 온보딩 세션을 진행하는 대형 회의 공간입니다.",
      npcName: "윤하늘 매니저 (버디)",
      linkedContentId: "cnt-ojt-27",
      linkedOjtCode: "OJT-27",
      guideMessage:
        "업무 인계 시 최종본·남은 과제·수신 확인을 함께 남기는 표준 절차를 익혀 보세요.",
      visible: true,
    },
  };
}

export function createInitialAuditoriumCourses(): Record<
  string,
  AuditoriumCourseConfig
> {
  return {
    "course-welcome": {
      id: "course-welcome",
      title: "에어프레미아 신규 입사자 환영식 · 공통교육",
      ownerName: "정민호 매니저 (피플팀)",
      objective:
        "신규 입사자가 에어프레미아의 미션·비전·핵심가치와 일하는 방식 3원칙을 이해하고 실무 판단 활동을 완료합니다.",
      linkedContentId: "cnt-welcome",
      required: true,
      completionRule: "all_required_and_practice",
      sessions: [
        {
          id: "aud-s1",
          code: "SESSION 01",
          title: "새로운 시작",
          subtitle: "신규 입사자 환영식 · 환영 인사",
          format: "video",
          headline: "에어프레미아 합류를 진심으로 환영합니다",
          leadCopy:
            "오늘 가상 교육장 공통교육에서는 회사의 미션과 핵심가치, 함께 일하는 방식을 살펴보고 소속팀 업무 공간으로 여정을 이어갑니다.",
          bullets: [
            "최종 합격을 축하합니다. 함께할 팀과 온보딩 여정을 소개합니다.",
            "진행: 피플팀 정민호 매니저",
          ],
          linkedContentId: "cnt-welcome",
          required: true,
          guideMessage:
            "자리에 도착했어요. 이제 앞쪽 대형 스크린에서 환영 영상과 메시지를 확인해 보세요.",
        },
        {
          id: "aud-s2",
          code: "SESSION 02",
          title: "우리 회사의 미션과 비전",
          subtitle: "에어프레미아가 해결하는 문제와 방향",
          format: "slides",
          headline: "장거리 항공 이동을 더 쾌적하게 만듭니다.",
          leadCopy:
            "에어프레미아는 안전을 바탕으로 여행에 필요한 서비스를 제공하는 장거리 하이브리드 항공사예요.",
          bullets: [
            "미션: 장거리 항공 이동을 더 쾌적하게 만듭니다.",
            "비전: 여행에 필요한 서비스를 갖추고 합리적인 운임을 지향합니다.",
            "항공편 변경과 고객 문의는 확인한 사실을 공유하고 다음 담당자에게 인계합니다.",
          ],
          linkedContentId: "cnt-welcome",
          required: true,
          guideMessage:
            "우리 회사의 미션과 비전이 소속 팀의 실제 일과 어떻게 연결되는지 확인해 보세요.",
        },
        {
          id: "aud-s3",
          code: "SESSION 03",
          title: "공항 업무의 흐름",
          subtitle: "탑승 수속 · 항공편 변경 · 고객 문의",
          format: "slides",
          headline: "고객 안내 전에 무엇을 확인할까요?",
          leadCopy: "항공사와 인천공항의 공개 안내로 공항 업무의 기본 흐름을 익힙니다.",
          bullets: [
            "탑승권 발급과 수하물 위탁은 별개입니다. 당일 운영 중인 위치와 마감 시간을 확인합니다.",
            "탑승구나 출발 시각이 바뀌면 편명, 확인 시각, 확정 여부를 구분합니다.",
            "이동 지원이나 수하물 미도착 문의는 고객의 요청을 먼저 확인하고 해당 담당자에게 연결합니다.",
          ],
          linkedContentId: "cnt-welcome",
          required: true,
          guideMessage:
            "교육장 상단의 공통교육 실습에서 공개 안내를 열고, 가상 상황에 적용해 보세요.",
        },
        {
          id: "aud-s4",
          code: "SESSION 04",
          title: "우리가 일하는 방식",
          subtitle: "협업 원칙 및 상황별 판단 활동",
          format: "mission",
          headline: "투명한 공유 · 안전한 정보 관리 · 명확한 선확인",
          leadCopy:
            "에어프레미아의 일하는 방식 원칙을 확인한 뒤, 실제 업무 상황 판단 활동을 완료해 주세요.",
          bullets: [
            "원칙 1 · 모든 일정 변경과 결정 근거는 개인 메신저가 아닌 팀 공유 보드에 1차 기록합니다.",
            "원칙 2 · HR 개인정보·서류는 전용 보안 경로로만 제출하며 외부 도구에 입력하지 않습니다.",
            "원칙 3 · 불명확한 요청은 추측으로 시작하지 않고 목적·산출물·기한을 먼저 확인합니다.",
          ],
          linkedContentId: "cnt-welcome",
          required: true,
          guideMessage:
            "방금 배운 에어프레미아 협업 원칙을 실제 업무 상황 판단 활동에 적용해 볼까요?",
        },
        {
          id: "aud-s5",
          code: "SESSION 05",
          title: "앞으로의 온보딩 여정",
          subtitle: "소속팀 동료 · 가상 오피스 · 실무 OJT 연결",
          format: "slides",
          headline: "함께할 팀 동료와 앞으로의 온보딩 여정",
          leadCopy:
            "공통교육이 끝나면 2.5D 가상 오피스의 소속팀 공간과 프로젝트룸에서 동료들과 실무 OJT를 이어가게 됩니다.",
          bullets: [
            "공통교육 실습 · 탑승 수속, 탑승구 변경, 이동 지원, 수하물 문의에서 올바른 안내 고르기",
            "가상 운항정보판 · 확정된 탑승구와 확인 중인 출발 시각을 구분해 교대 인계 메모 작성",
            "공통 OJT · 요청 내용 확인과 후속 담당자의 수신 확인을 배정된 과제에서 연습",
          ],
          linkedContentId: "cnt-welcome",
          required: false,
          guideMessage:
            "곧 만나게 될 팀장·사수·버디와 다음 가상 오피스 미션 흐름을 미리 확인해 보세요.",
        },
        {
          id: "aud-s6",
          code: "SESSION 06",
          title: "교육 완료",
          subtitle: "핵심 요약 · 이수 기록 반영 · 다음 공간 이동",
          format: "summary",
          headline: "신규 입사자 환영식 · 공통교육 수료 확인",
          leadCopy:
            "필수 세션과 실무 판단 활동을 모두 마치셨다면 아래 ‘공통교육 완료 기록하기’를 눌러 온보딩 여정 지도와 담당자 현황에 반영해 주세요.",
          bullets: [
            "환영 메시지 및 기업 미션·비전·핵심가치 확인",
            "팀 공유 보드 기록 · 보안 수칙 · 선확인 후착수 원칙 학습 및 판단 활동 완료",
            "완료 기록은 온보딩 Journey Map 및 기업 관리자 현황에 실시간 반영됩니다.",
          ],
          linkedContentId: "cnt-welcome",
          required: true,
          guideMessage:
            "필수 세션을 모두 마쳤어요! 완료를 기록한 뒤 이제 우리 팀의 업무 공간으로 이동해 볼까요?",
        },
      ],
    },
    "course-collab-townhall": {
      id: "course-collab-townhall",
      title: "사내 협업·보안 수칙 심화 세션",
      ownerName: "서유진 팀장 · 정민호 매니저",
      objective:
        "부서 간 협업 보드 운영 기준과 문서 보안 수칙을 사례 중심으로 점검하는 추가 대강의장 과정입니다.",
      linkedContentId: "cnt-collab",
      required: true,
      completionRule: "all_required_and_practice",
      sessions: [
        {
          id: "aud-c1",
          code: "SESSION 01",
          title: "부서 간 협업 보드 운영",
          subtitle: "단일 기준 출처(SSOT) 협업 원칙",
          format: "slides",
          headline: "일정·결정 근거는 팀 공유 보드에 한 번에 남깁니다",
          leadCopy:
            "여러 부서가 동시에 일할 때 개인 메모나 구두 전달만 남기면 기준이 어긋납니다.",
          bullets: [
            "항공편·회의 일정 변경 시 공유 작업 보드에 사유와 새 일정을 함께 기록합니다.",
            "승인된 확정 사항과 확인 대기 중인 미결 항목을 구분해 표시합니다.",
          ],
          linkedContentId: "cnt-collab",
          required: true,
          guideMessage:
            "여러 팀과 협업할 때 기준이 어긋나지 않는 기록 원칙을 확인해 보세요.",
        },
        {
          id: "aud-c2",
          code: "SESSION 02",
          title: "협업 상황 실무 판단",
          subtitle: "팀 일정 변경 대응 퀴즈",
          format: "mission",
          headline: "항공편 일정 변경 시 가장 안전한 공유 방식은?",
          leadCopy:
            "실제 팀 협업 상황에서 관련 부서 전체가 최신 기준을 확인하도록 판단 활동을 완료하세요.",
          bullets: [
            "변경 사유와 새 일정을 단일 공유 보드에 기록하는 습관을 점검합니다.",
          ],
          linkedContentId: "cnt-collab",
          required: true,
          guideMessage:
            "실무 판단 미션을 완료해 부서 협업 원칙을 점검해 보세요.",
        },
        {
          id: "aud-c3",
          code: "SESSION 03",
          title: "심화 세션 수료 확인",
          subtitle: "학습 요약 및 이수 기록",
          format: "summary",
          headline: "사내 협업·보안 수칙 심화 세션 완료",
          leadCopy:
            "필수 세션과 실무 판단을 마치셨다면 완료 기록을 남겨 온보딩 여정에 반영해 주세요.",
          bullets: [
            "단일 공유 보드 기록 및 변경 이력 공유 원칙 확인",
            "상황별 판단 활동 완료 및 이수 기록 반영",
          ],
          linkedContentId: "cnt-collab",
          required: true,
          guideMessage: "수료 기록을 저장하면 여정 지도에 바로 반영돼요.",
        },
      ],
    },
  };
}

export function createInitialVirtualSpaceState(): VirtualSpaceState {
  const cloneRooms = (
    src: Record<string, VirtualSpaceOverride>,
  ): Record<string, VirtualSpaceOverride> =>
    Object.fromEntries(Object.entries(src).map(([k, v]) => [k, { ...v }]));
  const cloneCourses = (
    src: Record<string, AuditoriumCourseConfig>,
  ): Record<string, AuditoriumCourseConfig> =>
    Object.fromEntries(
      Object.entries(src).map(([k, c]) => [
        k,
        {
          ...c,
          sessions: c.sessions.map((s) => ({ ...s, bullets: [...s.bullets] })),
        },
      ]),
    );
  const rooms = createInitialVirtualSpaceRooms();
  const courses = createInitialAuditoriumCourses();
  return {
    draftRooms: cloneRooms(rooms),
    publishedRooms: cloneRooms(rooms),
    draftCourses: cloneCourses(courses),
    publishedCourses: cloneCourses(courses),
    dirty: false,
    lastPublishedAt: "2026-11-29 09:35",
  };
}

export function createInitialPrograms(
  standardDraftActivities?: JourneyActivity[],
  publishedVersionNumbers?: number[],
): OnboardingProgram[] {
  const cloneStages = () => INITIAL_PROGRAM_STAGES.map((s) => ({ ...s }));
  const stdActs = (
    standardDraftActivities ?? INITIAL_JOURNEY_V1_ACTIVITIES
  ).map((a) => ({ ...a }));
  return [
    {
      id: "prog-standard",
      name: "신규 입사자 표준 온보딩",
      description:
        "에어프레미아 전사 신규 입사자를 위한 기본 온보딩 프로그램입니다. 대강의장 환영식, 팀장·버디 미팅, 가상 오피스 탐험, 실무 OJT로 구성됩니다.",
      stages: cloneStages(),
      draftActivities: stdActs,
      dirty: false,
      savedAt: "2026-11-29 09:35",
      publishedVersions: publishedVersionNumbers?.length
        ? [...publishedVersionNumbers]
        : [1],
    },
    {
      id: "prog-hybrid",
      name: "에어프레미아 하이브리드 5일 온보딩",
      description:
        "온라인(가상 대강의장·오피스·OJT)과 오프라인(팀장·버디 미팅·집합 워크숍)을 통합 운영하는 5일 예시 커리큘럼입니다.",
      stages: cloneStages(),
      draftActivities: INITIAL_HYBRID_TEMPLATE_ACTIVITIES.map((a) => ({
        ...a,
      })),
      dirty: true,
      savedAt: null,
      publishedVersions: [],
    },
  ];
}

export function createInitialCohorts(
  hires?: SyntheticHire[],
): OnboardingCohort[] {
  const hireIds = hires ? hires.map((h) => h.id) : null;
  const decMembers = hireIds
    ? hireIds.filter((id) => id !== "hire-haeun")
    : ["hire-jimin", "hire-seoyeon", "hire-junho", "hire-minsu"];
  const novMembers = hireIds
    ? hireIds.filter((id) => id === "hire-haeun")
    : ["hire-haeun"];
  return [
    {
      id: "cohort-2026-12",
      name: "2026년 12월 신규 입사자",
      startDate: "2026-12-07",
      status: "active",
      programId: "prog-standard",
      targetJourneyVersion: 1,
      hireIds: decMembers,
      roleAddons: [
        {
          department: "공항 여객서비스",
          extraContentId: "cnt-ojt-16",
          extraActivityTitle: "OJT-16 · 운영 보고서 검토와 피드백 반영",
          extraZoneId: "team-library",
        },
        {
          department: "운영센터(OCC)",
          extraContentId: "cnt-ojt-16",
          extraActivityTitle: "OJT-16 · 코드·문서 검토 요청과 피드백 반영",
          extraZoneId: "ops-board",
        },
        {
          department: "화물사업",
          extraContentId: "cnt-ojt-27",
          extraActivityTitle: "OJT-27 · 분석 리포트 인계와 수신 확인",
          extraZoneId: "handoff-lounge",
        },
        {
          department: "피플팀",
          extraContentId: "cnt-ojt-27",
          extraActivityTitle: "OJT-27 · 운영 업무 인계와 수신 확인",
          extraZoneId: "handoff-lounge",
        },
      ],
      createdAt: "2026-11-29 09:30",
    },
    {
      id: "cohort-2026-11",
      name: "2026년 11월 수시 입사자",
      startDate: "2026-11-25",
      status: "completed",
      programId: "prog-standard",
      targetJourneyVersion: 1,
      hireIds: novMembers,
      roleAddons: [],
      createdAt: "2026-11-20 09:00",
    },
  ];
}

function clonePreboardingConfig(): PreboardingConfig {
  return {
    ...INITIAL_PREBOARDING_CONFIG,
    teamDuties: INITIAL_PREBOARDING_CONFIG.teamDuties.map((d) => ({ ...d })),
    departments: INITIAL_PREBOARDING_CONFIG.departments.map((dep) => ({
      ...dep,
      teams: dep.teams.map((t) => ({ ...t })),
    })),
    floors: INITIAL_PREBOARDING_CONFIG.floors.map((f) => ({ ...f })),
    teamMembers: INITIAL_PREBOARDING_CONFIG.teamMembers.map((m) => ({ ...m })),
    firstDayDirections: [...INITIAL_PREBOARDING_CONFIG.firstDayDirections],
    firstDaySchedule: INITIAL_PREBOARDING_CONFIG.firstDaySchedule.map((ev) => ({
      ...ev,
      tasks: [...ev.tasks],
    })),
  };
}

export function createInitialDemoState(): DemoState {
  const cloneActivities = (): JourneyActivity[] =>
    INITIAL_JOURNEY_V1_ACTIVITIES.map((item) => ({ ...item }));
  const virtualSpaces = createInitialVirtualSpaceState();
  const cloneStages = (): ProgramStage[] =>
    INITIAL_PROGRAM_STAGES.map((s) => ({ ...s }));
  const cloneCoursesSnap = () =>
    Object.fromEntries(
      Object.entries(virtualSpaces.publishedCourses).map(([k, c]) => [
        k,
        {
          ...c,
          sessions: c.sessions.map((s) => ({ ...s, bullets: [...s.bullets] })),
        },
      ]),
    );
  const cloneRoomsSnap = () =>
    Object.fromEntries(
      Object.entries(virtualSpaces.publishedRooms).map(([k, v]) => [
        k,
        { ...v },
      ]),
    );

  return {
    version: 3,
    revision: 1,
    writeId: "init-v3-r1",
    resetEpoch: 0,
    companyName: "에어프레미아",
    activeHireId: "hire-jimin",
    reviewerAccessMode: "assigned",
    preboardingConfig: clonePreboardingConfig(),
    sources: SYNTHETIC_SOURCES.map((s) => ({ ...s })),
    contents: INITIAL_CONTENTS.map((c) => ({
      ...c,
      summaryCards: [...c.summaryCards],
      steps: c.steps.map((st) => ({
        ...st,
        choices: st.choices.map((ch) => ({ ...ch })),
      })),
    })),
    ojtCatalog: INITIAL_OJT_CATALOG.map((o) => ({ ...o })),
    draftJourney: {
      version: 2,
      title: "신규 입사자 표준 온보딩 (편집 중)",
      published: false,
      publishedAt: null,
      activities: cloneActivities(),
      programId: "prog-standard",
      stages: cloneStages(),
    },
    publishedJourneys: [
      {
        version: 1,
        title: "신규 입사자 표준 온보딩 v1",
        published: true,
        publishedAt: "2026-11-29 09:35",
        activities: cloneActivities(),
        programId: "prog-standard",
        stages: cloneStages(),
        auditoriumCoursesSnapshot: cloneCoursesSnap(),
        spaceOverridesSnapshot: cloneRoomsSnap(),
      },
    ],
    hires: [
      {
        id: "hire-jimin",
        code: "EMP-2600",
        name: "강지우",
        roleTitle: "HR Operations 담당자",
        department: "인사팀",
        startDate: "2026-12-07",
        hrContactName: "정민호 매니저 (인사팀)",
        offerSummary:
          "정규직 · 인사팀 · HR Operations 담당자 · 서울특별시 강서구 공항대로 248",
        offerAccepted: false,
        offerAcceptedAt: null,
        offerSignatureName: null,
        onboardingPhase: "preboarding",
        preboardingStep: 0,
        preboardingCompletedSteps: [],
        preboardingFinished: false,
        welcomeKitChoice: "none",
        assignedJourneyVersion: 1,
        assignedAt: "2026-11-29 09:38",
        spaceEnabled: true,
        assignedActivities: cloneActivities(),
        completions: {},
        discoveredSpaces: ["lobby"],
        checklist: [
          {
            id: "chk-jm1",
            label: "오피스 출입 보안 카드 사전 신청",
            kind: "prep",
            completed: false,
          },
          {
            id: "chk-jm2",
            label: "업무용 장비(노트북·모니터) 구성 확인",
            kind: "prep",
            completed: false,
          },
          {
            id: "chk-jm3",
            label: "전자근로계약서 확인",
            kind: "external_contract",
            completed: false,
            contractVisited: false,
            hrConfirmed: false,
          },
        ],
      },
      {
        id: "hire-seoyeon",
        code: "EMP-2601",
        name: "김서연",
        roleTitle: "여객서비스 담당자",
        department: "공항 여객서비스",
        startDate: "2026-12-01",
        hrContactName: "정민호 매니저 (피플팀)",
        offerSummary:
          "정규직 · 공항 여객서비스 · 근무 조건은 개별 안내 · 웰컴 키트 및 장비 지급",
        offerAccepted: true,
        offerAcceptedAt: "2026-11-24 14:20",
        offerSignatureName: "김서연",
        onboardingPhase: "onboarding",
        preboardingStep: 5,
        preboardingCompletedSteps: [0, 1, 2, 3, 4],
        preboardingFinished: true,
        welcomeKitChoice: "office_pickup",
        assignedJourneyVersion: 1,
        assignedAt: "2026-11-29 09:40",
        spaceEnabled: true,
        assignedActivities: cloneActivities(),
        completions: {
          "act-1": {
            activityId: "act-1",
            completedAt: "2026-11-29 10:05",
            channel: "journey",
            attempts: 1,
          },
        },
        discoveredSpaces: ["lobby"],
        checklist: [
          {
            id: "chk-1",
            label: "오피스 출입 보안 카드 사전 신청",
            kind: "prep",
            completed: true,
          },
          {
            id: "chk-2",
            label: "업무용 노트북·계정 초기 점검",
            kind: "prep",
            completed: false,
          },
          {
            id: "chk-3",
            label: "전자근로계약서 확인",
            kind: "external_contract",
            completed: false,
            contractVisited: false,
            hrConfirmed: false,
          },
        ],
      },
      {
        id: "hire-junho",
        code: "EMP-2602",
        name: "이준호",
        roleTitle: "운항관리 담당자",
        department: "운영센터(OCC)",
        startDate: "2026-12-01",
        hrContactName: "정민호 매니저 (피플팀)",
        offerSummary:
          "정규직 · 운영센터(OCC) · 근무 조건은 개별 안내 · 업무 장비 안내",
        offerAccepted: true,
        offerAcceptedAt: "2026-11-25 11:00",
        offerSignatureName: "이준호",
        onboardingPhase: "onboarding",
        preboardingStep: 5,
        preboardingCompletedSteps: [0, 1, 2, 3, 4],
        preboardingFinished: true,
        welcomeKitChoice: "office_pickup",
        assignedJourneyVersion: 1,
        assignedAt: "2026-11-29 09:40",
        spaceEnabled: true,
        assignedActivities: cloneActivities(),
        completions: {
          "act-1": {
            activityId: "act-1",
            completedAt: "2026-11-29 09:50",
            channel: "journey",
            attempts: 1,
          },
          "act-2": {
            activityId: "act-2",
            completedAt: "2026-11-29 10:20",
            channel: "space",
            attempts: 1,
          },
        },
        discoveredSpaces: ["lobby", "team-library"],
        checklist: [
          {
            id: "chk-j1",
            label: "오피스 출입 보안 카드 사전 신청",
            kind: "prep",
            completed: true,
          },
          {
            id: "chk-j2",
            label: "전자근로계약서 확인",
            kind: "external_contract",
            completed: true,
            contractVisited: true,
            hrConfirmed: true,
          },
        ],
      },
      {
        id: "hire-haeun",
        code: "EMP-2603",
        name: "박하은",
        roleTitle: "오퍼레이션 매니저",
        department: "피플팀",
        startDate: "2026-11-25",
        hrContactName: "정민호 매니저 (피플팀)",
        offerSummary:
          "정규직 · 피플팀 · 근무 조건은 개별 안내 · 웰컴 키트 수령 완료",
        offerAccepted: true,
        offerAcceptedAt: "2026-11-20 10:15",
        offerSignatureName: "박하은",
        onboardingPhase: "onboarding",
        preboardingStep: 5,
        preboardingCompletedSteps: [0, 1, 2, 3, 4],
        preboardingFinished: true,
        welcomeKitChoice: "office_pickup",
        assignedJourneyVersion: 1,
        assignedAt: "2026-11-25 09:00",
        spaceEnabled: false,
        assignedActivities: cloneActivities(),
        completions: {
          "act-1": {
            activityId: "act-1",
            completedAt: "2026-11-28 11:00",
            channel: "journey",
            attempts: 1,
          },
          "act-2": {
            activityId: "act-2",
            completedAt: "2026-11-28 14:15",
            channel: "journey",
            attempts: 1,
          },
          "act-3": {
            activityId: "act-3",
            completedAt: "2026-11-28 16:40",
            channel: "journey",
            attempts: 2,
          },
        },
        discoveredSpaces: ["lobby"],
        checklist: [
          {
            id: "chk-h1",
            label: "오피스 출입 보안 카드 사전 신청",
            kind: "prep",
            completed: true,
          },
          {
            id: "chk-h2",
            label: "전자근로계약서 확인",
            kind: "external_contract",
            completed: true,
            contractVisited: true,
            hrConfirmed: true,
          },
        ],
      },
      {
        id: "hire-minsu",
        code: "EMP-2604",
        name: "최민수",
        roleTitle: "화물사업 운영 담당자",
        department: "화물사업",
        startDate: "2026-12-08",
        hrContactName: "정민호 매니저 (피플팀)",
        offerSummary:
          "정규직 · 화물사업 · 입사 예정일 2026-12-08 · 근무 조건은 개별 안내",
        offerAccepted: false,
        offerAcceptedAt: null,
        offerSignatureName: null,
        onboardingPhase: "preboarding",
        preboardingStep: 0,
        preboardingCompletedSteps: [],
        preboardingFinished: false,
        welcomeKitChoice: "none",
        assignedJourneyVersion: null,
        assignedAt: null,
        spaceEnabled: true,
        assignedActivities: [],
        completions: {},
        discoveredSpaces: ["lobby"],
        checklist: [
          {
            id: "chk-m1",
            label: "오피스 출입 보안 카드 사전 신청",
            kind: "prep",
            completed: false,
          },
          {
            id: "chk-m2",
            label: "전자근로계약서 확인",
            kind: "external_contract",
            completed: false,
            contractVisited: false,
            hrConfirmed: false,
          },
        ],
      },
    ],
    documents: [
      {
        id: "doc-jimin-security",
        hireId: "hire-jimin",
        title: "정보보안 관련 확인서",
        required: true,
        category: "core",
        ownerLabel: "정보보안실 · 인사팀",
        materialGuide:
          "회사의 정보 취급 및 보안 관련 안내사항을 확인합니다. 개인정보가 포함된 실제 서류는 제출하지 말아 주세요.",
        dueLabel: "입사일 전 제출",
        latestReceivedVersion: 0,
        latestReviewableVersion: null,
        latestApprovedVersion: null,
        scanState: "none",
        reviewStatus: "not_submitted",
        revisionReason: null,
        reviewerAssigned: true,
        submissions: [],
        resubmitNotices: {},
        resubmitNoticeCount: 0,
      },
      {
        id: "doc-jimin-bank",
        hireId: "hire-jimin",
        title: "급여계좌 확인서",
        required: true,
        category: "core",
        ownerLabel: "Payroll · 인사팀",
        materialGuide:
          "급여 지급을 위해 필요한 계좌정보 확인 절차입니다. 개인정보가 포함된 실제 서류는 제출하지 말아 주세요.",
        dueLabel: "입사일 전 제출",
        latestReceivedVersion: 0,
        latestReviewableVersion: null,
        latestApprovedVersion: null,
        scanState: "none",
        reviewStatus: "not_submitted",
        revisionReason: null,
        reviewerAssigned: true,
        submissions: [],
        resubmitNotices: {},
        resubmitNoticeCount: 0,
      },
      {
        id: "doc-jimin-career",
        hireId: "hire-jimin",
        title: "경력증명서",
        required: false,
        category: "conditional",
        ownerLabel: "인사팀",
        materialGuide: "경력 확인이 필요한 입사자에게 적용되는 항목입니다.",
        triggerCondition: "경력 확인이 필요한 경우",
        dueLabel: "해당 시 입사일 전 제출",
        latestReceivedVersion: 0,
        latestReviewableVersion: null,
        latestApprovedVersion: null,
        scanState: "none",
        reviewStatus: "not_submitted",
        revisionReason: null,
        reviewerAssigned: true,
        submissions: [],
        resubmitNotices: {},
        resubmitNoticeCount: 0,
      },
      {
        id: "doc-jimin-education",
        hireId: "hire-jimin",
        title: "졸업증명서",
        required: false,
        category: "conditional",
        ownerLabel: "인사팀",
        materialGuide: "학력 확인이 필요한 경우 준비하는 항목입니다.",
        triggerCondition: "학력 확인이 필요한 경우",
        dueLabel: "해당 시 입사일 전 제출",
        latestReceivedVersion: 0,
        latestReviewableVersion: null,
        latestApprovedVersion: null,
        scanState: "none",
        reviewStatus: "not_submitted",
        revisionReason: null,
        reviewerAssigned: true,
        submissions: [],
        resubmitNotices: {},
        resubmitNoticeCount: 0,
      },
      {
        id: "doc-jimin-cert",
        hireId: "hire-jimin",
        title: "자격 증빙 자료",
        required: false,
        category: "conditional",
        ownerLabel: "인사팀",
        materialGuide: "직무에 따라 필요한 자격 증빙 항목입니다.",
        triggerCondition: "직무상 자격 증빙이 필요한 경우",
        dueLabel: "해당 시 입사일 전 제출",
        latestReceivedVersion: 0,
        latestReviewableVersion: null,
        latestApprovedVersion: null,
        scanState: "none",
        reviewStatus: "not_submitted",
        revisionReason: null,
        reviewerAssigned: true,
        submissions: [],
        resubmitNotices: {},
        resubmitNoticeCount: 0,
      },
      {
        id: "doc-seoyeon-security",
        hireId: "hire-seoyeon",
        title: "정보보안 서약서",
        required: true,
        category: "core",
        ownerLabel: "정보보호 담당자",
        materialGuide: "사내 자료 취급 기준 확인 및 서약서 예시 파일 제출",
        dueLabel: "입사일 전 제출",
        latestReceivedVersion: 1,
        latestReviewableVersion: 1,
        latestApprovedVersion: null,
        scanState: "passed",
        reviewStatus: "pending_review",
        revisionReason: null,
        reviewerAssigned: true,
        submissions: [
          {
            version: 1,
            fileName: "김서연_정보보안서약서_v1.pdf",
            scanState: "passed",
            submittedAt: "2026-11-29 10:15",
          },
        ],
        resubmitNotices: {},
        resubmitNoticeCount: 0,
      },
      {
        id: "doc-seoyeon-bank",
        hireId: "hire-seoyeon",
        title: "급여계좌 확인서",
        required: true,
        category: "core",
        ownerLabel: "급여 담당자",
        materialGuide: "본인 명의 계좌 확인 예시 자료 제출",
        dueLabel: "입사일 +3일 내",
        latestReceivedVersion: 0,
        latestReviewableVersion: null,
        latestApprovedVersion: null,
        scanState: "none",
        reviewStatus: "not_submitted",
        revisionReason: null,
        reviewerAssigned: true,
        submissions: [],
        resubmitNotices: {},
        resubmitNoticeCount: 0,
      },
      {
        id: "doc-seoyeon-career",
        hireId: "hire-seoyeon",
        title: "경력증명서",
        required: false,
        category: "conditional",
        ownerLabel: "인사팀",
        materialGuide: "이전 근무처 근무 기간·담당 업무 확인서 (해당 시)",
        triggerCondition: "채용 시 경력 확인을 요청받은 경우",
        dueLabel: "해당 시 입사일 전 제출",
        latestReceivedVersion: 0,
        latestReviewableVersion: null,
        latestApprovedVersion: null,
        scanState: "none",
        reviewStatus: "not_submitted",
        revisionReason: null,
        reviewerAssigned: true,
        submissions: [],
        resubmitNotices: {},
        resubmitNoticeCount: 0,
      },
      {
        id: "doc-junho-degree",
        hireId: "hire-junho",
        title: "경력·학위 확인서",
        required: true,
        category: "core",
        ownerLabel: "인사팀",
        materialGuide: "최종 학력 또는 경력 증빙 예시 자료",
        dueLabel: "입사일 전 제출",
        latestReceivedVersion: 1,
        latestReviewableVersion: 1,
        latestApprovedVersion: null,
        scanState: "passed",
        reviewStatus: "pending_review",
        revisionReason: null,
        reviewerAssigned: true,
        submissions: [
          {
            version: 1,
            fileName: "이준호_경력학위확인서_v1.pdf",
            scanState: "passed",
            submittedAt: "2026-11-29 09:40",
          },
        ],
        resubmitNotices: {},
        resubmitNoticeCount: 0,
      },
      {
        id: "doc-haeun-pledge",
        hireId: "hire-haeun",
        title: "정보보안 서약서",
        required: true,
        category: "core",
        ownerLabel: "정보보호 담당자",
        materialGuide: "사내 자료 취급 기준 확인 및 서약서",
        dueLabel: "제출 완료",
        latestReceivedVersion: 1,
        latestReviewableVersion: 1,
        latestApprovedVersion: 1,
        scanState: "passed",
        reviewStatus: "approved",
        revisionReason: null,
        reviewerAssigned: true,
        submissions: [
          {
            version: 1,
            fileName: "박하은_정보보안서약서_v1.pdf",
            scanState: "passed",
            submittedAt: "2026-11-28 09:30",
          },
        ],
        resubmitNotices: {},
        resubmitNoticeCount: 0,
      },
      {
        id: "doc-minsu-pledge",
        hireId: "hire-minsu",
        title: "정보보안 서약서",
        required: true,
        category: "core",
        ownerLabel: "정보보호 담당자",
        materialGuide: "사내 자료 취급 기준 확인 및 서약서 예시 파일 제출",
        dueLabel: "입사일 전 제출",
        latestReceivedVersion: 0,
        latestReviewableVersion: null,
        latestApprovedVersion: null,
        scanState: "none",
        reviewStatus: "not_submitted",
        revisionReason: null,
        reviewerAssigned: true,
        submissions: [],
        resubmitNotices: {},
        resubmitNoticeCount: 0,
      },
      {
        id: "doc-minsu-bank",
        hireId: "hire-minsu",
        title: "급여계좌 확인서",
        required: true,
        category: "core",
        ownerLabel: "급여 담당자",
        materialGuide: "본인 명의 계좌 확인 예시 자료 제출",
        dueLabel: "입사일 +3일 내",
        latestReceivedVersion: 0,
        latestReviewableVersion: null,
        latestApprovedVersion: null,
        scanState: "none",
        reviewStatus: "not_submitted",
        revisionReason: null,
        reviewerAssigned: true,
        submissions: [],
        resubmitNotices: {},
        resubmitNoticeCount: 0,
      },
      {
        id: "doc-minsu-education",
        hireId: "hire-minsu",
        title: "졸업·학력증명서",
        required: false,
        category: "conditional",
        ownerLabel: "인사팀",
        materialGuide: "학교 발급 졸업(예정)증명서 예시 자료 (해당 시)",
        triggerCondition: "채용 시 학력 확인을 요청받은 경우",
        dueLabel: "해당 시 입사일 전 제출",
        latestReceivedVersion: 0,
        latestReviewableVersion: null,
        latestApprovedVersion: null,
        scanState: "none",
        reviewStatus: "not_submitted",
        revisionReason: null,
        reviewerAssigned: true,
        submissions: [],
        resubmitNotices: {},
        resubmitNoticeCount: 0,
      },
    ],
    learningCheckpoints: {},
    auditLogs: [
      {
        id: "aud-1",
        timestamp: "09:35",
        actorRole: "CA",
        actorName: "정민호 (HR)",
        action: "여정 게시",
        detail: "신규 입사자 표준 온보딩 v1 게시 (필수 3개 · 선택 1개)",
      },
      {
        id: "aud-2",
        timestamp: "10:05",
        actorRole: "EM",
        actorName: "김서연",
        action: "학습 이수",
        detail: "에어프레미아 일하는 방식 핵심 요약 완료 (일반 여정)",
      },
      {
        id: "aud-3",
        timestamp: "10:15",
        actorRole: "EM",
        actorName: "김서연",
        action: "서류 제출",
        detail: "정보보안 서약서 v1 업로드 · 보안 검사 통과",
      },
      {
        id: "aud-4",
        timestamp: "10:20",
        actorRole: "EM",
        actorName: "이준호",
        action: "학습 이수",
        detail: "팀의 협업 방식 완료 (가상 오피스)",
      },
    ],
    programs: createInitialPrograms(cloneActivities(), [1]),
    activeProgramId: "prog-standard",
    virtualSpaces,
    cohorts: createInitialCohorts(),
    attendanceRecords: {},
    synchronousSeats: {
      "cohort-2026-12::act-1": {
        "hire-jimin": "D-07",
        "hire-seoyeon": "D-09",
        "hire-junho": "C-07",
      },
    },
  };
}
