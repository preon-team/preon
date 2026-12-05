/**
 * Structured Air Premia Preboarding Content Localization v1.0
 *
 * Separates verified public facts from PreOn onboarding scenarios with explicit
 * source classification metadata (for internal governance & review docs).
 */

export type ContentSourceStatus =
  | "OFFICIAL"
  | "PUBLIC_JOB_POST"
  | "PUBLIC_CASE"
  | "PARAPHRASED"
  | "SCENARIO"
  | "UNVERIFIED";

export interface ContentSourceMeta {
  status: ContentSourceStatus;
  sources: readonly string[];
  verifiedDate: string;
}

export const AIR_PREMIA_BRAND = {
  companyLegalName: "에어프레미아 주식회사",
  companyEnglishName: "Air Premia Inc.",
  sloganEn: "Essentials Meet Premium",
  sloganKo: "꼭 필요한 것만 담은 프리미엄, 에어프레미아",
  careerHomeUrl: "https://airpremia.career.greetinghr.com/ko/home",
  companyHomeUrl: "https://company.airpremia.com/",
  meta: {
    status: "OFFICIAL",
    sources: ["https://company.airpremia.com/"],
    verifiedDate: "2026-12-05",
  } satisfies ContentSourceMeta,
} as const;

export const AIR_PREMIA_CULTURE_VIDEO = {
  title: "현직자들이 직접 알려드리는 에어프레미아 문화",
  channel: "에어프레미아 | Air Premia",
  publishedAt: "2024년 7월 2일",
  videoId: "FKQSLafwY8E",
  watchUrl: "https://www.youtube.com/watch?v=FKQSLafwY8E",
  embedUrl:
    "https://www.youtube-nocookie.com/embed/FKQSLafwY8E?autoplay=1&rel=0&playsinline=1",
  description:
    "에어프레미아 구성원들이 직접 소개하는 우리의 문화와 함께 일하는 방식을 만나보세요.",
  meta: {
    status: "OFFICIAL",
    sources: ["https://www.youtube.com/watch?v=FKQSLafwY8E"],
    verifiedDate: "2026-12-05",
  } satisfies ContentSourceMeta,
} as const;

export const AIR_PREMIA_JOB_PROFILES = {
  hrOperations: {
    department: "인사팀",
    jobTitle: "HR Operations 담당자",
    intro:
      "에어프레미아의 구성원이 원활하게 업무에 집중하고 성장할 수 있도록 인사 운영과 구성원 경험을 지원하는 역할입니다. 인사 데이터의 정확성을 높이고, 입사부터 퇴사까지의 구성원 경험을 개선하며, 다양한 HR 프로젝트를 통해 조직의 성장과 업무 효율화에 기여합니다.",
    dutyGroups: [
      {
        title: "HR 데이터 및 시스템 운영",
        items: [
          "인사정보 입력, 검증 및 최신 상태 관리",
          "인사 데이터 분석 및 보고자료 작성",
          "HR 대시보드 관리",
        ],
      },
      {
        title: "구성원 라이프사이클 관리",
        items: [
          "신규 입사자 및 퇴사자 관련 프로세스 운영",
          "구성원 경험 개선",
          "평가, 교육, 조직문화 제도의 운영 지원",
        ],
      },
      {
        title: "HR 프로젝트",
        items: [
          "전사 인사 프로젝트의 기획 및 실행 지원",
          "반복 업무의 자동화 기회 탐색",
          "인사 운영 프로세스의 효율성 개선",
        ],
      },
    ],
    meta: {
      status: "PARAPHRASED",
      sources: [
        "https://linkareer.com/activity/334874",
        "https://www.saramin.co.kr/zf_user/jobs/view?rec_idx=54447052",
      ],
      verifiedDate: "2026-12-05",
    } satisfies ContentSourceMeta,
  },
} as const;

