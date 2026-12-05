import type {
  ActivityType,
  AuditoriumCourseConfig,
  CompletionPolicy,
  ContentKind,
  ContentStatus,
  DeliveryMode,
  DemoState,
  HireDocument,
  JourneyActivity,
  OnboardingCohort,
  ProgramStage,
  ReviewStatus,
  ScanState,
  StageId,
  SyntheticHire,
  VirtualSpaceOverride,
  ZoneId,
} from "./contracts";

export const AUDITORIUM_SEAT_CAPACITY = 96;

export function stageLabel(stageId: StageId): string {
  switch (stageId) {
    case "day1":
      return "Day 1 · 첫날 안내";
    case "week1":
      return "Week 1 · 핵심 협업·실무";
    case "month1":
      return "Month 1 · 인계·심화";
  }
}

export function zoneLabel(zoneId: ZoneId): string {
  switch (zoneId) {
    case "lobby":
      return "웰컴 로비 · 리셉션";
    case "team-library":
      return "소속팀 업무 공간";
    case "ops-board":
      return "프로젝트룸 · 요청 보드";
    case "handoff-lounge":
      return "교육 라운지 · 회의실";
    case "auditorium":
      return "가상 대강의장";
  }
}

export function contentKindLabel(kind: ContentKind): string {
  switch (kind) {
    case "A":
      return "A유형 · 핵심 이해";
    case "B":
      return "B유형 · 판단 퀴즈";
    case "C":
      return "C유형 · 실무 OJT 시뮬레이션";
  }
}

export interface ActivityTypeMetadata {
  type: ActivityType;
  label: string;
  shortLabel: string;
  defaultMode: DeliveryMode;
  defaultPolicy: CompletionPolicy;
  defaultZoneId: ZoneId;
  defaultLocation: string;
  defaultOwner: string;
  defaultDuration: number;
  categoryTone: "online" | "offline" | "ojt";
  description: string;
}

export const ACTIVITY_TYPE_CATALOG: ReadonlyArray<ActivityTypeMetadata> = [
  {
    type: "auditorium",
    label: "가상 대강의장",
    shortLabel: "대강의장",
    defaultMode: "online",
    defaultPolicy: "auditorium_sessions",
    defaultZoneId: "auditorium",
    defaultLocation: "가상 대강의장",
    defaultOwner: "정민호 매니저 (HR)",
    defaultDuration: 60,
    categoryTone: "online",
    description: "대형 LED 스크린과 지정 좌석으로 진행하는 환영식·공통교육",
  },
  {
    type: "office_explore",
    label: "가상 오피스 탐험",
    shortLabel: "오피스 탐험",
    defaultMode: "online",
    defaultPolicy: "office_visit_pass",
    defaultZoneId: "team-library",
    defaultLocation: "가상 오피스 · 소속팀 공간",
    defaultOwner: "서유진 팀장",
    defaultDuration: 30,
    categoryTone: "online",
    description: "2.5D 가상 오피스 공간을 방문하고 팀 협업 방식을 익히는 활동",
  },
  {
    type: "online_learning",
    label: "온라인 영상·문서 교육",
    shortLabel: "온라인 교육",
    defaultMode: "online",
    defaultPolicy: "learning_pass",
    defaultZoneId: "lobby",
    defaultLocation: "온라인 학습실",
    defaultOwner: "정민호 매니저 (HR)",
    defaultDuration: 25,
    categoryTone: "online",
    description: "게시된 교육 콘텐츠를 자기주도형으로 학습하고 퀴즈를 통과",
  },
  {
    type: "offline_training",
    label: "오프라인 집합교육",
    shortLabel: "집합교육",
    defaultMode: "offline",
    defaultPolicy: "admin_attendance",
    defaultZoneId: "handoff-lounge",
    defaultLocation: "본사 4층 교육 라운지",
    defaultOwner: "정민호 매니저 (HR)",
    defaultDuration: 90,
    categoryTone: "offline",
    description: "현장 집합교육 진행 후 담당자의 출석 확인으로 이수 반영",
  },
  {
    type: "team_meeting",
    label: "팀장·사수·버디 미팅",
    shortLabel: "팀 미팅",
    defaultMode: "offline",
    defaultPolicy: "admin_attendance",
    defaultZoneId: "team-library",
    defaultLocation: "본사 3층 미팅룸",
    defaultOwner: "윤하늘 버디 · 서유진 팀장",
    defaultDuration: 45,
    categoryTone: "offline",
    description: "소속 팀장·사수·버디와 대면 미팅 후 지정 담당자 확인으로 완료",
  },
  {
    type: "ojt_mission",
    label: "실무 OJT",
    shortLabel: "실무 OJT",
    defaultMode: "online",
    defaultPolicy: "ojt_pass",
    defaultZoneId: "ops-board",
    defaultLocation: "프로젝트룸 · 요청 보드",
    defaultOwner: "박도현 사수",
    defaultDuration: 40,
    categoryTone: "ojt",
    description: "실제 업무 요청·협업·인계 시나리오를 직접 체험하는 OJT 미션",
  },
  {
    type: "project_task",
    label: "과제·프로젝트 안내",
    shortLabel: "과제·프로젝트",
    defaultMode: "hybrid",
    defaultPolicy: "admin_review",
    defaultZoneId: "handoff-lounge",
    defaultLocation: "프로젝트룸 / 공유 보드",
    defaultOwner: "박도현 사수",
    defaultDuration: 60,
    categoryTone: "ojt",
    description: "입사자 과제 제출 후 담당자의 검토 확인을 거쳐 완료",
  },
];

