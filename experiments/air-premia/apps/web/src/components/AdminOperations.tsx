
import { useEffect, useState, type ReactNode } from "react";
import type { SyntheticHire } from "../demo/contracts";
import { summarizeProgress } from "../demo/helpers";
import { useDemo } from "../demo/store";

type ReviewItem = { id: string; code: string; learner: string; title: string; submittedAt?: string | undefined };
interface Overview {
  assignments?: { status: string; mode?: string; sequential?: boolean; learnerName?: string; learnerId?: string;
    items?: { currentEventId?: string; status: string; title?: string }[] }[];
  events?: { id: string; code: string; status: string; receivedAt?: string; createdAt?: string }[];
}

export function OjtReviewQueue({ onCount, headingAction }: {
  onCount: (count: number) => void;
  headingAction?: ReactNode;
}) {
  const [rows, setRows] = useState<ReviewItem[] | null>(null);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (import.meta.env.VITE_PREON_EMBEDDED_OJT !== "true") return;
    const controller = new AbortController();
    const request = (path: string, method = "GET") => fetch("/ojt-runtime/" + path, { method, signal: controller.signal, cache: "no-store" });
    async function load() {
      if (import.meta.env.VITE_PREON_OJT_SIMULATED === "true") {
        const session = await request("api/session");
        if (!(session.ok && (await session.json()).authenticated)) {
          const created = await request("demo/session/admin", "POST");
          if (!created.ok) throw new Error("미리보기 연결 실패");
        }
      }
      const response = await request("api/overview");
      if (!response.ok) throw new Error("OJT 현황 조회 실패");
      const data: Overview = await response.json();
      const events = new Map((data.events ?? []).filter((event) => event.status === "manual_pending").map((event) => [event.id, event]));
      setRows((data.assignments ?? []).filter((assignment) => assignment.status !== "revoked" && (assignment.mode !== "integration-test" || assignment.sequential))
        .flatMap((assignment) => (assignment.items ?? []).flatMap((item) => {
          const event = item.status === "manual_pending" && item.currentEventId ? events.get(item.currentEventId) : undefined;
          return event ? [{ id: event.id, code: event.code, learner: assignment.learnerName || assignment.learnerId || "입사자", title: item.title || event.code, submittedAt: event.receivedAt ?? event.createdAt }] : [];
        })));
    }
    void load().catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [retry]);
  useEffect(() => { onCount(rows?.length ?? 0); }, [onCount, rows]);
  if (import.meta.env.VITE_PREON_EMBEDDED_OJT !== "true") return null;
  return <section className="admin-home-section" aria-labelledby="admin-ojt-review-title">
    <header className="admin-home-section-head">
      <h2 id="admin-ojt-review-title">OJT 검토 대기 {rows && <span>{rows.length}건</span>}</h2>
      {headingAction}
    </header>
    {error ? <div role="status">OJT 현황을 불러오지 못했어요. <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setError(false); setRetry(retry + 1); }}>다시 확인</button></div>
      : rows === null ? <p role="status">OJT 현황 확인 중</p>
      : rows.length === 0 ? <p className="muted">검토할 제출물이 없어요.</p>
      : <ul className="biz-action-queue">{rows.map((item) => <li key={item.id} className="biz-queue-row">
        <div><strong>{item.learner}</strong> · {item.title}{item.submittedAt && <time dateTime={item.submittedAt}> · {new Date(item.submittedAt).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })}</time>}</div>
      </li>)}</ul>}
  </section>;
}

function dayDifference(from: string, to: string) {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}

export function HireOperations({ hire }: { hire: SyntheticHire }) {
  const { state } = useDemo();
  const storageKey = ["air-premia-admin-measurement", state.resetEpoch, hire.id].join(":");
  const [values, setValues] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(storageKey) ?? "null") as { first: string; minutes: string } | null ?? { first: "", minutes: "" };
    } catch {
      return { first: "", minutes: "" };
    }
  });
  const [message, setMessage] = useState("");
  const pending = state.documents.filter((doc) => doc.hireId === hire.id && doc.reviewStatus !== "approved" && doc.required);
  const latestWork = hire.assignedActivities.filter((activity) => activity.ojtCode);
  const ojtDone = latestWork.filter((activity) => hire.completions[activity.id]).length;
  const progress = summarizeProgress(hire);
  const due = dayDifference(new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" }), hire.startDate);
  return <section className="admin-hire-operations">
    <h3>입사 준비와 교육</h3>
    <dl className="admin-workflow-status">
      <div><dt>입사 준비</dt><dd>{hire.preboardingFinished ? "완료" : "준비 중"}</dd></div>
      <div><dt>필수 교육</dt><dd>{hire.assignedJourneyVersion ? `\${progress.percent}% 이수` : "배정 대기"}</dd></div>
      <div><dt>공통 OJT</dt><dd>{latestWork.length ? `\${ojtDone}/\${latestWork.length}개 완료` : "배정 대기"}</dd></div>
      <div><dt>직무 교육</dt><dd>직무 과정 확인 필요</dd></div>
    </dl>
    {pending.length > 0 && <p>{due <= 1 && due >= 0 ? `출근 D-\${due} · ` : ""}필수 서류 {pending.length}건 확인 필요 · 담당 {hire.hrContactName}</p>}
    <details>
      <summary>온보딩 시간 기록 · 시연</summary>
      <form className="admin-scope" onSubmit={(event) => {
        event.preventDefault();
        try {
          localStorage.setItem(storageKey, JSON.stringify(values));
          setMessage("시간 기록을 저장했어요.");
        } catch {
          setMessage("시간 기록을 저장하지 못했어요.");
        }
      }}>
        <label>첫 실무 참여일<input type="date" min={hire.startDate} value={values.first} onChange={(event) => setValues({ ...values, first: event.target.value })} /></label>
        <label>선임 지도·검토 누적시간 (분)<input type="number" min="0" step="1" value={values.minutes} onChange={(event) => setValues({ ...values, minutes: event.target.value })} /></label>
        <button type="submit" className="btn btn-secondary">시간 저장</button>
      </form>
      {values.first && values.first >= hire.startDate && <p>입사일부터 첫 실무 참여까지 {dayDifference(hire.startDate, values.first)}일</p>}
      <p role="status">{message}</p>
    </details>
  </section>;
}
