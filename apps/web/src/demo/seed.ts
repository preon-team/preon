import type {
  DemoState,
  JourneyActivity,
  LearningContent,
  OjtCatalogEntry,
  PreboardingConfig,
  SyntheticSource,
} from "./contracts";

export const SYNTHETIC_SOURCES: SyntheticSource[] = [
  {
    id: "src-collab",
    title: "2026 한빛테크 신규입사자 협업 핸드북",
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
  welcomeHeadline: "이제 함께 일해요.",
  welcomeSubcopy:
    "최종 합격을 축하해요. 함께할 팀과 첫 출근까지의 여정을 차근차근 소개할게요.",
  companyIntro:
    "한빛테크는 일하는 사람들의 작은 불편을 해결하는 협업 도구와 프로덕트를 만드는 기술 기업입니다. 누구나 첫날부터 맥락을 이해하고 주도적으로 일할 수 있는 문화를 지향합니다.",
  mission: "복잡한 업무를 명쾌하게, 팀이 본질에 집중하도록 돕습니다.",
  vision: "사람 중심의 워크테크로 가장 신뢰받는 디지털 협업 파트너가 됩니다.",
  teamIntroTitle: "합류할 팀에서 어떤 일을 하나요?",
  teamIntroSummary:
    "프로덕트·개발·운영 구성원이 하나의 고객 문제를 두고 함께 가설을 세우고, 매주 짧은 실행과 리뷰로 제품을 발전시켜요.",
  teamDuties: [
    {
      title: "고객 조사와 문제 정의",
      detail:
        "사용자가 업무 흐름에서 어디서 망설이는지 데이터와 인터뷰로 확인하고 개선 우선순위를 정해요.",
    },
    {
      title: "팀 협업과 제품 출시",
      detail:
        "디자인·개발·운영 부서와 공유 보드에서 일정과 산출물 기준을 맞추며 함께 출시를 준비해요.",
    },
    {
      title: "결과 회고와 지속 개선",
      detail:
        "출시 이후 지표를 확인하고 다음 개선안으로 연결하며 스스로 판단 기준을 쌓아요.",
    },
  ],
  departments: [
    {
      name: "제품·디자인본부",
      teams: [
        {
          name: "프로덕트 디자인팀",
          description:
            "사용자 리서치, UX 설계, 디자인 시스템과 제품 경험을 만들어요.",
        },
        {
          name: "프로덕트 기획팀",
          description:
            "고객 목소리를 모아 핵심 기능 로드맵과 실험 과제를 설계해요.",
        },
      ],
    },
    {
      name: "플랫폼·데이터본부",
      teams: [
        {
          name: "플랫폼 개발팀",
          description:
            "안정적인 웹·서버 아키텍처와 실시간 협업 기능을 구축해요.",
        },
        {
          name: "비즈니스 분석팀",
          description:
            "제품 지표와 고객 행동 데이터를 분석해 의사결정을 지원해요.",
        },
      ],
    },
    {
      name: "피플·운영본부",
      teams: [
        {
          name: "피플·운영팀",
          description:
            "채용, 프리보딩, 온보딩 교육, 조직문화와 업무 환경을 지원해요.",
        },
        {
          name: "총무·IT지원팀",
          description:
            "출입 보안, 업무 장비 지급, 사내 계정 및 보안 가이드를 운영해요.",
        },
      ],
    },
  ],
  floors: [
    {
      floor: "4층",
      title: "피플 · 교육 라운지",
      places: "HR 오피스 · 공통 교육 및 OJT 라운지 · 총무·IT 데스크",
    },
    {
      floor: "3층",
      title: "프로젝트 · 회의 공간",
      places: "프로젝트룸 · 요청 보드 · 플랫폼 개발팀 · 비즈니스 분석팀",
    },
    {
      floor: "2층",
      title: "제품 · 디자인 스튜디오",
      places: "소속팀 업무 공간 · 프로덕트 디자인팀 · 집중 부스",
    },
    {
      floor: "1층",
      title: "입구 · 공용 라운지",
      places: "웰컴 로비 리셉션 · 출입증 수령 · 에스프레소 휴게 라운지",
    },
  ],
  teamMembers: [
    {
      id: "mem-lead",
      name: "서유진",
      relation: "팀장",
      jobTitle: "프로덕트 전략 · 팀 리드",
      level: "팀장",
      department: "프로덕트 디자인팀",
      photo: "/media/member-lead.jpg",
      workSummary:
        "팀의 분기 목표와 프로젝트 우선순위를 조율하고 구성원의 성장을 지원해요.",
      helpWhen:
        "업무 우선순위나 앞으로 맡을 역할·성장 방향을 이야기하고 싶을 때",
      firstDayTime: "10:30",
      firstDayPlace: "2층 소속팀 업무 공간",
      officeSpotId: "team-library",
    },
    {
      id: "mem-mentor",
      name: "박도현",
      relation: "사수",
      jobTitle: "시니어 리드 · 실무 협업·OJT",
      level: "선임 매니저",
      department: "프로덕트 디자인팀",
      photo: "/media/member-mentor.jpg",
      workSummary:
        "핵심 프로젝트 운영과 유관 부서 협업, 신규 입사자 첫 실무 OJT를 함께 이끌어요.",
      helpWhen:
        "모호한 업무 요청을 해석하거나 협업 부서에 무엇을 전달해야 할지 막힐 때",
      firstDayTime: "14:00",
      firstDayPlace: "3층 회의 · 프로젝트룸",
      officeSpotId: "ops-board",
    },
    {
      id: "mem-buddy",
      name: "윤하늘",
      relation: "버디",
      jobTitle: "프로덕트 오퍼레이션 · 적응 지원",
      level: "매니저",
      department: "프로덕트 디자인팀",
      photo: "/media/member-buddy.jpg",
      workSummary:
        "팀 협업 채널, 사내 문서 위치, 첫 주 일정과 라운지 이용 방법을 친근하게 안내해요.",
      helpWhen:
        "사내 자료가 어디에 있는지, 누구에게 물어봐야 할지 가볍게 확인하고 싶을 때",
      firstDayTime: "12:00",
      firstDayPlace: "1층 휴게 라운지",
      officeSpotId: "break-lounge",
    },
    {
      id: "mem-hr",
      name: "정민호",
      relation: "인사 담당자",
      jobTitle: "피플 오퍼레이션 · 온보딩",
      level: "매니저",
      department: "피플·운영팀",
      photo: "/media/member-hr.jpg",
      workSummary:
        "입사 서류 검수, 첫 출근 일정, 사원증·장비 지급과 온보딩 과정을 전담 지원해요.",
      helpWhen:
        "입사일 조정, 제출 서류 확인, 전자근로계약 등 행정 지원이 필요할 때",
      firstDayTime: "09:00",
      firstDayPlace: "1층 웰컴 로비 리셉션",
      officeSpotId: "hr-office",
    },
  ],
  firstDayLocation: "한빛테크 본사 1층 웰컴 로비 리셉션",
  firstDayTime: "오전 09:00",
  firstDayDirections: [
    "테크역 2번 출구에서 중앙 보행로를 따라 약 5분(350m) 직진합니다.",
    "한빛테크 빌딩 1층 메인 로비로 들어와 웰컴 리셉션 데스크로 방문해 주세요.",
    "인사 담당자 정민호 매니저가 출입증 수령과 첫날 일정 안내를 함께 시작합니다.",
  ],
  firstDayPrepItems: "본인 확인용 신분증, 편한 복장 (업무용 노트북·장비 지급)",
  firstDaySchedule: [
    {
      id: "evt-1",
      time: "09:00",
      title: "안내 데스크 도착 및 출입증 수령",
      place: "1층 웰컴 로비 리셉션",
      personName: "정민호 · 인사 담당자",
      tasks: [
        "리셉션 데스크에서 본인 확인 후 임시 출입증과 웰컴 키트를 수령해요.",
        "4층 HR 오피스로 함께 이동해 첫날 동선을 안내받아요.",
      ],
    },
    {
      id: "evt-2",
      time: "09:20",
      title: "HR 입사 행정 및 전자계약 최종 확인",
      place: "4층 HR 오피스",
      personName: "정민호 · 인사 담당자",
      tasks: [
        "제출한 입사 서류 승인 상태와 전자근로계약 체결 내역을 함께 확인해요.",
        "업무용 노트북·사내 계정·보안 설정을 점검해요.",
      ],
    },
    {
      id: "evt-3",
      time: "10:00",
      title: "회사 공통 안내 및 온보딩 소개",
      place: "4층 교육 · OJT 라운지",
      personName: "정민호 · 인사 담당자",
      tasks: [
        "코어타임·휴가·복리후생과 사내 정보보안 기본 수칙을 확인해요.",
        "앞으로 4주간 진행할 온보딩 여정과 2.5D 가상 오피스 활용법을 안내받아요.",
      ],
    },
    {
      id: "evt-4",
      time: "10:30",
      title: "소속팀 및 팀장 만나기",
      place: "2층 소속팀 업무 공간",
      personName: "서유진 · 팀장",
      tasks: [
        "팀의 현재 목표와 진행 중인 핵심 프로젝트를 소개받아요.",
        "첫 달 맡게 될 역할과 기대치를 편하게 이야기해요.",
      ],
    },
    {
      id: "evt-5",
      time: "12:00",
      title: "버디와 웰컴 점심 및 라운지 투어",
      place: "1층 휴게 라운지",
      personName: "윤하늘 · 버디",
      tasks: [
        "팀 동료들과 함께 점심을 나누며 자연스럽게 인사해요.",
        "라운지, 회의실, 사내 메신저와 공유 보드 사용 팁을 익혀요.",
      ],
    },
    {
      id: "evt-6",
      time: "14:00",
      title: "사수와 첫 실무 협업 안내",
      place: "3층 회의 · 프로젝트룸",
      personName: "박도현 · 사수",
      tasks: [
        "팀이 요청을 접수하고 검토·인계하는 실제 협업 방식을 살펴봐요.",
        "첫 번째 실무 OJT 과제(모호한 요청 접수)를 함께 확인해요.",
      ],
    },
  ],
  welcomeKitEnabled: true,
  welcomeKitTitle: "합격을 축하하며 준비한 웰컴 키트",
  welcomeKitDescription:
    "한빛테크 전용 텀블러, 하드커버 노트, 팀의 환영 편지를 담은 웰컴 키트를 준비했어요. 원하는 수령 방식을 선택해 주세요.",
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
    title: "한빛테크 신규 입사자 환영식 · 공통교육",
    kind: "A",
    sourceId: "src-collab",
    sourceTitle: "2026 한빛테크 신규입사자 협업 핸드북",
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
          "업무 진행 중 중요한 의사결정 사항이 변경되었습니다. 한빛테크의 협업 방식에 따르면 어떻게 행동하는 것이 좋을까요?",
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
    sourceTitle: "2026 한빛테크 신규입사자 협업 핸드북",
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
        contextCard: "팀 협업 상황 · 디자인·개발 팀 주간 출시 일정 변경",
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

export const INITIAL_JOURNEY_V1_ACTIVITIES: JourneyActivity[] = [
  {
    id: "act-1",
    stageId: "day1",
    contentId: "cnt-welcome",
    title: "신규 입사자 환영식 · 공통교육",
    kind: "A",
    required: true,
    zoneId: "auditorium",
  },
  {
    id: "act-2",
    stageId: "week1",
    contentId: "cnt-collab",
    title: "팀의 협업 방식",
    kind: "B",
    required: true,
    zoneId: "team-library",
  },
  {
    id: "act-3",
    stageId: "week1",
    contentId: "cnt-ojt-01",
    title: "OJT-01 · 모호한 요청 접수",
    kind: "C",
    ojtCode: "OJT-01",
    required: true,
    zoneId: "ops-board",
  },
  {
    id: "act-4",
    stageId: "month1",
    contentId: "cnt-ojt-27",
    title: "OJT-27 · 업무 인계와 수신 확인",
    kind: "C",
    ojtCode: "OJT-27",
    required: false,
    zoneId: "handoff-lounge",
  },
];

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

  return {
    version: 3,
    revision: 1,
    writeId: "init-v3-r1",
    resetEpoch: 0,
    companyName: "한빛테크",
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
    },
    publishedJourneys: [
      {
        version: 1,
        title: "신규 입사자 표준 온보딩 v1",
        published: true,
        publishedAt: "2026-11-29 09:35",
        activities: cloneActivities(),
      },
    ],
    hires: [
      {
        id: "hire-jimin",
        code: "EMP-2600",
        name: "강지우",
        roleTitle: "프로덕트 디자이너",
        department: "프로덕트 디자인팀",
        startDate: "2026-12-07",
        hrContactName: "정민호 매니저 (피플·운영팀)",
        offerSummary:
          "정규직 · 프로덕트 디자인팀 · 입사 예정일 2026-12-07 · 유연 코어타임(10:00~16:00) · 웰컴 키트 및 장비 지급",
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
        roleTitle: "프로덕트 디자이너",
        department: "프로덕트 디자인팀",
        startDate: "2026-12-01",
        hrContactName: "정민호 매니저 (피플·운영팀)",
        offerSummary:
          "정규직 · 프로덕트 디자인팀 · 유연 코어타임(10:00~16:00) · 웰컴 키트 및 장비 지급",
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
        roleTitle: "백엔드 엔지니어",
        department: "플랫폼 개발팀",
        startDate: "2026-12-01",
        hrContactName: "정민호 매니저 (피플·운영팀)",
        offerSummary:
          "정규직 · 플랫폼 개발팀 · 유연 코어타임(10:00~16:00) · 개발 장비 지급",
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
        department: "피플·운영팀",
        startDate: "2026-11-25",
        hrContactName: "정민호 매니저 (피플·운영팀)",
        offerSummary:
          "정규직 · 피플·운영팀 · 유연 코어타임(10:00~16:00) · 웰컴 키트 수령 완료",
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
        roleTitle: "데이터 분석가",
        department: "비즈니스 분석팀",
        startDate: "2026-12-08",
        hrContactName: "정민호 매니저 (피플·운영팀)",
        offerSummary:
          "정규직 · 비즈니스 분석팀 · 입사 예정일 2026-12-08 · 유연 코어타임(10:00~16:00)",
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
        title: "정보보안 서약서",
        required: true,
        category: "core",
        ownerLabel: "정보보호 담당자",
        materialGuide: "사내 자료 취급 기준 확인 및 서약서 예시 파일(PDF) 제출",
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
        ownerLabel: "급여·피플팀",
        materialGuide:
          "본인 명의 계좌 확인 예시 자료 제출 (실제 계좌번호 미수집)",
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
        materialGuide: "이전 근무지 경력 확인 예시 파일 (경력 입사자 해당 시)",
        triggerCondition: "이전 직장 근무 이력이 있는 경력 입사자",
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
        title: "졸업·학력증명서",
        required: false,
        category: "conditional",
        ownerLabel: "인사팀",
        materialGuide:
          "학교 발급 졸업(예정)증명서 예시 파일 (학력 확인 요청 시)",
        triggerCondition: "채용 단계에서 학력 확인을 안내받은 경우",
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
        detail: "한빛테크 일하는 방식 핵심 요약 완료 (일반 여정)",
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
  };
}
