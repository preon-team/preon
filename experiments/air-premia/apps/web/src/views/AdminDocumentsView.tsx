import { useLayoutEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { reviewStatusLabel, scanStateLabel } from "../demo/helpers";
import { adminToday } from "../demo/adminOperations";
import { addDaysToIsoDate } from "../demo/helpers";
import { useDemo } from "../demo/store";

export function AdminDocumentsView({ embedded }: {
  embedded?: { documentId: string; queue: string[]; onSelect: (id: string | null, message?: string) => void };
} = {}) {
  const { state, reviewDocument, sendResubmitNotice } = useDemo();
  const [params, setParams] = useSearchParams();
  const selectedDocId = embedded?.documentId ?? params.get("document");
  const statusFilter = params.get("status") ?? "pending_review";
  const [draft, setDraft] = useState({ id: "", text: "" });
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const transitionFocus = useRef(false);
  const detailHeading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    if (transitionFocus.current) {
      detailHeading.current?.focus({ preventScroll: true });
      transitionFocus.current = false;
    }
  }, [selectedDocId]);
  function selectDocument(id: string | null, status = statusFilter, replace = false) {
    if (embedded) { embedded.onSelect(id); setDraft({ id: "", text: "" }); return; }
    const next = new URLSearchParams(params);
    next.set("status", status);
    if (id) next.set("document", id);
    else next.delete("document");
    setParams(next, { replace, preventScrollReset: true });
    setDraft({ id: "", text: "" });
  }
  const filteredDocs = state.documents.filter((d) => {
    const hire = state.hires.find((person) => person.id === d.hireId);
    return (statusFilter === "all" || d.reviewStatus === statusFilter) &&
      (!params.has("department") || hire?.department === params.get("department")) &&
      (!params.has("cohort") || state.cohorts.some((group) => group.id === params.get("cohort") && group.hireIds.includes(d.hireId)));
  });
  const selectedDoc = embedded ? state.documents.find((d) => d.id === embedded.documentId) :
    selectedDocId ? filteredDocs.find((d) => d.id === selectedDocId) : filteredDocs[0];
  const reason = draft.id === selectedDoc?.id ? draft.text : "";
  const latest = selectedDoc?.submissions.at(-1);
  const ownerHire = state.hires.find((h) => h.id === selectedDoc?.hireId);
  const documentDue = ownerHire && (state.adminOperations?.hires?.[ownerHire.id]?.documentDue || addDaysToIsoDate(ownerHire.startDate, -1));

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

  async function processDocument(decision: "approved" | "changes_requested" | "resubmit") {
    if (!selectedDoc || busy) return;
    setBusy(true);
    try {
      const response = decision === "resubmit"
        ? await sendResubmitNotice(selectedDoc.id)
        : await reviewDocument(selectedDoc.id, decision, reason);
      setResult({ ok: response.ok, message: (ownerHire?.name ?? "") + " · " + (response.message ?? "처리 결과를 확인해 주세요.") });
      if (response.ok && (decision !== "resubmit" || embedded)) {
        if (embedded) {
          const index = embedded.queue.indexOf(selectedDoc.id);
          const next = [...embedded.queue.slice(index + 1), ...embedded.queue.slice(0, Math.max(0, index))]
            .find((id) => id !== selectedDoc.id);
          setDraft({ id: "", text: "" });
          embedded.onSelect(next ?? null, response.message);
          return;
        }
        const index = filteredDocs.findIndex((doc) => doc.id === selectedDoc.id);
        const next = [...filteredDocs.slice(index + 1), ...filteredDocs.slice(0, Math.max(0, index))]
          .find((doc) => doc.id !== selectedDoc.id && (doc.reviewStatus === "pending_review" || doc.reviewStatus === "scan_failed"));
        transitionFocus.current = Boolean(next);
        selectDocument(next?.id ?? null, next && statusFilter !== "all" ? next.reviewStatus : statusFilter, true);
      }
    } catch {
      setResult({ ok: false, message: "처리하지 못했어요. 입력 내용을 유지했으니 다시 시도해 주세요." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={"biz-stack admin-documents-flat" + (embedded ? " admin-documents-embedded" : "")}>
      {!embedded && <section className="biz-page-header">
        <div>
          <h1>입사 서류 검수</h1>
        </div>
        <div className="hero-actions">
          <Link className="btn btn-secondary btn-sm" to="/admin/settings?tab=access">
            검수 권한 설정
          </Link>
        </div>
      </section>}

      {state.reviewerAccessMode === "unassigned" ? (
        <section className="biz-card alert-warn" role="alert">
          <h2>이 서류를 검수할 권한이 없어요</h2><p>검수 권한은 워크스페이스 관리자에게 요청해 주세요.</p><Link to="/admin">오늘 할 일로 돌아가기</Link>
        </section>
      ) : (
        <><p role={result?.ok ? "status" : "alert"} hidden={!result}>{result?.message}</p><div className="biz-master-detail">
          {!embedded && <section className="biz-card biz-master-pane" aria-label="서류 목록">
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
                  aria-pressed={statusFilter === key} disabled={busy} onClick={() => { setResult(null); selectDocument(null, key); }}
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
                    <button type="button" className="admin-text-action"
                      aria-label={(hire?.name ?? doc.hireId) + " " + doc.title + " 검수"}
                      disabled={busy} onClick={() => { setResult(null); selectDocument(doc.id); }}>
                      {doc.reviewStatus === "pending_review" || doc.reviewStatus === "scan_failed" ? "검수" : "상세"}
                    </button>
                  </li>
                );
              })}
              {filteredDocs.length === 0 && (
                <li className="muted">해당 상태의 서류가 없습니다.</li>
              )}
            </ul>
          </section>}

          <section className="biz-card biz-detail-pane">
            {selectedDoc ? (
              <>
                <div className="card-header admin-review-heading">
                  <div>
                    <h2 ref={detailHeading} tabIndex={-1}>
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
                    <span>최근 제출본</span>
                    <strong>v{selectedDoc.latestReceivedVersion}</strong>
                  </div>
                  <div>
                    <span>검수 가능</span>
                    <strong>
                      v{selectedDoc.latestReviewableVersion ?? "없음"}
                    </strong>
                  </div>
                  <div>
                    <span>승인 완료</span>
                    <strong>
                      {selectedDoc.latestApprovedVersion ? "v" + selectedDoc.latestApprovedVersion : "없음"}
                    </strong>
                  </div>
                </div>

                {ownerHire && <div className="admin-workflow-status">
                  <div>입사 담당자 <strong>{ownerHire.hrContactName}</strong></div>
                  <div>제출 기한 <strong>{documentDue}</strong>{documentDue && documentDue < adminToday() &&
                    selectedDoc.reviewStatus === "not_submitted" && <span className="v4-badge v4-badge-red">기한 지남</span>}</div>
                </div>}
                {selectedDoc.submissions.length > 1 && <details className="sub-panel">
                  <summary>이전 제출본 {selectedDoc.submissions.length - 1}건</summary>
                  <ul className="admin-review-list">{selectedDoc.submissions.slice(0, -1).map((item) =>
                    <li key={item.version}>{item.fileName} · {item.submittedAt}</li>)}</ul>
                </details>}
                {selectedDoc.submissions.length === 0 ? (
                  <p className="muted" style={{ marginTop: 14 }}>
                    아직 입사자가 파일을 제출하지 않았습니다.
                  </p>
                ) : (
                  <div className="sub-panel" style={{ marginTop: 14 }}>
                    <strong>서류 미리보기</strong><p className="muted">최근 제출 시각 {latest?.submittedAt}</p>{selectedDoc.revisionReason && <p>이전 보완 사유 · {selectedDoc.revisionReason}</p>}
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
                        보안 검사에 실패했어요.
                        재제출 안내를 보낼 수 있어요.
                      </div>
                    )}
                  </div>
                )}

                {currentFailNotice && (
                  <div
                    className="alert-banner alert-info"
                    style={{ marginTop: 12 }}
                  >
                    현재 제출본의 재제출 안내를 보냈어요.
                  </div>
                )}

                {isReviewable && !isAlreadyApprovedLatest && <div className="form-stack" style={{ marginTop: 16 }}>
                  <label className="field">
                    <span>보완 요청 사유 (보완 요청 시 필수)</span>
                    <input
                      type="text"
                      value={reason}
                      onChange={(e) => setDraft({ id: selectedDoc.id, text: e.target.value })}
                    />
                  </label>
                  <div className="hero-actions">
                    {["서명 누락", "파일 확인 불가", "필수 항목 누락"].map((text) => <button key={text} type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => setDraft({ id: selectedDoc.id, text })}>{text}</button>)}
                  </div>
                  <p className="muted">처리 대상 · {ownerHire?.name} · {latest?.fileName ?? selectedDoc.title}</p>
                  <div className="hero-actions">
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={busy || !isReviewable || isAlreadyApprovedLatest}
                      onClick={() => void processDocument("approved")}
                    >
                      {isAlreadyApprovedLatest
                        ? "최신본 승인 완료됨"
                        : "승인 후 다음 건"}
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={busy || !isReviewable || !reason.trim()}
                      onClick={() => void processDocument("changes_requested")}
                    >
                      보완 요청 후 다음 건
                    </button>
                  </div>
                </div>}
                {isScanFailed && !currentFailNotice && <div className="admin-form-footer">
                  <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void processDocument("resubmit")}>재제출 안내 보내기</button>
                </div>}
              </>
            ) : (
              <div><p>{selectedDocId ? "선택한 서류를 열 수 없어요." : "해당하는 서류가 없어요."}</p>{selectedDocId && <button type="button" className="btn btn-secondary" onClick={() => selectDocument(null)}>목록으로 돌아가기</button>}</div>
            )}
          </section>
        </div></>
      )}
    </div>
  );
}
