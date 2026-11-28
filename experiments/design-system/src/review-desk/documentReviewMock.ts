import type {
  DocumentDetail,
  DocumentErrorCode,
  DocumentErrorShape,
  DocumentErrorStatus,
  DocumentListItem,
  DocumentReviewPort,
  ResubmitNoticeCommand,
  ResubmitNoticeResult,
  ReviewCommand,
  ReviewResult,
  ReviewStatus,
  ReviewerActor,
  ScanState,
} from "./contract";

export class DocumentContractError extends Error implements DocumentErrorShape {
  readonly status: DocumentErrorStatus;
  readonly code: DocumentErrorCode;

  constructor(
    status: DocumentErrorStatus,
    code: DocumentErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "DocumentContractError";
    this.status = status;
    this.code = code;
  }
}

export const reviewerActors: ReadonlyArray<ReviewerActor> = [
  {
    actorId: "mock-ca-a-assigned",
    tenantId: "mock-tenant-a",
    company: "모의 기업 A",
    theme: "blue",
    label: "모의 기업 A · 지정 검수자",
    sessionState: "active",
  },
  {
    actorId: "mock-ca-a-unassigned",
    tenantId: "mock-tenant-a",
    company: "모의 기업 A",
    theme: "blue",
    label: "모의 기업 A · 비지정 관리자",
    sessionState: "active",
  },
  {
    actorId: "mock-ca-b-assigned",
    tenantId: "mock-tenant-b",
    company: "모의 기업 B",
    theme: "green",
    label: "모의 기업 B · 지정 검수자",
    sessionState: "active",
  },
  {
    actorId: "mock-ca-a-revoked",
    tenantId: "mock-tenant-a",
    company: "모의 기업 A",
    theme: "blue",
    label: "모의 기업 A · 회수된 세션",
    sessionState: "revoked",
  },
];

type StoredSubmission = {
  version: number;
  scanState: ScanState;
  checksum: string;
  submittedAt: string;
  protectedPreviewText: string;
};

type StoredDocument = {
  tenantId: string;
  documentId: string;
  hireCode: string;
  hireLabel: string;
  documentTitle: string;
  dueLabel: string;
  assignedReviewerIds: ReadonlyArray<string>;
  latestReceivedVersion: number;
  latestReviewableVersion: number | null;
  latestApprovedVersion: number | null;
  reviewedVersion: number | null;
  reviewStatus: ReviewStatus;
  revisionReason: string | null;
  missionCompleted: boolean;
  submissions: StoredSubmission[];
  resubmitNotices: ResubmitNoticeResult[];
};