export const AIR_PREMIA_BENEFITS = {
  items: [
    {
      title: "임직원 우대 항공권",
      description: "항공사 구성원을 위한 항공권 혜택",
    },
    {
      title: "시차출퇴근제",
      description: "업무 환경에 맞춘 유연한 출퇴근 제도",
    },
    {
      title: "다양한 휴가 제도",
      description: "연차, 반차, 반반차 등 휴가 제도",
    },
    {
      title: "식사 지원",
      description: "구성원의 근무 생활을 위한 식사 지원",
    },
    {
      title: "경조사 지원",
      description: "구성원의 주요 경조사에 대한 지원",
    },
    {
      title: "건강관리실",
      description: "구성원의 건강관리를 위한 지원 환경",
    },
  ],
  footnote:
    "세부 이용 기준과 적용 대상은 입사 후 사내 복리후생 안내를 통해 확인하실 수 있습니다.",
  meta: {
    status: "PUBLIC_JOB_POST",
    sources: [
      "https://zighang.com/recruitment/c2f7fc96-e4c3-4653-9ac8-7611544d7625",
      "https://m.saramin.co.kr/job-search/view?rec_idx=55175263",
    ],
    verifiedDate: "2026-12-05",
  } satisfies ContentSourceMeta,
} as const;

export const AIR_PREMIA_COMPANY_FACTS = {
  headingTitle: "꼭 필요한 것만 담은 프리미엄",
  facts: [
    { label: "회사명", value: "에어프레미아 주식회사 (Air Premia Inc.)" },
    { label: "설립일", value: "2017년 7월 27일" },
    { label: "대표이사", value: "유명섭" },
    { label: "본사", value: "서울특별시 강서구 공항대로 248, 4층" },
    { label: "사업 모델", value: "Hybrid Service Carrier (HSC)" },
    { label: "주요 사업", value: "국제선 여객 운송, 항공화물 운송" },
    { label: "주요 기종", value: "Boeing 787-9 Dreamliner" },
    { label: "주요 허브", value: "인천국제공항" },
  ],
  meta: {
    status: "OFFICIAL",
    sources: [
      "https://company.airpremia.com/",
      "https://company.airpremia.com/117/?bmode=view&idx=173049032",
      "https://company.airpremia.com/117/?bmode=view&idx=170660391",
    ],
    verifiedDate: "2026-12-05",
  } satisfies ContentSourceMeta,
} as const;

export const AIR_PREMIA_HSC_MODEL = {
  title: "Hybrid Service Carrier",
  summary:
    "HSC는 대형 항공사와 저비용 항공사의 장점을 결합해 고객에게 합리적인 가격으로 필요한 프리미엄 서비스를 제공하는 항공사 모델입니다. 에어프레미아는 특히 중장거리 노선에서 고객이 체감할 수 있는 좌석의 편안함, 서비스의 품질, 효율적인 운영을 중요하게 생각합니다.",
  pillars: [
    {
      title: "본질적인 프리미엄",
      description: "고객에게 실질적인 가치가 있는 서비스에 집중",
    },
    {
      title: "합리적인 가격",
      description: "효율적인 운영과 가격 경쟁력의 균형 추구",
    },
    {
      title: "중장거리 경쟁력",
      description: "장거리 이동에 필요한 고객 경험 개선",
    },
    {
      title: "고객 중심 혁신",
      description: "고객 경험을 바탕으로 서비스와 업무 방식 발전",
    },
  ],
  meta: {
    status: "OFFICIAL",
    sources: ["https://company.airpremia.com/117/?bmode=view&idx=173049032"],
    verifiedDate: "2026-12-05",
  } satisfies ContentSourceMeta,
} as const;

