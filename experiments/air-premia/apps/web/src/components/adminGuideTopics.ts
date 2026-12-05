export type GuideTopic = {
  label: string;
  path: string;
  question: string;
  keywords: readonly string[];
  steps: readonly string[];
  troubleshooting?: string;
  walkthrough?: readonly { path?: string; target?: string }[];
};

export const guideTopics = {
  home: {
    label: "온보딩 운영", path: "/admin",
    question: "처음인데 어디부터 보면 되나요?",
    keywords: ["처음", "어디부터", "시작", "할 일", "대시보드", "업무 검색"],
    steps: ["온보딩 운영에서 오늘 할 일을 확인하세요.", "기한이 지난 업무부터 보고, 행 오른쪽의 버튼을 누르면 해당 입사자와 업무가 열려요.", "기수나 담당자를 좁히려면 검색창 옆 [필터]를 누르세요."],
    walkthrough: [{ target: "#admin-work-heading" }, { target: ".admin-work-list .work-action" }, { target: ".admin-filter summary" }],
    troubleshooting: "목록이 비어 있으면 검색어와 적용된 필터를 확인해 주세요.",
  },
  assignment: {
    label: "입사자·기수", path: "/admin/hires",
    question: "신규 입사자에게 교육을 어떻게 배정하나요?",
    keywords: ["배정", "미배정", "교육 배정", "프로그램 배정", "기수", "입사자 등록", "입사자 추가"],
    steps: ["운영 홈에서 [교육 미배정]을 누르고 해당 입사자의 [프로그램 배정]을 선택하세요.", "열린 화면에서 프로그램과 게시 버전을 확인하세요.", "배정할 입사자와 프로그램이 맞으면 배정을 확정하세요."],
    walkthrough: [{ path: "/admin?work=assign", target: ".admin-work-list a[href*='task=assignment']" }, { target: ".admin-workflow-review h3" }, { target: ".admin-workflow-review .v4-btn-primary" }],
    troubleshooting: "배정할 프로그램이 나오지 않으면 온보딩 프로그램에서 게시 버전이 있는지 확인해 보세요.",
  },
  documents: {
    label: "입사 서류 검수", path: "/admin/documents",
    question: "서류에 보완 요청을 어떻게 보내나요?",
    keywords: ["서류", "검수", "보완", "재제출", "보안 검사", "승인", "파일 확인"],
    steps: ["입사 서류 검수에서 [검수 대기]를 열고 해당 행의 [검수]를 누르세요.", "서류 미리보기에서 최신 제출본과 보안 검사 상태를 확인하세요.", "보완이 필요하면 사유를 적고 [보완 요청 후 다음 건]을 누르세요. 승인할 때는 [승인 후 다음 건]을 선택하면 돼요."],
    walkthrough: [{ path: "/admin/documents?status=pending_review", target: ".admin-document-table button" }, { target: ".mock-preview-paper, .alert-banner" }, { target: ".biz-detail-pane textarea, .biz-detail-pane input" }],
    troubleshooting: "보완 요청 버튼이 비활성화되어 있으면 사유를 입력했는지, 최신 제출본이 보안 검사를 통과했는지 확인하세요.",
  },
  attendance: {
    label: "교육 일정·출석", path: "/admin/schedule",
    question: "오프라인 교육 출석은 어디서 확인하나요?",
    keywords: ["출석", "참석", "결석", "캘린더", "교육 일정", "보충교육", "수업 일정"],
    steps: ["교육 일정·출석에서 [운영 일정 (배정 기준)]을 선택하세요.", "일정을 고르고 오른쪽에서 참석자를 확인하세요. 운영 홈에서 출석 업무를 누르면 해당 대상이 바로 열려요.", "실제 참가 여부를 확인한 뒤 [참석 확인 · 이수 반영] 또는 결석 기록을 선택하세요."],
    walkthrough: [{ target: "[aria-label='일정 기준 선택'] button" }, { target: "[aria-label='교육 상세 및 출석 확인']" }, { target: "button[data-confirm-action='attendance']" }],
    troubleshooting: "일정이 보이지 않으면 운영 일정과 초안 미리보기 중 어느 화면을 보고 있는지, 기수 필터가 맞는지 확인하세요.",
  },
  journey: {
    label: "온보딩 프로그램", path: "/admin/journey",
    question: "교육 순서를 바꾸고 미리 보려면 어떻게 하나요?",
    keywords: ["교육 순서", "프로그램", "교육 추가", "활동 추가", "게시", "미리보기", "초안", "단계 추가"],
    steps: ["온보딩 프로그램에서 교육 단계와 활동을 확인하세요.", "단계 아래 [활동 추가]를 누르거나 기존 활동을 선택해 오른쪽에서 설정을 바꾸세요.", "[전체 여정 미리보기]에서 입사자 화면을 확인한 뒤 [게시 검토]로 변경사항을 살펴보세요."],
    walkthrough: [{ target: ".admin-sequence-heading" }, { target: ".admin-stage-add" }, { target: ".v4-pagehead .v4-actions-bar" }],
    troubleshooting: "활동을 바꿨는데 운영 일정에서 보이지 않으면 해당 기수에 배정된 게시 버전을 확인하세요. 초안 변경은 기존 배정에 즉시 반영되지 않아요.",
  },
  report: {
    label: "운영 리포트", path: "/admin/settings?tab=report",
    question: "기수별 이수율이나 교육시간은 어디서 보나요?",
    keywords: ["리포트", "이수율", "진행률", "통계", "교육시간", "교육 시간", "csv", "엑셀", "첫 실무"],
    steps: ["운영 리포트에서 기수, 부서, 근무지, 입사일 범위를 선택하세요.", "필수 교육 이수 건수와 전체 필수 활동 건수를 함께 확인하세요.", "배정 대기나 출석 미확인 명단을 보려면 입사자별 기록 위의 해당 탭을 누르세요."],
    walkthrough: [{ target: "[aria-label='리포트 범위']" }, { target: "[aria-label='온보딩 지표']" }, { target: "[aria-label='입사자 기록 범위']" }],
    troubleshooting: "교육시간이나 첫 실무 참여까지 걸린 시간이 ‘미기록’이면 입력된 값이 없어요. 기록이 있는 입사자만 시간 평균에 포함돼요.",
  },
  ojt: {
    label: "공통 OJT 운영", path: "/admin/ojt",
    question: "공통 OJT 제출물은 어디서 보나요?",
    keywords: ["공통 ojt", "ojt", "실습", "제출물", "인계", "실습 과제"],
    steps: ["공통 OJT 운영을 여세요.", "[교육 현황]에서 진행 상황을 보고, 검토할 인계가 있으면 해당 항목의 상세를 여세요.", "공유 미리보기에서는 합성 데이터로 화면을 확인할 수 있어요."],
  },
  access: {
    label: "관리자·권한", path: "/admin/settings?tab=access",
    question: "검수 권한은 어디서 확인하나요?",
    keywords: ["권한", "역할", "검수 담당자", "관리자 추가", "초대"],
    steps: ["[관리자·권한]에서 역할 목록을 여세요.", "관리자의 역할과 담당 범위를 확인하세요.", "서류 검수 권한이 필요한 경우 워크스페이스 관리자에게 요청하세요."],
  },
  preboarding: {
    label: "프리보딩 설정", path: "/admin/preboarding",
    question: "입사 전 안내는 어디에서 바꾸나요?",
    keywords: ["프리보딩", "입사 전", "입사 안내", "입사 제안", "합격 안내"],
    steps: ["[프리보딩 설정]에서 바꿀 안내 항목을 고르세요.", "내용을 수정하고 입사자 미리보기로 표시 위치를 확인하세요.", "변경을 저장하기 전에 적용 대상과 내용을 확인하세요."],
  },
  content: {
    label: "일반 교육 콘텐츠", path: "/admin/studio",
    question: "일반 교육 콘텐츠는 어디서 관리하나요?",
    keywords: ["일반 교육", "교육 콘텐츠", "콘텐츠 관리", "교육 자료"],
    steps: ["[일반 교육 콘텐츠]에서 콘텐츠의 상태와 버전을 확인하세요.", "온보딩 프로그램에 넣으려면 해당 단계에서 [활동 추가]를 열고 게시 콘텐츠를 선택하세요."],
  },
  service: {
    label: "사이트 설정", path: "/admin/settings?tab=service",
    question: "첫 출근 장소는 어디서 바꾸나요?",
    keywords: ["첫 출근 장소", "근무지 안내", "회사 정보", "사이트 설정", "집결"],
    steps: ["[사이트 설정]에서 회사와 근무지 안내를 확인하세요.", "바꿀 항목의 [변경]을 눌러 수정하고 변경 내용을 검토하세요.", "첫 출근 장소는 적용 대상 근무지를 선택해 안내가 어떻게 보이는지 확인하세요."],
  },
} satisfies Record<string, GuideTopic>;

