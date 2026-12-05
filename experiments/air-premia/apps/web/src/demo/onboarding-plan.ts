/**
 * Onboarding flight plan — one derived view of the hire's onboarding that the
 * Journey page reads, so "what to do next" and "where it takes you" always agree.
 *
 * Pure derivation only: completion comes exclusively from hire.completions
 * (existing completion policies). Space visits are shown as separate record
 * types and never count toward required-training progress.
 */
import type { DemoState, JourneyActivity, SyntheticHire } from "./contracts";
import {
  addDaysToIsoDate,
  checkpointKey,
  formatKoreanDate,
  isAdminConfirmedPolicy,
  resolveActivityMeta,
  summarizeProgress,
} from "./helpers";
import { SPACE_ROOMS } from "./spaceMap";

export type PlanItemKind = "required" | "optional" | "explore";
export type PlanItemStatus = "done" | "in_progress" | "todo" | "waiting";
export type PlanLegId = "day1" | "week1" | "month1";

export interface PlanItem {
  id: string;
  legId: PlanLegId;
  title: string;
  summary: string;
  kind: PlanItemKind;
  required: boolean;
  status: PlanItemStatus;
  statusLabel: string;
  /** What kind of record this item produces — shown so visits are never mistaken for completion. */
  recordLabel: string;
  meta: string;
  place: string;
  to: string;
  ctaLabel: string;
  activityId?: string;
}

export interface PlanLeg {
  id: PlanLegId;
  code: string;
  title: string;
  subtitle: string;
  items: PlanItem[];
}

export interface OnboardingPlan {
  legs: PlanLeg[];
  next: PlanItem | null;
  requiredDone: number;
  requiredTotal: number;
  percent: number;
  allRequiredDone: boolean;
  hqVisited: number;
  hqTotal: number;
}

const LEGS: Omit<PlanLeg, "items">[] = [
  {
    id: "day1",
    code: "LEG 1",
    title: "첫날 · 환영과 회사 이해",
    subtitle: "환영식과 공통교육으로 회사의 방향과 일하는 방식을 익혀요.",
  },
  {
    id: "week1",
    code: "LEG 2",
    title: "첫 주 · 일하는 곳과 사람",
    subtitle: "본사와 공항을 둘러보고 협업·보안 기준을 익혀요.",
  },
  {
    id: "month1",
    code: "LEG 3",
    title: "첫 달 · 적응과 회고",
    subtitle: "첫 달 온보딩 내용을 정리하고 담당자와 회고를 마무리해요.",
  },
];

function activityDestination(hire: SyntheticHire, activity: JourneyActivity): string {
  const meta = resolveActivityMeta(activity);
  const isAud = activity.zoneId === "auditorium" || meta.activityType === "auditorium";
  if (isAud && hire.spaceEnabled) {
    return `/employee/space/auditorium?activityId=${activity.id}`;
  }
  return `/employee/learn/${activity.id}?channel=journey`;
}

function activityItem(
  state: DemoState,
  hire: SyntheticHire,
  activity: JourneyActivity,
  legId: PlanLegId,
): PlanItem {
  const meta = resolveActivityMeta(activity);
  const content = state.contents.find((c) => c.id === activity.contentId);
  const done = Boolean(hire.completions[activity.id]);
  const started = Boolean(state.learningCheckpoints[checkpointKey(hire.id, activity.id)]);
  const adminConfirmed = isAdminConfirmedPolicy(meta.completionPolicy);
  const isAud = activity.zoneId === "auditorium" || meta.activityType === "auditorium";
  const status: PlanItemStatus = done
    ? "done"
    : adminConfirmed
      ? "waiting"
      : started
        ? "in_progress"
        : "todo";
  const when = `${formatKoreanDate(addDaysToIsoDate(hire.startDate, meta.dayOffset))} ${meta.startTime}`;
  const statusLabel =
    status === "done"
      ? meta.completionPolicy === "admin_attendance"
        ? "참석 확인됨"
        : "이수 완료"
      : status === "waiting"
        ? meta.completionPolicy === "admin_review"
          ? "제출 후 담당자 검토"
          : "참석 후 담당자 확인"
        : status === "in_progress"
          ? "이어서 진행"
          : "시작 전";
  const ctaLabel = done
    ? "다시 보기"
    : adminConfirmed
      ? meta.completionPolicy === "admin_review"
        ? "과제 안내 보기"
        : "일정 안내 보기"
      : isAud && hire.spaceEnabled
        ? started
          ? "대강의장에서 이어서 듣기"
          : "대강의장 입장하기"
        : started
          ? "이어서 하기"
          : "시작하기";

  return {
    id: activity.id,
    legId,
    title: activity.title,
    summary: activity.description ?? content?.summaryCards[0] ?? "",
    kind: activity.required ? "required" : "optional",
    required: activity.required,
    status,
    statusLabel,
    recordLabel: adminConfirmed ? "담당자 확인으로 이수" : "이수 기록",
    meta: `${when} · 약 ${meta.durationMinutes}분`,
    place: meta.locationLabel,
    to: activityDestination(hire, activity),
    ctaLabel,
    activityId: activity.id,
  };
}

