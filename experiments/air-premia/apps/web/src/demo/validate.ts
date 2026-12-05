import { migrateLegacyCompany } from "./airPremiaMigration";
import type {
  ActivityType,
  AttendanceRecord,
  AuditEvent,
  AuditoriumCourseConfig,
  AuditoriumSessionItem,
  BuildingFloor,
  ChecklistItem,
  CohortRoleAddon,
  CompletionPolicy,
  CompletionRecord,
  ContentKind,
  ContentStatus,
  DeliveryMode,
  DemoState,
  DocumentSubmission,
  FirstDayEvent,
  HireDocument,
  JourneyActivity,
  JourneyVersion,
  LearningCheckpoint,
  LearningChoice,
  LearningContent,
  LearningStep,
  OnboardingCohort,
  OnboardingPhase,
  OnboardingProgram,
  OrgDepartment,
  PreboardingConfig,
  ProgramStage,
  ResubmitNoticeRecord,
  ReviewStatus,
  RoleMode,
  ScanState,
  SpaceSpotId,
  StageId,
  SyntheticHire,
  SyntheticSource,
  TeamMemberProfile,
  VirtualSpaceOverride,
  VirtualSpaceState,
  WelcomeKitChoice,
  ZoneId,
} from "./contracts";
import {
  createInitialCohorts,
  createInitialPrograms,
  createInitialVirtualSpaceState,
} from "./seed";

const ROLE_MODES = new Set<RoleMode>(["CA", "EM"]);
const CONTENT_KINDS = new Set<ContentKind>(["A", "B", "C"]);
const CONTENT_STATUSES = new Set<ContentStatus>([
  "draft",
  "approved",
  "published",
]);
const STAGE_IDS = new Set<StageId>(["day1", "week1", "month1"]);
const ZONE_IDS = new Set<ZoneId>([
  "lobby",
  "team-library",
  "ops-board",
  "handoff-lounge",
  "auditorium",
]);
const OFFICE_SPOTS = new Set<SpaceSpotId>([
  "lobby",
  "hr-office",
  "team-library",
  "break-lounge",
  "ops-board",
  "handoff-lounge",
]);
const ACTIVITY_TYPES = new Set<ActivityType>([
  "auditorium",
  "office_explore",
  "online_learning",
  "offline_training",
  "team_meeting",
  "project_task",
]);
const DELIVERY_MODES = new Set<DeliveryMode>(["online", "offline", "hybrid"]);
const COMPLETION_POLICIES = new Set<CompletionPolicy>([
  "learning_pass",
  "auditorium_sessions",
  "office_visit_pass",
  "admin_attendance",
  "admin_review",
]);
const COMPLETION_CHANNELS = new Set<CompletionRecord["channel"]>([
  "journey",
  "space",
  "admin_attendance",
  "admin_review",
]);
const SESSION_FORMATS = new Set<AuditoriumSessionItem["format"]>([
  "video",
  "slides",
  "mission",
  "summary",
]);
const ATTENDANCE_STATUSES = new Set<AttendanceRecord["status"]>([
  "pending",
  "attended",
  "absent",
  "reviewed",
]);
const MEMBER_RELATIONS = new Set<TeamMemberProfile["relation"]>([
  "팀장",
  "사수",
  "버디",
  "인사 담당자",
]);
const SCAN_STATES = new Set<ScanState>(["none", "passed", "failed"]);
const REVIEW_STATUSES = new Set<ReviewStatus>([
  "not_submitted",
  "pending_review",
  "approved",
  "changes_requested",
  "scan_failed",
]);
const ONBOARDING_PHASES = new Set<OnboardingPhase>([
  "preboarding",
  "onboarding",
]);
const WELCOME_KIT_CHOICES = new Set<WelcomeKitChoice>([
  "none",
  "office_pickup",
  "sample_delivery",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function isInt(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value);
}

function isNonNegInt(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function isPosInt(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1;
}

function isValidTeamMember(value: unknown): value is TeamMemberProfile {
  if (!isRecord(value)) return false;
  return (
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.name) &&
    MEMBER_RELATIONS.has(value.relation as TeamMemberProfile["relation"]) &&
    isString(value.jobTitle) &&
    isString(value.level) &&
    isString(value.department) &&
    isNonEmptyString(value.photo) &&
    isString(value.workSummary) &&
    isString(value.helpWhen) &&
    isString(value.firstDayTime) &&
    isString(value.firstDayPlace) &&
    OFFICE_SPOTS.has(value.officeSpotId as SpaceSpotId)
  );
}

function isValidOrgDepartment(value: unknown): value is OrgDepartment {
  if (!isRecord(value)) return false;
  return (
    isNonEmptyString(value.name) &&
    Array.isArray(value.teams) &&
    value.teams.every(
      (t) => isRecord(t) && isNonEmptyString(t.name) && isString(t.description),
    )
  );
}

function isValidBuildingFloor(value: unknown): value is BuildingFloor {
  if (!isRecord(value)) return false;
  return (
    isNonEmptyString(value.floor) &&
    isString(value.title) &&
    isString(value.places)
  );
}

function isValidFirstDayEvent(value: unknown): value is FirstDayEvent {
  if (!isRecord(value)) return false;
  return (
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.time) &&
    isNonEmptyString(value.title) &&
    isString(value.place) &&
    isString(value.personName) &&
    Array.isArray(value.tasks) &&
    value.tasks.every(isString)
  );
}

