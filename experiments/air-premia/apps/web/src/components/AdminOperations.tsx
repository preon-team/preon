import { useState } from "react";
import type { SyntheticHire } from "../demo/contracts";
import { summarizeProgress } from "../demo/helpers";
import { useDemo } from "../demo/store";

function dayDifference(from: string, to: string) {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}

export function HireOperations({ hire }: { hire: SyntheticHire }) {
  const { state } = useDemo();
  const storageKey = ["air-premia-admin-measurement", state.resetEpoch, hire.id].join(":");
  const [values, setValues] = useState(() => {
    try {
      return (
        (JSON.parse(localStorage.getItem(storageKey) ?? "null") as {
          first: string;
          minutes: string;
        } | null) ?? { first: "", minutes: "" }
      );
    } catch {
      return { first: "", minutes: "" };
    }
  });
  const [message, setMessage] = useState("");
  const pending = state.documents.filter(
    (doc) => doc.hireId === hire.id && doc.reviewStatus !== "approved" && doc.required,
  );
  const progress = summarizeProgress(hire);
  const due = dayDifference(
    new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" }),
    hire.startDate,
  );
  return (
    <section className="admin-hire-operations">
      <h3>입사 준비와 교육</h3>
      <dl className="admin-workflow-status">
        <div>
          <dt>입사 준비</dt>
          <dd>{hire.preboardingFinished ? "완료" : "준비 중"}</dd>
        </div>
        <div>
          <dt>필수 교육</dt>
          <dd>
            {hire.assignedJourneyVersion ? `${progress.percent}% 이수` : "배정 대기"}
          </dd>
        </div>
        <div>
          <dt>온보딩 활동</dt>
          <dd>
            {progress.totalCount
              ? `${progress.completedTotal}/${progress.totalCount}건 완료`
              : "배정 대기"}
          </dd>
        </div>
      </dl>
      {pending.length > 0 && (
        <p>
          {due <= 1 && due >= 0 ? `출근 D-${due} · ` : ""}필수 서류 {pending.length}건 확인 필요 · 담당 {hire.hrContactName}
        </p>
      )}
      <details>
        <summary>온보딩 시간 기록</summary>
        <form
          className="admin-scope"
          onSubmit={(event) => {
            event.preventDefault();
            try {
              localStorage.setItem(storageKey, JSON.stringify(values));
              setMessage("시간 기록을 저장했어요.");
            } catch {
              setMessage("시간 기록을 저장하지 못했어요.");
            }
          }}
        >
          <label>
            첫 업무 참여일
            <input
              type="date"
              min={hire.startDate}
              value={values.first}
              onChange={(event) =>
                setValues({ ...values, first: event.target.value })
              }
            />
          </label>
          <label>
            선임 지도·검토 누적시간 (분)
            <input
              type="number"
              min="0"
              step="1"
              value={values.minutes}
              onChange={(event) =>
                setValues({ ...values, minutes: event.target.value })
              }
            />
          </label>
          <button type="submit" className="btn btn-secondary">
            시간 저장
          </button>
        </form>
        {values.first && values.first >= hire.startDate && (
          <p>
            입사일부터 첫 업무 참여까지 {dayDifference(hire.startDate, values.first)}일
          </p>
        )}
        <p role="status">{message}</p>
      </details>
    </section>
  );
}