export const AIR_PREMIA_PERFORMANCE_2025 = {
  basisLabel: "2025년 기준",
  announcedAt: "2026년 1월 21일 공식 발표",
  summary:
    "2025년 에어프레미아는 창사 이후 처음으로 연간 수송 여객 100만 명을 돌파했습니다. 여객과 화물 사업을 함께 발전시키며 중장거리 항공 네트워크의 경쟁력을 확대해 나가고 있습니다.",
  metrics: [
    { label: "연간 수송 여객", value: "약 109만 명", detail: "1,088,964명" },
    { label: "연간 운항편수", value: "4,118편", detail: "국제선 운항 기준" },
    { label: "순화물 수송량", value: "3만 4,546톤", detail: "34,546톤" },
    { label: "평균 탑승률", value: "약 80%", detail: "연간 평균" },
    { label: "2025년 말 기단", value: "9대", detail: "Boeing 787-9" },
  ],
  meta: {
    status: "OFFICIAL",
    sources: [
      "https://company.airpremia.com/117/?bmode=view&idx=169594801",
      "https://company.airpremia.com/117/?bmode=view&idx=170660391",
    ],
    verifiedDate: "2026-12-05",
  } satisfies ContentSourceMeta,
} as const;

export interface WorkCodeItem {
  number: string;
  title: string;
  description: string;
}

export interface CoreValueGroup {
  id: "authenticity" | "excellence" | "collaboration";
  order: string;
  title: string;
  description: string;
  workCodes: readonly WorkCodeItem[];
}

export const AIR_PREMIA_CORE_VALUES_AND_WORK_CODE = {
  note: "공개 자료를 바탕으로 정리한 3대 핵심가치와 15가지 Work Code 요약입니다. 최신 공식 원문은 채용 홈페이지에서 확인할 수 있습니다.",
  groups: [
    {
      id: "authenticity",
      order: "01",
      title: "업을 향한 진정성",
      description:
        "자신의 분야에서 전문성을 높이고 책임감 있게 일하며, 고객에게 더 나은 가치를 제공하기 위해 노력합니다.",
      workCodes: [
        {
          number: "01",
          title: "최고의 전문 역량",
          description:
            "지속적인 학습과 경험을 통해 자신의 분야에서 전문성을 높입니다.",
        },
        {
          number: "02",
          title: "고객 가치에 몰입",
          description:
            "고객이 필요로 하는 차별적인 가치를 찾아 실현합니다.",
        },
        {
          number: "03",
          title: "시작부터 결과까지 책임",
          description: "담당한 업무의 과정과 최종 결과를 책임집니다.",
        },
        {
          number: "04",
          title: "담대한 목표 설정",
          description:
            "단순한 경쟁사 비교를 넘어 높은 목표에 도전합니다.",
        },
      ],
    },
    {
      id: "excellence",
      order: "02",
      title: "용기 있는 탁월함",
      description:
        "중요한 문제에 집중하고 주도적으로 실행하며, 성공과 실패에서 배워 더 좋은 결과를 만들어갑니다.",
      workCodes: [
        {
          number: "05",
          title: "본질에 집중하기",
          description:
            "고객의 관점에서 가장 중요한 문제를 찾아 해결합니다.",
        },
        {
          number: "06",
          title: "임팩트 중심의 우선순위",
          description:
            "고객과 회사에 가장 큰 성과를 가져오는 업무를 우선합니다.",
        },
        {
          number: "07",
          title: "주도적으로 실행하기",
          description:
            "실행할 수 있는 시점부터 과감하게 시작하고 개선합니다.",
        },
        {
          number: "08",
          title: "성과를 정리하는 마무리",
          description:
            "결과를 기록하고 업무 과정을 돌아보며 다음 업무에 활용합니다.",
        },
        {
          number: "09",
          title: "실패에서 배우기",
          description:
            "새로운 시도의 실패를 성장과 학습의 기회로 활용합니다.",
        },
      ],
    },
    {
      id: "collaboration",
      order: "03",
      title: "모두의 목표를 위한 협업",
      description:
        "동료의 전문성을 존중하고 신뢰를 바탕으로 소통하며, 개별 부서보다 회사 전체의 목표를 생각합니다.",
      workCodes: [
        {
          number: "10",
          title: "회사 전체의 관점",
          description:
            "개별 조직보다 회사 전체에 더 나은 방향을 생각합니다.",
        },
        {
          number: "11",
          title: "투명하고 솔직한 소통",
          description:
            "함께 일하는 동료에게 진행 상황과 업무 맥락을 공유합니다.",
        },
        {
          number: "12",
          title: "주도적인 문제 발견과 제기",
          description:
            "업무 중 발견한 문제를 역할에 관계없이 적극적으로 제기합니다.",
        },
        {
          number: "13",
          title: "데이터와 근거로 판단",
          description:
            "직관에만 의존하지 않고 객관적인 근거를 바탕으로 의견을 제시합니다.",
        },
        {
          number: "14",
          title: "수평적 존중",
          description:
            "직책에 관계없이 서로의 의견과 전문성을 존중합니다.",
        },
        {
          number: "15",
          title: "결정 이후 함께 실행",
          description:
            "충분히 논의하고 결정한 방향에 대해서는 함께 협력합니다.",
        },
      ],
    },
  ] satisfies readonly CoreValueGroup[],
  meta: {
    status: "PARAPHRASED",
    sources: [
      "https://airpremia.career.greetinghr.com/ko/home",
      "https://ghrforum.hankyung.com/ghrforum_data/debate/2024/2024_8511729620538.pdf",
      "https://www.saramin.co.kr/zf_user/jobs/view?rec_idx=54426287",
    ],
    verifiedDate: "2026-12-05",
  } satisfies ContentSourceMeta,
} as const;