const ACTIVITY_TYPE_MAP = new Map(
  ACTIVITY_TYPE_CATALOG.map((item) => [item.type, item]),
);

export function getActivityTypeMeta(type: ActivityType): ActivityTypeMetadata {
  return ACTIVITY_TYPE_MAP.get(type) ?? ACTIVITY_TYPE_CATALOG[2]!;
}

export function activityTypeLabel(type: ActivityType): string {
  return getActivityTypeMeta(type).label;
}

export function deliveryModeLabel(mode: DeliveryMode): string {
  if (mode === "online") return "온라인";
  if (mode === "offline") return "오프라인";
  return "혼합";
}

export function completionPolicyLabel(policy: CompletionPolicy): string {
  switch (policy) {
    case "learning_pass":
      return "온라인 학습·퀴즈 통과";
    case "auditorium_sessions":
      return "대강의장 필수 세션·실무 판단 완료";
    case "office_visit_pass":
      return "가상 공간 방문 및 활동 완료";
    case "ojt_pass":
      return "실무 OJT 전 단계 완료";
    case "admin_attendance":
      return "담당자 오프라인 출석 확인";
    case "admin_review":
      return "과제 제출 및 담당자 검토 확인";
  }
}

export function isAdminConfirmedPolicy(policy: CompletionPolicy): boolean {
  return policy === "admin_attendance" || policy === "admin_review";
}

export function inferActivityType(act: JourneyActivity): ActivityType {
  if (act.activityType) return act.activityType;
  if (act.zoneId === "auditorium") return "auditorium";
  if (act.ojtCode || act.kind === "C") return "ojt_mission";
  if (act.zoneId === "team-library") return "office_explore";
  return "online_learning";
}

