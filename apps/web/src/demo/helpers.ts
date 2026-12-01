import type {
  ContentKind,
  ContentStatus,
  DemoState,
  HireDocument,
  JourneyActivity,
  ReviewStatus,
  ScanState,
  StageId,
  SyntheticHire,
  ZoneId,
} from "./contracts";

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
      return "가상 대강의장 · 한빛홀";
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
