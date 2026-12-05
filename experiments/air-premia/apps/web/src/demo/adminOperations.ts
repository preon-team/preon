import type { DemoAdminOperations, DemoAdminMember, DemoState, OnboardingCohort, SyntheticHire } from "./contracts";

export const adminRoles = ["관리자", "HR", "서류 검수자", "교육 담당자", "현업 팀장"] as const;
export const hireStatusLabel = { scheduled: "입사 예정", postponed: "입사 연기", cancelled: "입사 취소" } as const;
export const defaultAdminProfile = {
  name: "정민호 매니저 (피플팀)", contact: "", defaultCohort: "", defaultSite: "", digestTime: "",
  documents: true, attendance: true, pinnedFilters: "",
};
export function adminMembers(state: DemoState): DemoAdminMember[] {
  return state.adminOperations?.members ?? [
    { id: "demo-admin", name: "정민호 매니저 (피플팀)", email: "", role: "관리자", scope: "", backup: "", status: "active" },
  ];
}
export function adminSite(state: DemoState): NonNullable<DemoAdminOperations["site"]> {
  return state.adminOperations?.site ?? {
    displayName: state.companyName, logoPath: "", contact: "", defaultProgram: "",
    noticeTemplate: "첫 출근 안내가 변경됐어요. 변경된 시각과 장소를 확인해 주세요.",
    worksites: [
      { id: "hq", name: "본사", location: "", time: "", contact: "" },
      { id: "airport", name: "공항", location: "", time: "", contact: "" },
    ],
  };
}
export function hireArrival(state: DemoState, hire: SyntheticHire, config = state.preboardingConfig) {
  const company = adminSite(state);
  const operations = state.adminOperations?.hires?.[hire.id];
  const siteId = operations?.siteId;
  const override = operations?.arrivalOverride;
  const place = company.worksites.find((item) => siteId && item.id === siteId);
  return {
    siteName: place?.name ?? "공통 안내",
    location: override?.location || place?.location || config.firstDayLocationsByDepartment?.find((item) => item.department === hire.department)?.location || config.firstDayLocation,
    time: override?.time || place?.time || config.firstDayTime,
    contact: override?.contact || place?.contact || company.contact || hire.hrContactName,
  };
}
export function adminToday() {
  return new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
}
export function adminAssignmentJourney(state: DemoState, cohort: OnboardingCohort | undefined | null) {
  const program = cohort?.programId || adminSite(state).defaultProgram;
  return state.publishedJourneys.filter((item) => item.published && (!program || item.programId === program) &&
    (!cohort?.targetJourneyVersion || item.version === cohort.targetJourneyVersion))
    .sort((a, b) => b.version - a.version)[0];
}
export function updateAdminOperations(state: DemoState, patch: Partial<DemoAdminOperations>, action: string, detail: string,
  context?: Omit<NonNullable<DemoState["auditLogs"][number]["adminContext"]>, "occurredAt">) {
  return { ok: true,
    next: { ...state, adminOperations: { ...state.adminOperations, ...patch },
      auditLogs: [{ id: crypto.randomUUID(), timestamp: new Date().toLocaleString("sv-SE", { timeZone: "Asia/Seoul" }),
        actorRole: "CA" as const, actorName: state.adminOperations?.profile?.name || defaultAdminProfile.name, action, detail,
        ...(context ? { adminContext: { ...context, occurredAt: new Date().toISOString() } } : {}) },
        ...state.auditLogs].slice(0, 250) },
    message: action + "을 저장했어요.",
  };
}