function createInitialDocuments(): StoredDocument[] {
  return [
    {
      tenantId: "mock-tenant-a",
      documentId: "doc-a-01",
      hireCode: "HIRE-A-01",
      hireLabel: "합성 입사자 A-1",
      documentTitle: "입사 확인서",
      dueLabel: "입사 3일 전",
      assignedReviewerIds: ["mock-ca-a-assigned"],
      latestReceivedVersion: 1,
      latestReviewableVersion: 1,
      latestApprovedVersion: null,
      reviewedVersion: null,
      reviewStatus: "pending_review",
      revisionReason: null,
      missionCompleted: false,
      submissions: [
        {
          version: 1,
          scanState: "scan_passed",
          checksum: "sha256:mock-a01-v1",
          submittedAt: "2026-11-28T09:10:00Z",
          protectedPreviewText:
            "[합성 서류 원문] HIRE-A-01 입사 확인서 v1 · 필수 항목 확인 완료",
        },
      ],
      resubmitNotices: [],
    },
    {
      tenantId: "mock-tenant-a",
      documentId: "doc-a-02",
      hireCode: "HIRE-A-02",
      hireLabel: "합성 입사자 A-2",
      documentTitle: "보안 서약서",
      dueLabel: "입사 2일 전",
      assignedReviewerIds: ["mock-ca-a-assigned"],
      latestReceivedVersion: 2,
      latestReviewableVersion: 1,
      latestApprovedVersion: 1,
      reviewedVersion: 1,
      reviewStatus: "approved",
      revisionReason: null,
      missionCompleted: true,
      submissions: [
        {
          version: 1,
          scanState: "scan_passed",
          checksum: "sha256:mock-a02-v1",
          submittedAt: "2026-11-27T10:00:00Z",
          protectedPreviewText:
            "[합성 서류 원문] HIRE-A-02 보안 서약서 v1 · 기승인 정상본",
        },
        {
          version: 2,
          scanState: "scan_failed",
          checksum: "sha256:mock-a02-v2-quarantined",
          submittedAt: "2026-11-28T11:20:00Z",
          protectedPreviewText:
            "NEVER_EXPOSE_QUARANTINED_RAW_OR_SCANNER_DETAIL",
        },
      ],
      resubmitNotices: [],
    },
    {
      tenantId: "mock-tenant-a",
      documentId: "doc-a-03",
      hireCode: "HIRE-A-03",
      hireLabel: "합성 입사자 A-3",
      documentTitle: "급여 계좌 사본",
      dueLabel: "입사 1일 전",
      assignedReviewerIds: ["mock-ca-a-assigned"],
      latestReceivedVersion: 2,
      latestReviewableVersion: 1,
      latestApprovedVersion: null,
      reviewedVersion: null,
      reviewStatus: "pending_review",
      revisionReason: null,
      missionCompleted: false,
      submissions: [
        {
          version: 1,
          scanState: "scan_passed",
          checksum: "sha256:mock-a03-v1",
          submittedAt: "2026-11-27T15:00:00Z",
          protectedPreviewText:
            "[합성 서류 원문] HIRE-A-03 계좌 사본 v1 · 스캔 통과 구버전",
        },
        {
          version: 2,
          scanState: "scanning",
          checksum: "sha256:mock-a03-v2-pending",
          submittedAt: "2026-11-28T12:05:00Z",
          protectedPreviewText: "NEVER_EXPOSE_UNSCANNED_FILE_BYTES",
        },
      ],
      resubmitNotices: [],
    },
    {
      tenantId: "mock-tenant-b",
      documentId: "doc-b-01",
      hireCode: "HIRE-B-01",
      hireLabel: "합성 입사자 B-1",
      documentTitle: "입사 확인서",
      dueLabel: "입사 4일 전",
      assignedReviewerIds: ["mock-ca-b-assigned"],
      latestReceivedVersion: 1,
      latestReviewableVersion: 1,
      latestApprovedVersion: null,
      reviewedVersion: null,
      reviewStatus: "pending_review",
      revisionReason: null,
      missionCompleted: false,
      submissions: [
        {
          version: 1,
          scanState: "scan_passed",
          checksum: "sha256:mock-b01-v1",
          submittedAt: "2026-11-28T08:30:00Z",
          protectedPreviewText:
            "[합성 서류 원문] HIRE-B-01 입사 확인서 v1 · 모의 기업 B 전용",
        },
      ],
      resubmitNotices: [],
    },
  ];
}