export const AIR_PREMIA_AFFILIATE_LABS = {
  name: "Air Premia Labs",
  badge: "별도 관계사",
  description:
    "에어프레미아의 디지털 기술 혁신을 담당하는 관계사로, 항공권 예약 웹·앱 등 항공 관련 IT 서비스를 개발합니다. 본사 IT 운영 기능과는 별도 법인으로 운영됩니다.",
  url: "https://labsblog.airpremia.com/labs/",
  meta: {
    status: "OFFICIAL",
    sources: ["https://labsblog.airpremia.com/labs/"],
    verifiedDate: "2026-12-05",
  } satisfies ContentSourceMeta,
} as const;

export const AIR_PREMIA_ORG_COLLABORATION: Record<string, string> = {
  인사팀: "입사 절차, 인사 데이터, 구성원 경험 및 교육·조직문화 운영을 함께 논의할 때",
  노무팀: "근태·노무 기준, 복리후생 및 사무환경 관련 사항을 확인할 때",
  "Payroll (업무 기능)": "급여 지급, 사회보험, 입퇴사 급여 인계 일정을 맞출 때",
  경영혁신실: "전사 경영관리 시스템이나 업무 환경 개선 과제를 협업할 때",
  정보보안실: "인사정보 취급 기준, 보안교육, 시스템 보안 문의를 확인할 때",
  여객판매팀: "여객 영업 조직의 교육·채용·구성원 지원 요청을 조율할 때",
  "RM 파트": "노선·운임 분석 조직의 인력 운영 및 협업 요청을 확인할 때",
  "퍼포먼스 마케팅": "온라인 마케팅 직무의 온보딩 및 협업 일정을 맞출 때",
  Sales: "여행사·대리점 영업 조직의 행정 지원이나 교육 일정을 조율할 때",
  BX팀: "브랜드 가이드, 사내 커뮤니케이션·조직문화 콘텐츠를 함께 준비할 때",
  "CX 기능": "고객 경험 개선 프로젝트와 구성원 교육 내용을 연계할 때",
  "운영센터(OCC)": "현장 운항 운영 조직과의 교대 근무·교육 일정을 조율할 때",
  "운항승무원 (직군)": "운항승무 직군의 입사 행정 및 교육 안내를 지원할 때",
  "객실승무원 (직군)": "객실승무 직군의 입사·교육·구성원 경험 프로그램을 협업할 때",
  "공항 여객운송": "공항 현장 근무 구성원의 입사 지원 및 인사 문의를 처리할 때",
  정비본부: "정비본부 구성원의 인사 운영 및 자격·교육 일정을 지원할 때",
  정비기획: "정비 인력 계획 및 교육 일정 협업을 진행할 때",
  정비기술: "정비기술 직무 구성원의 온보딩·행정 문의를 지원할 때",
  정비품질: "정비품질 관련 교육·인사 기록 관리 사항을 확인할 때",
  정비통제: "정비 운영 조직의 근무·인사 행정 사항을 확인할 때",
  운항정비: "현장 운항정비 구성원의 인사·복지 문의를 지원할 때",
  정비자재: "정비자재 담당 구성원의 온보딩 및 행정 지원을 조율할 때",
  화물사업팀: "화물사업 전략·운영 조직의 인사 및 교육 협업을 진행할 때",
  화물영업팀: "화물영업 조직의 입사 행정 및 구성원 지원을 조율할 때",
  화물운송팀: "화물운송 현장 조직의 인사·근태 관련 문의를 확인할 때",
  "IT 기획": "인사 시스템 개선 및 사내 디지털 협업 도구를 기획할 때",
  "IT 운영": "신규 입사자 계정, 업무 시스템 및 기술 지원을 요청할 때",
  항공시스템: "항공 업무 시스템 접근 및 연계 운영 사항을 확인할 때",
};

