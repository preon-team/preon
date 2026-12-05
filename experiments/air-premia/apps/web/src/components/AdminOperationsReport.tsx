import { documentHistory, elapsedAdminMinutes } from "../demo/adminReadiness";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { adminSite, adminToday, hireArrival } from "../demo/adminOperations";
import { attendanceKey, buildOperationalScheduleItems, isHireAssigned, summarizeProgress } from "../demo/helpers";
import { useDemo } from "../demo/store";
import { educationTimeFields, hireWorkflow, workflowHref } from "./AdminWorkflow";
function csvCell(value: string | number) {
  const text = String(value);
  return '"' + (/^[\t\r\n=+@-]/.test(text) ? "'" : "") + text.replaceAll('"', '""') + '"';
}
export function AdminOperationsReport() {
  const { state } = useDemo();
  const [params, setParams] = useSearchParams();
  const cohort = params.get("cohort") ?? "";
  const department = params.get("department") ?? "";
  const site = params.get("site") ?? "";
  const from = params.get("from") ?? "";
  const to = params.get("to") ?? "";
  const focus = params.get("focus");
  const today = adminToday();
  function setFilter(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { preventScrollReset: true });
  }
  const group = state.cohorts.find((item) => item.id === cohort);
  const schedule = buildOperationalScheduleItems(state, cohort || null);
  const rows = state.hires.filter((hire) => (!group || group.hireIds.includes(hire.id)) &&
    (!department || hire.department === department) &&
    (!site || state.adminOperations?.hires?.[hire.id]?.siteId === site) &&
    (!from || hire.startDate >= from) && (!to || hire.startDate <= to) &&
    state.adminOperations?.hires?.[hire.id]?.status !== "cancelled").map((hire) => {
      const attendance = schedule.flatMap((item) =>
        item.attendees.flatMap((person) => {
          if (person.hire.id !== hire.id || item.assignedJourneyVersion === null || person.meta.completionPolicy !== "admin_attendance") return [];
          const key = attendanceKey(hire.id, item.assignedJourneyVersion, person.activity.id);
          const record = state.attendanceRecords[key];
          const makeup = state.adminOperations?.makeup?.[key + ":" + record?.confirmedAt];
          return [{
            status: record?.status ?? (hire.completions[person.activity.id] ? "attended" : "pending"),
            makeup,
            date: item.dateIso,
            href: "/admin/schedule?" + new URLSearchParams({ item: item.id, hire: hire.id, activity: person.activity.id }),
          }];
        }));
      const time = hireWorkflow(state, hire.id);
      const days = time.firstWork && time.firstWork >= hire.startDate ? Math.round((Date.parse(time.firstWork) - Date.parse(hire.startDate)) / 86_400_000) : null;
      const amounts = Object.values(time.minutes);
      const minutes = amounts.length ? amounts.reduce((total, amount) => total + amount, 0) : null;
      return { hire, days: Number.isFinite(days) ? days : null, minutes,
        assignmentPending: !isHireAssigned(hire) && (state.adminOperations?.hires?.[hire.id]?.status ?? "scheduled") === "scheduled",
        progress: summarizeProgress(hire),
        pendingAttendance: attendance.filter((item) => item.status === "pending" && item.date <= today),
        attended: attendance.filter((item) => item.status === "attended").length,
        marked: attendance.filter((item) => item.status === "attended" || item.status === "absent").length,
        makeup: attendance.filter((item) => item.status === "absent" && !item.makeup?.completed).length };
    });
  const scopedIds = new Set(rows.map(({ hire }) => hire.id));
  const records = state.documents.filter((doc) => scopedIds.has(doc.hireId)).flatMap((doc) => {
    const events = documentHistory(state.auditLogs, doc);
    return events.flatMap((event) => {
      const audit = event.adminContext;
      if (!audit?.version) return [];
      const next = doc.submissions.find((item) => item.version === audit.version! + 1);
      const latest = doc.submissions.find((item) => item.version === audit.version);
      const span = event.action === "서류 보완 요청" ? "resubmit" : event.action === "서류 승인" && audit.version > 1 ? "review" : undefined;
      const times = span === "resubmit" && next ? [audit.occurredAt, next.submittedAt] :
        span === "review" && latest ? [latest.submittedAt, audit.occurredAt] : [];
      if (!span || !times[0] || !times[1]) return [];
      const minutes = elapsedAdminMinutes(times[0], times[1]);
      return minutes === null ? [] : [{ hireId: doc.hireId, span, minutes }];
    });
  });
  const firstChecks = state.documents.filter((doc) => scopedIds.has(doc.hireId)).flatMap((doc) => {
    const submitted = doc.submissions.find((item) => item.version === 1);
    const reviewed = documentHistory(state.auditLogs, doc).filter((event) => event.adminContext?.version === 1 &&
      (event.action === "서류 승인" || event.action === "서류 보완 요청"))
      .sort((a, b) => (a.adminContext?.occurredAt ?? "").localeCompare(b.adminContext?.occurredAt ?? ""))[0];
    if (!submitted || !reviewed?.adminContext) return [];
    const elapsed = elapsedAdminMinutes(submitted.submittedAt, reviewed.adminContext.occurredAt);
    return elapsed === null ? [] : [{ hireId: doc.hireId, span: "first-review", minutes: elapsed }];
  });
  const assignmentSpans = rows.flatMap(({ hire }) => {
    if (!hire.offerAcceptedAt || !hire.assignedAt) return [];
    const minutes = elapsedAdminMinutes(hire.offerAcceptedAt, hire.assignedAt);
    return minutes === null ? [] : [{ hireId: hire.id, span: "assigned", minutes }];
  });
  const stages = [
    { id: "first-review", label: "최초 제출 → 첫 검수" },
    { id: "resubmit", label: "보완 요청 → 재제출" },
    { id: "review", label: "재제출 → HR 승인" },
    { id: "assigned", label: "입사 제안 수락 → 교육 배정" },
  ].map((stage) => ({ ...stage, records: [...firstChecks, ...records, ...assignmentSpans].filter((record) => record.span === stage.id) }));
  const selectedStage = stages.find((stage) => focus === stage.id);
  const assignmentPending = rows.filter((row) => row.assignmentPending).length;
  const attendancePending = rows.filter((row) => row.pendingAttendance.length);
  const pendingAttendanceCount = attendancePending.reduce((sum, row) => sum + row.pendingAttendance.length, 0);
  const required = rows.reduce((sum, row) => sum + row.progress.requiredCount, 0);
  const completed = rows.reduce((sum, row) => sum + row.progress.completedRequiredCount, 0);
  const visibleRows = focus === "assign" ? rows.filter((row) => row.assignmentPending) :
    focus === "attendance" ? attendancePending :
    focus === "makeup" ? rows.filter((row) => row.makeup > 0) :
    focus === "first-work" ? rows.filter((row) => row.days === null) :
      selectedStage ? rows.filter(({ hire }) => selectedStage.records.some((record) => record.hireId === hire.id)) : rows;
  const prep = rows.filter(({ hire }) => hire.preboardingFinished).length;
  const checked = rows.reduce((sum, row) => sum + row.marked, 0);
  const present = rows.reduce((sum, row) => sum + row.attended, 0);
  const reportedDays = rows.flatMap(({ days }) => days === null ? [] : [days]);
  const reportedMinutes = rows.flatMap(({ minutes }) => minutes === null ? [] : [minutes]);
  const average = (values: number[]) => values.length ? new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 1 }).format(values.reduce((sum, x) => sum + x, 0) / values.length) : "—";
  const number = (value: number | null) => value === null ? "" : value;
  const timeByActivity = Object.entries(educationTimeFields).map(([key, label]) => ({
    label, values: rows.flatMap(({ hire }) => {
      const value = hireWorkflow(state, hire.id).minutes[key as keyof typeof educationTimeFields];
      return value === undefined ? [] : [value];
    }),
  }));
  const headings = ["입사자", "소속", "근무지", "입사일", "프리보딩", "참석 / 확인", "보충교육 대기", "첫 실무까지 (일)", "선임 교육 (분)"];
  const [exportFields, setExportFields] = useState(headings.map(() => true));
  function exportCsv() {
    const data = visibleRows.map((row) => [row.hire.name, row.hire.department, hireArrival(state, row.hire).siteName, row.hire.startDate,
      row.hire.preboardingFinished ? "완료" : "진행 중", row.attended + "/" + row.marked, row.makeup, number(row.days), number(row.minutes)]);
    const csv = [headings, ...data].map((row) => row.filter((_, index) => exportFields[index]).map(csvCell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url; link.download = "preon-onboarding-report.csv"; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <div className="biz-stack admin-report">
    <section className="v4-panel v4-pad admin-readable-form" aria-label="리포트 범위">
      <div className="admin-form-grid">
        <label className="field">기수<select value={cohort} onChange={(event) => setFilter("cohort", event.target.value)}><option value="">전체</option>
          {state.cohorts.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label className="field">부서<select value={department} onChange={(event) => setFilter("department", event.target.value)}><option value="">전체</option>
          {[...new Set(state.hires.map((hire) => hire.department))].map((name) => <option key={name}>{name}</option>)}</select></label>
        <label className="field">근무지<select value={site} onChange={(event) => setFilter("site", event.target.value)}><option value="">전체</option>
          {adminSite(state).worksites.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label className="field">입사일 시작<input type="date" max={to || undefined} value={from} onChange={(event) => setFilter("from", event.target.value)} /></label>
        <label className="field">입사일 종료<input type="date" min={from || undefined} value={to} onChange={(event) => setFilter("to", event.target.value)} /></label>
      </div>
    </section>
    <dl className="admin-workflow-status" aria-label="온보딩 지표">
      <div><dt>입사 후 첫 실무까지 평균</dt><dd>{reportedDays.length ? average(reportedDays) + "일" : "미기록"} <small>기록 {reportedDays.length}/{rows.length}명</small></dd></div>
      <div><dt>선임 교육시간</dt><dd>{reportedMinutes.length ? average(reportedMinutes) + "분" : "미기록"} <small>기록 {reportedMinutes.length}/{rows.length}명</small></dd></div>
      <div><dt>필수 교육 이수</dt><dd>{required ? Math.round(completed / required * 100) + "%" : "—"} <small>{completed}/{required}건 완료</small></dd></div>
    </dl>
    <ul className="admin-report-secondary" aria-label="보조 지표">
      <li>프리보딩 완료 <strong>{prep}/{rows.length}명</strong></li>
      <li>출석률 <strong>{checked ? Math.round(present / checked * 100) + "%" : "확인 기록 없음"}</strong></li>
      <li>보충교육 대기 <strong>{rows.reduce((sum, row) => sum + row.makeup, 0)}건</strong></li>
    </ul>
    <details className="admin-flow-section">
      <summary>기수 비교와 선임 교육시간 내역</summary>
      <div className="table-scroll"><table className="v4-table admin-readable-table">
        <thead><tr><th>기수</th><th>첫 실무까지 평균</th><th>선임 교육 평균</th><th>필수 교육 완료</th></tr></thead>
        <tbody>{state.cohorts.map((entry) => {
          const members = state.hires.filter((hire) => entry.hireIds.includes(hire.id) && state.adminOperations?.hires?.[hire.id]?.status !== "cancelled");
          const times = members.map((hire) => ({ hire, activity: hireWorkflow(state, hire.id), progress: summarizeProgress(hire) }));
          const days = times.flatMap(({ hire, activity }) => activity.firstWork && activity.firstWork >= hire.startDate ?
            [(Date.parse(activity.firstWork) - Date.parse(hire.startDate)) / 86_400_000] : []).filter(Number.isFinite);
          const minutes = times.flatMap(({ activity }) => Object.keys(activity.minutes).length ? [Object.values(activity.minutes).reduce((a, b) => a + b, 0)] : []);
          const done = times.reduce((sum, { progress }) => sum + progress.completedRequiredCount, 0);
          const all = times.reduce((sum, { progress }) => sum + progress.requiredCount, 0);
          return <tr key={entry.id}><td><Link to={workflowHref + "&view=closeout&cohort=" + encodeURIComponent(entry.id)}>{entry.name}</Link></td>
            <td>{days.length ? average(days) + "일" : "미기록"} · {days.length}/{members.length}명</td>
            <td>{minutes.length ? average(minutes) + "분" : "미기록"} · {minutes.length}/{members.length}명</td><td>{done}/{all}건</td></tr>;
        })}</tbody>
      </table></div>
      <ul className="admin-flow-lines">{timeByActivity.map(({ label, values }) => <li key={label}><strong>{label}</strong>
        <span>{values.length ? average(values) + "분" : "미기록"}</span><span>{values.length}/{rows.length}명</span></li>)}</ul>
    </details>
    <section className="admin-report-delays" aria-labelledby="report-delay-heading">
      <h2 id="report-delay-heading">단계별 소요시간</h2>
      <p className="muted">시스템에서 시작·완료가 모두 기록된 건의 평균이에요. 선임 교육시간은 담당자 입력값이에요.</p>
      <Link className="admin-text-action" to={"/admin?" + new URLSearchParams({
        view: "waiting", ...(cohort ? { cohort } : {}), ...(department ? { department } : {}),
        ...(site ? { site } : {}), ...(from ? { from } : {}), ...(to ? { to } : {}),
      })}>현재 응답 대기 업무 ›</Link>
      <ul>{stages.map((stage) => <li key={stage.id}>
        <button type="button" className="admin-text-action" aria-pressed={focus === stage.id}
          disabled={!stage.records.length} onClick={() => setFilter("focus", stage.id)}>{stage.label}</button>
        <span>{stage.records.length ? average(stage.records.map(({ minutes }) => minutes)) + "분 · " + stage.records.length + "건" : "기록 없음"}</span>
      </li>)}</ul>
    </section>
    <section className="v4-panel v4-pad admin-readable-form" aria-labelledby="report-records-heading">
      <div className="admin-section-head"><h2 id="report-records-heading">입사자별 기록</h2><button type="button" className="btn btn-secondary" disabled={!visibleRows.length || !exportFields.some(Boolean)} onClick={exportCsv}>CSV 내보내기</button></div>
      <div className="admin-work-views" aria-label="입사자 기록 범위">
        <button type="button" aria-pressed={!focus} onClick={() => setFilter("focus", "")}>전체 {rows.length}명</button>
        <button type="button" aria-pressed={focus === "assign"} onClick={() => setFilter("focus", "assign")}>배정 대기 {assignmentPending}명</button>
        <button type="button" aria-pressed={focus === "attendance"} onClick={() => setFilter("focus", "attendance")}>출석 미확인 {attendancePending.length}명 · {pendingAttendanceCount}건</button>
        <button type="button" aria-pressed={focus === "makeup"} onClick={() => setFilter("focus", "makeup")}>보충교육 대기 {rows.filter((row) => row.makeup > 0).length}명</button>
        <button type="button" aria-pressed={focus === "first-work"} onClick={() => setFilter("focus", "first-work")}>첫 실무 미기록 {rows.filter((row) => row.days === null).length}명</button>
      </div>
      {selectedStage && <p className="admin-feedback" role="status">{selectedStage.label} 기록이 있는 입사자를 표시하고 있어요.</p>}
      <details><summary>내보낼 항목 선택</summary><div className="admin-form-grid">{headings.map((heading, index) => <label className="admin-toggle" key={heading}>
        <input type="checkbox" checked={exportFields[index]} onChange={(event) =>
          setExportFields((current) => current.map((value, i) => i === index ? event.target.checked : value))} /> {heading}
      </label>)}</div></details>
      {visibleRows.length ? <div className="table-scroll" tabIndex={0} aria-label="입사자별 기록"><table className="v4-table admin-readable-table"><thead><tr>{headings.map((item) => <th key={item}>{item}</th>)}</tr></thead>
        <tbody>{visibleRows.map((row) => {
          const attendanceLink = focus === "attendance" ? row.pendingAttendance[0]?.href : undefined;
          return <tr key={row.hire.id}>
          <td><Link to={"/admin/hires?" + new URLSearchParams({ hire: row.hire.id, ...(focus === "assign" ? { task: "assignment" } : {}) })}>{row.hire.name}</Link></td><td>{row.hire.department}</td>
          <td>{hireArrival(state, row.hire).siteName}</td><td>{row.hire.startDate}</td>
          <td>{row.hire.preboardingFinished ? "완료" : "진행 중"}</td><td>{attendanceLink ? <Link to={attendanceLink}>
            {row.pendingAttendance.length}건 미확인
          </Link> : row.marked ? <>{row.attended}/{row.marked}</> : "확인 기록 없음"}</td><td>{row.makeup}건</td>
          <td>{row.days ?? "미기록"}</td><td>{row.minutes ?? "미기록"}</td>
        </tr>;
        })}</tbody></table></div> : <p>이 범위에 해당하는 입사자가 없어요.</p>}
    </section>
  </div>;
}