export function createDocumentReviewMock() {
  const docs = createInitialDocuments();
  const byKey = new Map(
    docs.map((doc) => [`${doc.tenantId}:${doc.documentId}`, doc]),
  );
  const reviewIdempotency = new Map<
    string,
    { fingerprint: string; result: ReviewResult }
  >();
  let noticeSequence = 0;

  function requireActiveSession(actor: ReviewerActor) {
    if (actor.sessionState !== "active") {
      throw new DocumentContractError(
        401,
        "session_required",
        "모의 401 session_required: 회수되거나 만료된 세션입니다. 다시 인증해 주세요.",
      );
    }
  }

  function findTenantScopedDocument(
    actor: ReviewerActor,
    documentId: string,
  ): StoredDocument {
    requireActiveSession(actor);
    const doc = byKey.get(`${actor.tenantId}:${documentId}`);
    if (!doc) {
      // Non-disclosure for cross-tenant or non-existent objects (404, 0 protected bytes).
      throw new DocumentContractError(
        404,
        "not_found",
        "모의 404 not_found: 조회할 수 있는 서류를 찾을 수 없습니다.",
      );
    }
    if (!doc.assignedReviewerIds.includes(actor.actorId)) {
      // Same-tenant unassigned Company Admin: 403 access_denied, 0 protected bytes.
      throw new DocumentContractError(
        403,
        "access_denied",
        "모의 403 access_denied: 지정 검수 범위(document_reviewer_scope)에 포함되지 않아 보호 서류에 접근할 수 없습니다.",
      );
    }
    return doc;
  }

  function toListItem(doc: StoredDocument): DocumentListItem {
    const latest = doc.submissions.find(
      (item) => item.version === doc.latestReceivedVersion,
    )!;
    return {
      tenantId: doc.tenantId,
      documentId: doc.documentId,
      hireCode: doc.hireCode,
      hireLabel: doc.hireLabel,
      documentTitle: doc.documentTitle,
      dueLabel: doc.dueLabel,
      latestReceivedVersion: doc.latestReceivedVersion,
      latestReceivedScanState: latest.scanState,
      latestReviewableVersion: doc.latestReviewableVersion,
      latestApprovedVersion: doc.latestApprovedVersion,
      reviewedVersion: doc.reviewedVersion,
      reviewStatus: doc.reviewStatus,
      missionCompleted: doc.missionCompleted,
    };
  }

  const port: DocumentReviewPort = {
    listDocuments(actor) {
      requireActiveSession(actor);
      // Enforce both tenant isolation and document_reviewer_scope on queue listing
      // so unassigned Company Admins receive 0 out-of-scope document metadata rows.
      return docs
        .filter(
          (doc) =>
            doc.tenantId === actor.tenantId &&
            doc.assignedReviewerIds.includes(actor.actorId),
        )
        .map((doc) => toListItem(doc));
    },

    readDocument(actor, documentId): DocumentDetail {
      const doc = findTenantScopedDocument(actor, documentId);
      return {
        ...toListItem(doc),
        revisionReason: doc.revisionReason,
        submissions: doc.submissions.map((item) => ({
          version: item.version,
          scanState: item.scanState,
          checksum: item.checksum,
          submittedAt: item.submittedAt,
          safePreviewText:
            item.scanState === "scan_passed" ? item.protectedPreviewText : null,
        })),
        resubmitNotices: doc.resubmitNotices.map((notice) => ({ ...notice })),
      };
    },

    submitReview(actor, documentId, command, idempotencyKey): ReviewResult {
      const doc = findTenantScopedDocument(actor, documentId);
      const normalizedReason = command.reason.trim();
      const key = JSON.stringify([
        actor.tenantId,
        actor.actorId,
        "document_review",
        documentId,
        idempotencyKey,
      ]);
      const fingerprint = JSON.stringify([
        command.submissionVersion,
        command.decision,
        normalizedReason,
      ]);
      const existing = reviewIdempotency.get(key);
      if (existing) {
        if (existing.fingerprint !== fingerprint) {
          throw new DocumentContractError(
            409,
            "idempotency_conflict",
            "모의 409 idempotency_conflict: 같은 요청 키에 다른 검수 내용이 전달되었습니다.",
          );
        }
        return { ...existing.result };
      }

      const latest = doc.submissions.find(
        (item) => item.version === doc.latestReceivedVersion,
      )!;
      if (command.submissionVersion !== doc.latestReceivedVersion) {
        throw new DocumentContractError(
          409,
          "stale_version",
          `모의 409 stale_version: 선택한 v${command.submissionVersion}은 최신 접수본(v${doc.latestReceivedVersion})과 일치하지 않습니다. 최신 상태를 다시 확인하세요.`,
        );
      }
      if (
        doc.latestReviewableVersion !== doc.latestReceivedVersion ||
        latest.scanState !== "scan_passed"
      ) {
        throw new DocumentContractError(
          409,
          "invalid_state",
          `모의 409 invalid_state: 최신 접수본 v${doc.latestReceivedVersion}이 검사 통과 상태가 아니므로 검수할 수 없습니다.`,
        );
      }

      // A submission version can only be decided once. Conflicting or duplicate decisions
      // under a new idempotency key are rejected until a newer scan_passed submission arrives.
      if (
        doc.reviewStatus !== "pending_review" ||
        doc.reviewedVersion === command.submissionVersion
      ) {
        throw new DocumentContractError(
          409,
          "invalid_state",
          doc.reviewStatus === "approved"
            ? `모의 409 invalid_state: v${command.submissionVersion}은 이미 승인 완료된 제출본입니다. 새 제출본이 접수된 후에만 재검수할 수 있습니다.`
            : `모의 409 invalid_state: v${command.submissionVersion}은 이미 보완 요청 처리되었습니다. 입사자의 새 제출본 접수·검사 통과 후 검수를 재개하세요.`,
        );
      }

      if (command.decision === "request_revision" && !normalizedReason) {
        throw new DocumentContractError(
          422,
          "validation_failed",
          "모의 422 validation_failed: 보완 요청 시 입사자에게 안내할 사유를 입력해 주세요.",
        );
      }

      doc.reviewedVersion = command.submissionVersion;
      if (command.decision === "approve") {
        doc.latestApprovedVersion = command.submissionVersion;
        doc.reviewStatus = "approved";
        doc.revisionReason = null;
        doc.missionCompleted = true;
      } else {
        doc.reviewStatus = "revision_requested";
        doc.revisionReason = normalizedReason;
      }

      const result: ReviewResult = {
        reviewedVersion: command.submissionVersion,
        reviewStatus: doc.reviewStatus,
        approvedVersion: doc.latestApprovedVersion,
        missionCompleted: doc.missionCompleted,
      };
      reviewIdempotency.set(key, { fingerprint, result });
      return { ...result };
    },

    sendResubmitNotice(
      actor,
      documentId,
      command: ResubmitNoticeCommand,
    ): ResubmitNoticeResult {
      const doc = findTenantScopedDocument(actor, documentId);
      if (command.failedSubmissionVersion !== doc.latestReceivedVersion) {
        throw new DocumentContractError(
          409,
          "stale_version",
          `모의 409 stale_version: 안내 대상 v${command.failedSubmissionVersion}은 현재 최신 접수본(v${doc.latestReceivedVersion})이 아닙니다.`,
        );
      }
      const latest = doc.submissions.find(
        (item) => item.version === doc.latestReceivedVersion,
      )!;
      if (latest.scanState !== "scan_failed") {
        throw new DocumentContractError(
          409,
          "invalid_state",
          `모의 409 invalid_state: 최신 접수본 v${doc.latestReceivedVersion}은 검사 실패 상태가 아닙니다.`,
        );
      }

      // Unique (tenant_id, document_id, failed_submission_version): idempotent convergence.
      const existing = doc.resubmitNotices.find(
        (notice) =>
          notice.failedSubmissionVersion === command.failedSubmissionVersion,
      );
      if (existing) {
        return { ...existing };
      }

      noticeSequence += 1;
      const notice: ResubmitNoticeResult = {
        noticeId: `mock-notice-${doc.documentId}-v${command.failedSubmissionVersion}-${noticeSequence}`,
        failedSubmissionVersion: command.failedSubmissionVersion,
        reasonCode: command.reasonCode,
        status: "queued",
        createdAt: "2026-11-28T16:58:00Z",
      };
      // Does NOT modify 3 pointers, reviewStatus, or missionCompleted.
      doc.resubmitNotices.push(notice);
      return { ...notice };
    },
  };

  function simulateIncomingSubmission(
    tenantId: string,
    documentId: string,
    scanState: ScanState,
  ) {
    const doc = byKey.get(`${tenantId}:${documentId}`);
    if (!doc) return;
    const nextVersion = doc.latestReceivedVersion + 1;
    doc.latestReceivedVersion = nextVersion;
    if (scanState === "scan_passed") {
      doc.latestReviewableVersion = nextVersion;
      doc.reviewStatus = "pending_review";
    }
    doc.submissions.push({
      version: nextVersion,
      scanState,
      checksum: `sha256:mock-${documentId}-v${nextVersion}-${scanState}`,
      submittedAt: "2026-11-28T16:59:00Z",
      protectedPreviewText:
        scanState === "scan_passed"
          ? `[합성 서류 원문] ${doc.hireCode} ${doc.documentTitle} v${nextVersion} · 재제출 스캔 통과본`
          : "NEVER_EXPOSE_UNSCANNED_OR_FAILED_BYTES",
    });
  }

  return { port, simulateIncomingSubmission };
}
