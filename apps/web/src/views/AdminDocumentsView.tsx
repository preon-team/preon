import { useState } from "react";
import { Link } from "react-router-dom";
import { reviewStatusLabel, scanStateLabel } from "../demo/helpers";
import { useDemo } from "../demo/store";

export function AdminDocumentsView() {
  const { state, setReviewerAccessMode, reviewDocument, sendResubmitNotice } =
    useDemo();
  const [selectedDocId, setSelectedDocId] = useState(
    state.documents[0]?.id ?? "",
  );
  const [reason, setReason] = useState(
    "서명란 누락으로 인해 최신본 재제출이 필요합니다.",
  );

  const selectedDoc =
    state.documents.find((d) => d.id === selectedDocId) ??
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
    <div className="view-stack">
      <section className="hero-banner hero-ca">
        <div>
          <p className="eyebrow">HR 서류 검수 데스크 · 권한 경계 관리</p>
          <h1>제출 서류 3포인터 검수 및 권한 경계</h1>
          <p className="muted">
            최신 접수본 · 검수 가능본 · 승인본 3포인터를 분리 관리하고, 비지정
            관리자는 보호 원문 0바이트만 조회할 수 있습니다.
          </p>
        </div>
        <div className="hero-actions">
          <button
            type="button"
            className={`btn btn-sm ${
              state.reviewerAccessMode === "assigned"
                ? "btn-primary"
                : "btn-secondary"
            }`}
            onClick={() => setReviewerAccessMode("assigned")}
          >
            지정 검수자 모드
          </button>
          <button
            type="button"
            className={`btn btn-sm ${
              state.reviewerAccessMode === "unassigned"
                ? "btn-danger"
                : "btn-secondary"
            }`}
            onClick={() => setReviewerAccessMode("unassigned")}
          >
            비지정 관리자 모드 (권한 차단 시연)
          </button>
          <Link className="btn btn-secondary btn-sm" to="/admin">
            대시보드 결과 확인 →
          </Link>
        </div>
      </section>

      {state.reviewerAccessMode === "unassigned" ? (
        <section className="card alert-warn" role="alert">
          <h2>403 접근 차단 · 비지정 관리자 (보호 원문 0바이트)</h2>
          <p>
            현재 세션은 같은 기업의 관리자이지만 서류 검수 담당 범위(
            <code>document_reviewer_scope</code>)에 지정되지 않아 제출 서류
            목록·미리보기 원문·승인·보완 권한이 전면 차단됩니다. 상단 ‘지정
            검수자 모드’로 전환하면 검수 데스크가 복원됩니다.
          </p>
        </section>
      ) : (
        <div className="two-col-grid">
          <section className="card">
            <h2>검수 대상 서류 목록 ({state.documents.length}건)</h2>
            <ul className="content-card-list">
              {state.documents.map((doc) => {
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
            </ul>
          </section>

          <section className="card">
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
                    아직 제출된 파일이 없습니다. 입사자(입사 준비·서류) 화면에서
                    합성 파일을 제출해 보세요.
                  </p>
                ) : (
                  <div className="sub-panel" style={{ marginTop: 14 }}>
                    <strong>
                      모의 서버 중계 미리보기 (no-store · 합성 파일)
                    </strong>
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
                        [합성 서류 미리보기] {ownerHire?.name} —{" "}
                        {selectedDoc.title} v{selectedDoc.latestReceivedVersion}{" "}
                        서명 확인용 합성 이미지 영역 (실제 개인정보 없음)
                      </div>
                    ) : (
                      <div className="alert-banner alert-warn">
                        모의 악성코드 검사 실패(격리됨) — 원문 중계 바이트 0.
                        아래 ‘검사 실패본 재제출 안내’만 발송 가능합니다.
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
              <p className="muted">서류를 선택해 주세요.</p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
