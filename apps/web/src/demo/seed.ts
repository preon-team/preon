import type {
  DemoState,
  JourneyActivity,
  LearningContent,
  OjtCatalogEntry,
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
    title: "한빛테크 일하는 방식 핵심 요약",
    kind: "A",
    sourceId: "src-collab",
    sourceTitle: "2026 한빛테크 신규입사자 협업 핸드북",
    generatedByMockAi: false,
    status: "published",
    version: 1,
    summaryCards: [
      "원칙 1 · 모든 일정 변경과 결정 근거는 개인 메신저가 아닌 팀 공유 보드에 1차 기록합니다.",
      "원칙 2 · HR 개인정보·서류는 전용 보안 경로로만 제출하며 외부 도구에 입력하지 않습니다.",
      "원칙 3 · 불명확한 요청은 추측으로 시작하지 않고 목적·산출물·기한을 먼저 확인합니다.",
    ],
    steps: [
      {
        id: "welcome-s1",
        prompt: "핵심 온보딩 원칙 3가지를 확인했나요?",
        contextCard:
          "유형 A (핵심 요약 확인) · 원칙을 확인하고 저장하면 학습 이수가 기록됩니다.",
        choices: [
          {
            id: "confirm-read",
            label:
              "핵심 원칙 3가지를 모두 확인했고 업무에 적용할 준비가 되었습니다.",
            correct: true,
            feedback: "확인 완료! 첫 번째 필수 온보딩 활동이 기록되었습니다.",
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
    summaryCards: [
      "변경 사항은 관련 팀 모두가 즉시 추적할 수 있는 단일 공유 위치에 남깁니다.",
    ],
    steps: [
      {
        id: "collab-s1",
        prompt:
          "일정이 하루 밀렸어요. 관련 팀 모두가 변경 사항을 확인하려면 어디에 남기는 게 좋을까요?",
        contextCard:
          "유형 B (실무 상황 선택) · 디자인·개발 팀 주간 일정 변경 상황",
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
    summaryCards: [
      "운영팀 요청 메시지: “다음 주 신규 입사 안내를 정리해 주세요.” (목적·산출물·기한 누락)",
    ],
    steps: [
      {
        id: "ojt01-s1",
        prompt:
          "1단계 · 요청 해석: 목적과 기한이 비어 있는 요청을 받았을 때 첫 행동은 무엇일까요?",
        contextCard:
          "업무 카드 · 첨부 목록(입사 안내 폴더 v1)과 다음 주 달력 후보만 전달된 상태",
        requesterReply:
          "요청자 회신: “교육 대상 8명용 체크리스트를 목요일 15시까지 초안으로 부탁드려요.”",
        choices: [
          {
            id: "ask-clarify",
            label:
              "목적·교육 대상·산출물 형태·목표 기한을 먼저 질문해 확정한다",
            correct: true,
            feedback:
              "확인 질문이 정확했습니다! 요청자로부터 구체적 조건을 회신받았습니다.",
          },
          {
            id: "start-guess",
            label:
              "공유 폴더 문서만 보고 금요일 최종본 기준으로 바로 작성을 시작한다",
            correct: false,
            feedback:
              "확인 없이 추측해 시작하면 산출물과 기한이 어긋날 수 있어요. 다시 선택해 주세요.",
          },
        ],
      },
      {
        id: "ojt01-s2",
        prompt:
          "2단계 · 합의 회신: 요청자가 알려준 조건을 어떻게 회신하고 착수할까요?",
        contextCard:
          "확인된 내용: 교육 대상 8명용 체크리스트 · 목요일 15:00 초안 전달",
        choices: [
          {
            id: "reply-confirmed",
            label:
              "‘대상 8명 체크리스트, 목요일 15시 초안 공유’로 요약 확인 후 착수를 회신한다",
            correct: true,
            feedback:
              "완벽합니다! 확인된 산출물·기한으로 합의를 완료해 OJT-01을 이수했습니다.",
          },
          {
            id: "reply-friday",
            label: "금요일 오전 최종본 전달로 임의 변경해 회신한다",
            correct: false,
            feedback:
              "요청자가 지정한 기한·형태를 임의로 바꾸면 안 됩니다. 확인된 내용을 다시 확인하세요.",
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
    summaryCards: [
      "사내 행사 공지 v1(09:00 표기) → 확정 일정 09:30, 검토 의견: ‘시간은 확정 일정으로, 장소는 재확인 필요’",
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
    summaryCards: [
      "신규 입사 준비 문서 v3 완성, 단 ‘장소 확인’은 담당 B가 익일 오전까지 후속 진행 필요",
    ],
    steps: [
      {
        id: "ojt27-s1",
        prompt:
          "1단계 · 최종 인계: 교육 운영 담당에게 업무를 넘길 때 무엇을 포함해야 할까요?",
        contextCard: "문서 v3 + 남은 업무(장소 확인 · 담당 B · 익일 오전 기한)",
        requesterReply:
          "수신 담당 회신: “v3 최종본과 익일 오전 장소 확인(담당 B) 일정 확인했습니다.”",
        choices: [
          {
            id: "handoff-full",
            label:
              "v3 최종본, 목적, 기한과 남은 ‘장소 확인(담당 B)’ 항목을 함께 인계한다",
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
    title: "한빛테크 일하는 방식 핵심 요약",
    kind: "A",
    required: true,
    zoneId: "lobby",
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

export function createInitialDemoState(): DemoState {
  const cloneActivities = (): JourneyActivity[] =>
    INITIAL_JOURNEY_V1_ACTIVITIES.map((item) => ({ ...item }));

  return {
    version: 1,
    revision: 1,
    resetEpoch: 0,
    companyName: "한빛테크",
    activeHireId: "hire-seoyeon",
    reviewerAccessMode: "assigned",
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
        id: "hire-seoyeon",
        code: "EMP-2601",
        name: "김서연",
        roleTitle: "프로덕트 디자이너",
        department: "프로덕트 디자인팀",
        startDate: "2026-12-01",
        hrContactName: "한지민 매니저 (피플팀)",
        offerAccepted: true,
        offerAcceptedAt: "2026-11-24 14:20",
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
        hrContactName: "한지민 매니저 (피플팀)",
        offerAccepted: true,
        offerAcceptedAt: "2026-11-25 11:00",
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
        hrContactName: "한지민 매니저 (피플팀)",
        offerAccepted: true,
        offerAcceptedAt: "2026-11-20 10:15",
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
        hrContactName: "한지민 매니저 (피플팀)",
        offerAccepted: false,
        offerAcceptedAt: null,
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
        id: "doc-seoyeon-security",
        hireId: "hire-seoyeon",
        title: "정보보안 서약서",
        required: true,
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
        id: "doc-junho-degree",
        hireId: "hire-junho",
        title: "경력·학위 확인서",
        required: true,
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
    ],
    learningCheckpoints: {},
    auditLogs: [
      {
        id: "aud-1",
        timestamp: "09:35",
        actorRole: "CA",
        actorName: "한지민 (HR)",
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
