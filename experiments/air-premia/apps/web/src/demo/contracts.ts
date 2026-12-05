export type RoleMode = "CA" | "EM";
export type ContentKind = "A" | "B" | "C";
export type ContentStatus = "draft" | "approved" | "published";
export type StageId = "day1" | "week1" | "month1";
export type ZoneId =
  "lobby" | "team-library" | "ops-board" | "handoff-lounge" | "auditorium";
export type SpaceSpotId =
  | "lobby"
  | "hr-office"
  | "team-library"
  | "break-lounge"
  | "ops-board"
  | "handoff-lounge";
export type OjtCode = "OJT-01" | "OJT-16" | "OJT-27";

export type ActivityType =
  | "auditorium"
  | "office_explore"
  | "online_learning"
  | "offline_training"
  | "team_meeting"
  | "ojt_mission"
  | "project_task";

export type DeliveryMode = "online" | "offline" | "hybrid";

export type CompletionPolicy =
  | "learning_pass"
  | "auditorium_sessions"
  | "office_visit_pass"
  | "ojt_pass"
  | "admin_attendance"
  | "admin_review";

export interface ProgramStage {
  id: string;
  title: string;
  dayOffset: number;
  durationDays: number;
  legacyStageId: StageId;
}

export interface LearningChoice {
  id: string;
  label: string;
  correct: boolean;
  feedback: string;
}

export interface LearningStep {
  id: string;
  prompt: string;
  contextCard: string;
  choices: LearningChoice[];
  requesterReply?: string | undefined;
}

export interface LearningContent {
  id: string;
  title: string;
  kind: ContentKind;
  ojtCode?: OjtCode | undefined;
  sourceId: string;
  sourceTitle: string;
  generatedByMockAi: boolean;
  status: ContentStatus;
  version: number;
  editRevision: number;
  summaryCards: string[];
  steps: LearningStep[];
  updatedAt: string;
}

export interface SyntheticSource {
  id: string;
  title: string;
  classification: "approved_education";
  excerpt: string;
}

export interface OjtCatalogEntry {
  code: string;
  title: string;
  phase1Target: boolean;
  linkedContentId: string | null;
}

export interface JourneyActivity {
  id: string;
  stageId: StageId;
  contentId: string;
  title: string;
  kind: ContentKind;
  ojtCode?: OjtCode | undefined;
  required: boolean;
  zoneId: ZoneId;
  // v4 Onboarding Builder structured metadata
  stageKey?: string | undefined;
  activityType?: ActivityType | undefined;
  deliveryMode?: DeliveryMode | undefined;
  dayOffset?: number | undefined;
  startTime?: string | undefined;
  durationMinutes?: number | undefined;
  ownerName?: string | undefined;
  locationLabel?: string | undefined;
  completionPolicy?: CompletionPolicy | undefined;
  auditoriumCourseId?: string | undefined;
  description?: string | undefined;
}

export interface VirtualSpaceOverride {
  roomId: SpaceSpotId;
  label: string;
  shortTag: string;
  detail: string;
  npcName: string;
  linkedContentId: string | null;
  linkedOjtCode: OjtCode | null;
  guideMessage: string;
  visible: boolean;
}

export interface AuditoriumSessionItem {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  format: "video" | "slides" | "mission" | "summary";
  headline: string;
  leadCopy: string;
  bullets: string[];
  linkedContentId?: string | null | undefined;
  required: boolean;
  guideMessage: string;
}

export interface AuditoriumCourseConfig {
  id: string;
  title: string;
  ownerName: string;
  objective: string;
  linkedContentId: string;
  required: boolean;
  completionRule: "all_required_and_practice" | "practice_only";
  sessions: AuditoriumSessionItem[];
}

export interface VirtualSpaceState {
  draftRooms: Record<string, VirtualSpaceOverride>;
  publishedRooms: Record<string, VirtualSpaceOverride>;
  draftCourses: Record<string, AuditoriumCourseConfig>;
  publishedCourses: Record<string, AuditoriumCourseConfig>;
  dirty: boolean;
  lastPublishedAt: string | null;
}

export interface JourneyVersion {
  version: number;
  title: string;
  published: boolean;
  publishedAt: string | null;
  activities: JourneyActivity[];
  // v4 optional program & snapshot metadata
  programId?: string | undefined;
  stages?: ProgramStage[] | undefined;
  auditoriumCoursesSnapshot?:
    Record<string, AuditoriumCourseConfig> | undefined;
  spaceOverridesSnapshot?: Record<string, VirtualSpaceOverride> | undefined;
}