export const AIR_PREMIA_HR_TEAM_PROFILE = {
  title: "함께 일하게 될 인사팀을 소개합니다.",
  summary:
    "인사팀은 에어프레미아의 구성원이 각자의 전문성을 발휘하며 성장할 수 있는 업무 환경을 만들어가는 조직입니다. 채용 이후 구성원의 입사와 적응을 지원하고, 인사 데이터와 제도를 운영하며, 교육과 조직문화 및 HR 프로세스의 개선을 함께 고민합니다. HR Operations 담당자는 이러한 인사 운영의 기반을 관리하고 구성원 경험을 개선하는 역할을 수행합니다.",
  workAreas: [
    "인사 데이터 운영",
    "온보딩 및 오프보딩",
    "구성원 경험 개선",
    "평가 및 교육 제도 지원",
    "HR 프로젝트",
    "인사 업무 자동화 및 효율화",
  ],
  collaborators: [
    {
      target: "인사팀 리더",
      role: "팀 업무 방향과 우선순위 안내",
      when: "역할과 업무 목표",
    },
    {
      target: "HR Operations 선임",
      role: "업무 절차와 인사 데이터 관리 지원",
      when: "첫 업무 및 실무 적응",
    },
    {
      target: "급여 담당자",
      role: "급여와 사회보험 관련 업무",
      when: "급여정보 및 입퇴사 인계",
    },
    {
      target: "노무팀·총무",
      role: "사무환경 및 복리후생 지원",
      when: "장비, 사무공간, 복지",
    },
    {
      target: "IT 담당자",
      role: "업무 시스템 및 기술 지원",
      when: "계정과 시스템 이용",
    },
    {
      target: "정보보안실",
      role: "정보보호 및 보안 관련 지원",
      when: "정보 취급과 보안 문의",
    },
    {
      target: "현업 조직",
      role: "부서별 구성원 경험 및 교육 협업",
      when: "팀별 교육과 업무 적응",
    },
  ],
  meta: {
    status: "SCENARIO",
    sources: ["https://linkareer.com/activity/334874"],
    verifiedDate: "2026-12-05",
  } satisfies ContentSourceMeta,
} as const;