export type GuideId = keyof typeof guideTopics;
type TopicMatch = { topic: GuideId; troubleshooting: boolean };

const topics = Object.entries(guideTopics) as [GuideId, GuideTopic][];
const normalize = (value: string) => value.toLowerCase().replace(/[^가-힣a-z0-9]/g, "");

export function contextTopic(path: string, search: string): GuideId | undefined {
  const params = new URLSearchParams(search);
  return topics.find(([, topic]) => {
    const [pathname, query] = topic.path.split("?");
    if (path !== pathname) return false;
    if (query) return params.get("tab") === new URLSearchParams(query).get("tab");
    return true;
  })?.[0];
}

export function matchGuide(question: string, context?: GuideId, previous?: GuideId): TopicMatch | undefined {
  const text = normalize(question);
  if (!text) return;
  const troubleshooting = /안[돼되보나열눌뜸]|비활성|오류|실패|왜|버튼이없|어디갔|못하|막혔/.test(text);
  const matches = topics.map(([id, topic]) => {
    const keywords = topic.keywords.map(normalize).filter((word) => text.includes(word));
    return { id, count: keywords.length, length: Math.max(0, ...keywords.map((word) => word.length)) };
  }).filter((entry) => entry.count > 0);
  matches.sort((a, b) => b.length - a.length || b.count - a.count || Number(b.id === context) - Number(a.id === context));
  const [match] = matches;
  if (match) return { topic: match.id, troubleshooting };
  const relevantContext = previous ?? context;
  if (relevantContext && (troubleshooting || /^(이화면|이단계|여기|다음|그다음|사용법|어떻게)/.test(text))) {
    return { topic: relevantContext, troubleshooting };
  }
}
