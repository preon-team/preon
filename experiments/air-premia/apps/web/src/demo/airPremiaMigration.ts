import type { DemoState } from "./contracts";
import { INITIAL_PREBOARDING_CONFIG } from "./seed";

// Legacy copy belongs to the bundled demo. IDs, progress and participant data stay intact.
const legacyCopy: readonly (readonly [string, string])[] = [
  [
    "한빛테크는 일하는 사람들의 작은 불편을 해결하는 협업 도구와 프로덕트를 만드는 기술 기업입니다. 누구나 첫날부터 맥락을 이해하고 주도적으로 일할 수 있는 문화를 지향합니다.",
    "에어프레미아는 장거리 노선을 운항하는 하이브리드 항공사예요. 안전을 바탕으로 여행에 필요한 서비스를 갖추고 합리적인 운임을 지향해요.",
  ],
  [
    "한빛테크는 일하는 사람들의 작은 불편을 해결하는 협업 도구와 프로덕트를 만드는 기술 기업입니다.",
    "에어프레미아는 안전을 바탕으로 여행에 필요한 서비스를 제공하는 장거리 하이브리드 항공사예요.",
  ],
  [
    "복잡한 업무를 명쾌하게, 팀이 본질에 집중하도록 돕습니다.",
    "장거리 항공 이동을 더 쾌적하게 만듭니다.",
  ],
  [
    "사람 중심의 워크테크로 가장 신뢰받는 디지털 협업 파트너가 됩니다.",
    "여행에 필요한 서비스를 갖추고 합리적인 운임을 지향합니다.",
  ],
  [
    "프로덕트·개발·운영 구성원이 하나의 고객 문제를 두고 함께 가설을 세우고, 매주 짧은 실행과 리뷰로 제품을 발전시켜요.",
    "공항 여객서비스 실습에서는 출발 안내와 탑승 지원을 연습하고, 일정이 바뀌면 유관 부서에 같은 정보를 전달하는 방법을 익혀요.",
  ],
  ["고객 조사와 문제 정의", "탑승객 안내"],
  [
    "사용자가 업무 흐름에서 어디서 망설이는지 데이터와 인터뷰로 확인하고 개선 우선순위를 정해요.",
    "체크인과 탑승 과정에서 필요한 정보를 확인하고 고객에게 안내해요.",
  ],
  ["팀 협업과 제품 출시", "운항 변경 사항 공유"],
  [
    "디자인·개발·운영 부서와 공유 보드에서 일정과 산출물 기준을 맞추며 함께 출시를 준비해요.",
    "변경된 출발 시각과 탑승구, 고객 안내 내용을 확인해 유관 부서에 공유해요.",
  ],
  ["결과 회고와 지속 개선", "업무 인계"],
  [
    "출시 이후 지표를 확인하고 다음 개선안으로 연결하며 스스로 판단 기준을 쌓아요.",
    "처리한 고객 요청과 남은 조치를 정리해 다음 담당자에게 넘겨요.",
  ],
  ["프로덕트 디자인팀", "공항 여객서비스"],
  ["프로덕트 디자이너", "여객서비스 담당자"],
  ["플랫폼 개발팀", "운영센터(OCC)"],
  ["백엔드 엔지니어", "운항관리 담당자"],
  ["비즈니스 분석팀", "화물사업"],
  ["데이터 분석가", "화물사업 운영 담당자"],
  ["피플·운영팀", "피플팀"],
  ["제품 · 디자인 스튜디오", "여객서비스 실습 공간"],
  ["프로덕트 전략 · 팀 리드", "여객서비스 운영 · 팀 리드"],
  ["프로덕트 오퍼레이션 · 적응 지원", "여객서비스 · 적응 지원"],
  [
    "한빛테크 본사 1층 웰컴 로비 리셉션",
    "에어프레미아 본사 · 서울 강서구 공항대로 248, 4층",
  ],
  [
    "테크역 2번 출구에서 중앙 보행로를 따라 약 5분(350m) 직진합니다.",
    "본사 공개 주소는 서울 강서구 공항대로 248, 4층입니다.",
  ],
  [
    "한빛테크 빌딩 1층 메인 로비로 들어와 웰컴 리셉션 데스크로 방문해 주세요.",
    "실제 첫 출근 장소와 시간은 채용 담당자가 보낸 최신 안내를 확인해 주세요.",
  ],
  [
    "인사 담당자 정민호 매니저가 출입증 수령과 첫날 일정 안내를 함께 시작합니다.",
    "아래 시간표에서는 가상 인사 담당자와 첫날 일정을 체험할 수 있어요.",
  ],
  ["유연 코어타임(10:00~16:00)", "근무 조건은 개별 안내"],
  [
    "코어타임·휴가·복리후생과 사내 정보보안 기본 수칙을 확인해요.",
    "근무 안내와 정보보안 유의사항을 확인해요.",
  ],
  ["개발 장비 지급", "업무 장비 안내"],
  ["한빛테크 전용 텀블러", "교육 예시용 텀블러"],
  [
    "팀 협업 상황 · 디자인·개발 팀 주간 출시 일정 변경",
    "팀 협업 상황 · 출발 일정 변경과 고객 안내",
  ],
  ["디자인 검토 요청과 피드백 반영", "운영 보고서 검토와 피드백 반영"],
  [
    "디자인·개발·운영 부서가 공유 보드에서 투명하게 일정을 맞춥니다.",
    "운항·공항·객실 담당자가 변경 사항과 고객 안내 내용을 함께 확인합니다.",
  ],
  [
    "출시 이후 지표를 회고하고 다음 개선안으로 연결합니다.",
    "운항과 고객 응대 기록을 돌아보고 다음 업무에 반영합니다.",
  ],
  [
    "사용자가 망설이는 지점을 데이터와 인터뷰로 확인해 우선순위를 정합니다.",
    "체크인과 탑승 과정에서 고객이 필요로 하는 정보를 먼저 확인합니다.",
  ],
  [
    "소속 팀과 함께 매주 짧은 실행과 리뷰로 고객 문제를 해결합니다.",
    "항공편 변경과 고객 문의는 확인한 사실을 공유하고 다음 담당자에게 인계합니다.",
  ],
  ["함께 성장하는 한빛테크의 3가지 기준", "항공 업무에서 연습할 세 가지 기준"],
  [
    "우리가 매일 의사결정을 내리고 동료와 협업할 때 기준으로 삼는 핵심가치입니다.",
    "항공 업무를 연습하기 위해 마련한 교육용 판단 기준이에요.",
  ],
  ["출시 일정 변경", "항공편 일정 변경"],
  ["출시·회의 일정 변경", "항공편·회의 일정 변경"],
  ["프로덕트 디자인·협업 스튜디오", "여객서비스 실습 공간"],
  ["한빛홀 가상 대강의장", "가상 대강의장"],
  ["한빛테크와", "에어프레미아와"],
  ["한빛테크가", "에어프레미아가"],
  ["한빛테크", "에어프레미아"],
  ["가상 대강의장 · 한빛홀", "가상 대강의장"],
  ["한빛홀 대강의장", "가상 대강의장"],
  ["한빛홀 ", "가상 교육장 "],
  ["한빛홀", "가상 교육장"],
];