export const AIR_PREMIA_WORK_TOOLS = {
  title: "에어프레미아의 업무 환경",
  intro:
    "다양한 분야의 구성원이 원활하게 협업하고 필요한 업무 정보를 공유할 수 있도록 디지털 업무 환경을 활용합니다. 입사 후 업무에 필요한 시스템과 접근 권한은 소속팀 및 담당자의 안내에 따라 확인해 주세요.",
  tools: [
    {
      name: "Slack",
      description: "팀 간 소통, 프로젝트 협업, 업무 이력 공유",
      scope: "협업 · 커뮤니케이션",
    },
    {
      name: "Notion",
      description: "업무 문서, 프로젝트 진행 상황 및 협업 기록",
      scope: "문서 · 위키",
    },
    {
      name: "Google Workspace",
      description: "이메일, 일정 관리 및 문서 협업",
      scope: "메일 · 일정",
    },
    {
      name: "e-HR",
      description: "인사정보와 임직원 셀프서비스",
      scope: "인사 시스템",
    },
    {
      name: "SAP ERP",
      description: "전사 자원 및 업무 데이터 관리",
      scope: "전사 자원관리",
    },
    {
      name: "그룹웨어",
      description: "사내 업무 승인과 전자결재",
      scope: "전자결재",
    },
    {
      name: "Jira Service Management",
      description: "IT 지원 요청 및 처리 관리 (요청·운영 부서 기준)",
      scope: "IT 지원",
    },
    {
      name: "Workato",
      description: "업무 시스템 간 프로세스 자동화 (담당 직무 기준)",
      scope: "자동화",
    },
    {
      name: "CLAP",
      description: "목표 및 성과관리 지원 (적용 범위 별도 안내)",
      scope: "성과관리",
    },
    {
      name: "Greeting",
      description: "HR 및 채용 담당자가 사용하는 채용·지원자 관리 도구",
      scope: "HR · 채용 전용",
    },
  ],
  footnote:
    "시스템별 계정과 접근 권한은 직무 및 소속팀 안내에 따라 개별 확인합니다.",
  meta: {
    status: "PUBLIC_CASE",
    sources: [
      "https://slack.com/intl/ko-kr/customer-stories/airpremia-story",
      "https://www.notion.com/ko/customers/air-premia",
      "https://itcencloit.com/user/bbs/BD_selectBbs.do?q_bbsDocNo=20240422174616013&q_bbsSn=1010",
      "https://zdnet.co.kr/view/?no=20240514144859",
      "https://welcome.clap.company/pr-list/240227-air-premia-clap",
      "https://airpremia.career.greetinghr.com/ko/home",
    ],
    verifiedDate: "2026-12-05",
  } satisfies ContentSourceMeta,
} as const;

export const AIR_PREMIA_HQ_ARRIVAL = {
  placeName: "에어프레미아 본사",
  address: "서울특별시 강서구 공항대로 248, 4층",
  buildingName: "대방빌딩",
  transitGuide: "서울 지하철 5호선 발산역 인근",
  naverMapUrl: "https://map.naver.com/p/search/%EC%84%9C%EC%9A%B8%20%EA%B0%95%EC%84%9C%EA%B5%AC%20%EA%B3%B5%ED%95%AD%EB%8C%80%EB%A1%9C%20248",
  prepItems: [
    {
      title: "입사 안내 및 일정 확인",
      tag: "사전 확인",
      description: "인사 담당자에게 전달받은 첫 출근 일정과 안내 사항을 미리 확인합니다.",
    },
    {
      title: "필요한 준비서류 확인",
      tag: "서류 점검",
      description: "온라인 제출 항목과 첫 출근 때 확인이 필요한 서류를 점검합니다.",
    },
    {
      title: "본사 위치 및 이동 경로 확인",
      tag: "이동 안내",
      description: "서울특별시 강서구 공항대로 248(대방빌딩 4층, 발산역 인근) 이동 경로를 확인합니다.",
    },
    {
      title: "담당자 안내에 따른 준비물 확인",
      tag: "개별 안내",
      description: "복장이나 지참 물품 등은 담당자의 최신 입사 안내를 기준으로 준비합니다.",
    },
    {
      title: "첫날 소속팀과 확인할 질문 정리",
      tag: "적응 준비",
      description: "초기 업무 목표와 협업 방식에 대해 팀 리더와 나누고 싶은 질문을 정리해 둡니다.",
    },
  ],
  initialExpectations: {
    title: "초기 역할 및 기대치 확인",
    intro:
      "입사 후에는 소속팀의 업무 목표와 자신의 역할을 이해하고, 팀 리더와 함께 초기 업무 및 학습 방향을 확인하게 됩니다. 다음 내용을 함께 이야기해 보세요.",
    topics: [
      "소속팀의 주요 목표",
      "나에게 기대하는 역할",
      "우선적으로 학습해야 할 업무",
      "첫 업무를 수행할 때 필요한 지원",
      "피드백을 받고 성장하는 방법",
    ],
  },
  meta: {
    status: "OFFICIAL",
    sources: [
      "https://company.airpremia.com/",
      "https://www.saramin.co.kr/zf_user/jobs/view?rec_idx=53622402",
    ],
    verifiedDate: "2026-12-05",
  } satisfies ContentSourceMeta,
} as const;

