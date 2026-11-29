import type {
  JourneyActivity,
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
      return "웰컴 로비";
    case "team-library":
      return "팀 자료실";
    case "ops-board":
      return "운영 요청 게시판";
    case "handoff-lounge":
      return "인계 라운지";
  }
}

export function summarizeProgress(hire: SyntheticHire) {
  const required = hire.assignedActivities.filter((a) => a.required);
  const completedRequired = required.filter((a) =>
    Boolean(hire.completions[a.id]),
  );
  const totalCount = hire.assignedActivities.length;
  const completedTotal = hire.assignedActivities.filter((a) =>
    Boolean(hire.completions[a.id]),
  ).length;
  const percent = required.length
    ? Math.round((completedRequired.length / required.length) * 100)
    : 0;
  return {
    requiredCount: required.length,
    completedRequiredCount: completedRequired.length,
    totalCount,
    completedTotalCount: completedTotal,
    percent,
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