export function resolveActivityMeta(act: JourneyActivity): {
  activityType: ActivityType;
  deliveryMode: DeliveryMode;
  completionPolicy: CompletionPolicy;
  dayOffset: number;
  startTime: string;
  durationMinutes: number;
  ownerName: string;
  locationLabel: string;
  categoryTone: "online" | "offline" | "ojt";
} {
  const activityType = inferActivityType(act);
  const meta = getActivityTypeMeta(activityType);
  const defaultDay =
    act.stageId === "day1" ? 0 : act.stageId === "week1" ? 1 : 7;
  return {
    activityType,
    deliveryMode: act.deliveryMode ?? meta.defaultMode,
    completionPolicy: act.completionPolicy ?? meta.defaultPolicy,
    dayOffset: act.dayOffset ?? defaultDay,
    startTime: act.startTime ?? (act.stageId === "day1" ? "09:30" : "14:00"),
    durationMinutes: act.durationMinutes ?? meta.defaultDuration,
    ownerName: act.ownerName ?? meta.defaultOwner,
    locationLabel: act.locationLabel ?? zoneLabel(act.zoneId),
    categoryTone: meta.categoryTone,
  };
}

export function legacyStageForDayOffset(dayOffset: number): StageId {
  if (dayOffset <= 0) return "day1";
  if (dayOffset <= 6) return "week1";
  return "month1";
}

export function reviewStatusLabel(status: ReviewStatus): string {
  switch (status) {
    case "not_submitted":
      return "미제출";
    case "pending_review":
      return "검수 대기";
    case "approved":
      return "승인 완료";
    case "changes_requested":
      return "보완 요청";
    case "scan_failed":
      return "보안 검사 실패";
  }
}

export const docStatusLabel = reviewStatusLabel;

export function docStatusBadgeClass(status: ReviewStatus): string {
  switch (status) {
    case "approved":
      return "pill-success";
    case "pending_review":
      return "pill-brand";
    case "changes_requested":
      return "pill-warn";
    case "scan_failed":
      return "pill-danger";
    case "not_submitted":
      return "pill-neutral";
  }
}

export function scanStateLabel(state: ScanState): string {
  switch (state) {
    case "none":
      return "미검사";
    case "passed":
      return "검사 통과";
    case "failed":
      return "검사 실패";
  }
}

export function contentStatusLabel(status: ContentStatus): string {
  switch (status) {
    case "draft":
      return "초안 (검수 대기)";
    case "approved":
      return "승인 완료 (게시 대기)";
    case "published":
      return "게시 완료";
  }
}

export function isHireAssigned(hire: SyntheticHire): boolean {
  return (
    hire.assignedJourneyVersion !== null || hire.assignedActivities.length > 0
  );
}

export function checkpointKey(hireId: string, activityId: string): string {
  return `${hireId}::${activityId}`;
}

export function attendanceKey(
  hireId: string,
  assignedJourneyVersion: number,
  activityId: string,
): string {
  return `${hireId}::v${assignedJourneyVersion}::${activityId}`;
}

