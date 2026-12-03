import type {
  JourneyActivity,
  LearningContent,
  SyntheticHire,
} from "../demo/contracts";
import { addDaysToIsoDate, resolveActivityMeta } from "../demo/helpers";

export function isOjtActivity(
  activity: JourneyActivity,
  content?: LearningContent | null,
): boolean {
  return Boolean(
    activity.ojtCode ||
    content?.ojtCode ||
    resolveActivityMeta(activity).activityType === "ojt_mission",
  );
}

export function opensOjtPractice(
  activity: JourneyActivity,
  content?: LearningContent | null,
): boolean {
  if (isOjtActivity(activity, content)) return true;
  const { activityType, completionPolicy } = resolveActivityMeta(activity);
  return Boolean(
    content?.steps.length &&
    (activityType === "office_explore" || activityType === "online_learning") &&
    (completionPolicy === "office_visit_pass" ||
      completionPolicy === "learning_pass"),
  );
}

export function earliestOjtStart(
  hire: SyntheticHire,
  contents: readonly LearningContent[],
  activityId?: string,
): number | null {
  if (hire.onboardingPhase !== "onboarding" || !hire.offerAccepted) return null;
  const startDate = /^\d{4}-\d{2}-\d{2}$/.test(hire.startDate)
    ? new Date(`${hire.startDate}T00:00:00Z`)
    : new Date(NaN);
  if (
    !Number.isFinite(startDate.getTime()) ||
    startDate.toISOString().slice(0, 10) !== hire.startDate
  )
    return null;

  let earliest = Infinity;
  for (const activity of hire.assignedActivities) {
    if (activityId !== undefined && activity.id !== activityId) continue;
    const content = contents.find((item) => item.id === activity.contentId);
    if (
      !isOjtActivity(activity, content) ||
      content?.status !== "published" ||
      (activity.ojtCode &&
        content.ojtCode &&
        activity.ojtCode !== content.ojtCode)
    )
      continue;
    const schedule = resolveActivityMeta(activity);
    if (
      schedule.activityType !== "ojt_mission" ||
      !Number.isInteger(schedule.dayOffset) ||
      schedule.dayOffset < 0 ||
      !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(schedule.startTime)
    )
      continue;
    const date = addDaysToIsoDate(hire.startDate, schedule.dayOffset);
    const startsAt = Date.parse(`${date}T${schedule.startTime}:00+09:00`);
    if (Number.isFinite(startsAt)) earliest = Math.min(earliest, startsAt);
  }
  return Number.isFinite(earliest) ? earliest : null;
}