function legFor(activity: JourneyActivity): PlanLegId {
  if (activity.stageId === "day1") return "day1";
  if (activity.stageId === "month1") return "month1";
  return "week1";
}

export function buildOnboardingPlan(
  state: DemoState,
  hire: SyntheticHire,
): OnboardingPlan {
  const progress = summarizeProgress(hire);
  const byLeg: Record<PlanLegId, PlanItem[]> = { day1: [], week1: [], month1: [] };
  for (const activity of hire.assignedActivities) {
    const legId = legFor(activity);
    byLeg[legId].push(activityItem(state, hire, activity, legId));
  }

  const hqTotal = SPACE_ROOMS.length;
  const hqVisited = SPACE_ROOMS.filter((r) => hire.discoveredSpaces.includes(r.id)).length;

  if (hire.spaceEnabled) {
    const hqStatus: PlanItemStatus =
      hqVisited >= hqTotal ? "done" : hqVisited > 1 ? "in_progress" : "todo";
    byLeg.week1.unshift({
      id: "explore-hq",
      legId: "week1",
      title: "가상 본사 둘러보기",
      summary: "소속팀 공간과 인사·협업 공간을 찾아가며 누가 어디에서 무슨 일을 하는지 익혀요.",
      kind: "explore",
      required: false,
      status: hqStatus,
      statusLabel: hqStatus === "done" ? "모든 공간 방문" : `${hqVisited}/${hqTotal}곳 방문`,
      recordLabel: "방문 기록 · 이수와 별개",
      meta: "자유 탐색 · 약 10분",
      place: "가상 본사",
      to: "/employee/space?from=journey",
      ctaLabel: hqVisited > 1 ? "본사 이어서 둘러보기" : "가상 본사 입장하기",
    });
    byLeg.week1.push({
      id: "explore-airport",
      legId: "week1",
      title: "인천공항 C 카운터 둘러보기",
      summary: "제1여객터미널 3층 C 카운터 동선과 현장 안내 지점을 미리 살펴봐요.",
      kind: "explore",
      required: false,
      status: "todo",
      statusLabel: "자유 탐색",
      recordLabel: "공간 안내 · 이수와 별개",
      meta: "선택 탐색 · 약 10분",
      place: "가상 공항",
      to: "/employee/space/airport",
      ctaLabel: "가상 공항 입장하기",
    });
  }

  const legs = LEGS.map((leg) => ({ ...leg, items: byLeg[leg.id] })).filter(
    (leg) => leg.items.length > 0,
  );
  const ordered = legs.flatMap((leg) => leg.items);
  const actionable = (item: PlanItem) =>
    item.status === "todo" || item.status === "in_progress";
  const next =
    ordered.find((item) => item.required && actionable(item)) ??
    ordered.find((item) => item.kind !== "explore" && actionable(item)) ??
    ordered.find(actionable) ??
    null;

  return {
    legs,
    next,
    requiredDone: progress.completedRequired,
    requiredTotal: progress.requiredCount,
    percent: progress.percent,
    allRequiredDone: progress.completedAllRequired,
    hqVisited,
    hqTotal,
  };
}
