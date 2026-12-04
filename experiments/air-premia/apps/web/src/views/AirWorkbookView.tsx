import { useState, type FormEvent } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { airWorkbooks, type AirWorkbookId, type Workbook } from "../demo/air-workbook";
import { readWorkbookDraft, workbookStorageKey } from "../demo/air-workbook-storage";
import { useDemo } from "../demo/store";
import { commonTrainingSources } from "../demo/air-common-training";
import "./air-workbook.css";

export function AirWorkbookView() {
  const { station } = useParams();
  const { state, activeHire } = useDemo();
  if (!station || !Object.hasOwn(airWorkbooks, station)) {
    return <Navigate to="/employee/journey" replace />;
  }
  const stationId = station as AirWorkbookId;
  const key = workbookStorageKey(state.resetEpoch, activeHire.id, stationId);
  return <WorkbookPage key={key} storageKey={key} station={stationId} workbook={airWorkbooks[stationId]} />;
}

function WorkbookPage({ workbook, storageKey, station }: { workbook: Workbook; storageKey: string; station: AirWorkbookId }) {
  const [saved, setSaved] = useState(() => readWorkbookDraft(storageKey, station));
  const [draft, setDraft] = useState(() => saved ?? workbook.fields.map(() => ""));
  const [status, setStatus] = useState("");
  const [preview, setPreview] = useState<string[] | null>(saved);
  const changed = saved ? draft.some((value, index) => value.trim() !== saved[index]) : draft.some((value) => value.trim());
  const publicReference = station === "activities" ? commonTrainingSources.checkin
    : station === "requests" || station === "meetings" || station === "handoff" ? commonTrainingSources.changes
      : null;

  function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = draft.map((value) => value.trim());
    if (!values.every(Boolean)) {
      setStatus("각 항목에 내용을 입력해 주세요.");
      return;
    }
    setPreview(values);
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(values));
      setSaved(values);
      setStatus("작성한 메모를 이 브라우저에 저장했습니다.");
    } catch {
      setStatus("메모를 브라우저에 저장하지 못했지만 아래에서 확인할 수 있어요.");
    }
  }

  function download() {
    if (!preview) return;
    const body = [workbook.title, "온보딩 시연 작성본", "", ...workbook.fields.flatMap((field, index) => [field.label, preview[index] ?? "", ""])].join("\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", body], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `air-premia-${station}.txt`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <article className="air-workbook">
      <header className="air-workbook-hero">
        <Link to={`/employee/journey?stop=${station}`}>이 정류장으로 돌아가기</Link>
        <h1>{workbook.title}</h1>
        <p>에어프레미아 온보딩 시연을 위한 업무 자료입니다. 사례와 기록은 모두 가상입니다.</p>
      </header>
      <div className="air-workbook-grid">
        <div className="air-workbook-material">
          <section className="air-workbook-panel" aria-labelledby="air-workbook-request">
            <h2 id="air-workbook-request">받은 업무 요청</h2>
            <p>{workbook.request}</p>
            <dl className="air-workbook-brief">
              <div><dt>마감 및 공유 대상</dt><dd>{workbook.deadline}</dd></div>
              <div><dt>작성할 결과물</dt><dd>{workbook.deliverable}</dd></div>
            </dl>
          </section>
          <section className="air-workbook-panel" aria-labelledby="air-workbook-reference">
            <h2 id="air-workbook-reference">{workbook.reference.title}</h2>
            <div className="air-workbook-table">
              <table aria-labelledby="air-workbook-reference">
                <thead><tr>{workbook.reference.columns.map((column) => <th key={column} scope="col">{column}</th>)}</tr></thead>
                <tbody>
                  {workbook.reference.rows.map((row) => (
                    <tr key={row[0]}><th scope="row">{row[0]}</th>{row.slice(1).map((cell, index) => <td key={index}>{cell}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section className="air-workbook-panel" aria-labelledby="air-workbook-check">
            <h2 id="air-workbook-check">검토 기준</h2>
            <ul>{workbook.checks.map((check) => <li key={check}>{check}</li>)}</ul>
          </section>
          {publicReference && (
            <aside className="air-workbook-panel">
              <h2>관련 공개 자료</h2>
              <a href={publicReference.url} target="_blank" rel="noreferrer">{publicReference.title}</a>
            </aside>
          )}
        </div>
        <form className="air-workbook-panel air-workbook-form" onSubmit={review}>
          <h2>{workbook.deliverable}</h2>
          <p>제공된 가상 자료로 작성하세요. 실제 고객 정보는 입력하지 마세요.</p>
          {workbook.fields.map((field, index) => (
            <label key={field.label}>
              <strong>{field.label}</strong>
              <span>{field.hint}</span>
              <textarea
                required
                rows={3}
                maxLength={400}
                value={draft[index] ?? ""}
                onChange={(event) => {
                  const value = event.currentTarget.value;
                  setDraft((previous) => previous.map((item, fieldIndex) => fieldIndex === index ? value : item));
                  setPreview(null);
                  setStatus("");
                }}
              />
            </label>
          ))}
          <button type="submit" className="btn btn-primary">미리보기 및 저장</button>
          {changed && <p>아직 저장하지 않은 변경이 있어요.</p>}
          {status && <p role="status">{status}</p>}
          {preview && (
            <section className="air-workbook-result" aria-label="작성본 미리보기">
              <h3>내 작성본</h3>
              <dl>{preview.map((value, index) => (
                <div key={workbook.fields[index]?.label}><dt>{workbook.fields[index]?.label}</dt><dd>{value}</dd></div>
              ))}</dl>
              <button type="button" className="btn btn-secondary btn-sm" onClick={download}>작성본 내려받기</button>
            </section>
          )}
          <details className="air-workbook-example">
            <summary>작성 예시와 비교하기</summary>
            <dl>{workbook.fields.map((field) => (
              <div key={field.label}><dt>{field.label}</dt><dd>{field.example}</dd></div>
            ))}</dl>
          </details>
        </form>
      </div>
    </article>
  );
}
