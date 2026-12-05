import { useState } from "react";
import { Link } from "react-router-dom";
import type { ReviewStatus } from "../demo/contracts";
import { reviewStatusLabel, scanStateLabel } from "../demo/helpers";
import { useDemo } from "../demo/store";

export function AdminDocumentsView() {
  const { state, reviewDocument, sendResubmitNotice } = useDemo();
  const [selectedDocId, setSelectedDocId] = useState(
    state.documents[0]?.id ?? "",
  );
  const [statusFilter, setStatusFilter] = useState<"all" | ReviewStatus>("all");
  const [reason, setReason] = useState(
    "서명란 누락으로 인해 최신본 재제출이 필요합니다.",
  );

  const filteredDocs = state.documents.filter((d) =>
    statusFilter === "all" ? true : d.reviewStatus === statusFilter,
  );

  const selectedDoc =
    filteredDocs.find((d) => d.id === selectedDocId) ??
    filteredDocs[0] ??
    state.documents[0] ??
    null;
  const ownerHire = state.hires.find((h) => h.id === selectedDoc?.hireId);

  const isReviewable = Boolean(
    selectedDoc &&
    selectedDoc.latestReceivedVersion > 0 &&
    selectedDoc.latestReviewableVersion === selectedDoc.latestReceivedVersion &&
    selectedDoc.scanState === "passed",
  );
  const isAlreadyApprovedLatest = Boolean(
    selectedDoc &&
    isReviewable &&
    selectedDoc.reviewStatus === "approved" &&
    selectedDoc.latestApprovedVersion === selectedDoc.latestReviewableVersion,
  );
  const isScanFailed = selectedDoc?.reviewStatus === "scan_failed";
  const currentFailNotice =
    selectedDoc && isScanFailed
      ? selectedDoc.resubmitNotices[String(selectedDoc.latestReceivedVersion)]
      : undefined;

  return (
    <div className="biz-stack">
      <section className="biz-page-header">
        <div>
          <h1>입사 서류 검수</h1>
          <p className="muted">
            최신 접수본 · 검수 가능본 · 승인본 3포인터 기준으로 제출 서류를
            안전하게 검수합니다.
          </p>
        </div>
        <div className="hero-actions">
          <Link className="btn btn-secondary btn-sm" to="/admin/settings">
            검수 권한 설정
          </Link>
        </div>
      </section>

      {state.reviewerAccessMode === "unassigned" ? (
        <section className="biz-card alert-warn" role="alert">
          <h2>403 접근 제한 · 지정되지 않은 서류 검수자</h2>
          <p>
            현재 계정은 서류 검수 담당 범위(<code>document_reviewer_scope</code>
            )에 지정되지 않아 제출 서류 목록·미리보기 원문·승인·보완 권한이
            차단됩니다(보호 원문 0바이트). 권한 설정은{" "}
            <Link to="/admin/settings">설정 화면</Link>에서 확인할 수 있습니다.
          </p>
        </section>
      ) : (
        <div className="biz-master-detail">
          <section className="biz-card biz-master-pane">
            <div className="biz-filter-chips" style={{ marginBottom: 12 }}>
              {(
                [
                  ["all", "전체"],
                  ["pending_review", "검수 대기"],
                  ["scan_failed", "검사 실패"],
                  ["changes_requested", "보완 요청"],
                  ["approved", "승인 완료"],
                  ["not_submitted", "미제출"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={`btn btn-sm ${statusFilter === key ? "btn-primary" : "btn-secondary"}`}
                  onClick={() => setStatusFilter(key)}
                >
                  {label}
                </button>
              ))}
            </div>

            <ul className="content-card-list">
              {filteredDocs.map((doc) => {
                const hire = state.hires.find((h) => h.id === doc.hireId);
                return (
                  <li
                    key={doc.id}
                    className={`sub-panel doc-row-card ${
                      selectedDoc?.id === doc.id ? "doc-row-selected" : ""
                    }`}
                  >
                    <div>
                      <div className="mission-item-badges">
                        <span
                          className={`pill ${
                            doc.reviewStatus === "approved"
                              ? "pill-success"
                              : doc.reviewStatus === "pending_review"
                                ? "pill-brand"
                                : doc.reviewStatus === "scan_failed" ||
                                    doc.reviewStatus === "changes_requested"
                                  ? "pill-warn"
                                  : "pill-muted"
                          }`}
                        >
                          {reviewStatusLabel(doc.reviewStatus)}
                        </span>
                        <span className="pill pill-muted">
                          보안 검사: {scanStateLabel(doc.scanState)}
                        </span>
                      </div>
                      <strong>
                        {hire?.name ?? doc.hireId} · {doc.title}
                      </strong>
                      <p className="muted">
                        접수 v{doc.latestReceivedVersion} · 검수가능 v
                        {doc.latestReviewableVersion ?? "-"} · 승인 v
                        {doc.latestApprovedVersion ?? "-"}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setSelectedDocId(doc.id)}
                    >
                      검수 열기
                    </button>
                  </li>
                );
              })}
              {filteredDocs.length === 0 && (
                <li className="muted">해당 상태의 서류가 없습니다.</li>
              )}
            </ul>
          </section>

          <section className="biz-card biz-detail-pane">
            {selectedDoc ? (
              <>
                <div className="card-header">
                  <div>
                    <h2>
                      {ownerHire?.name} · {selectedDoc.title}
                    </h2>
                    <span
                      className={`pill ${
                        selectedDoc.reviewStatus === "approved"
                          ? "pill-success"
                          : selectedDoc.reviewStatus === "pending_review"
                            ? "pill-brand"
                            : selectedDoc.reviewStatus === "scan_failed" ||
                                selectedDoc.reviewStatus === "changes_requested"
                              ? "pill-warn"
                              : "pill-muted"
                      }`}
                    >
                      {reviewStatusLabel(selectedDoc.reviewStatus)}
                    </span>
                  </div>
                </div>
                <div className="pointer-strip">
                  <div>
                    <span>최신 접수본</span>
                    <strong>v{selectedDoc.latestReceivedVersion}</strong>
                  </div>
                  <div>
                    <span>검수 가능본</span>
                    <strong>
                      v{selectedDoc.latestReviewableVersion ?? "없음"}
                    </strong>
                  </div>
                  <div>
                    <span>승인본</span>
                    <strong>
                      v{selectedDoc.latestApprovedVersion ?? "없음"}
                    </strong>
                  </div>
                </div>

                {selectedDoc.submissions.length === 0 ? (
                  <p className="muted" style={{ marginTop: 14 }}>
                    아직 입사자가 파일을 제출하지 않았습니다.
                  </p>
                ) : (
                  <div className="sub-panel" style={{ marginTop: 14 }}>
                    <strong>보안 중계 서류 미리보기 (no-store)</strong>
                    <p className="muted">
                      최신 파일:{" "}
                      {
                        selectedDoc.submissions[
                          selectedDoc.submissions.length - 1
                        ]?.fileName
                      }{" "}
                      (보안 검사: {scanStateLabel(selectedDoc.scanState)})
                    </p>
                    {selectedDoc.scanState === "passed" ? (
                      <div className="mock-preview-paper">
                        [서류 미리보기] {ownerHire?.name} — {selectedDoc.title}{" "}
                        v{selectedDoc.latestReceivedVersion} · 보안 검사 통과 및
                        서명란 확인 완료 영역
                      </div>
                    ) : (
                      <div className="alert-banner alert-warn">
                        보안 검사 실패로 원문이 격리되었습니다(전송 바이트 0).
                        아래 ‘검사 실패본 재제출 안내’만 발송할 수 있습니다.
                      </div>
                    )}
                  </div>
                )}

                {currentFailNotice && (
                  <div
                    className="alert-banner alert-info"
                    style={{ marginTop: 12 }}
                  >
                    v{currentFailNotice.failedVersion} 실패본 재제출 안내 발송
                    완료 (안내 ID: <code>{currentFailNotice.noticeId}</code> ·
                    동일 버전 중복 발송 차단)
                  </div>
                )}

                <div className="form-stack" style={{ marginTop: 16 }}>
                  <label className="field">
                    <span>보완 요청 사유 (보완 요청 시 필수)</span>
                    <input
                      type="text"
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                    />
                  </label>
                  <div className="hero-actions">
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={!isReviewable || isAlreadyApprovedLatest}
                      onClick={() =>
                        reviewDocument(selectedDoc.id, "approved", "")
                      }
                    >
                      {isAlreadyApprovedLatest
                        ? "최신본 승인 완료됨"
                        : "최신본 승인"}
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={!isReviewable}
                      onClick={() =>
                        reviewDocument(
                          selectedDoc.id,
                          "changes_requested",
                          reason,
                        )
                      }
                    >
                      보완 요청
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger"
                      disabled={!isScanFailed}
                      onClick={() => sendResubmitNotice(selectedDoc.id)}
                    >
                      검사 실패본 재제출 안내 ({selectedDoc.resubmitNoticeCount}
                      )
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <p className="muted">검수할 서류를 선택해 주세요.</p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