export const AIR_PREMIA_PRIVACY_NOTICE =
  "개인정보가 포함된 실제 서류는 제출하지 말아 주세요.";

export const AIR_PREMIA_SYNTHETIC_DOC_PRESETS: Record<
  string,
  readonly { id: string; label: string; fileName: string; detail: string }[]
> = {
  "doc-jimin-security": [
    {
      id: "sec-std",
      label: "정보보안 확인서 (표준 서식)",
      fileName: "정보보안관련확인서_표준서식.pdf",
      detail: "개인정보가 포함되지 않은 확인서 서식",
    },
    {
      id: "sec-rev",
      label: "정보보안 확인서 (보완본)",
      fileName: "정보보안관련확인서_보완본.pdf",
      detail: "서명란과 확인 일자가 반영된 보완 서식",
    },
  ],
  "doc-jimin-bank": [
    {
      id: "bank-std",
      label: "급여계좌 확인서 (표준 서식)",
      fileName: "급여계좌확인서_표준서식.pdf",
      detail: "실제 계좌번호가 포함되지 않은 확인 서식",
    },
    {
      id: "bank-rev",
      label: "급여계좌 확인서 (보완본)",
      fileName: "급여계좌확인서_보완본.pdf",
      detail: "예금주 표기가 보완된 확인 서식",
    },
  ],
  "doc-jimin-career": [
    {
      id: "career-std",
      label: "경력증명서 (표준 서식)",
      fileName: "경력증명서_표준서식.pdf",
      detail: "경력 확인 절차용 표준 문서",
    },
  ],
  "doc-jimin-education": [
    {
      id: "edu-std",
      label: "졸업증명서 (표준 서식)",
      fileName: "졸업증명서_표준서식.pdf",
      detail: "학력 확인 절차용 표준 문서",
    },
  ],
  "doc-jimin-cert": [
    {
      id: "cert-std",
      label: "자격 증빙 자료 (표준 서식)",
      fileName: "자격증빙자료_표준서식.pdf",
      detail: "직무 자격 확인용 표준 문서",
    },
  ],
};

export const AIR_PREMIA_GUIDE_COPY = {
  welcome: (name: string) =>
    `안녕하세요, ${name}님. 새로운 프레미안이 되신 것을 축하합니다. 입사 준비부터 첫 여정까지 함께 안내해 드릴게요.`,
  offer:
    "소속팀과 담당 업무, 입사 조건을 확인해 주세요. 궁금한 내용은 담당자의 안내를 통해 확인할 수 있습니다.",
  company:
    "에어프레미아가 추구하는 가치와 함께 일하게 될 조직을 만나보세요.",
  documents:
    "아직 처리해야 하는 서류가 있는지 확인해 주세요. 보완 요청을 받은 항목은 안내 내용을 확인한 후 다시 제출할 수 있습니다.",
  firstDay:
    "첫 출근 장소와 일정을 미리 확인해 주세요. 소속팀과 처음 만나게 될 준비를 함께해 볼까요?",
  gift: "새로운 시작을 기념하는 웰컴 키트를 확인해 보세요.",
  handoff:
    "이제 에어프레미아에서의 온보딩 여정을 시작합니다. 남은 입사 준비사항은 언제든 다시 확인할 수 있어요.",
} as const;