function isValidPreboardingConfig(value: unknown): value is PreboardingConfig {
  if (!isRecord(value)) return false;
  return (
    isNonEmptyString(value.welcomeHeadline) &&
    isString(value.welcomeSubcopy) &&
    isString(value.companyIntro) &&
    isString(value.mission) &&
    isString(value.vision) &&
    isString(value.teamIntroTitle) &&
    isString(value.teamIntroSummary) &&
    Array.isArray(value.teamDuties) &&
    value.teamDuties.every(
      (d) => isRecord(d) && isNonEmptyString(d.title) && isString(d.detail),
    ) &&
    Array.isArray(value.departments) &&
    value.departments.length > 0 &&
    value.departments.every(isValidOrgDepartment) &&
    Array.isArray(value.floors) &&
    value.floors.every(isValidBuildingFloor) &&
    Array.isArray(value.teamMembers) &&
    value.teamMembers.length > 0 &&
    value.teamMembers.every(isValidTeamMember) &&
    isString(value.firstDayLocation) &&
    (value.firstDayLocationsByDepartment === undefined ||
      (Array.isArray(value.firstDayLocationsByDepartment) &&
        value.firstDayLocationsByDepartment.every((item) => isRecord(item) && isNonEmptyString(item.department) && isNonEmptyString(item.location)))) &&
    isString(value.firstDayTime) &&
    Array.isArray(value.firstDayDirections) &&
    value.firstDayDirections.every(isString) &&
    isString(value.firstDayPrepItems) &&
    Array.isArray(value.firstDaySchedule) &&
    value.firstDaySchedule.length > 0 &&
    value.firstDaySchedule.every(isValidFirstDayEvent) &&
    typeof value.welcomeKitEnabled === "boolean" &&
    isString(value.welcomeKitTitle) &&
    isString(value.welcomeKitDescription)
  );
}

function isValidChoice(value: unknown): value is LearningChoice {
  if (!isRecord(value)) return false;
  return (
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.label) &&
    typeof value.correct === "boolean" &&
    isString(value.feedback)
  );
}

function isValidStep(value: unknown): value is LearningStep {
  if (!isRecord(value)) return false;
  return (
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.prompt) &&
    isString(value.contextCard) &&
    Array.isArray(value.choices) &&
    value.choices.length > 0 &&
    value.choices.every(isValidChoice) &&
    (value.requesterReply === undefined || isString(value.requesterReply))
  );
}

function isValidSource(value: unknown): value is SyntheticSource {
  if (!isRecord(value)) return false;
  return (
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.title) &&
    value.classification === "approved_education" &&
    isString(value.excerpt)
  );
}

function isValidContent(value: unknown): value is LearningContent {
  if (!isRecord(value)) return false;
  return (
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.title) &&
    CONTENT_KINDS.has(value.kind as ContentKind) &&
    value.ojtCode === undefined &&
    isNonEmptyString(value.sourceId) &&
    isNonEmptyString(value.sourceTitle) &&
    typeof value.generatedByMockAi === "boolean" &&
    CONTENT_STATUSES.has(value.status as ContentStatus) &&
    isPosInt(value.version) &&
    isPosInt(value.editRevision) &&
    Array.isArray(value.summaryCards) &&
    value.summaryCards.length > 0 &&
    value.summaryCards.every(isNonEmptyString) &&
    Array.isArray(value.steps) &&
    value.steps.length > 0 &&
    value.steps.every(isValidStep) &&
    isString(value.updatedAt)
  );
}

function isValidProgramStage(value: unknown): value is ProgramStage {
  if (!isRecord(value)) return false;
  return (
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.title) &&
    isInt(value.dayOffset) &&
    isPosInt(value.durationDays) &&
    STAGE_IDS.has(value.legacyStageId as StageId)
  );
}

function isValidActivity(
  value: unknown,
  contentIds: Set<string>,
): value is JourneyActivity {
  if (!isRecord(value)) return false;
  return (
    isNonEmptyString(value.id) &&
    STAGE_IDS.has(value.stageId as StageId) &&
    isNonEmptyString(value.contentId) &&
    contentIds.has(value.contentId) &&
    isNonEmptyString(value.title) &&
    CONTENT_KINDS.has(value.kind as ContentKind) &&
    value.ojtCode === undefined &&
    typeof value.required === "boolean" &&
    ZONE_IDS.has(value.zoneId as ZoneId) &&
    (value.stageKey === undefined || isNonEmptyString(value.stageKey)) &&
    (value.activityType === undefined ||
      ACTIVITY_TYPES.has(value.activityType as ActivityType)) &&
    (value.deliveryMode === undefined ||
      DELIVERY_MODES.has(value.deliveryMode as DeliveryMode)) &&
    (value.dayOffset === undefined || isInt(value.dayOffset)) &&
    (value.startTime === undefined || isString(value.startTime)) &&
    (value.durationMinutes === undefined || isPosInt(value.durationMinutes)) &&
    (value.ownerName === undefined || isString(value.ownerName)) &&
    (value.locationLabel === undefined || isString(value.locationLabel)) &&
    (value.completionPolicy === undefined ||
      COMPLETION_POLICIES.has(value.completionPolicy as CompletionPolicy)) &&
    (value.auditoriumCourseId === undefined ||
      isNonEmptyString(value.auditoriumCourseId)) &&
    (value.description === undefined || isString(value.description))
  );
}

function isValidSpaceOverride(value: unknown): value is VirtualSpaceOverride {
  if (!isRecord(value)) return false;
  return (
    OFFICE_SPOTS.has(value.roomId as SpaceSpotId) &&
    isNonEmptyString(value.label) &&
    isNonEmptyString(value.shortTag) &&
    isString(value.detail) &&
    isString(value.npcName) &&
    (value.linkedContentId === null ||
      isNonEmptyString(value.linkedContentId)) &&
    value.linkedOjtCode === undefined &&
    isString(value.guideMessage) &&
    typeof value.visible === "boolean"
  );
}