export interface OnboardingProgram {
  id: string;
  name: string;
  description: string;
  stages: ProgramStage[];
  draftActivities: JourneyActivity[];
  dirty: boolean;
  savedAt: string | null;
  publishedVersions: number[];
}

export interface CohortRoleAddon {
  department: string;
  extraContentId: string | null;
  extraActivityTitle: string | null;
  extraZoneId?: ZoneId | undefined;
}

export interface OnboardingCohort {
  id: string;
  name: string;
  startDate: string;
  status: "active" | "completed";
  programId: string;
  targetJourneyVersion: number | null;
  hireIds: string[];
  roleAddons: CohortRoleAddon[];
  createdAt: string;
}

export interface AttendanceRecord {
  key: string;
  hireId: string;
  assignedJourneyVersion: number;
  activityId: string;
  status: "pending" | "attended" | "absent" | "reviewed";
  confirmedBy: string;
  confirmedAt: string;
  note?: string | undefined;
}

export type ScanState = "none" | "passed" | "failed";
export type ReviewStatus =
  | "not_submitted"
  | "pending_review"
  | "approved"
  | "changes_requested"
  | "scan_failed";

export interface DocumentSubmission {
  version: number;
  fileName: string;
  scanState: "passed" | "failed";
  submittedAt: string;
}

export interface ResubmitNoticeRecord {
  noticeId: string;
  failedVersion: number;
  sentAt: string;
}

export interface HireDocument {
  id: string;
  hireId: string;
  title: string;
  required: boolean;
  category: "core" | "conditional";
  ownerLabel: string;
  materialGuide: string;
  triggerCondition?: string | undefined;
  dueLabel: string;
  latestReceivedVersion: number;
  latestReviewableVersion: number | null;
  latestApprovedVersion: number | null;
  scanState: ScanState;
  reviewStatus: ReviewStatus;
  revisionReason: string | null;
  reviewerAssigned: boolean;
  submissions: DocumentSubmission[];
  resubmitNotices: Record<string, ResubmitNoticeRecord>;
  resubmitNoticeCount: number;
}

export interface ChecklistItem {
  id: string;
  label: string;
  kind: "prep" | "external_contract";
  completed: boolean;
  contractVisited?: boolean | undefined;
  hrConfirmed?: boolean | undefined;
}

export interface CompletionRecord {
  activityId: string;
  completedAt: string;
  channel: "journey" | "space" | "admin_attendance" | "admin_review";
  attempts: number;
  confirmedBy?: string | undefined;
}

export interface LearningCheckpoint {
  hireId: string;
  activityId: string;
  assignedJourneyVersion: number;
  contentId: string;
  contentVersion: number;
  stepIndex: number;
  attempts: number;
  replyBox: string | null;
  updatedAt: string;
}

export interface TeamMemberProfile {
  id: string;
  name: string;
  relation: "팀장" | "사수" | "버디" | "인사 담당자";
  jobTitle: string;
  level: string;
  department: string;
  photo: string;
  workSummary: string;
  helpWhen: string;
  firstDayTime: string;
  firstDayPlace: string;
  officeSpotId: SpaceSpotId;
}

export interface OrgDepartment {
  name: string;
  teams: { name: string; description: string }[];
}

export interface BuildingFloor {
  floor: string;
  title: string;
  places: string;
}

export interface FirstDayEvent {
  id: string;
  time: string;
  title: string;
  place: string;
  personName: string;
  tasks: string[];
}

export interface PreboardingConfig {
  welcomeHeadline: string;
  welcomeSubcopy: string;
  companyIntro: string;
  mission: string;
  vision: string;
  teamIntroTitle: string;
  teamIntroSummary: string;
  teamDuties: { title: string; detail: string }[];
  departments: OrgDepartment[];
  floors: BuildingFloor[];
  teamMembers: TeamMemberProfile[];
  firstDayLocation: string;
  firstDayLocationsByDepartment?: { department: string; location: string }[];
  firstDayTime: string;
  firstDayDirections: string[];
  firstDayPrepItems: string;
  firstDaySchedule: FirstDayEvent[];
  welcomeKitEnabled: boolean;
  welcomeKitTitle: string;
  welcomeKitDescription: string;
}

