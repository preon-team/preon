export type ScanState = "scanning" | "scan_passed" | "scan_failed";

export type ReviewStatus =
  | "pending_review"
  | "approved"
  | "revision_requested";

export type ReviewDecision = "approve" | "request_revision";

export type ResubmitReasonCode =
  | "scan_failed_retry"
  | "unreadable_file"
  | "missing_required_item";

export type DocumentErrorCode =
  | "session_required"
  | "access_denied"
  | "not_found"
  | "stale_version"
  | "invalid_state"
  | "idempotency_conflict"
  | "validation_failed";

export type DocumentErrorStatus = 401 | 403 | 404 | 409 | 422;

export type DocumentErrorShape = Error & {
  readonly status: DocumentErrorStatus;
  readonly code: DocumentErrorCode;
};

export type ReviewerActor = {
  actorId: string;
  tenantId: string;
  company: string;
  theme: "blue" | "green";
  label: string;
  sessionState: "active" | "revoked";
};

export type SubmissionView = {
  version: number;
  scanState: ScanState;
  checksum: string;
  submittedAt: string;
  // Protected preview text is only populated when caller is inside
  // document_reviewer_scope and the submission has scan_passed.
  safePreviewText: string | null;
};

export type ResubmitNoticeResult = {
  noticeId: string;
  failedSubmissionVersion: number;
  reasonCode: ResubmitReasonCode;
  status: "queued";
  createdAt: string;
};

export type DocumentListItem = {
  tenantId: string;
  documentId: string;
  hireCode: string;
  hireLabel: string;
  documentTitle: string;
  dueLabel: string;
  latestReceivedVersion: number;
  latestReceivedScanState: ScanState;
  latestReviewableVersion: number | null;
  latestApprovedVersion: number | null;
  reviewedVersion: number | null;
  reviewStatus: ReviewStatus;
  missionCompleted: boolean;
};

export type DocumentDetail = DocumentListItem & {
  revisionReason: string | null;
  submissions: ReadonlyArray<SubmissionView>;
  resubmitNotices: ReadonlyArray<ResubmitNoticeResult>;
};

export type ReviewCommand = {
  submissionVersion: number;
  decision: ReviewDecision;
  reason: string;
};

export type ReviewResult = {
  reviewedVersion: number;
  reviewStatus: ReviewStatus;
  approvedVersion: number | null;
  missionCompleted: boolean;
};

export type ResubmitNoticeCommand = {
  failedSubmissionVersion: number;
  reasonCode: ResubmitReasonCode;
};

// Isolated preview contract modeled on docs/04-engineering/API_SPEC.md (CA-02/CA-10).
// Production integration requires async HTTP transport, server-verified tenant/session
// enforcement, and real DB/Storage authorization checks.
export interface DocumentReviewPort {
  listDocuments(actor: ReviewerActor): ReadonlyArray<DocumentListItem>;
  readDocument(actor: ReviewerActor, documentId: string): DocumentDetail;
  submitReview(
    actor: ReviewerActor,
    documentId: string,
    command: ReviewCommand,
    idempotencyKey: string,
  ): ReviewResult;
  sendResubmitNotice(
    actor: ReviewerActor,
    documentId: string,
    command: ResubmitNoticeCommand,
  ): ResubmitNoticeResult;
}
