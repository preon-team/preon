import type {
  AuditEvent,
  BuildingFloor,
  ChecklistItem,
  CompletionRecord,
  ContentKind,
  ContentStatus,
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
  OjtCatalogEntry,
  OjtCode,
  OnboardingPhase,
  OrgDepartment,
  PreboardingConfig,
  ResubmitNoticeRecord,
  ReviewStatus,
  RoleMode,
  ScanState,
  StageId,
  SyntheticHire,
  SyntheticSource,
  TeamMemberProfile,
  WelcomeKitChoice,
  ZoneId,
} from "./contracts";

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
const OFFICE_SPOTS = new Set<TeamMemberProfile["officeSpotId"]>([
  "lobby",
  "hr-office",
  "team-library",
  "break-lounge",
  "ops-board",
  "handoff-lounge",
]);
const MEMBER_RELATIONS = new Set<TeamMemberProfile["relation"]>([
  "팀장",
  "사수",
  "버디",
  "인사 담당자",
]);
const OJT_CODES = new Set<OjtCode>(["OJT-01", "OJT-16", "OJT-27"]);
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
    OFFICE_SPOTS.has(value.officeSpotId as TeamMemberProfile["officeSpotId"])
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
    (value.ojtCode === undefined || OJT_CODES.has(value.ojtCode as OjtCode)) &&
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

function isValidOjtEntry(value: unknown): value is OjtCatalogEntry {
  if (!isRecord(value)) return false;
  return (
    isNonEmptyString(value.code) &&
    isNonEmptyString(value.title) &&
    typeof value.phase1Target === "boolean" &&
    (value.linkedContentId === null || isNonEmptyString(value.linkedContentId))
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
    (value.ojtCode === undefined || OJT_CODES.has(value.ojtCode as OjtCode)) &&
    typeof value.required === "boolean" &&
    ZONE_IDS.has(value.zoneId as ZoneId)
  );
}

function isValidJourneyVersion(
  value: unknown,
  contentIds: Set<string>,
  requirePublished: boolean,
): value is JourneyVersion {
  if (!isRecord(value)) return false;
  if (requirePublished && value.published !== true) return false;
  return (
    isPosInt(value.version) &&
    isNonEmptyString(value.title) &&
    typeof value.published === "boolean" &&
    (value.publishedAt === null || isString(value.publishedAt)) &&
    Array.isArray(value.activities) &&
    value.activities.every((act) => isValidActivity(act, contentIds))
  );
}

function isValidCompletion(value: unknown): value is CompletionRecord {
  if (!isRecord(value)) return false;
  return (
    isNonEmptyString(value.activityId) &&
    isString(value.completedAt) &&
    (value.channel === "journey" || value.channel === "space") &&
    isNonNegInt(value.attempts)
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
    isString(value.detail)
  );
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

  if (
    !Array.isArray(value.ojtCatalog) ||
    value.ojtCatalog.length === 0 ||
    !value.ojtCatalog.every(isValidOjtEntry)
  ) {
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
 * `writeId` or head c48b08a missing per-content `editRevision`) while preserving
 * 100% of existing business data (companyName, hires, documents, submissions,
 * completions, drafts, assignments, checkpoints, preboardingConfig, auditLogs).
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
    return { state: parsed, migrated: false };
  }

  if (!isRecord(parsed) || parsed.version !== 3) {
    return null;
  }

  let changed = false;
  const candidate: Record<string, unknown> = { ...parsed };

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

  if (!changed) {
    return null;
  }

  return isValidDemoState(candidate)
    ? { state: candidate, migrated: true }
    : null;
}