export type OnboardingPhase = "preboarding" | "onboarding";
export type WelcomeKitChoice = "none" | "office_pickup" | "sample_delivery";

export interface SyntheticHire {
  id: string;
  code: string;
  name: string;
  roleTitle: string;
  department: string;
  startDate: string;
  hrContactName: string;
  offerSummary: string;
  offerAccepted: boolean;
  offerAcceptedAt: string | null;
  offerSignatureName: string | null;
  onboardingPhase: OnboardingPhase;
  preboardingStep: number;
  preboardingCompletedSteps: number[];
  preboardingFinished: boolean;
  welcomeKitChoice: WelcomeKitChoice;
  assignedJourneyVersion: number | null;
  assignedAt: string | null;
  spaceEnabled: boolean;
  assignedActivities: JourneyActivity[];
  completions: Record<string, CompletionRecord>;
  discoveredSpaces: string[];
  checklist: ChecklistItem[];
}

export interface AuditEvent {
  id: string;
  timestamp: string;
  actorRole: RoleMode;
  actorName: string;
  action: string;
  detail: string;
  adminContext?: { hireId?: string; documentId?: string; occurredAt: string; version?: number;
    before?: string; after?: string; href?: string } | undefined;
}

export type DemoAdminRole = "관리자" | "HR" | "서류 검수자" | "교육 담당자" | "현업 팀장";
export interface DemoAdminMember {
  id: string;
  name: string;
  email: string;
  role: DemoAdminRole;
  scope: string;
  backup: string;
  status: "active" | "invited";
}
export interface DemoWorksite {
  id: string;
  name: string;
  location: string;
  time: string;
  contact: string;
}
export interface DemoHireOperations {
  siteId: string;
  status: "scheduled" | "postponed" | "cancelled";
  documentDue: string;
  scheduleAnchor: string;
  scheduleDates: Record<string, string>;
  sessionOverrides?: Record<string, { owner: string; location: string; time?: string }>;
  arrivalOverride?: { location: string; time: string; contact: string };
  notice?: { text: string; status: "pending" | "delivered"; recordedAt?: string; acknowledgedAt?: string };
}
export interface DemoAdminOperations {
  workflow?: {
    hires?: Record<string, {
      mentor: string;
      accessReady: boolean;
      teamBriefed: boolean;
      firstWork: string;
      readyAt?: string;
      minutes: Partial<Record<"preparation" | "guidance" | "questions" | "feedback", number>>;
    }>;
    inquiries?: { id: string; question: string; topic: string; contentId: string; status: "open" | "planned" | "updated"; createdAt: string; cohortId?: string; publishedVersion?: number }[];
    cohortReviews?: Record<string, { owner: string; due: string; notes: string; recordedAt: string }>;
    dependencies?: Record<string, { title: string; owner: string; daysBefore: number }[]>;
  };
  contentReviews?: Record<string, { owner: string; reviewedAt: string; nextReview: string }>;
  profile?: { name: string; contact: string; defaultCohort: string; defaultSite: string; digestTime: string; documents: boolean; attendance: boolean; pinnedFilters?: string };
  site?: { displayName: string; logoPath: string; contact: string; defaultProgram: string; noticeTemplate: string; worksites: DemoWorksite[] };
  members?: DemoAdminMember[];
  hires?: Record<string, DemoHireOperations>;
  makeup?: Record<string, { date: string; owner: string; completed: boolean }>;
}
export interface DemoState {
  adminOperations?: DemoAdminOperations;
  version: number;
  revision: number;
  writeId: string;
  resetEpoch: number;
  companyName: string;
  activeHireId: string;
  reviewerAccessMode: "assigned" | "unassigned";
  preboardingConfig: PreboardingConfig;
  sources: SyntheticSource[];
  contents: LearningContent[];
  ojtCatalog: OjtCatalogEntry[];
  draftJourney: JourneyVersion;
  publishedJourneys: JourneyVersion[];
  hires: SyntheticHire[];
  documents: HireDocument[];
  learningCheckpoints: Record<string, LearningCheckpoint>;
  auditLogs: AuditEvent[];
  // v4 Onboarding Builder unified state (single-store, backwards-compatible)
  programs: OnboardingProgram[];
  activeProgramId: string;
  virtualSpaces: VirtualSpaceState;
  cohorts: OnboardingCohort[];
  attendanceRecords: Record<string, AttendanceRecord>;
  synchronousSeats: Record<string, Record<string, string>>;
}