function updateCopy(text: string): string {
  return legacyCopy.reduce(
    (value, [before, after]) => value.replaceAll(before, after),
    text,
  );
}

function updateExamples<T>(value: T): T {
  return JSON.parse(
    JSON.stringify(value, (_key, item: unknown) =>
      typeof item === "string" ? updateCopy(item) : item,
    ),
  ) as T;
}

export function migrateLegacyCompany(state: DemoState): DemoState {
  if (state.companyName !== "한빛테크") return state;

  const config = updateExamples(state.preboardingConfig);
  const legacyOrganization = config.departments.some(
    (department) => department.name === "제품·디자인본부",
  );
  return {
    ...state,
    companyName: "에어프레미아",
    preboardingConfig: {
      ...config,
      welcomeKitDescription: config.welcomeKitDescription === "교육 예시용 텀블러, 하드커버 노트, 팀의 환영 편지를 담은 웰컴 키트를 준비했어요. 원하는 수령 방식을 선택해 주세요."
        ? INITIAL_PREBOARDING_CONFIG.welcomeKitDescription : config.welcomeKitDescription,
      departments: legacyOrganization
        ? structuredClone(INITIAL_PREBOARDING_CONFIG.departments)
        : config.departments,
    },
    sources: updateExamples(state.sources),
    contents: updateExamples(state.contents),
    ojtCatalog: updateExamples(state.ojtCatalog),
    draftJourney: updateExamples(state.draftJourney),
    publishedJourneys: updateExamples(state.publishedJourneys),
    programs: updateExamples(state.programs),
    virtualSpaces: updateExamples(state.virtualSpaces),
    cohorts: updateExamples(state.cohorts),
    hires: state.hires.map((hire) => ({
      ...hire,
      department: updateCopy(hire.department),
      roleTitle: updateCopy(hire.roleTitle),
      offerSummary: updateCopy(hire.offerSummary),
      hrContactName: updateCopy(hire.hrContactName),
      assignedActivities: updateExamples(hire.assignedActivities),
    })),
    auditLogs: state.auditLogs.map((entry) => ({
      ...entry,
      detail: updateCopy(entry.detail),
    })),
  };
}
