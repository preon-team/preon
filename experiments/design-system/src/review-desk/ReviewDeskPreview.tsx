import { useEffect, useRef, useState } from "react";
import { Modal } from "../components/ui/modal";
import { TextField } from "../components/ui/text-field";
import { Action, Section, Status } from "../shared";
import type {
  DocumentDetail,
  DocumentListItem,
  ResubmitReasonCode,
  ReviewDecision,
  ReviewerActor,
  ScanState,
} from "./contract";
import {
  DocumentContractError,
  createDocumentReviewMock,
  reviewerActors,
} from "./documentReviewMock";
import "./review-desk.css";

type View = "CA-02" | "CA-10";
type FilterKey = "all" | "pending" | "revision" | "blocked_scan" | "approved";

const views: ReadonlyArray<{ id: View; label: string }> = [
  { id: "CA-02", label: "서류 검수 목록" },
  { id: "CA-10", label: "서류 검수 상세" },
];

const scanLabel: Record<ScanState, string> = {
  scanning: "검사 중(격리)",
  scan_passed: "검사 통과",
  scan_failed: "검사 실패(격리)",
};

const reviewStatusLabel = {
  pending_review: "검수 대기",
  approved: "승인 완료",
  revision_requested: "보완 요청",
} as const;

const reasonOptions: ReadonlyArray<{
  code: ResubmitReasonCode;
  label: string;
}> = [
  {
    code: "scan_failed_retry",
    label: "보안 검사 미통과 — 정상 파일로 다시 제출 안내",
  },
  {
    code: "unreadable_file",
    label: "파일 손상·판독 불가 — 재제출 안내",
  },
  {
    code: "missing_required_item",
    label: "필수 항목 누락 — 재제출 안내",
  },
];

function readView(): View {
  return location.hash === "#CA-10" ? "CA-10" : "CA-02";
}