export function addDaysToIsoDate(isoDate: string, offsetDays: number): string {
  const parts = isoDate.split("-").map(Number);
  const y = parts[0] || 2026;
  const m = (parts[1] || 12) - 1;
  const d = parts[2] || 1;
  const dt = new Date(Date.UTC(y, m, d + offsetDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

const KO_WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

export function formatKoreanDate(isoDate: string): string {
  const parts = isoDate.split("-").map(Number);
  const y = parts[0] || 2026;
  const m = (parts[1] || 12) - 1;
  const d = parts[2] || 1;
  const dt = new Date(Date.UTC(y, m, d));
  const wd = KO_WEEKDAYS[dt.getUTCDay()] ?? "";
  return `${m + 1}월 ${d}일 (${wd})`;
}

export function getWeekStartMonday(isoDate: string): string {
  const parts = isoDate.split("-").map(Number);
  const y = parts[0] || 2026;
  const m = (parts[1] || 12) - 1;
  const d = parts[2] || 1;
  const dt = new Date(Date.UTC(y, m, d));
  const day = dt.getUTCDay(); // 0=Sun..6=Sat
  const diffToMon = day === 0 ? -6 : 1 - day;
  return addDaysToIsoDate(isoDate, diffToMon);
}

export function summarizeProgress(hire: SyntheticHire) {
  const required = hire.assignedActivities.filter((a) => a.required);
  const completedRequired = required.filter((a) =>
    Boolean(hire.completions[a.id]),
  ).length;
  const totalCount = hire.assignedActivities.length;
  const completedTotal = hire.assignedActivities.filter((a) =>
    Boolean(hire.completions[a.id]),
  ).length;
  const percent = required.length
    ? Math.round((completedRequired / required.length) * 100)
    : 0;
  return {
    requiredCount: required.length,
    completedRequired,
    completedRequiredCount: completedRequired,
    totalCount,
    completedTotal,
    completedTotalCount: completedTotal,
    completedAllRequired:
      required.length > 0 && completedRequired === required.length,
    percent,
  };
}

export function summarizeCohort(
  cohort: OnboardingCohort,
  allHires: SyntheticHire[],
) {
  const members = cohort.hireIds
    .map((id) => allHires.find((h) => h.id === id))
    .filter((h): h is SyntheticHire => Boolean(h));
  const total = members.length;
  const assignedMembers = members.filter(isHireAssigned);
  const assignedCount = assignedMembers.length;
  const pendingCount = total - assignedCount;
  const assignmentRate = total ? Math.round((assignedCount / total) * 100) : 0;
  const avgProgress = assignedMembers.length
    ? Math.round(
        assignedMembers.reduce(
          (sum, h) => sum + summarizeProgress(h).percent,
          0,
        ) / assignedMembers.length,
      )
    : 0;

  const deptCounts = new Map<
    string,
    { department: string; total: number; assigned: number; pending: number }
  >();
  for (const h of members) {
    const entry = deptCounts.get(h.department) ?? {
      department: h.department,
      total: 0,
      assigned: 0,
      pending: 0,
    };
    entry.total += 1;
    if (isHireAssigned(h)) entry.assigned += 1;
    else entry.pending += 1;
    deptCounts.set(h.department, entry);
  }

  const versionBreakdown = new Map<number, number>();
  for (const h of assignedMembers) {
    if (h.assignedJourneyVersion !== null) {
      versionBreakdown.set(
        h.assignedJourneyVersion,
        (versionBreakdown.get(h.assignedJourneyVersion) ?? 0) + 1,
      );
    }
  }

  return {
    members,
    total,
    assignedCount,
    pendingCount,
    assignmentRate,
    avgProgress,
    departments: [...deptCounts.values()],
    versionBreakdown: [...versionBreakdown.entries()].sort(
      (a, b) => b[0] - a[0],
    ),
    exceedsAuditoriumCapacity: total > AUDITORIUM_SEAT_CAPACITY,
    recommendedSessionsCount: Math.max(
      1,
      Math.ceil(total / AUDITORIUM_SEAT_CAPACITY),
    ),
  };
}

const SEAT_ROWS = ["A", "B", "C", "D", "E", "F"] as const;

export function listAll96SeatIds(): string[] {
  const ids: string[] = [];
  for (const row of SEAT_ROWS) {
    for (let col = 1; col <= 16; col += 1) {
      ids.push(`${row}-${String(col).padStart(2, "0")}`);
    }
  }
  return ids;
}

/**
 * Allocates unique synchronous auditorium seats without duplicates (up to 96 per session).
 * Returns allocated seat map plus any overflow hireIds that require a separate session.
 */
export function allocateSynchronousSeats(
  hireIds: string[],
  existing: Record<string, string> = {},
): {
  seats: Record<string, string>;
  overflowHireIds: string[];
} {
  const allSeats = listAll96SeatIds();
  const seats: Record<string, string> = { ...existing };
  const usedSeats = new Set<string>(Object.values(seats));
  const preferredMap: Record<string, string> = {
    "hire-jimin": "D-07",
    "hire-seoyeon": "D-09",
    "hire-minsu": "C-08",
    "hire-junho": "C-07",
    "hire-haeun": "D-06",
  };
  const overflowHireIds: string[] = [];

  for (const hireId of hireIds) {
    if (seats[hireId]) continue;
    const preferred = preferredMap[hireId];
    if (preferred && !usedSeats.has(preferred)) {
      seats[hireId] = preferred;
      usedSeats.add(preferred);
      continue;
    }
    const nextFree = allSeats.find((s) => !usedSeats.has(s));
    if (nextFree) {
      seats[hireId] = nextFree;
      usedSeats.add(nextFree);
    } else {
      overflowHireIds.push(hireId);
    }
  }

  return { seats, overflowHireIds };
}

export function resolveHireStages(
  hire: SyntheticHire,
  state: DemoState,
): ProgramStage[] {
  if (hire.assignedJourneyVersion !== null) {
    const jv = state.publishedJourneys.find(
      (j) => j.version === hire.assignedJourneyVersion,
    );
    if (jv?.stages && jv.stages.length > 0) {
      return jv.stages;
    }
  }
  return [
    {
      id: "stg-day1",
      title: "Day 1 · 회사 이해",
      dayOffset: 0,
      durationDays: 1,
      legacyStageId: "day1",
    },
    {
      id: "stg-week1",
      title: "Week 1 · 핵심 협업·실무",
      dayOffset: 1,
      durationDays: 5,
      legacyStageId: "week1",
    },
    {
      id: "stg-month1",
      title: "Month 1 · 인계·심화",
      dayOffset: 7,
      durationDays: 14,
      legacyStageId: "month1",
    },
  ];
}

export function resolveHireAuditoriumCourse(
  hire: SyntheticHire,
  activity: JourneyActivity | null,
  state: DemoState,
): AuditoriumCourseConfig | null {
  if (!activity) return null;
  const courseId = activity.auditoriumCourseId ?? "course-welcome";
  if (hire.assignedJourneyVersion !== null) {
    const jv = state.publishedJourneys.find(
      (j) => j.version === hire.assignedJourneyVersion,
    );
    if (jv?.auditoriumCoursesSnapshot?.[courseId]) {
      return jv.auditoriumCoursesSnapshot[courseId]!;
    }
  }
  return state.virtualSpaces.publishedCourses[courseId] ?? null;
}

export function resolvePublishedSpaceRoomOverride(
  roomId: string,
  state: DemoState,
): VirtualSpaceOverride | null {
  return state.virtualSpaces.publishedRooms[roomId] ?? null;
}

export function summarizePreboardingDocs(
  stateOrDocs: DemoState | HireDocument[],
  hireId?: string,
) {
  const docs = Array.isArray(stateOrDocs)
    ? stateOrDocs
    : stateOrDocs.documents.filter((d) => d.hireId === hireId);
  const core = docs.filter((d) => d.category === "core" && d.required);
  const coreSubmitted = core.filter(
    (d) => d.reviewStatus === "pending_review" || d.reviewStatus === "approved",
  ).length;
  const coreApproved = core.filter((d) => d.reviewStatus === "approved").length;
  const pendingReviewCount = docs.filter(
    (d) => d.reviewStatus === "pending_review",
  ).length;
  const actionRequiredCount = docs.filter(
    (d) =>
      d.reviewStatus === "scan_failed" ||
      d.reviewStatus === "changes_requested",
  ).length;
  return {
    coreTotal: core.length,
    coreSubmitted,
    submittedCoreCount: coreSubmitted,
    coreApproved,
    approvedCoreCount: coreApproved,
    pendingReviewCount,
    actionRequiredCount,
    actionNeededCount: actionRequiredCount,
    allCoreSubmitted: core.length > 0 && coreSubmitted === core.length,
    allCoreApproved: core.length > 0 && coreApproved === core.length,
  };
}

export function nextRecommendedActivity(
  hire: SyntheticHire,
): JourneyActivity | null {
  const pendingRequired = hire.assignedActivities.find(
    (a) => a.required && !hire.completions[a.id],
  );
  if (pendingRequired) return pendingRequired;
  return hire.assignedActivities.find((a) => !hire.completions[a.id]) ?? null;
}

export function currentStageLabel(hire: SyntheticHire): string {
  if (!hire.offerAccepted) return "입사 제안 확인";
  if (hire.onboardingPhase === "preboarding" && !hire.preboardingFinished) {
    return "입사 전 프리보딩";
  }
  if (!isHireAssigned(hire)) return "여정 배정 대기";
  const next = nextRecommendedActivity(hire);
  if (!next) return "온보딩 완료";
  return stageLabel(next.stageId);
}

export interface ValidProjectSubmission {
  note: string;
  updatedAt: string;
  assignedJourneyVersion: number;
  contentId: string;
}

/**
 * Returns the valid project submission for (hire, assignedJourneyVersion, activity)
 * ONLY when a matching learningCheckpoint exists with exact hireId, activityId,
 * assignedJourneyVersion, contentId, and a non-empty `project_submitted:` payload.
 */
export function getValidProjectSubmission(
  state: DemoState,
  hire: SyntheticHire,
  activity: JourneyActivity,
): ValidProjectSubmission | null {
  if (hire.assignedJourneyVersion === null) return null;
  const key = checkpointKey(hire.id, activity.id);
  const cp = state.learningCheckpoints[key];
  if (!cp) return null;
  if (
    cp.hireId !== hire.id ||
    cp.activityId !== activity.id ||
    cp.assignedJourneyVersion !== hire.assignedJourneyVersion ||
    cp.contentId !== activity.contentId
  ) {
    return null;
  }
  if (!cp.replyBox || !cp.replyBox.startsWith("project_submitted:")) {
    return null;
  }
  const note = cp.replyBox.slice("project_submitted:".length).trim();
  if (!note) return null;
  return {
    note,
    updatedAt: cp.updatedAt,
    assignedJourneyVersion: cp.assignedJourneyVersion,
    contentId: cp.contentId,
  };
}

export interface OperationalScheduleAttendee {
  hire: SyntheticHire;
  activity: JourneyActivity;
  meta: ReturnType<typeof resolveActivityMeta>;
  cohortId: string | null;
  cohortName: string | null;
  dateIso: string;
}

export interface OperationalScheduleItem {
  id: string;
  activity: JourneyActivity;
  assignedJourneyVersion: number | null;
  cohortId: string | null;
  cohortName: string | null;
  stageTitle: string;
  stageOrder: number;
  dateIso: string;
  meta: ReturnType<typeof resolveActivityMeta>;
  attendees: OperationalScheduleAttendee[];
  isDraftOnly: boolean;
}

/**
 * Collision-free operational schedule grouping key preserving assigned journey version,
 * cohort, actual scheduled date/time/duration, completion policy, delivery mode, and activity ID.
 */
export function buildOperationalScheduleKey(params: {
  assignedJourneyVersion: number;
  cohortId: string | null;
  dateIso: string;
  startTime: string;
  durationMinutes: number;
  completionPolicy: CompletionPolicy;
  deliveryMode: DeliveryMode;
  activityType: ActivityType;
  activityId: string;
}): string {
  return [
    `v${params.assignedJourneyVersion}`,
    `cohort=${params.cohortId ?? "none"}`,
    `date=${params.dateIso}`,
    `time=${params.startTime}`,
    `dur=${params.durationMinutes}`,
    `policy=${params.completionPolicy}`,
    `mode=${params.deliveryMode}`,
    `type=${params.activityType}`,
    `act=${params.activityId}`,
  ].join("|");
}

/**
 * Builds live operational schedule items strictly from each assigned hire's snapshotted
 * activities, preserving version, cohort, actual start date, time, and completion policy.
 */
export function buildOperationalScheduleItems(
  state: DemoState,
  cohortFilterId: string | null,
): OperationalScheduleItem[] {
  const selectedCohort = cohortFilterId
    ? (state.cohorts.find((c) => c.id === cohortFilterId) ?? null)
    : null;
  const scopedHires = selectedCohort
    ? state.hires.filter((h) => selectedCohort.hireIds.includes(h.id))
    : state.hires;
  const assignedHires = scopedHires.filter(isHireAssigned);
  const fallbackProgram =
    (selectedCohort
      ? state.programs.find((p) => p.id === selectedCohort.programId)
      : undefined) ??
    state.programs.find((p) => p.id === state.activeProgramId) ??
    state.programs[0];
  const grouped = new Map<string, OperationalScheduleItem>();

  for (const hire of assignedHires) {
    const version = hire.assignedJourneyVersion!;
    const hireCohort =
      state.cohorts.find((c) => c.hireIds.includes(hire.id)) ?? null;
    const jv = state.publishedJourneys.find((j) => j.version === version);
    const stages = jv?.stages ?? fallbackProgram?.stages ?? [];
    const anchorDate = hire.startDate || hireCohort?.startDate || "2026-12-07";

    for (const act of hire.assignedActivities) {
      const baseMeta = resolveActivityMeta(act);
      const operations = state.adminOperations?.hires?.[hire.id];
      const isOjt = Boolean(act.ojtCode) || baseMeta.activityType === "ojt_mission";
      const override = isOjt ? undefined : operations?.sessionOverrides?.[act.id];
      const meta = override ? { ...baseMeta, ownerName: override.owner, locationLabel: override.location, startTime: override.time || baseMeta.startTime } : baseMeta;
      const byKeyIdx = act.stageKey
        ? stages.findIndex((s) => s.id === act.stageKey)
        : -1;
      const stIdx =
        byKeyIdx >= 0
          ? byKeyIdx
          : stages.findIndex((s) => s.legacyStageId === act.stageId);
      const stage = stages[Math.max(0, stIdx)];
      if (!isOjt && operations?.status === "cancelled" && !hire.completions[act.id] &&
        state.attendanceRecords[attendanceKey(hire.id, version, act.id)]?.status !== "absent") continue;
      const dateIso = isOjt
        ? addDaysToIsoDate(operations?.scheduleAnchor || anchorDate, meta.dayOffset)
        : operations?.scheduleDates[act.id] || addDaysToIsoDate(anchorDate, meta.dayOffset);
      const opKey = buildOperationalScheduleKey({
        assignedJourneyVersion: version,
        cohortId: hireCohort?.id ?? null,
        dateIso,
        startTime: meta.startTime,
        durationMinutes: meta.durationMinutes,
        completionPolicy: meta.completionPolicy,
        deliveryMode: meta.deliveryMode,
        activityType: meta.activityType,
        activityId: act.id,
      }) + (override ? "|office=" + encodeURIComponent(override.location) + "|owner=" + encodeURIComponent(override.owner) : "");

      const attendee: OperationalScheduleAttendee = {
        hire,
        activity: act,
        meta,
        cohortId: hireCohort?.id ?? null,
        cohortName: hireCohort?.name ?? null,
        dateIso,
      };

      const existing = grouped.get(opKey);
      if (existing) {
        existing.attendees.push(attendee);
      } else {
        grouped.set(opKey, {
          id: `live::${opKey}`,
          activity: act,
          assignedJourneyVersion: version,
          cohortId: hireCohort?.id ?? null,
          cohortName: hireCohort?.name ?? null,
          stageTitle: stage?.title ?? "교육 단계",
          stageOrder: Math.max(0, stIdx),
          dateIso,
          meta,
          attendees: [attendee],
          isDraftOnly: false,
        });
      }
    }
  }

  return [...grouped.values()].sort((a, b) => {
    if (a.dateIso !== b.dateIso) return a.dateIso.localeCompare(b.dateIso);
    if (a.meta.startTime !== b.meta.startTime) {
      return a.meta.startTime.localeCompare(b.meta.startTime);
    }
    const verA = a.assignedJourneyVersion ?? 0;
    const verB = b.assignedJourneyVersion ?? 0;
    if (verA !== verB) return verA - verB;
    return a.id.localeCompare(b.id);
  });
}
