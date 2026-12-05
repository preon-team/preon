import { useState } from "react";
import { Link } from "react-router-dom";
import { adminSite, hireArrival } from "../demo/adminOperations";
import { attendanceKey, buildOperationalScheduleItems } from "../demo/helpers";
import { useDemo } from "../demo/store";

function measuredTime(epoch: number, id: string) {
  try {
    const saved = JSON.parse(localStorage.getItem("air-premia-admin-measurement:" + epoch + ":" + id) ?? "null");
    return { first: typeof saved?.first === "string" ? saved.first : "", minutes: typeof saved?.minutes === "string" ? saved.minutes : "" };
  } catch { return { first: "", minutes: "" }; }
}
function csvCell(value: string | number) {
  const text = String(value);
  return '"' + (/^[\t\r\n=+@-]/.test(text) ? "'" : "") + text.replaceAll('"', '""') + '"';
}
export function AdminOperationsReport() {
  const { state } = useDemo();
  const [cohort, setCohort] = useState(new URLSearchParams(window.location.search).get("cohort") ?? "");
  const [site, setSite] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const group = state.cohorts.find((item) => item.id === cohort);
  const schedule = buildOperationalScheduleItems(state, cohort || null);
  const rows = state.hires.filter((hire) => (!group || group.hireIds.includes(hire.id)) &&
    (!site || state.adminOperations?.hires?.[hire.id]?.siteId === site) &&
    (!from || hire.startDate >= from) && (!to || hire.startDate <= to) &&
    state.adminOperations?.hires?.[hire.id]?.status !== "cancelled").map((hire) => {
      const attendance = schedule.flatMap((item) =>
        item.attendees.flatMap((person) => {
          if (person.hire.id !== hire.id || item.assignedJourneyVersion === null || person.meta.completionPolicy !== "admin_attendance") return [];
          const key = attendanceKey(hire.id, item.assignedJourneyVersion, person.activity.id);
          const record = state.attendanceRecords[key];
          const makeup = state.adminOperations?.makeup?.[key + ":" + record?.confirmedAt];
          return [{ status: record?.status ?? "pending", makeup }];
        }));
      const time = measuredTime(state.resetEpoch, hire.id);
      const days = time.first && time.first >= hire.startDate ? Math.round((Date.parse(time.first) - Date.parse(hire.startDate)) / 86_400_000) : null;
      const minutes = time.minutes.trim() && Number.isFinite(Number(time.minutes)) && Number(time.minutes) >= 0 ? Number(time.minutes) : null;
      return { hire, days: Number.isFinite(days) ? days : null, minutes,
        attended: attendance.filter((item) => item.status === "attended").length,
        marked: attendance.filter((item) => item.status === "attended" || item.status === "absent").length,
        makeup: attendance.filter((item) => item.status === "absent" && !item.makeup?.completed).length };
    });
  const prep = rows.filter(({ hire }) => hire.preboardingFinished).length;
  const checked = rows.reduce((sum, row) => sum + row.marked, 0);
  const present = rows.reduce((sum, row) => sum + row.attended, 0);
  const reportedDays = rows.flatMap(({ days }) => days === null ? [] : [days]);
  const reportedMinutes = rows.flatMap(({ minutes }) => minutes === null ? [] : [minutes]);
  const average = (values: number[]) => values.length ? new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 1 }).format(values.reduce((sum, x) => sum + x, 0) / values.length) : "—";
  const number = (value: number | null) => value === null ? "" : value;
  const headings = ["입사자", "소속", "근무지", "입사일", "프리보딩", "참석 / 확인", "보충교육 대기", "첫 실무까지 (일)", "선임 교육 (분)"];
  const [exportFields, setExportFields] = useState(headings.map(() => true));
  function exportCsv() {
    const data = rows.map((row) => [row.hire.name, row.hire.department, hireArrival(state, row.hire).siteName, row.hire.startDate,
      row.hire.preboardingFinished ? "완료" : "진행 중", row.attended + "/" + row.marked, row.makeup, number(row.days), number(row.minutes)]);
    const csv = [headings, ...data].map((row) => row.filter((_, index) => exportFields[index]).map(csvCell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url; link.download = "preon-onboarding-report.csv"; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <div className="biz-stack">
    <section className="v4-panel v4-pad admin-readable-form" aria-label="리포트 범위">
      <div className="admin-form-grid">
        <label className="field">기수<select value={cohort} onChange={(event) => setCohort(event.target.value)}><option value="">전체</option>
          {state.cohorts.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label className="field">근무지<select value={site} onChange={(event) => setSite(event.target.value)}><option value="">전체</option>
          {adminSite(state).worksites.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label className="field">입사일 시작<input type="date" max={to || undefined} value={from} onChange={(event) => setFrom(event.target.value)} /></label>
        <label className="field">입사일 종료<input type="date" min={from || undefined} value={to} onChange={(event) => setTo(event.target.value)} /></label>
      </div>
    </section>
    <dl className="admin-workflow-status" aria-label="온보딩 지표">
      <div><dt>프리보딩 완료</dt><dd>{rows.length ? Math.round(prep / rows.length * 100) + "%" : "—"} <small>{prep}/{rows.length}명</small></dd></div>
      <div><dt>출석률</dt><dd>{checked ? Math.round(present / checked * 100) + "%" : "—"} <small>확인된 {checked}건 기준</small></dd></div>
      <div><dt>보충교육 대기</dt><dd>{rows.reduce((sum, row) => sum + row.makeup, 0)}건</dd></div>
      <div><dt>첫 실무 참여</dt><dd>{reportedDays.length ? average(reportedDays) + "일" : "미기록"} <small>기록 {reportedDays.length}/{rows.length}명</small></dd></div>
      <div><dt>선임 교육시간</dt><dd>{reportedMinutes.length ? average(reportedMinutes) + "분" : "미기록"} <small>기록 {reportedMinutes.length}/{rows.length}명</small></dd></div>
    </dl>
    <section className="v4-panel v4-pad admin-readable-form">
      <div className="admin-section-head"><h2>입사자별 기록</h2><button type="button" className="btn btn-secondary" disabled={!rows.length || !exportFields.some(Boolean)} onClick={exportCsv}>CSV 내보내기</button></div>
      <details><summary>내보낼 항목 선택</summary><div className="admin-form-grid">{headings.map((heading, index) => <label className="admin-toggle" key={heading}>
        <input type="checkbox" checked={exportFields[index]} onChange={(event) =>
          setExportFields((current) => current.map((value, i) => i === index ? event.target.checked : value))} /> {heading}
      </label>)}</div></details>
      {rows.length ? <div className="table-scroll" tabIndex={0} aria-label="입사자별 기록"><table className="v4-table admin-readable-table"><thead><tr>{headings.map((item) => <th key={item}>{item}</th>)}</tr></thead>
        <tbody>{rows.map((row) => <tr key={row.hire.id}>
          <td><Link to={"/admin/hires?hire=" + encodeURIComponent(row.hire.id)}>{row.hire.name}</Link></td><td>{row.hire.department}</td>
          <td>{hireArrival(state, row.hire).siteName}</td><td>{row.hire.startDate}</td>
          <td>{row.hire.preboardingFinished ? "완료" : "진행 중"}</td><td>{row.attended}/{row.marked}</td><td>{row.makeup}건</td>
          <td>{row.days ?? "미기록"}</td><td>{row.minutes ?? "미기록"}</td>
        </tr>)}</tbody></table></div> : <p>이 범위에 해당하는 입사자가 없어요.</p>}
    </section>
  </div>;
}