export function ReviewDeskPreview() {
  const [view, setView] = useState<View>(readView);
  const [actorId, setActorId] = useState(reviewerActors[0].actorId);
  const [selectedDocId, setSelectedDocId] = useState("doc-a-01");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterKey>("all");
  const [tick, setTick] = useState(0);
  const [mock] = useState(createDocumentReviewMock);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const previousView = useRef(view);

  const actor: ReviewerActor =
    reviewerActors.find((item) => item.actorId === actorId) ??
    reviewerActors[0];
  const screen = views.find((item) => item.id === view)!;

  useEffect(() => {
    function onHashChange() {
      setView(readView());
    }
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    document.title = `${screen.label} · PreOn CA Review Desk`;
    if (previousView.current !== view) {
      headingRef.current?.focus();
      previousView.current = view;
    }
  }, [screen, view]);

  let listError: string | null = null;
  let items: ReadonlyArray<DocumentListItem> = [];
  try {
    items = mock.port.listDocuments(actor);
  } catch (error) {
    listError =
      error instanceof Error ? error.message : "목록을 불러오지 못했습니다.";
  }

  function handleActorChange(nextActorId: string) {
    const nextActor =
      reviewerActors.find((item) => item.actorId === nextActorId) ??
      reviewerActors[0];
    setActorId(nextActorId);
    if (nextActor.tenantId !== actor.tenantId) {
      setSelectedDocId(
        nextActor.tenantId === "mock-tenant-b" ? "doc-b-01" : "doc-a-01",
      );
    }
    setSearch("");
    setFilter("all");
  }

  function openDetail(documentId: string) {
    setSelectedDocId(documentId);
    location.hash = "CA-10";
  }

  return (
    <div
      className="app review-desk"
      data-role="CA"
      data-theme={actor.theme}
      data-tick={tick}
    >
      <a
        className="skip"
        href="#rd-heading"
        onClick={(event) => {
          event.preventDefault();
          headingRef.current?.focus();
        }}
      >
        본문으로 이동
      </a>

      <header className="rd-toolbar">
        <div className="rd-brand">
          <a className="rd-wordmark" href="./#CA-02">
            PreOn
          </a>
          <Status>실험 · 계약 Mock · 합성 데이터</Status>
        </div>
        <label className="rd-actor-label">
          검수자 · 세션
          <select
            aria-label="검수자 · 세션"
            value={actorId}
            onChange={(event) => handleActorChange(event.target.value)}
          >
            {reviewerActors.map((item) => (
              <option key={item.actorId} value={item.actorId}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
      </header>

      <main className="rd-shell">
        <nav aria-label="관리자 서류 검수">
          {views.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              aria-current={view === item.id ? "page" : undefined}
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="rd-heading">
          <small>
            {actor.company} · {screen.id}
          </small>
          <h1 id="rd-heading" tabIndex={-1} ref={headingRef}>
            {screen.label}
          </h1>
        </div>

        {view === "CA-02" ? (
          <DocumentQueue
            items={items}
            listError={listError}
            search={search}
            filter={filter}
            onSearchChange={setSearch}
            onFilterChange={setFilter}
            onOpenDetail={openDetail}
          />
        ) : (
          <DocumentDetailDesk
            key={`${actor.actorId}:${selectedDocId}`}
            actor={actor}
            documentId={selectedDocId}
            mock={mock}
            onMutate={() => setTick((value) => value + 1)}
          />
        )}
      </main>
    </div>
  );
}

function DocumentQueue({
  items,
  listError,
  search,
  filter,
  onSearchChange,
  onFilterChange,
  onOpenDetail,
}: {
  items: ReadonlyArray<DocumentListItem>;
  listError: string | null;
  search: string;
  filter: FilterKey;
  onSearchChange: (value: string) => void;
  onFilterChange: (value: FilterKey) => void;
  onOpenDetail: (documentId: string) => void;
}) {
  if (listError) {
    return (
      <Section title="세션 확인 필요">
        <div className="rd-alert" role="alert">
          {listError}
        </div>
        <p>
          회수된 세션에서는 보호 서류 목록과 원문 바이트를 반환하지 않습니다.
        </p>
      </Section>
    );
  }

  const normalized = search.trim();
  const filtered = items.filter((item) => {
    const matchesSearch =
      !normalized ||
      item.hireLabel.includes(normalized) ||
      item.documentTitle.includes(normalized) ||
      item.hireCode.includes(normalized);
    if (!matchesSearch) return false;
    if (filter === "pending") {
      return (
        item.reviewStatus === "pending_review" &&
        item.latestReceivedScanState === "scan_passed" &&
        item.latestReviewableVersion === item.latestReceivedVersion
      );
    }
    if (filter === "revision") {
      return item.reviewStatus === "revision_requested";
    }
    if (filter === "blocked_scan") {
      return item.latestReceivedScanState !== "scan_passed";
    }
    if (filter === "approved") {
      return item.reviewStatus === "approved";
    }
    return true;
  });

  const filters: ReadonlyArray<{ id: FilterKey; label: string }> = [
    { id: "all", label: `전체 (${items.length})` },
    { id: "pending", label: "검수 가능" },
    { id: "revision", label: "보완 대기" },
    { id: "blocked_scan", label: "검사 대기·실패" },
    { id: "approved", label: "승인 완료" },
  ];

  return (
    <div className="rd-grid">
      <Section title="서류 검수 대기열 (CA-02)">
        <div className="rd-controls">
          <TextField
            label="입사자 · 서류 검색"
            placeholder="합성 입사자 또는 서류명을 입력하세요"
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
          />
          <div className="rd-filters" role="group" aria-label="상태 필터">
            {filters.map((item) => (
              <button
                key={item.id}
                type="button"
                className="rd-filter-btn"
                aria-pressed={filter === item.id}
                onClick={() => onFilterChange(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {items.length === 0 ? (
          <p role="status">
            지정 검수 범위(document_reviewer_scope)에 배정된 서류가 없습니다.
            비지정 대상의 서류 메타데이터와 원문은 노출되지 않습니다.
          </p>
        ) : filtered.length === 0 ? (
          <p role="status">조건에 맞는 합성 서류가 없습니다.</p>
        ) : (
          <ul className="rd-list">
            {filtered.map((item) => (
              <li key={item.documentId} className="rd-card">
                <div className="rd-card-main">
                  <strong>
                    {item.hireLabel} · {item.documentTitle}
                  </strong>
                  <div className="rd-meta">
                    <Status good={item.reviewStatus === "approved"}>
                      {reviewStatusLabel[item.reviewStatus]}
                    </Status>
                    <Status good={item.latestReceivedScanState === "scan_passed"}>
                      최신 v{item.latestReceivedVersion}{" "}
                      {scanLabel[item.latestReceivedScanState]}
                    </Status>
                    <span>
                      검수 가능{" "}
                      {item.latestReviewableVersion !== null
                        ? `v${item.latestReviewableVersion}`
                        : "없음"}{" "}
                      · 승인본{" "}
                      {item.latestApprovedVersion !== null
                        ? `v${item.latestApprovedVersion}`
                        : "없음"}
                    </span>
                  </div>
                </div>
                <Action onClick={() => onOpenDetail(item.documentId)}>
                  {`${item.hireLabel} 검수 상세 열기`}
                </Action>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="CA-02 · CA-10 계약 요약">
        <p>
          서류 3포인터(최신 접수본 · 최신 검수 가능본 · 승인본)를 분리해
          관리합니다.
        </p>
        <p>
          검수 목록과 상세 모두 <code>document_reviewer_scope</code>에 지정된
          담당자에게만 반환되며, 비지정 관리자는 목록 0건·직접 접근 403(보호
          바이트 0)으로 차단됩니다.
        </p>
        <p>
          동일 제출본은 1회만 판정할 수 있으며, 승인·보완 이후에는 입사자의 새
          정상본이 접수되어야 검수를 재개합니다(기존 승인 이력·완료 미션 보존).
        </p>
      </Section>
    </div>
  );
}

function DocumentDetailDesk({
  actor,
  documentId,
  mock,
  onMutate,
}: {
  actor: ReviewerActor;
  documentId: string;
  mock: ReturnType<typeof createDocumentReviewMock>;
  onMutate: () => void;
}) {
  const [detail, setDetail] = useState<DocumentDetail | null>(() => {
    try {
      return mock.port.readDocument(actor, documentId);
    } catch {
      return null;
    }
  });
  const [loadError, setLoadError] = useState<string | null>(() => {
    try {
      mock.port.readDocument(actor, documentId);
      return null;
    } catch (error) {
      return error instanceof Error
        ? error.message
        : "서류를 불러오지 못했습니다.";
    }
  });
  const [viewedVersion, setViewedVersion] = useState<number>(
    () => detail?.latestReceivedVersion ?? 1,
  );
  const [revisionReason, setRevisionReason] = useState("");
  const [reasonCode, setReasonCode] =
    useState<ResubmitReasonCode>("scan_failed_retry");
  const [statusMessage, setStatusMessage] = useState("");
  const [confirmDecision, setConfirmDecision] = useState<ReviewDecision | null>(
    null,
  );
  const pendingReviewKey = useRef<string | null>(null);

  function refreshFromServer(syncViewedVersion: boolean) {
    try {
      const fresh = mock.port.readDocument(actor, documentId);
      setDetail(fresh);
      setLoadError(null);
      if (syncViewedVersion) {
        setViewedVersion(fresh.latestReceivedVersion);
      }
      onMutate();
    } catch (error) {
      setDetail(null);
      setLoadError(
        error instanceof Error ? error.message : "서류를 불러오지 못했습니다.",
      );
    }
  }

  if (loadError || !detail) {
    return (
      <Section title="접근 차단 (보호 바이트 0)">
        <div className="rd-alert" role="alert">
          {loadError ?? "서류를 조회할 수 없습니다."}
        </div>
        <p>
          인가되지 않은 검수자·타 기업·회수 세션에는 서류 원문과 검수 명령을
          제공하지 않습니다.
        </p>
        <a href="#CA-02">서류 검수 목록으로 돌아가기</a>
      </Section>
    );
  }

  const latestSubmission = detail.submissions.find(
    (item) => item.version === detail.latestReceivedVersion,
  )!;
  const isLatestFailed = latestSubmission.scanState === "scan_failed";
  const isCurrentVersionDecided =
    detail.reviewStatus !== "pending_review" &&
    detail.reviewedVersion === viewedVersion;

  function executeReview(decision: ReviewDecision) {
    const key = pendingReviewKey.current ?? crypto.randomUUID();
    pendingReviewKey.current = key;
    try {
      const result = mock.port.submitReview(
        actor,
        documentId,
        {
          submissionVersion: viewedVersion,
          decision,
          reason: decision === "request_revision" ? revisionReason : "",
        },
        key,
      );
      pendingReviewKey.current = null;
      setConfirmDecision(null);
      refreshFromServer(true);
      setStatusMessage(
        result.reviewStatus === "approved"
          ? `v${result.reviewedVersion} 승인을 저장했습니다. 연결 미션 이수 상태가 반영되었습니다.`
          : `v${result.reviewedVersion} 보완 요청을 저장했습니다.`,
      );
    } catch (error) {
      setConfirmDecision(null);
      if (
        error instanceof DocumentContractError &&
        (error.code === "stale_version" ||
          error.code === "invalid_state" ||
          error.code === "idempotency_conflict")
      ) {
        // API_SPEC 409 contract: clear pending key and refresh latest server state.
        pendingReviewKey.current = null;
        refreshFromServer(true);
      }
      setStatusMessage(
        error instanceof Error ? error.message : "검수 저장에 실패했습니다.",
      );
    }
  }

  function executeResubmitNotice() {
    try {
      const notice = mock.port.sendResubmitNotice(actor, documentId, {
        failedSubmissionVersion: viewedVersion,
        reasonCode,
      });
      refreshFromServer(false);
      setStatusMessage(
        `최신 실패본 v${notice.failedSubmissionVersion} 재제출 안내가 등록되었습니다 (noticeId: ${notice.noticeId}). 3포인터와 승인·이수 상태는 변경되지 않았습니다.`,
      );
    } catch (error) {
      if (
        error instanceof DocumentContractError &&
        (error.code === "stale_version" || error.code === "invalid_state")
      ) {
        refreshFromServer(true);
      }
      setStatusMessage(
        error instanceof Error
          ? error.message
          : "재제출 안내 발송에 실패했습니다.",
      );
    }
  }

  function injectConcurrentResubmission(scanState: ScanState) {
    mock.simulateIncomingSubmission(actor.tenantId, documentId, scanState);
    // Deliberately keep viewedVersion at the old version so the next review/notice
    // action exercises the 409 stale_version conflict and automatic recovery path.
    onMutate();
    setStatusMessage(
      `모의 입사자 신규 접수(v${detail!.latestReceivedVersion + 1}, ${scanLabel[scanState]})를 주입했습니다. 현재 화면은 이전 기준(v${viewedVersion})을 보고 있어 다음 요청에서 409 stale_version 경합 복구를 확인할 수 있습니다.`,
    );
  }

  return (
    <div className="rd-grid">
      <Section title={`${detail.hireLabel} · ${detail.documentTitle} (CA-10)`}>
        <div className="rd-actions">
          <Status good={detail.reviewStatus === "approved"}>
            {reviewStatusLabel[detail.reviewStatus]}
          </Status>
          <Status good={detail.missionCompleted}>
            {detail.missionCompleted ? "연결 미션 이수 완료" : "연결 미션 미완료"}
          </Status>
          <small>
            {detail.hireCode} · 마감 {detail.dueLabel} · 화면 기준 v
            {viewedVersion}
          </small>
        </div>

        <div className="rd-pointers" aria-label="서류 3포인터 상태">
          <div className="rd-pointer-box">
            <span>최신 접수본</span>
            <strong>
              v{detail.latestReceivedVersion} (
              {scanLabel[detail.latestReceivedScanState]})
            </strong>
          </div>
          <div className="rd-pointer-box">
            <span>최신 검수 가능본</span>
            <strong>
              {detail.latestReviewableVersion !== null
                ? `v${detail.latestReviewableVersion}`
                : "없음"}
            </strong>
          </div>
          <div className="rd-pointer-box">
            <span>승인본</span>
            <strong>
              {detail.latestApprovedVersion !== null
                ? `v${detail.latestApprovedVersion}`
                : "없음"}
            </strong>
          </div>
        </div>

        {latestSubmission.safePreviewText ? (
          <div className="rd-paper">
            <small>
              서버 중계 모의 미리보기 (v{latestSubmission.version} ·{" "}
              {latestSubmission.checksum})
            </small>
            <p>{latestSubmission.safePreviewText}</p>
          </div>
        ) : (
          <div className="rd-alert" role="note">
            최신 접수본 v{latestSubmission.version}은{" "}
            {scanLabel[latestSubmission.scanState]} 상태이므로 원문 바이트와
            보안 검사 원문을 노출하지 않습니다.
          </div>
        )}

        <div className="rd-field-group">
          {isCurrentVersionDecided && (
            <p role="note">
              v{viewedVersion}은 이미{" "}
              {reviewStatusLabel[detail.reviewStatus]} 처리되었습니다. 새 정상
              제출본이 접수되면 검수를 재개할 수 있습니다.
            </p>
          )}
          <TextField
            label="보완 요청 사유"
            placeholder="보완이 필요한 항목을 간단히 입력하세요"
            value={revisionReason}
            state={isCurrentVersionDecided ? "disabled" : "default"}
            onChange={(event) => {
              pendingReviewKey.current = null;
              setRevisionReason(event.target.value);
            }}
          />
          <div className="rd-actions">
            <Action
              disabled={isCurrentVersionDecided}
              onClick={() => setConfirmDecision("approve")}
            >
              최신본 승인
            </Action>
            <Action
              secondary
              disabled={isCurrentVersionDecided}
              onClick={() => setConfirmDecision("request_revision")}
            >
              보완 요청
            </Action>
          </div>
        </div>

        {isLatestFailed && (
          <div className="rd-field-group">
            <label htmlFor="rd-reason-code">
              최신 실패본 재제출 안내 사유 코드
            </label>
            <select
              id="rd-reason-code"
              className="rd-reason-select"
              value={reasonCode}
              onChange={(event) =>
                setReasonCode(event.target.value as ResubmitReasonCode)
              }
            >
              {reasonOptions.map((option) => (
                <option key={option.code} value={option.code}>
                  {option.label}
                </option>
              ))}
            </select>
            <div className="rd-actions">
              <Action secondary onClick={executeResubmitNotice}>
                최신 실패본 재제출 안내 발송
              </Action>
            </div>
          </div>
        )}

        <p className="rd-status-msg" role="status">
          {statusMessage}
        </p>

        <div className="rd-actions">
          <a href="#CA-02">서류 검수 목록으로 돌아가기</a>
        </div>
      </Section>

      <Section title="경합 시뮬레이션 · 버전 이력">
        <p>
          검수 중 입사자가 새 버전을 접수하는 경합을 모의 주입해{" "}
          <code>409 stale_version</code> 차단과 최신 상태 재조회 복구를 확인할
          수 있습니다.
        </p>
        <div className="rd-actions">
          <Action
            secondary
            onClick={() => injectConcurrentResubmission("scan_passed")}
          >
            새 정상본 접수 주입
          </Action>
          <Action
            secondary
            onClick={() => injectConcurrentResubmission("scan_failed")}
          >
            새 실패본 접수 주입
          </Action>
        </div>

        <h3>제출 버전 이력</h3>
        <ul className="rd-version-list">
          {detail.submissions.map((item) => (
            <li key={item.version}>
              <strong>v{item.version}</strong> · {scanLabel[item.scanState]} ·{" "}
              <code>{item.checksum}</code>
            </li>
          ))}
        </ul>

        <h3>재제출 안내 이력 ({detail.resubmitNotices.length}건)</h3>
        {detail.resubmitNotices.length === 0 ? (
          <p>발송된 재제출 안내가 없습니다.</p>
        ) : (
          <ul className="rd-version-list">
            {detail.resubmitNotices.map((notice) => (
              <li key={notice.noticeId}>
                <strong>{notice.noticeId}</strong> · 대상 v
                {notice.failedSubmissionVersion} · {notice.reasonCode}
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Modal
        open={confirmDecision !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmDecision(null);
        }}
        title={
          confirmDecision === "approve"
            ? `v${viewedVersion} 서류를 승인할까요?`
            : `v${viewedVersion} 서류에 보완을 요청할까요?`
        }
        message={
          confirmDecision === "approve"
            ? "최신 접수본과 검수 가능본이 일치할 때만 승인되며 연결 미션 이수가 함께 반영됩니다."
            : "입력한 보완 사유를 입사자에게 안내하고 재제출을 기다립니다."
        }
        subMessage={null}
        positiveAction={
          confirmDecision === "approve" ? "승인 확정" : "보완 요청 확정"
        }
        secondaryAction="취소"
        onPositiveAction={() => {
          if (confirmDecision) executeReview(confirmDecision);
        }}
      />
    </div>
  );
}
