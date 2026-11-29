export type RoleMode = "CA" | "EM";
export type ContentKind = "A" | "B" | "C";
export type ContentStatus = "draft" | "approved" | "published";
export type StageId = "day1" | "week1" | "month1";
export type ZoneId = "lobby" | "team-library" | "ops-board" | "handoff-lounge";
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

export interface SyntheticHire {
  id: string;
  code: string;
  name: string;
  roleTitle: string;
  department: string;
  startDate: string;
  hrContactName: string;
  offerAccepted: boolean;
  offerAcceptedAt: string | null;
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
  resetEpoch: number;
  companyName: string;
  activeHireId: string;
  reviewerAccessMode: "assigned" | "unassigned";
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