function isValidAuditoriumSession(
  value: unknown,
): value is AuditoriumSessionItem {
  if (!isRecord(value)) return false;
  return (
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.code) &&
    isNonEmptyString(value.title) &&
    isString(value.subtitle) &&
    SESSION_FORMATS.has(value.format as AuditoriumSessionItem["format"]) &&
    isNonEmptyString(value.headline) &&
    isString(value.leadCopy) &&
    Array.isArray(value.bullets) &&
    value.bullets.every(isString) &&
    (value.linkedContentId === undefined ||
      value.linkedContentId === null ||
      isNonEmptyString(value.linkedContentId)) &&
    typeof value.required === "boolean" &&
    isString(value.guideMessage)
  );
}

function isValidAuditoriumCourse(
  value: unknown,
): value is AuditoriumCourseConfig {
  if (!isRecord(value)) return false;
  return (
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.title) &&
    isString(value.ownerName) &&
    isString(value.objective) &&
    isNonEmptyString(value.linkedContentId) &&
    typeof value.required === "boolean" &&
    (value.completionRule === "all_required_and_practice" ||
      value.completionRule === "practice_only") &&
    Array.isArray(value.sessions) &&
    value.sessions.length > 0 &&
    value.sessions.every(isValidAuditoriumSession)
  );
}

function isValidVirtualSpaceState(value: unknown): value is VirtualSpaceState {
  if (!isRecord(value)) return false;
  if (
    !isRecord(value.draftRooms) ||
    !isRecord(value.publishedRooms) ||
    !isRecord(value.draftCourses) ||
    !isRecord(value.publishedCourses) ||
    typeof value.dirty !== "boolean" ||
    (value.lastPublishedAt !== null && !isString(value.lastPublishedAt))
  ) {
    return false;
  }
  const checkRooms = (rec: Record<string, unknown>) =>
    Object.values(rec).every(isValidSpaceOverride);
  const checkCourses = (rec: Record<string, unknown>) =>
    Object.values(rec).every(isValidAuditoriumCourse);
  return (
    checkRooms(value.draftRooms) &&
    checkRooms(value.publishedRooms) &&
    checkCourses(value.draftCourses) &&
    checkCourses(value.publishedCourses)
  );
}

function isValidJourneyVersion(
  value: unknown,
  contentIds: Set<string>,
  requirePublished: boolean,
): value is JourneyVersion {
  if (!isRecord(value)) return false;
  if (requirePublished && value.published !== true) return false;
  const stagesValid =
    value.stages === undefined ||
    (Array.isArray(value.stages) && value.stages.every(isValidProgramStage));
  const coursesSnapValid =
    value.auditoriumCoursesSnapshot === undefined ||
    (isRecord(value.auditoriumCoursesSnapshot) &&
      Object.values(value.auditoriumCoursesSnapshot).every(
        isValidAuditoriumCourse,
      ));
  const roomsSnapValid =
    value.spaceOverridesSnapshot === undefined ||
    (isRecord(value.spaceOverridesSnapshot) &&
      Object.values(value.spaceOverridesSnapshot).every(isValidSpaceOverride));

  return (
    isPosInt(value.version) &&
    isNonEmptyString(value.title) &&
    typeof value.published === "boolean" &&
    (value.publishedAt === null || isString(value.publishedAt)) &&
    Array.isArray(value.activities) &&
    value.activities.every((act) => isValidActivity(act, contentIds)) &&
    (value.programId === undefined || isNonEmptyString(value.programId)) &&
    stagesValid &&
    coursesSnapValid &&
    roomsSnapValid
  );
}

function isValidOnboardingProgram(
  value: unknown,
  contentIds: Set<string>,
): value is OnboardingProgram {
  if (!isRecord(value)) return false;
  return (
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.name) &&
    isString(value.description) &&
    Array.isArray(value.stages) &&
    value.stages.length > 0 &&
    value.stages.every(isValidProgramStage) &&
    Array.isArray(value.draftActivities) &&
    value.draftActivities.every((act) => isValidActivity(act, contentIds)) &&
    typeof value.dirty === "boolean" &&
    (value.savedAt === null || isString(value.savedAt)) &&
    Array.isArray(value.publishedVersions) &&
    value.publishedVersions.every(isPosInt)
  );
}

function isValidCohortRoleAddon(value: unknown): value is CohortRoleAddon {
  if (!isRecord(value)) return false;
  return (
    isNonEmptyString(value.department) &&
    (value.extraContentId === null || isNonEmptyString(value.extraContentId)) &&
    (value.extraActivityTitle === null || isString(value.extraActivityTitle)) &&
    (value.extraZoneId === undefined ||
      ZONE_IDS.has(value.extraZoneId as ZoneId))
  );
}

function isValidCohort(
  value: unknown,
  hireIds: Set<string>,
): value is OnboardingCohort {
  if (!isRecord(value)) return false;
  return (
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.name) &&
    isNonEmptyString(value.startDate) &&
    (value.status === "active" || value.status === "completed") &&
    isNonEmptyString(value.programId) &&
    (value.targetJourneyVersion === null ||
      isPosInt(value.targetJourneyVersion)) &&
    Array.isArray(value.hireIds) &&
    value.hireIds.every((id) => isNonEmptyString(id) && hireIds.has(id)) &&
    Array.isArray(value.roleAddons) &&
    value.roleAddons.every(isValidCohortRoleAddon) &&
    isString(value.createdAt)
  );
}

