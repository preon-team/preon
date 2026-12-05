import { adminAssignmentJourney, adminSite, defaultAdminProfile, hireArrival, hireStatusLabel, updateAdminOperations } from "../demo/adminOperations";
import { documentHistory, documentWork } from "../demo/adminReadiness";
import { AdminPopover } from "../components/AdminPopover";
import { OjtReviewQueue } from "../components/AdminOperations";
import { useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import {
  isAdminConfirmedPolicy,
  attendanceKey,
  getValidProjectSubmission,
  buildOperationalScheduleItems,
  isHireAssigned,
  summarizeCohort,
} from "../demo/helpers";
import { useDemo } from "../demo/store";

const ignoreOjtCount = () => {};
type WorkRow = {
  id: string; category: string; hireName: string; title: string; date?: string | undefined; owner?: string;
  hireId?: string; attendanceId?: string; waiting?: boolean; upcoming?: boolean; status: string; dueDate?: string | undefined; href: string; action: string;
};

export function AdminDashboardView() {
  const { state, commitAdminOperations, assignJourneyToHire, confirmActivityAttendance } = useDemo();
  const [filterBusy, setFilterBusy] = useState(false);
  const [selectedWork, setSelectedWork] = useState("");
  const [assigning, setAssigning] = useState(false);
  const [includeSpace, setIncludeSpace] = useState(true);
  const [workMessage, setWorkMessage] = useState("");
  const taskSearch = useRef<HTMLInputElement>(null);
  const profile = { ...defaultAdminProfile, ...state.adminOperations?.profile };
  const [filterMessage, setFilterMessage] = useState("");
  const locationState = useLocation().state as { restoreScroll?: number; assignmentMessage?: string } | null;
  const restoreScroll = locationState?.restoreScroll;
  useLayoutEffect(() => {
    if (restoreScroll !== undefined) window.scrollTo(0, restoreScroll);
  }, [restoreScroll]);
  const [filters, setFilters] = useSearchParams();
  const cohort = filters.get("cohort") ?? "";
  const department = filters.get("department") ?? "";
  const from = filters.get("from") ?? "";
  const to = filters.get("to") ?? "";
  const start = filters.get("start") ?? "";
  const queueView = filters.get("view") ?? "active";
  const waitingView = queueView === "waiting";
  const work = filters.get("work") ?? "";
  const location = filters.get("location") ?? "";
  const selectedSite = filters.get("site") ?? "";
  const mine = filters.get("mine") === "1";
  const statusOf = (id: string) => state.adminOperations?.hires?.[id]?.status ?? "scheduled";
  const owner = filters.get("owner") ?? "";
  const scope = state.hires.filter((hire) =>
    (!cohort || state.cohorts.some((group) => group.id === cohort && group.hireIds.includes(hire.id))) &&
    statusOf(hire.id) !== "cancelled" &&
    (!from || hire.startDate >= from) && (!to || hire.startDate <= to) &&
    (!owner || hire.hrContactName === owner) && (!department || hire.department === department) && (!start || hire.startDate === start) &&
    (!location || hireArrival(state, hire).location === location) && (!selectedSite || state.adminOperations?.hires?.[hire.id]?.siteId === selectedSite));
  const matchHire = (id: string) => scope.some((hire) => hire.id === id);
  const noticeHires = state.hires.filter((hire) => state.adminOperations?.hires?.[hire.id]?.notice?.status === "pending" &&
    (matchHire(hire.id) || (statusOf(hire.id) === "cancelled" && !cohort && !department && !start && !selectedSite && !location && !owner && !mine)));
  const schedule = buildOperationalScheduleItems(state, cohort || null);
  function filterBy(name: string, value: string) {
    const next = new URLSearchParams(filters);
    if (value) next.set(name, value);
    else next.delete(name);
    setFilters(next, { preventScrollReset: true, replace: name === "taskQuery" });
  }
  const hirePath = (id: string) => "/admin/hires?" + new URLSearchParams({ hire: id });
  const taskQuery = filters.get("taskQuery") ?? "";
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
  const tomorrow = new Date(Date.parse(today) + 86_400_000).toISOString().slice(0, 10);


  async function saveHomeFilters() {
    if (filterBusy) return;
    setFilterBusy(true);
    const pin = new URLSearchParams(filters);
    pin.delete("work");
    pin.delete("taskQuery");
    try {
      const result = await commitAdminOperations((current) => updateAdminOperations(current,
        { profile: { ...defaultAdminProfile, ...current.adminOperations?.profile, pinnedFilters: pin.toString() } },
        "홈 필터", "내 운영 홈 필터 저장"));
      setFilterMessage(result.message);
    } catch {
      setFilterMessage("필터를 저장하지 못했어요. 다시 시도해 주세요.");
    } finally { setFilterBusy(false); }
  }
  const deadline = (id: string) => state.adminOperations?.hires?.[id]?.documentDue;
  const unassignedHires = scope.filter((h) => !isHireAssigned(h) && statusOf(h.id) === "scheduled");
  const unowned = scope.filter((hire) => !hire.hrContactName.trim());
  const urgentDocs = state.documents.filter(
    (d) => matchHire(d.hireId) && (d.reviewStatus === "pending_review" || d.reviewStatus === "scan_failed"),
  );
  const waitingDocuments = state.documents.filter((doc) => matchHire(doc.hireId) && doc.reviewStatus === "changes_requested");
  const preStartMissing = state.documents.filter((doc) => doc.required && doc.reviewStatus === "not_submitted" && scope.some((hire) =>
    hire.id === doc.hireId && hire.offerAccepted && statusOf(hire.id) === "scheduled" &&
    (deadline(hire.id) ? deadline(hire.id)! <= tomorrow : hire.startDate >= today && hire.startDate <= tomorrow)));
  const waitingContracts = scope.flatMap((hire) =>
    hire.checklist
      .filter(
        (item) =>
          item.kind === "external_contract" &&
          item.contractVisited &&
          !item.hrConfirmed,
      )
      .map((item) => ({ hire, item })),
  );
  const upcomingHires = scope.filter((hire) => statusOf(hire.id) === "scheduled" && hire.startDate >= today &&
    hire.startDate <= tomorrow && !hire.preboardingFinished);
  const attendanceWork = schedule.flatMap((entry) =>
    entry.attendees.flatMap(({ hire, activity: act, meta }) => {
      if (!matchHire(hire.id) || !isAdminConfirmedPolicy(meta.completionPolicy) || hire.completions[act.id]) return [];
      const record = entry.assignedJourneyVersion === null ? undefined :
        state.attendanceRecords[attendanceKey(hire.id, entry.assignedJourneyVersion, act.id)];
      if (record && record.status !== "pending") return [];
      const review = meta.completionPolicy === "admin_review";
      const future = entry.dateIso > today;
      // Submitted work can be reviewed immediately. Future attendance remains scheduled.
      if (review && !getValidProjectSubmission(state, hire, act)) return [];
      return [{ hire, act, entry, review, future: !review && future, overdue: !review && entry.dateIso < today }];
    }),
  );
  const pendingAttendanceItems = attendanceWork
    .sort((a, b) => Number(b.overdue) - Number(a.overdue) ||
      a.entry.dateIso.localeCompare(b.entry.dateIso) || a.entry.meta.startTime.localeCompare(b.entry.meta.startTime));
  const intervalLabel = (date: string, time: string) => date + " · " + time;
  const scheduleLink = (item: (typeof attendanceWork)[number]) => "/admin/schedule?" +
    new URLSearchParams({ hire: item.hire.id, activity: item.act.id, item: item.entry.id });

  const makeupWork = schedule.flatMap((item) => item.attendees.flatMap(({ hire, activity, meta }) => {
    if (!matchHire(hire.id) || item.assignedJourneyVersion === null || meta.completionPolicy !== "admin_attendance") return [];
    const key = attendanceKey(hire.id, item.assignedJourneyVersion, activity.id);
    const attendance = state.attendanceRecords[key];
    if (attendance?.status !== "absent") return [];
    const record = state.adminOperations?.makeup?.[key + ":" + attendance.confirmedAt];
    return record?.completed ? [] : [{ item, hire, activity, record }];
  }));
  const rows: WorkRow[] = [
    ...pendingAttendanceItems.map((item): WorkRow => ({
      id: item.entry.id + ":" + item.hire.id, hireId: item.hire.id, category: "attendance", hireName: item.hire.name, title: item.act.title,
      date: intervalLabel(item.entry.dateIso, item.entry.meta.startTime), owner: item.entry.meta.ownerName, dueDate: item.review ? undefined : item.entry.dateIso,
      status: item.review ? "제출물 검토 대기" : "출석 미확인", href: scheduleLink(item),
      action: item.future ? "예정 일정 보기" : item.review ? "검토" : "출석 확인",
      upcoming: item.future,
      ...(!item.review && !item.future && !item.act.ojtCode && item.entry.meta.completionPolicy === "admin_attendance" ? { attendanceId: item.act.id } : {}),
    })),
    ...noticeHires.map((hire) => ({ id: "notice-" + hire.id, category: "notice", hireId: hire.id, hireName: hire.name, title: "입사 변경 안내",
      date: hire.startDate, owner: hire.hrContactName, status: hireStatusLabel[statusOf(hire.id)], href: hirePath(hire.id), action: "안내 검토" })),
    ...unowned.map((hire) => ({ id: "owner-" + hire.id, category: "owner", hireId: hire.id, hireName: hire.name, title: "입사 담당자 지정",
      date: hire.startDate, status: "미지정", href: hirePath(hire.id), action: "담당자 지정" })),
    ...makeupWork.map(({ item, hire, activity, record }) => ({ id: "makeup-" + item.id + hire.id, category: "attendance",
      title: activity.title, hireId: hire.id, hireName: hire.name, date: record?.date ?? item.dateIso, owner: record?.owner ?? item.meta.ownerName,
      status: record ? "보충교육 일정 확정" : "보충교육 일정 미정",
      href: "/admin/schedule?" + new URLSearchParams({ hire: hire.id, item: item.id }), action: "보충교육 관리" })),
    ...[...preStartMissing, ...urgentDocs, ...waitingDocuments].map((doc): WorkRow => {
      const hire = state.hires.find((person) => person.id === doc.hireId);
      const due = hire ? deadline(hire.id) || new Date(Date.parse(hire.startDate) - 86_400_000).toISOString().slice(0, 10) : "";
      const track = documentWork(doc);
      const request = documentHistory(state.auditLogs, doc).find((event) => event.action === "서류 보완 요청");
      return { id: doc.id, hireId: doc.hireId, waiting: track.employee, category: "documents", hireName: hire?.name ?? doc.hireId, title: doc.title,
        date: doc.reviewStatus === "not_submitted" ? due : doc.reviewStatus === "changes_requested" ? request?.adminContext?.occurredAt : doc.submissions.at(-1)?.submittedAt,
        owner: track.employee ? "입사자" : hire?.hrContactName ?? "", status: track.label,
        dueDate: doc.reviewStatus === "not_submitted" ? due : undefined,
        href: "/admin/documents?" + new URLSearchParams({ document: doc.id, status: doc.reviewStatus, ...(cohort ? { cohort } : {}), ...(department ? { department } : {}) }),
        action: track.employee ? "제출 상태" : "검수" };
    }),
    ...waitingContracts.map(({ hire, item }) => ({ id: hire.id + "-" + item.id, category: "contract", hireId: hire.id, hireName: hire.name,
      title: item.label, date: hire.startDate, owner: hire.hrContactName, status: "계약 체결 확인 대기", href: hirePath(hire.id), action: "체결 확인" })),
    ...unassignedHires.map((hire) => ({ id: "assign-" + hire.id, category: "assign", hireId: hire.id, hireName: hire.name,
      title: "온보딩 프로그램 배정", date: hire.startDate, dueDate: hire.startDate, owner: hire.hrContactName, status: "교육 미배정", href: hirePath(hire.id) + "&task=assignment", action: "배정 검토" })),
    ...upcomingHires.filter((hire) => isHireAssigned(hire) && !preStartMissing.some((doc) => doc.hireId === hire.id) && !noticeHires.some((item) => item.id === hire.id)).map((hire) => ({
      id: "readiness-" + hire.id, category: "notice", hireId: hire.id, hireName: hire.name, title: "첫 출근 준비 확인", date: hire.startDate,
      owner: hire.hrContactName, status: "입사 준비 미완료", href: hirePath(hire.id), action: "준비 확인",
    })),
  ];
  const isUpcomingWork = (row: WorkRow) => row.upcoming || (!row.waiting && row.category === "attendance" && row.status === "보충교육 일정 확정" && Boolean(row.date && row.date > today));
  const scopedRows = rows.filter((row) => !mine || row.owner?.split(" · ").includes(profile.name));
  const waitingCount = scopedRows.filter((row) => row.waiting).length;
  const upcomingCount = scopedRows.filter(isUpcomingWork).length;
  const queueRows = scopedRows.filter((row) => waitingView ? row.waiting : !row.waiting && (Boolean(isUpcomingWork(row)) === (queueView === "upcoming")));
  const totalActionItems = queueRows.length;

  const workOptions = [
    ["", "전체", totalActionItems, "이 조건에서 처리할 온보딩 업무가 없어요."],
    ["documents", "서류 검수", queueRows.filter((row) => row.category === "documents").length, "확인할 서류가 없어요."],
    ["attendance", "출석·확인", queueRows.filter((row) => row.category === "attendance").length, "지금 확인할 출석이나 제출물이 없어요."],
    ["notice", "변경 안내", queueRows.filter((row) => row.category === "notice").length, "게시할 입사 변경 안내가 없어요."],
    ["owner", "담당자 미지정", queueRows.filter((row) => row.category === "owner").length, "담당자를 지정할 입사자가 없어요."],
    ["contract", "계약 확인", queueRows.filter((row) => row.category === "contract").length, "체결을 확인할 계약이 없어요."],
    ["assign", "교육 미배정", queueRows.filter((row) => row.category === "assign").length, "교육을 배정할 입사자가 없어요."],
  ] as const;
  const activeWork = workOptions.find(([key]) => key === work) ?? workOptions[0];
  const matchesQuery = (text: string) => text.toLowerCase().includes(taskQuery.trim().toLowerCase());
  const visibleRows = queueRows.filter((row) => (!activeWork[0] || row.category === activeWork[0]) &&
    matchesQuery([row.hireName, row.title, row.owner, row.status].join(" ")));
  const soon = new Set(scope.filter((hire) => hire.startDate >= today &&
    hire.startDate <= new Date(Date.parse(today) + 3 * 86_400_000).toISOString().slice(0, 10)).map((hire) => hire.id));
  const workGroups = [
    { label: "첫 출근 임박", rows: visibleRows.filter((row) => row.hireId && soon.has(row.hireId) && (row.category === "assign" || row.category === "owner" || row.category === "notice")) },
    { label: "기한 지남", rows: visibleRows.filter((row) => row.dueDate && row.dueDate < today)
      .sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? "")) },
    { label: "오늘 마감", rows: visibleRows.filter((row) => row.dueDate === today) },
    { label: queueView === "upcoming" ? "예정된 업무" : "처리 대기", rows: visibleRows.filter((row) => !row.dueDate || row.dueDate > today) },
  ].filter((group) => group.rows.length);
  const groupedIds = new Set<string>();
  for (const group of workGroups) group.rows = group.rows.filter((row) => {
    if (groupedIds.has(row.id)) return false;
    groupedIds.add(row.id);
    return true;
  });
  const detail = visibleRows.find((row) => row.id === selectedWork);
  const attendanceId = detail?.attendanceId;
  const detailHire = detail && state.hires.find((hire) => hire.id === detail.hireId);
  const detailCohort = detailHire && state.cohorts.find((item) => item.hireIds.includes(detailHire.id));
  const detailProgram = detail?.category === "assign" ? adminAssignmentJourney(state, detailCohort || undefined) : undefined;
  const detailDocument = detail?.category === "documents" && state.reviewerAccessMode === "assigned"
    ? state.documents.find((item) => item.id === detail.id && item.reviewStatus === "pending_review" && item.scanState === "passed" &&
      item.latestReceivedVersion === item.latestReviewableVersion) : undefined;
  const briefing = workGroups.flatMap((group) => group.rows.map((row) => ({ row, priority: group.label })))
    .filter(({ row }, index, entries) => entries.findIndex((entry) => entry.row.category === row.category) === index)
    .slice(0, 3);
  function openWork(id: string) {
    setSelectedWork(id);
    setWorkMessage("");
    requestAnimationFrame(() => {
      const panel = document.getElementById("admin-work-detail");
      panel?.scrollIntoView({ block: "nearest" });
      panel?.querySelector("h3")?.focus({ preventScroll: true });
    });
  }
  async function finishWork(action: () => Promise<{ ok: boolean; message: string }>) {
    if (!detail || assigning) return;
    const ordered = workGroups.flatMap((group) => group.rows);
    const next = ordered[(ordered.findIndex((row) => row.id === detail.id) + 1) % ordered.length];
    setAssigning(true);
    try {
      const result = await action();
      setWorkMessage(result.message);
      if (result.ok) setSelectedWork(next?.id === detail.id ? "" : next?.id ?? "");
    } catch {
      setWorkMessage("처리 결과를 확인하지 못했어요. 다시 시도해 주세요.");
    } finally {
      setAssigning(false);
    }
  }
  const reportScope = new URLSearchParams({ tab: "report" });
  for (const [key, value] of Object.entries({ cohort, department, site: selectedSite, from: from || start, to: to || start })) {
    if (value) reportScope.set(key, value);
  }
  const activeFilters = [
    ["cohort", state.cohorts.find((item) => item.id === cohort)?.name],
    ["department", department], ["start", start], ["location", location], ["owner", owner],
    ["from", from ? "입사일 " + from + "부터" : ""], ["to", to ? "입사일 " + to + "까지" : ""],
    ["site", adminSite(state).worksites.find((item) => item.id === selectedSite)?.name], ["mine", mine ? "내 담당만" : ""],
  ].filter((item): item is [string, string] => Boolean(item[1]));

  return (
    <div className="admin-home-flat biz-stack">
      <header className="admin-surface-heading">
        <h1>운영 홈</h1>
        <div className="admin-work-tools">
          <div className="admin-work-search" role="search" aria-label="온보딩 업무">
            <span aria-hidden="true" className="admin-search-symbol" />
            <input ref={taskSearch} type="search" aria-label="입사자 또는 업무 검색" placeholder="입사자 또는 업무 검색"
              value={taskQuery} onChange={(event) => filterBy("taskQuery", event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape" && taskQuery) { event.preventDefault(); filterBy("taskQuery", ""); }
              }} />
            {taskQuery && <button type="button" className="admin-search-clear" aria-label="검색어 지우기" onClick={() => {
              filterBy("taskQuery", ""); taskSearch.current?.focus({ preventScroll: true });
            }}>×</button>}
          </div>
          <AdminPopover className="admin-filter" accessibleLabel={activeFilters.length ? "필터 " + activeFilters.length + "개 적용 중" : "필터"}
            label={<><span className="admin-filter-symbol" aria-hidden="true" />필터
              {activeFilters.length > 0 && <span className="admin-filter-count" aria-hidden="true">{activeFilters.length}</span>}</>}>
            {(close) => <div className="admin-scope" aria-label="현황 필터">
        <label>기수<select value={cohort} onChange={(e) => filterBy("cohort", e.target.value)}><option value="">전체 기수</option>{state.cohorts.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}</select></label>
        <label>소속<select value={department} onChange={(e) => filterBy("department", e.target.value)}><option value="">전체 소속</option>{[...new Set(state.hires.map((hire) => hire.department))].map((name) => <option key={name}>{name}</option>)}</select></label>
        <label>입사일<input type="date" value={start} onChange={(e) => filterBy("start", e.target.value)} /></label>
        <label>첫 출근 장소<select value={location} onChange={(e) => filterBy("location", e.target.value)}><option value="">전체 장소</option>{[...new Set(state.hires.map((hire) => hireArrival(state, hire).location))].map((place) => <option key={place}>{place}</option>)}</select></label>
        <label>입사 담당자<select value={owner} onChange={(e) => filterBy("owner", e.target.value)}><option value="">전체 담당자</option>{[...new Set(state.hires.map((hire) => hire.hrContactName))].map((name) => <option key={name}>{name}</option>)}</select></label>
        <label>근무지<select value={selectedSite} onChange={(event) => filterBy("site", event.target.value)}><option value="">전체 근무지</option>{adminSite(state).worksites.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label className="admin-toggle"><input type="checkbox" checked={mine} onChange={(event) => filterBy("mine", event.target.checked ? "1" : "")} /> 내 담당만</label>
        {(cohort || department || start || location || owner || selectedSite || mine) && <button type="button" className="btn btn-secondary" onClick={() => { const next = new URLSearchParams(filters); for (const [key] of activeFilters) next.delete(key); setFilters(next, { preventScrollReset: true }); }}>필터 초기화</button>}
        <div className="admin-filter-actions">
          <button type="button" className="btn btn-secondary" disabled={filterBusy} onClick={() => void saveHomeFilters()}>{filterBusy ? "저장 중…" : "기본 필터로 저장"}</button>
          <button type="button" className="btn btn-primary" onClick={close}>완료</button>
        </div>
      </div>}
          </AdminPopover>
        </div>
      </header>
      {activeFilters.length > 0 && <div className="admin-applied-filters" aria-label="적용 중인 필터">{activeFilters.map(([key, label]) =>
        <button key={key} type="button" className="admin-text-action" aria-label={label + " 필터 해제"} onClick={() => filterBy(key, "")}>{label} ×</button>)}</div>}
      {queueView === "active" && !taskQuery && !work && <section className="admin-today-brief" aria-labelledby="admin-brief-heading">
        <header className="admin-flow-heading"><h2 id="admin-brief-heading">오늘의 브리핑</h2><a className="admin-text-action" href="#admin-work-heading">전체 업무 보기 ›</a></header>
        {briefing.length ? <ul className="admin-flow-lines">{briefing.map(({ row, priority }) => <li key={row.id}>
          <div><strong>{row.hireName} · {row.title}</strong><small>{row.status}{row.dueDate ? " · " + row.dueDate : ""}</small></div>
          <span className="admin-brief-priority">{priority}</span>
          <button type="button" className="v4-btn" onClick={() => openWork(row.id)}>{row.action}</button>
        </li>)}</ul> : <p>현재 조건에서 처리할 업무가 없어요.</p>}
      </section>}
      <section aria-labelledby="admin-work-heading">
        <h2 id="admin-work-heading" className="admin-work-heading">업무 목록</h2>
        <div className="admin-work-views admin-queue-views" aria-label="처리 주체">
          <button type="button" aria-pressed={queueView === "active"} onClick={() => {
            const next = new URLSearchParams(filters); next.delete("view"); next.delete("work"); setFilters(next);
          }}>{mine ? "내가 처리할 일" : "처리할 일"} {scopedRows.length - waitingCount - upcomingCount}건</button>
          <button type="button" aria-pressed={waitingView} onClick={() => {
            const next = new URLSearchParams(filters); next.set("view", "waiting"); next.delete("work"); setFilters(next);
          }}>다른 담당자 응답 대기 {waitingCount}건</button>
          <button type="button" aria-pressed={queueView === "upcoming"} onClick={() => {
            const next = new URLSearchParams(filters); next.set("view", "upcoming"); next.delete("work"); setFilters(next);
          }}>예정 {upcomingCount}건</button>
        </div>
        <div className="admin-work-views" aria-label="업무 유형">
          {workOptions.filter(([key]) => !waitingView || !key || key === "documents").map(([key, label, count]) => <button type="button" key={key} aria-pressed={activeWork[0] === key}
            onClick={() => filterBy("work", key)}>{label}{count ? " " + count : ""}</button>)}
        </div>
        {(workMessage || filterMessage || locationState?.assignmentMessage) && <p className="admin-feedback" role="status">{workMessage || filterMessage || locationState?.assignmentMessage}</p>}
        {!visibleRows.length ? <p className="admin-empty">{taskQuery ? "검색에 해당하는 업무가 없어요." : activeWork[3]}</p> :
          <div className={"admin-work-layout" + (detail ? " has-detail" : "")}>
            <div className="admin-work-list">
              <div className="admin-work-columns admin-work-labels" aria-hidden="true">
                <span>입사자</span><span>업무</span><span>담당자</span><span>기한·일시</span><span>처리</span>
              </div>
              {workGroups.filter((group) => group.rows.length).map((group) => <section className="admin-work-group" key={group.label}>
                <h3 className={group.label === "기한 지남" ? "admin-overdue" : ""}>{group.label} <span>{group.rows.length}건</span></h3>
                <ul>{[...group.rows.reduce((byHire, row) => {
                  const key = row.hireId ?? row.id;
                  byHire.set(key, [...(byHire.get(key) ?? []), row]);
                  return byHire;
                }, new Map<string, WorkRow[]>()).entries()].map(([key, grouped]) => {
                  const [first, ...rest] = grouped;
                  if (!first) return null;
                  function renderRow(row: WorkRow) {
                    return <div className="admin-work-columns" key={row.id}>
                      <strong className="work-hire">{row.hireName}</strong>
                      <div className="work-title"><strong>{row.title}</strong><small>{row.status}</small></div>
                      <span className="work-owner">{row.owner || "미지정"}</span>
                      <span className="work-date"><span>{row.date?.slice(0, 10) || "—"}</span>
                        {row.date && row.date.length > 10 && <small>{row.date.slice(10).replace(/^[T ·]+/, "").slice(0, 5)}</small>}</span>
                      <button type="button" className="admin-text-action work-action" aria-expanded={detail?.id === row.id}
                        disabled={assigning}
                        aria-label={row.hireName + " " + row.title + " " + row.action}
                        onClick={() => { if (detail?.id === row.id) setSelectedWork(""); else openWork(row.id); }}>{row.action} ›</button>
                    </div>;
                  }
                  return <li key={key}>
                    {renderRow(first)}
                    {rest.length > 0 && <details className="admin-work-related">
                      <summary>{first.hireName} 업무 {rest.length}건 더 보기</summary>
                      {rest.map(renderRow)}
                    </details>}
                  </li>;
                })}</ul>
              </section>)}
            </div>
            {detail && <aside id="admin-work-detail" className="admin-flow-section admin-home-work-detail" aria-label="선택한 업무 상세">
              <header className="admin-flow-heading"><h3 tabIndex={-1}>{detail.title}</h3><button type="button" className="admin-text-action" aria-label="업무 상세 닫기" onClick={() => setSelectedWork("")}>닫기</button></header>
              <dl><dt>입사자</dt><dd>{detail.hireName}</dd><dt>현재 상태</dt><dd>{detail.status}</dd><dt>담당자</dt><dd>{detail.owner || "미지정"}</dd>
                <dt>처리 기한</dt><dd>{detail.dueDate || "설정 없음"}</dd>
                {detail.date && detail.date !== detail.dueDate && <><dt>{detail.category === "documents" ? "제출·요청 일시" : "일정"}</dt><dd>{detail.date.replace("T", " ").slice(0, 16)}</dd></>}</dl>
              {detailHire && <><p className="admin-journey-summary">{detailHire.offerAccepted ? "입사 제안 수락" : "입사 제안 확인 대기"} · {state.documents.filter((doc) => doc.hireId === detailHire.id && doc.required && doc.reviewStatus !== "approved").length}건 서류 확인 필요 · {isHireAssigned(detailHire) ? "교육 배정 완료" : "교육 배정 대기"}</p>
                <Link className="admin-text-action" to={hirePath(detailHire.id)}>입사자 여정 열기 ›</Link></>}
              {detailProgram && <><div className="admin-work-program"><strong>{detailProgram.title}</strong>
                <span>배정 버전 v{detailProgram.version}{detailCohort ? " · " + detailCohort.name : ""}</span></div>
                <label className="admin-toggle"><input type="checkbox" checked={includeSpace} onChange={(event) => setIncludeSpace(event.target.checked)} />가상 오피스 사용</label></>}
              {detailDocument && <p>검수 대상 · {detailDocument.submissions.at(-1)?.fileName ?? detailDocument.title} · v{detailDocument.latestReceivedVersion}</p>}
              <div className="admin-flow-actions">
                <Link className={detailDocument ? "v4-btn v4-btn-primary" : "v4-btn"} to={detail.href}
                  state={{ adminReturn: { search: filters.toString(), scroll: window.scrollY } }}>
                  {detailDocument ? "서류를 열어 승인·보완 요청" : "전체 화면 열기"}
                </Link>
                {detailProgram && detailHire && <button type="button" className="v4-btn v4-btn-primary" disabled={assigning}
                  onClick={() => void finishWork(() => assignJourneyToHire(detailHire.id, detailProgram.version, includeSpace))}>이 프로그램 배정</button>}
                {attendanceId && detailHire && <button type="button" className="v4-btn v4-btn-primary" disabled={assigning}
                  onClick={() => void finishWork(() => confirmActivityAttendance({
                    hireId: detailHire.id, activityId: attendanceId, status: "attended", confirmedBy: profile.name,
                  }))}>참석 확인 · 이수 반영</button>}
              </div>
            </aside>}
          </div>}
      </section>

      {!waitingView && activeWork[0] === "" && <OjtReviewQueue onCount={ignoreOjtCount} headingAction={
        <Link className="admin-text-action" to="/admin/ojt">전체 제출물 보기 <span aria-hidden="true">›</span></Link>
      } />}

      {!waitingView && !activeWork[0] && Object.keys(state.adminOperations?.workflow?.cohortReviews ?? {}).length > 0 && <section className="admin-home-section">
        <header className="admin-home-section-head"><h2>기수 인계와 후속 업무</h2></header>
        <ul className="admin-flow-lines">{Object.entries(state.adminOperations?.workflow?.cohortReviews ?? {})
          .filter(([id, item]) => (!cohort || id === cohort) && (!mine || item.owner === profile.name))
          .sort(([, a], [, b]) => a.due.localeCompare(b.due)).map(([id, item]) => <li key={id}>
            <div><strong>{state.cohorts.find((group) => group.id === id)?.name ?? "입사 기수"}</strong><small>{item.notes}</small></div>
            <span>{item.owner} · {item.due}까지</span>
            <Link to={"/admin/settings?tab=workflow&view=closeout&cohort=" + encodeURIComponent(id)}>인계 기록 보기</Link>
          </li>)}</ul>
      </section>}

      <section className="admin-home-section">
        <header className="admin-home-section-head">
          <h2>기수별 온보딩</h2>
          <Link to={"/admin/settings?" + reportScope} className="admin-text-action">운영 리포트 ›</Link>
        </header>
        <ul className="admin-cohort-lines">
          {state.cohorts.filter((group) => cohort ? group.id === cohort : group.status === "active").map((group) => {
            const summary = summarizeCohort(group, scope);
            return <li key={group.id}>
              <Link to={"/admin/hires?" + new URLSearchParams({ cohort: group.id })}>{group.name}</Link>
              <span>{summary.total}명 · 배정 대기 {summary.pendingCount}명</span>
            </li>;
          })}
        </ul>
      </section>

      <details className="admin-home-section admin-home-activity">
        <summary>최근 운영 활동</summary>
        <Link to="/admin/settings?tab=audit">변경 이력 전체 보기</Link>
        <ul className="audit-list">
          {state.auditLogs.slice(0, 10).map((log) => (
            <li key={log.id} className="audit-item">
              <span className="audit-time tabular-num">{log.timestamp}</span>
              <span
                className={`pill ${log.actorRole === "CA" ? "pill-brand" : "pill-success"}`}
              >
                {log.actorRole === "CA" ? "HR" : "입사자"}
              </span>
              <strong>{log.action}</strong>
              <span className="muted">
                {log.actorName} — {log.detail}
              </span>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
