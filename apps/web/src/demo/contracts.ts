export type RoleMode = "CA" | "EM";
export type ContentKind = "A" | "B" | "C";
export type ContentStatus = "draft" | "approved" | "published";
export type StageId = "day1" | "week1" | "month1";
export type ZoneId =
  "lobby" | "team-library" | "ops-board" | "handoff-lounge" | "auditorium";
export type OjtCode = "OJT-01" | "OJT-16" | "OJT-27";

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
}

export interface JourneyVersion {
  version: number;
  title: string;
  published: boolean;
  publishedAt: string | null;
  activities: JourneyActivity[];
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
  channel: "journey" | "space";
  attempts: number;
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
  officeSpotId:
    | "lobby"
    | "hr-office"
    | "team-library"
    | "break-lounge"
    | "ops-board"
    | "handoff-lounge";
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
}

export interface DemoState {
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
}