function isValidAttendanceRecord(
  value: unknown,
  hireIds: Set<string>,
): value is AttendanceRecord {
  if (!isRecord(value)) return false;
  return (
    isNonEmptyString(value.key) &&
    isNonEmptyString(value.hireId) &&
    hireIds.has(value.hireId) &&
    isPosInt(value.assignedJourneyVersion) &&
    isNonEmptyString(value.activityId) &&
    ATTENDANCE_STATUSES.has(value.status as AttendanceRecord["status"]) &&
    isNonEmptyString(value.confirmedBy) &&
    isString(value.confirmedAt) &&
    (value.note === undefined || isString(value.note))
  );
}

function isValidCompletion(value: unknown): value is CompletionRecord {
  if (!isRecord(value)) return false;
  return (
    isNonEmptyString(value.activityId) &&
    isString(value.completedAt) &&
    COMPLETION_CHANNELS.has(value.channel as CompletionRecord["channel"]) &&
    isNonNegInt(value.attempts) &&
    (value.confirmedBy === undefined || isString(value.confirmedBy))
  );
}

function isValidChecklistItem(value: unknown): value is ChecklistItem {
  if (!isRecord(value)) return false;
  return (
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.label) &&
    (value.kind === "prep" || value.kind === "external_contract") &&
    typeof value.completed === "boolean" &&
    (value.contractVisited === undefined ||
      typeof value.contractVisited === "boolean") &&
    (value.hrConfirmed === undefined || typeof value.hrConfirmed === "boolean")
  );
}

function isValidHire(
  value: unknown,
  contentIds: Set<string>,
  publishedVersions: Set<number>,
): value is SyntheticHire {
  if (!isRecord(value)) return false;
  const verValid =
    value.assignedJourneyVersion === null ||
    (isPosInt(value.assignedJourneyVersion) &&
      publishedVersions.has(value.assignedJourneyVersion));
  if (!verValid) return false;
  if (
    !Array.isArray(value.assignedActivities) ||
    !value.assignedActivities.every((act) => isValidActivity(act, contentIds))
  ) {
    return false;
  }
  if (
    value.assignedJourneyVersion === null &&
    value.assignedActivities.length > 0
  ) {
    return false;
  }
  if (!isRecord(value.completions)) return false;
  for (const [k, rec] of Object.entries(value.completions)) {
    if (!isNonEmptyString(k) || !isValidCompletion(rec)) return false;
  }
  return (
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.code) &&
    isNonEmptyString(value.name) &&
    isString(value.roleTitle) &&
    isString(value.department) &&
    isString(value.startDate) &&
    isString(value.hrContactName) &&
    isString(value.offerSummary) &&
    typeof value.offerAccepted === "boolean" &&
    (value.offerAcceptedAt === null || isString(value.offerAcceptedAt)) &&
    (value.offerSignatureName === null || isString(value.offerSignatureName)) &&
    ONBOARDING_PHASES.has(value.onboardingPhase as OnboardingPhase) &&
    isNonNegInt(value.preboardingStep) &&
    value.preboardingStep <= 5 &&
    Array.isArray(value.preboardingCompletedSteps) &&
    value.preboardingCompletedSteps.every((s) => isNonNegInt(s) && s <= 5) &&
    typeof value.preboardingFinished === "boolean" &&
    WELCOME_KIT_CHOICES.has(value.welcomeKitChoice as WelcomeKitChoice) &&
    (value.assignedAt === null || isString(value.assignedAt)) &&
    typeof value.spaceEnabled === "boolean" &&
    Array.isArray(value.discoveredSpaces) &&
    value.discoveredSpaces.every(isNonEmptyString) &&
    Array.isArray(value.checklist) &&
    value.checklist.every(isValidChecklistItem)
  );
}

function isValidSubmission(value: unknown): value is DocumentSubmission {
  if (!isRecord(value)) return false;
  return (
    isPosInt(value.version) &&
    isNonEmptyString(value.fileName) &&
    (value.scanState === "passed" || value.scanState === "failed") &&
    isString(value.submittedAt)
  );
}

function isValidResubmitNotice(value: unknown): value is ResubmitNoticeRecord {
  if (!isRecord(value)) return false;
  return (
    isNonEmptyString(value.noticeId) &&
    isPosInt(value.failedVersion) &&
    isString(value.sentAt)
  );
}

function isValidDocument(
  value: unknown,
  hireIds: Set<string>,
): value is HireDocument {
  if (!isRecord(value)) return false;
  if (!isRecord(value.resubmitNotices)) return false;
  const noticeEntries = Object.entries(value.resubmitNotices);
  for (const [k, rec] of noticeEntries) {
    if (!isNonEmptyString(k) || !isValidResubmitNotice(rec)) return false;
  }
  return (
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.hireId) &&
    hireIds.has(value.hireId) &&
    isNonEmptyString(value.title) &&
    typeof value.required === "boolean" &&
    (value.category === "core" || value.category === "conditional") &&
    isString(value.ownerLabel) &&
    isString(value.materialGuide) &&
    (value.triggerCondition === undefined ||
      isString(value.triggerCondition)) &&
    isString(value.dueLabel) &&
    isNonNegInt(value.latestReceivedVersion) &&
    (value.latestReviewableVersion === null ||
      isPosInt(value.latestReviewableVersion)) &&
    (value.latestApprovedVersion === null ||
      isPosInt(value.latestApprovedVersion)) &&
    SCAN_STATES.has(value.scanState as ScanState) &&
    REVIEW_STATUSES.has(value.reviewStatus as ReviewStatus) &&
    (value.revisionReason === null || isString(value.revisionReason)) &&
    typeof value.reviewerAssigned === "boolean" &&
    Array.isArray(value.submissions) &&
    value.submissions.every(isValidSubmission) &&
    isNonNegInt(value.resubmitNoticeCount) &&
    value.resubmitNoticeCount === noticeEntries.length
  );
}

