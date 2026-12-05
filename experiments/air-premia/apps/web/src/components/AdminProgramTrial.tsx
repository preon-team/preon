import { useState } from "react";
import type { DemoState } from "../demo/contracts";
import { buildAssignJourneyToHire, buildReviewSyntheticDocument, buildSubmitSyntheticDocument } from "../demo/engine";
import { isHireAssigned, reviewStatusLabel } from "../demo/helpers";

export function AdminProgramTrial({ state, version }: { state: DemoState; version: number | undefined }) {
  const [scenario, setScenario] = useState<"document" | "assignment">("document");
  const [trial, setTrial] = useState<DemoState | null>(null);
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  const hire = trial?.hires[0];
  const doc = trial?.documents.find((item) => item.hireId === hire?.id);
  const trialVersion = trial?.publishedJourneys.find((journey) => journey.version === version)?.version;
  const ready = Boolean(hire && doc);

  function start() {
    const first = state.hires.find((item) => state.documents.some((candidate) => candidate.hireId === item.id));
    const source = state.documents.find((candidate) => candidate.hireId === first?.id);
    if (!first || !source) { setMessage("시험 실행에 필요한 합성 입사자와 서류가 없어요."); return; }
    setTrial({ ...structuredClone(state), reviewerAccessMode: "assigned",
      hires: [{ ...first, name: "가상 입사자", assignedJourneyVersion: null, assignedAt: null, assignedActivities: [], completions: {} }],
      documents: [{ ...source, title: "시험 서류", latestReceivedVersion: 0, latestReviewableVersion: null, latestApprovedVersion: null,
        reviewStatus: "not_submitted", revisionReason: null, submissions: [], resubmitNotices: {}, resubmitNoticeCount: 0 }],
      auditLogs: [],
    });
    setReason("");
    setMessage("");
  }

  function advance(action: "submit" | "revise" | "approve" | "assign") {
    if (!trial || !hire || !doc) return;
    if (action === "assign" && trialVersion === undefined) return;
    const result = action === "submit"
      ? buildSubmitSyntheticDocument(trial, doc.id, "시험서류-v" + (doc.latestReceivedVersion + 1) + ".pdf", false, hire.name)
      : action === "assign" && trialVersion !== undefined
        ? buildAssignJourneyToHire(trial, hire.id, trialVersion, false)
        : buildReviewSyntheticDocument(trial, doc.id, action === "revise" ? "changes_requested" : "approved", reason);
    if (result.ok && "next" in result && result.next) setTrial(result.next);
    setMessage(result.message);
  }

  return <section className="admin-trial" aria-label="게시 전 시험 실행">
    <p>합성 데이터로 실행해요. 운영 목록과 실제 발송에는 반영되지 않아요.</p>
    <div className="admin-inline-actions">
      <button type="button" className="admin-text-action" aria-pressed={scenario === "document"}
        onClick={() => { setScenario("document"); setTrial(null); setMessage(""); }}>서류·재제출</button>
      <button type="button" className="admin-text-action" aria-pressed={scenario === "assignment"}
        onClick={() => { setScenario("assignment"); setTrial(null); setMessage(""); }}>프로그램 배정</button>
      <button type="button" className="v4-btn" onClick={start}>{trial ? "다시 시작" : "시험 시작"}</button>
    </div>
    {ready && hire && doc && (scenario === "document" ? <div className="admin-trial-body">
      <p><strong>서류 상태</strong> · {reviewStatusLabel(doc.reviewStatus)}{doc.latestReceivedVersion > 0 && " · v" + doc.latestReceivedVersion}</p>
      {doc.reviewStatus === "not_submitted" || doc.reviewStatus === "changes_requested" ? <>
        {doc.revisionReason && <p>HR 보완 사유 · {doc.revisionReason}</p>}
        <button type="button" className="v4-btn v4-btn-primary" onClick={() => advance("submit")}>
          입사자 · {doc.latestReceivedVersion ? "보완본 재제출" : "서류 제출"}
        </button>
      </> : doc.reviewStatus === "pending_review" && <>
        <label className="field">보완 사유<input value={reason} onChange={(event) => setReason(event.target.value)} /></label>
        <div className="admin-inline-actions">
          <button type="button" className="v4-btn" disabled={!reason.trim()} onClick={() => advance("revise")}>HR · 보완 요청</button>
          <button type="button" className="v4-btn v4-btn-primary" onClick={() => advance("approve")}>HR · 승인</button>
        </div>
      </>}
    </div> : <div className="admin-trial-body">
      <p><strong>배정 상태</strong> · {isHireAssigned(hire) ? "배정 완료" : "미배정"}</p>
      <p>시험에 사용할 버전 · {trialVersion === undefined ? "게시본 없음" : "게시 v" + trialVersion}</p>
      <button type="button" className="v4-btn v4-btn-primary" disabled={trialVersion === undefined || isHireAssigned(hire)}
        onClick={() => advance("assign")}>HR · 시험 배정 확인</button>
    </div>)}
    {message && <p role="status">{message}</p>}
  </section>;
}