function isValidCheckpoint(
  value: unknown,
  hireIds: Set<string>,
  contentIds: Set<string>,
): value is LearningCheckpoint {
  if (!isRecord(value)) return false;
  return (
    isNonEmptyString(value.hireId) &&
    hireIds.has(value.hireId) &&
    isNonEmptyString(value.activityId) &&
    isPosInt(value.assignedJourneyVersion) &&
    isNonEmptyString(value.contentId) &&
    contentIds.has(value.contentId) &&
    isPosInt(value.contentVersion) &&
    isNonNegInt(value.stepIndex) &&
    isNonNegInt(value.attempts) &&
    (value.replyBox === null || isString(value.replyBox)) &&
    isString(value.updatedAt)
  );
}

function isValidAuditEvent(value: unknown): value is AuditEvent {
  if (!isRecord(value)) return false;
  return (
    isNonEmptyString(value.id) &&
    isString(value.timestamp) &&
    ROLE_MODES.has(value.actorRole as RoleMode) &&
    isString(value.actorName) &&
    isString(value.action) &&
    isString(value.detail) &&
    (value.adminContext === undefined || (isRecord(value.adminContext) &&
      isNonEmptyString(value.adminContext.occurredAt) &&
      ["hireId", "documentId", "before", "after", "href"].every((key) =>
        isRecord(value.adminContext) && (value.adminContext[key] === undefined || isString(value.adminContext[key]))) &&
      (value.adminContext.version === undefined || isPosInt(value.adminContext.version))))
  );
}

function isValidSynchronousSeats(value: unknown): boolean {
  if (!isRecord(value)) return false;
  for (const [sessionKey, mapping] of Object.entries(value)) {
    if (!isNonEmptyString(sessionKey) || !isRecord(mapping)) return false;
    for (const [hId, seatId] of Object.entries(mapping)) {
      if (!isNonEmptyString(hId) || !isNonEmptyString(seatId)) return false;
    }
  }
  return true;
}

function isAdminOperations(value: unknown): boolean {
  if (!isRecord(value)) return false;
  const strings = (item: unknown, keys: string[]) => isRecord(item) && keys.every((key) => typeof item[key] === "string");
  const { profile, site, members, hires, makeup, contentReviews } = value;
  if (value.workflow !== undefined) {
    if (!isRecord(value.workflow)) return false;
    const { hires: mentoring, inquiries, cohortReviews, dependencies } = value.workflow;
    if (mentoring !== undefined && (!isRecord(mentoring) || !Object.values(mentoring).every((item) =>
      isRecord(item) && strings(item, ["mentor", "firstWork"]) && (item.readyAt === undefined || isString(item.readyAt)) && typeof item.accessReady === "boolean" &&
      typeof item.teamBriefed === "boolean" && isRecord(item.minutes) && Object.entries(item.minutes).every(([key, amount]) =>
        ["preparation", "guidance", "questions", "feedback"].includes(key) && isNonNegInt(amount))))) return false;
    if (inquiries !== undefined && (!Array.isArray(inquiries) || !inquiries.every((item) =>
      isRecord(item) && strings(item, ["id", "question", "topic", "contentId", "createdAt"]) &&
      ["open", "planned", "updated"].includes(String(item.status)) &&
      (item.cohortId === undefined || isString(item.cohortId)) &&
      (item.publishedVersion === undefined || isPosInt(item.publishedVersion))))) return false;
    if (cohortReviews !== undefined && (!isRecord(cohortReviews) || !Object.values(cohortReviews).every((item) =>
      strings(item, ["owner", "due", "notes", "recordedAt"])))) return false;
    if (dependencies !== undefined && (!isRecord(dependencies) || !Object.values(dependencies).every((entries) =>
      Array.isArray(entries) && entries.every((item) => isRecord(item) && strings(item, ["title", "owner"]) &&
        isNonNegInt(item.daysBefore))))) return false;
  }
  if (contentReviews !== undefined && (!isRecord(contentReviews) ||
    !Object.values(contentReviews).every((record) => strings(record, ["owner", "reviewedAt", "nextReview"])))) return false;
  if (profile !== undefined && (!isRecord(profile) || !strings(profile, ["name", "contact", "defaultCohort", "defaultSite", "digestTime"]) ||
    typeof profile.documents !== "boolean" || typeof profile.attendance !== "boolean" ||
    (profile.pinnedFilters !== undefined && typeof profile.pinnedFilters !== "string"))) return false;
  if (site !== undefined && (!isRecord(site) || !strings(site, ["displayName", "logoPath", "contact", "defaultProgram", "noticeTemplate"]) ||
    !Array.isArray(site.worksites) || !site.worksites.every((item) => strings(item, ["id", "name", "location", "time", "contact"])))) return false;
  if (members !== undefined && (!Array.isArray(members) || !members.every((member) => isRecord(member) &&
    strings(member, ["id", "name", "email", "role", "scope", "backup"]) && ["active", "invited"].includes(String(member.status)) &&
    ["관리자", "HR", "서류 검수자", "교육 담당자", "현업 팀장"].includes(String(member.role))))) return false;
  if (hires !== undefined && (!isRecord(hires) || !Object.values(hires).every((hire) => isRecord(hire) &&
    strings(hire, ["siteId", "documentDue", "scheduleAnchor"]) && ["scheduled", "postponed", "cancelled"].includes(String(hire.status)) &&
    isRecord(hire.scheduleDates) && Object.values(hire.scheduleDates).every((date) => typeof date === "string") &&
    (hire.arrivalOverride === undefined || strings(hire.arrivalOverride, ["location", "time", "contact"])) &&
    (hire.sessionOverrides === undefined || (isRecord(hire.sessionOverrides) &&
      Object.values(hire.sessionOverrides).every((item) => isRecord(item) && strings(item, ["owner", "location"]) &&
        (item.time === undefined || (isString(item.time) && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(item.time)))))) &&
    (hire.notice === undefined || (isRecord(hire.notice) && typeof hire.notice.text === "string" &&
      ["pending", "delivered"].includes(String(hire.notice.status)) &&
      (hire.notice.recordedAt === undefined || typeof hire.notice.recordedAt === "string") &&
      (hire.notice.acknowledgedAt === undefined || typeof hire.notice.acknowledgedAt === "string")))))) return false;
  return makeup === undefined || (isRecord(makeup) && Object.values(makeup).every((item) =>
    isRecord(item) && strings(item, ["date", "owner"]) && typeof item.completed === "boolean"));
}

export function isValidDemoState(value: unknown): value is DemoState {
  if (!isRecord(value)) return false;
  if (
    value.version !== 3 ||
    !isPosInt(value.revision) ||
    !isNonEmptyString(value.writeId) ||
    !isNonNegInt(value.resetEpoch) ||
    !isNonEmptyString(value.companyName) ||
    !isNonEmptyString(value.activeHireId) ||
    (value.reviewerAccessMode !== "assigned" &&
      value.reviewerAccessMode !== "unassigned")
  ) {
    return false;
  }

  if (value.adminOperations !== undefined && !isAdminOperations(value.adminOperations)) return false;

  if (!isValidPreboardingConfig(value.preboardingConfig)) {
    return false;
  }

  if (
    !Array.isArray(value.sources) ||
    value.sources.length === 0 ||
    !value.sources.every(isValidSource)
  ) {
    return false;
  }

  if (
    !Array.isArray(value.contents) ||
    value.contents.length === 0 ||
    !value.contents.every(isValidContent)
  ) {
    return false;
  }
  const contentIds = new Set(value.contents.map((c) => c.id));

  if ("ojtCatalog" in value && value.ojtCatalog !== undefined) {
    return false;
  }

  if (!isValidJourneyVersion(value.draftJourney, contentIds, false)) {
    return false;
  }

  if (
    !Array.isArray(value.publishedJourneys) ||
    value.publishedJourneys.length === 0 ||
    !value.publishedJourneys.every((j) =>
      isValidJourneyVersion(j, contentIds, true),
    )
  ) {
    return false;
  }
  const publishedVersions = new Set(
    value.publishedJourneys.map((j) => j.version),
  );

  if (
    !Array.isArray(value.hires) ||
    value.hires.length === 0 ||
    !value.hires.every((h) => isValidHire(h, contentIds, publishedVersions))
  ) {
    return false;
  }
  const hireIds = new Set(value.hires.map((h) => h.id));
  if (!hireIds.has(value.activeHireId)) {
    return false;
  }

  if (
    !Array.isArray(value.documents) ||
    !value.documents.every((d) => isValidDocument(d, hireIds))
  ) {
    return false;
  }

  if (!isRecord(value.learningCheckpoints)) {
    return false;
  }
  for (const [key, cp] of Object.entries(value.learningCheckpoints)) {
    if (!isNonEmptyString(key) || !isValidCheckpoint(cp, hireIds, contentIds)) {
      return false;
    }
  }

  if (
    !Array.isArray(value.auditLogs) ||
    !value.auditLogs.every(isValidAuditEvent)
  ) {
    return false;
  }

  // Validate v4 Onboarding Builder structures
  if (
    !Array.isArray(value.programs) ||
    value.programs.length === 0 ||
    !value.programs.every((p) => isValidOnboardingProgram(p, contentIds)) ||
    !isNonEmptyString(value.activeProgramId) ||
    !value.programs.some((p) => p.id === value.activeProgramId)
  ) {
    return false;
  }

  if (!isValidVirtualSpaceState(value.virtualSpaces)) {
    return false;
  }

  if (
    !Array.isArray(value.cohorts) ||
    !value.cohorts.every((c) => isValidCohort(c, hireIds))
  ) {
    return false;
  }

  if (!isRecord(value.attendanceRecords)) {
    return false;
  }
  for (const [key, rec] of Object.entries(value.attendanceRecords)) {
    if (!isNonEmptyString(key) || !isValidAttendanceRecord(rec, hireIds)) {
      return false;
    }
  }

  if (!isValidSynchronousSeats(value.synchronousSeats)) {
    return false;
  }

  return true;
}

export function parseDemoState(raw: string): DemoState | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    return isValidDemoState(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export interface MigrateStateResult {
  state: DemoState;
  migrated: boolean;
}

/**
 * Deterministically migrates valid prior v3 payloads (e.g., head 3fbc4a4 missing
 * `writeId`, head c48b08a missing per-content `editRevision`, or PR #73/#74 payloads
 * prior to v4 Onboarding Builder fields) while preserving 100% of existing business
 * data (companyName, hires, documents, submissions, completions, drafts, assignments,
 * checkpoints, preboardingConfig, auditLogs).
 * Returns null for any corrupted or unrecognized payload.
 */
export function migratePersistedDemoState(
  raw: string,
): MigrateStateResult | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  if (isValidDemoState(parsed)) {
    const state = migrateLegacyCompany(parsed);
    return { state, migrated: state !== parsed };
  }

  if (!isRecord(parsed) || parsed.version !== 3) {
    return null;
  }

  let changed = false;
  const candidate: Record<string, unknown> = { ...parsed };

  // Strip separated OJT data cleanly from legacy persisted v3 states
  const isLegacyOjtContent = (item: unknown): boolean =>
    isRecord(item) &&
    (item.ojtCode !== undefined ||
      (typeof item.id === "string" && item.id.startsWith("cnt-ojt-")));
  const isLegacyOjtActivity = (item: unknown): boolean =>
    isRecord(item) &&
    (item.ojtCode !== undefined ||
      item.activityType === "ojt_mission" ||
      item.completionPolicy === "ojt_pass" ||
      (typeof item.contentId === "string" &&
        item.contentId.startsWith("cnt-ojt-")));

  if ("ojtCatalog" in candidate) {
    delete candidate.ojtCatalog;
    changed = true;
  }

  if (Array.isArray(candidate.contents)) {
    const filteredContents = candidate.contents
      .filter((item) => !isLegacyOjtContent(item))
      .map((item) => {
        if (isRecord(item) && "ojtCode" in item) {
          const copy = { ...item };
          delete copy.ojtCode;
          return copy;
        }
        return item;
      });
    if (filteredContents.length !== candidate.contents.length) {
      candidate.contents = filteredContents;
      changed = true;
    }
  }

  const sanitizeActivityList = (list: unknown): { next: unknown; mutated: boolean } => {
    if (!Array.isArray(list)) return { next: list, mutated: false };
    let mutated = false;
    const filtered: unknown[] = [];
    for (const item of list) {
      if (isLegacyOjtActivity(item)) {
        mutated = true;
        continue;
      }
      if (isRecord(item) && "ojtCode" in item) {
        const copy = { ...item };
        delete copy.ojtCode;
        mutated = true;
        filtered.push(copy);
      } else {
        filtered.push(item);
      }
    }
    return { next: mutated ? filtered : list, mutated };
  };

  const sanitizeRoomMap = (rooms: unknown): { next: unknown; mutated: boolean } => {
    if (!isRecord(rooms)) return { next: rooms, mutated: false };
    let mutated = false;
    const nextRooms: Record<string, unknown> = {};
    for (const [k, room] of Object.entries(rooms)) {
      if (isRecord(room)) {
        const copy = { ...room };
        if ("linkedOjtCode" in copy) {
          delete copy.linkedOjtCode;
          mutated = true;
        }
        if (
          typeof copy.linkedContentId === "string" &&
          copy.linkedContentId.startsWith("cnt-ojt-")
        ) {
          copy.linkedContentId = null;
          mutated = true;
        }
        nextRooms[k] = copy;
      } else {
        nextRooms[k] = room;
      }
    }
    return { next: mutated ? nextRooms : rooms, mutated };
  };

  if (isRecord(candidate.draftJourney)) {
    const res = sanitizeActivityList(candidate.draftJourney.activities);
    if (res.mutated) {
      candidate.draftJourney = { ...candidate.draftJourney, activities: res.next };
      changed = true;
    }
  }

  if (Array.isArray(candidate.publishedJourneys)) {
    let pubMutated = false;
    const nextPub = candidate.publishedJourneys.map((j) => {
      if (!isRecord(j)) return j;
      const actRes = sanitizeActivityList(j.activities);
      const roomRes = sanitizeRoomMap(j.spaceOverridesSnapshot);
      if (actRes.mutated || roomRes.mutated) {
        pubMutated = true;
        return {
          ...j,
          activities: actRes.next,
          ...(j.spaceOverridesSnapshot !== undefined
            ? { spaceOverridesSnapshot: roomRes.next }
            : {}),
        };
      }
      return j;
    });
    if (pubMutated) {
      candidate.publishedJourneys = nextPub;
      changed = true;
    }
  }

  if (Array.isArray(candidate.programs)) {
    let progMutated = false;
    const nextProgs = candidate.programs.map((p) => {
      if (!isRecord(p)) return p;
      const actRes = sanitizeActivityList(p.draftActivities);
      if (actRes.mutated) {
        progMutated = true;
        return { ...p, draftActivities: actRes.next };
      }
      return p;
    });
    if (progMutated) {
      candidate.programs = nextProgs;
      changed = true;
    }
  }

  if (isRecord(candidate.virtualSpaces)) {
    const draftRes = sanitizeRoomMap(candidate.virtualSpaces.draftRooms);
    const pubRes = sanitizeRoomMap(candidate.virtualSpaces.publishedRooms);
    if (draftRes.mutated || pubRes.mutated) {
      candidate.virtualSpaces = {
        ...candidate.virtualSpaces,
        draftRooms: draftRes.next,
        publishedRooms: pubRes.next,
      };
      changed = true;
    }
  }

  if (Array.isArray(candidate.cohorts)) {
    let cohortMutated = false;
    const nextCohorts = candidate.cohorts.map((c) => {
      if (!isRecord(c) || !Array.isArray(c.roleAddons)) return c;
      const filteredAddons = c.roleAddons.filter(
        (a) =>
          !(
            isRecord(a) &&
            typeof a.extraContentId === "string" &&
            a.extraContentId.startsWith("cnt-ojt-")
          ),
      );
      if (filteredAddons.length !== c.roleAddons.length) {
        cohortMutated = true;
        return { ...c, roleAddons: filteredAddons };
      }
      return c;
    });
    if (cohortMutated) {
      candidate.cohorts = nextCohorts;
      changed = true;
    }
  }

  const removedActivityIds = new Set<string>();
  if (Array.isArray(candidate.hires)) {
    let hiresMutated = false;
    const nextHires = candidate.hires.map((h) => {
      if (!isRecord(h)) return h;
      if (Array.isArray(h.assignedActivities)) {
        for (const a of h.assignedActivities) {
          if (isLegacyOjtActivity(a) && isRecord(a) && typeof a.id === "string") {
            removedActivityIds.add(a.id);
          }
        }
      }
      const actRes = sanitizeActivityList(h.assignedActivities);
      let compMutated = false;
      let nextCompletions = h.completions;
      if (isRecord(h.completions) && removedActivityIds.size > 0) {
        const compCopy: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(h.completions)) {
          if (removedActivityIds.has(k)) {
            compMutated = true;
          } else {
            compCopy[k] = v;
          }
        }
        if (compMutated) nextCompletions = compCopy;
      }
      if (actRes.mutated || compMutated) {
        hiresMutated = true;
        return {
          ...h,
          assignedActivities: actRes.next,
          completions: nextCompletions,
        };
      }
      return h;
    });
    if (hiresMutated) {
      candidate.hires = nextHires;
      changed = true;
    }
  }

  if (isRecord(candidate.learningCheckpoints)) {
    let cpMutated = false;
    const nextCps: Record<string, unknown> = {};
    for (const [k, cp] of Object.entries(candidate.learningCheckpoints)) {
      if (
        isRecord(cp) &&
        ((typeof cp.contentId === "string" &&
          cp.contentId.startsWith("cnt-ojt-")) ||
          (typeof cp.activityId === "string" &&
            removedActivityIds.has(cp.activityId)))
      ) {
        cpMutated = true;
      } else {
        nextCps[k] = cp;
      }
    }
    if (cpMutated) {
      candidate.learningCheckpoints = nextCps;
      changed = true;
    }
  }

  if (isRecord(candidate.attendanceRecords) && removedActivityIds.size > 0) {
    let attMutated = false;
    const nextAtt: Record<string, unknown> = {};
    for (const [k, rec] of Object.entries(candidate.attendanceRecords)) {
      if (
        isRecord(rec) &&
        typeof rec.activityId === "string" &&
        removedActivityIds.has(rec.activityId)
      ) {
        attMutated = true;
      } else {
        nextAtt[k] = rec;
      }
    }
    if (attMutated) {
      candidate.attendanceRecords = nextAtt;
      changed = true;
    }
  }

  if (isRecord(candidate.projectSubmissions) && removedActivityIds.size > 0) {
    let subMutated = false;
    const nextSubs: Record<string, unknown> = {};
    for (const [k, sub] of Object.entries(candidate.projectSubmissions)) {
      if (
        isRecord(sub) &&
        typeof sub.activityId === "string" &&
        removedActivityIds.has(sub.activityId)
      ) {
        subMutated = true;
      } else {
        nextSubs[k] = sub;
      }
    }
    if (subMutated) {
      candidate.projectSubmissions = nextSubs;
      changed = true;
    }
  }

  // Backfill `writeId` for valid v3 payloads created prior to writeId introduction
  if (candidate.writeId === undefined && isPosInt(candidate.revision)) {
    candidate.writeId = `migrated-v3-r${candidate.revision}`;
    changed = true;
  }

  // Backfill per-content `editRevision` for valid v3 payloads (e.g., c48b08a)
  if (Array.isArray(candidate.contents)) {
    let contentsChanged = false;
    const migratedContents = candidate.contents.map((item) => {
      if (isRecord(item) && item.editRevision === undefined) {
        contentsChanged = true;
        return { ...item, editRevision: 1 };
      }
      return item;
    });
    if (contentsChanged) {
      candidate.contents = migratedContents;
      changed = true;
    }
  }

  // Backfill v4 Onboarding Builder fields for valid prior v3 payloads
  if (candidate.programs === undefined) {
    const draftActs =
      isRecord(candidate.draftJourney) &&
      Array.isArray(candidate.draftJourney.activities)
        ? (candidate.draftJourney.activities as JourneyActivity[])
        : undefined;
    const pubVersions = Array.isArray(candidate.publishedJourneys)
      ? candidate.publishedJourneys
          .map((j) => (isRecord(j) && isPosInt(j.version) ? j.version : null))
          .filter((v): v is number => v !== null)
      : [1];
    candidate.programs = createInitialPrograms(draftActs, pubVersions);
    candidate.activeProgramId = "prog-standard";
    changed = true;
  }
  if (
    candidate.activeProgramId === undefined &&
    Array.isArray(candidate.programs)
  ) {
    const firstProg = candidate.programs[0];
    candidate.activeProgramId =
      isRecord(firstProg) && isNonEmptyString(firstProg.id)
        ? firstProg.id
        : "prog-standard";
    changed = true;
  }
  if (candidate.virtualSpaces === undefined) {
    candidate.virtualSpaces = createInitialVirtualSpaceState();
    changed = true;
  }
  if (candidate.cohorts === undefined) {
    const existingHires = Array.isArray(candidate.hires)
      ? (candidate.hires as SyntheticHire[])
      : undefined;
    candidate.cohorts = createInitialCohorts(existingHires);
    changed = true;
  }
  if (candidate.attendanceRecords === undefined) {
    candidate.attendanceRecords = {};
    changed = true;
  }
  if (candidate.synchronousSeats === undefined) {
    candidate.synchronousSeats = {};
    changed = true;
  }

  if (!changed) {
    return null;
  }

  return isValidDemoState(candidate)
    ? { state: migrateLegacyCompany(candidate), migrated: true }
    : null;
}
