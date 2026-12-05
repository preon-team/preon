import { adminSite, defaultAdminProfile, hireArrival, hireStatusLabel, updateAdminOperations } from "../demo/adminOperations";
import { AdminPopover } from "../components/AdminPopover";
import { AdminDocumentsView } from "./AdminDocumentsView";
import { OjtReviewQueue } from "../components/AdminOperations";
import { useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  isAdminConfirmedPolicy,
  attendanceKey,
  getValidProjectSubmission,
  buildOperationalScheduleItems,
  isHireAssigned,
  nextRecommendedActivity,
  reviewStatusLabel,
  summarizeCohort,
  summarizeProgress,
} from "../demo/helpers";
import { useDemo } from "../demo/store";

const ignoreOjtCount = () => {};
type WorkRow = {
  id: string; category: string; hireName: string; title: string; date?: string; owner?: string;
  status: string; overdue?: boolean; href?: string; action?: string; assignment?: boolean; documentId?: string;
  attendance?: { hireId: string; activityId: string; location: string };
};

export function AdminDashboardView() {
  const { state, setActiveHire, commitAdminOperations, confirmActivityAttendance } = useDemo();
  const [expanded, setExpanded] = useState("");
  const [selectedDocument, setSelectedDocument] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [taskMessage, setTaskMessage] = useState("");
  const [filterBusy, setFilterBusy] = useState(false);
  const taskSearch = useRef<HTMLInputElement>(null);
  const profile = { ...defaultAdminProfile, ...state.adminOperations?.profile };
  const [filterMessage, setFilterMessage] = useState("");
  const navigate = useNavigate();
  const locationState = useLocation().state as { restoreScroll?: number; assignmentMessage?: string } | null;
  const restoreScroll = locationState?.restoreScroll;
  useLayoutEffect(() => {
    if (restoreScroll !== undefined) window.scrollTo(0, restoreScroll);
  }, [restoreScroll]);
  const [filters, setFilters] = useSearchParams();
  const cohort = filters.get("cohort") ?? "";
  const department = filters.get("department") ?? "";
  const start = filters.get("start") ?? "";
  const work = filters.get("work") ?? "";
  const location = filters.get("location") ?? "";
  const selectedSite = filters.get("site") ?? "";
  const mine = filters.get("mine") === "1";
  const statusOf = (id: string) => state.adminOperations?.hires?.[id]?.status ?? "scheduled";
  const owner = filters.get("owner") ?? "";
  const scope = state.hires.filter((hire) =>
    (!cohort || state.cohorts.some((group) => group.id === cohort && group.hireIds.includes(hire.id))) &&
    statusOf(hire.id) !== "cancelled" && (!mine || (hire.hrContactName === profile.name || hire.hrContactName === defaultAdminProfile.name)) &&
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
    setFilters(next, { preventScrollReset: true, replace: ["taskQuery", "query"].includes(name) });
  }
  const hirePath = (id: string) => "/admin/hires?" + new URLSearchParams({ hire: id });
  const query = filters.get("query") ?? "";
  const taskQuery = filters.get("taskQuery") ?? "";
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
  const tomorrow = new Date(Date.parse(today) + 86_400_000).toISOString().slice(0, 10);
  const setQuery = (value: string) => filterBy("query", value);
  const statusFilter = filters.get("status") ?? "all";
  const setStatusFilter = (value: string) => filterBy("status", value);


  async function saveHomeFilters() {
    if (filterBusy) return;
    setFilterBusy(true);
    setTaskMessage("");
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
  const assignedHires = scope.filter(isHireAssigned);
  const unassignedHires = scope.filter((h) => !isHireAssigned(h) && statusOf(h.id) === "scheduled");
  const unowned = scope.filter((hire) => !hire.hrContactName.trim());
  const urgentDocs = state.documents.filter(
    (d) => matchHire(d.hireId) && (d.reviewStatus === "pending_review" || d.reviewStatus === "scan_failed"),
  );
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
  const upcomingHires = scope.filter((hire) => statusOf(hire.id) === "scheduled" && hire.startDate >= today && hire.startDate <= tomorrow &&
    (!hire.preboardingFinished || !isHireAssigned(hire) || state.documents.some((doc) => doc.hireId === hire.id && doc.required && doc.reviewStatus !== "approved")));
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
  const pendingAttendanceItems = attendanceWork.filter((item) => !item.future)
    .sort((a, b) => Number(b.overdue) - Number(a.overdue) ||
      a.entry.dateIso.localeCompare(b.entry.dateIso) || a.entry.meta.startTime.localeCompare(b.entry.meta.startTime));
  const plannedAttendanceItems = attendanceWork.filter((item) => item.future)
    .sort((a, b) => a.entry.dateIso.localeCompare(b.entry.dateIso) ||
      a.entry.meta.startTime.localeCompare(b.entry.meta.startTime));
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
      id: item.entry.id + ":" + item.hire.id, category: "attendance", hireName: item.hire.name, title: item.act.title,
      date: intervalLabel(item.entry.dateIso, item.entry.meta.startTime), owner: item.entry.meta.ownerName, overdue: item.overdue,
      status: item.review ? "제출물 검토 대기" : "출석 미확인", href: scheduleLink(item),
      action: item.review ? "검토" : "출석 확인",
      ...(!item.review ? { attendance: { hireId: item.hire.id, activityId: item.act.id, location: item.entry.meta.locationLabel } } : {}),
    })),
    ...noticeHires.map((hire) => ({ id: "notice-" + hire.id, category: "notice", hireName: hire.name, title: "입사 변경 안내",
      date: hire.startDate, owner: hire.hrContactName, status: hireStatusLabel[statusOf(hire.id)], href: hirePath(hire.id), action: "안내 검토" })),
    ...unowned.map((hire) => ({ id: "owner-" + hire.id, category: "owner", hireName: hire.name, title: "입사 담당자 지정",
      date: hire.startDate, status: "미지정", href: hirePath(hire.id), action: "담당자 지정" })),
    ...makeupWork.map(({ item, hire, activity, record }) => ({ id: "makeup-" + item.id + hire.id, category: "attendance",
      title: activity.title, hireName: hire.name, date: record?.date ?? item.dateIso, owner: record?.owner ?? item.meta.ownerName,
      status: record ? "보충교육 일정 확정" : "보충교육 일정 미정",
      href: "/admin/schedule?" + new URLSearchParams({ hire: hire.id, item: item.id }), action: "보충교육 관리" })),
    ...[...preStartMissing, ...urgentDocs].map((doc): WorkRow => {
      const hire = state.hires.find((person) => person.id === doc.hireId);
      const due = hire ? deadline(hire.id) || new Date(Date.parse(hire.startDate) - 86_400_000).toISOString().slice(0, 10) : "";
      return { id: doc.id, category: "documents", documentId: doc.id, hireName: hire?.name ?? doc.hireId, title: doc.title,
        date: due, owner: hire?.hrContactName ?? "", status: reviewStatusLabel(doc.reviewStatus),
        overdue: doc.reviewStatus === "not_submitted" && Boolean(due && due < today),
        action: doc.reviewStatus === "not_submitted" ? "제출 상태" : "검수" };
    }),
    ...waitingContracts.map(({ hire, item }) => ({ id: hire.id + "-" + item.id, category: "contract", hireName: hire.name,
      title: item.label, date: hire.startDate, owner: hire.hrContactName, status: "계약 체결 확인 대기", href: hirePath(hire.id), action: "체결 확인" })),
    ...unassignedHires.map((hire) => ({ id: "assign-" + hire.id, category: "assign", hireName: hire.name,
      title: "온보딩 프로그램 배정", date: hire.startDate, owner: hire.hrContactName, status: "교육 미배정", href: hirePath(hire.id) + "&task=assignment", action: "프로그램 배정", assignment: true })),
  ];
  const totalActionItems =
    urgentDocs.length + preStartMissing.length +
    waitingContracts.length +
    unassignedHires.length +
    pendingAttendanceItems.length + noticeHires.length + makeupWork.length + unowned.length;

  const workOptions = [
    ["", "전체", totalActionItems, "이 조건에서 처리할 온보딩 업무가 없어요."],
    ["documents", "서류 검수", urgentDocs.length + preStartMissing.length, "확인할 서류가 없어요."],
    ["attendance", "출석·확인", pendingAttendanceItems.length + makeupWork.length, "지금 확인할 출석이나 제출물이 없어요."],
    ["notice", "변경 안내", noticeHires.length, "게시할 입사 변경 안내가 없어요."],
    ["owner", "담당자 미지정", unowned.length, "담당자를 지정할 입사자가 없어요."],
    ["contract", "계약 확인", waitingContracts.length, "체결을 확인할 계약이 없어요."],
    ["assign", "교육 미배정", unassignedHires.length, "교육을 배정할 입사자가 없어요."],
  ] as const;
  const activeWork = workOptions.find(([key]) => key === work) ?? workOptions[0];
  const matchesQuery = (text: string) => text.toLowerCase().includes(taskQuery.trim().toLowerCase());
  const visibleRows = rows.filter((row) => (!activeWork[0] || row.category === activeWork[0]) &&
    matchesQuery([row.hireName, row.title, row.owner, row.status].join(" ")));
  const workGroups = [
    { label: "기한 지남", rows: visibleRows.filter((row) => row.overdue).sort((a, b) => (a.date ?? "").localeCompare(b.date ?? "")) },
    { label: "처리 대기", rows: visibleRows.filter((row) => !row.overdue) },
  ].filter((group) => group.rows.length);
  const docQueue = workGroups.flatMap((group) => group.rows.flatMap((row) => row.documentId ? [row.documentId] : []));
  const actionableDocIds = new Set(urgentDocs.map((doc) => doc.id));
  const documentOpen = selectedDocument !== null && docQueue.includes(selectedDocument);
  function closeDocument() {
    const id = selectedDocument;
    setSelectedDocument(null);
    requestAnimationFrame(() => document.getElementById("work-action-" + id)?.focus({ preventScroll: true }));
  }
  const activeFilters = [
    ["cohort", state.cohorts.find((item) => item.id === cohort)?.name],
    ["department", department], ["start", start], ["location", location], ["owner", owner],
    ["site", adminSite(state).worksites.find((item) => item.id === selectedSite)?.name], ["mine", mine ? "내 담당만" : ""],
  ].filter((item): item is [string, string] => Boolean(item[1]));

  async function markAttendance(row: WorkRow, status: "attended" | "absent") {
    if (!row.attendance || busy) return;
    const attendanceRows = workGroups.flatMap((group) => group.rows.filter((item) => item.attendance));
    const index = attendanceRows.findIndex((item) => item.id === row.id);
    setBusy(true);
    try {
      const result = await confirmActivityAttendance({ hireId: row.attendance.hireId,
        activityId: row.attendance.activityId, status, confirmedBy: profile.name });
      setTaskMessage(result.message);
      if (result.ok) {
        const next = attendanceRows[index + 1] ?? (index > 0 ? attendanceRows[0] : undefined);
        setExpanded(next?.id ?? "");
        requestAnimationFrame(() => document.getElementById(next ? "work-action-" + next.id : "admin-work-heading")?.focus());
      }
    } catch {
      setTaskMessage("출석을 저장하지 못했어요. 다시 시도해 주세요.");
    } finally { setBusy(false); }
  }

  const filteredHires = scope.filter((hire) => {
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      hire.name.toLowerCase().includes(q) ||
      hire.department.toLowerCase().includes(q) ||
      hire.roleTitle.toLowerCase().includes(q) ||
      hire.code.toLowerCase().includes(q);
    if (!matchesQuery) return false;
    const assigned = isHireAssigned(hire);
    const prog = summarizeProgress(hire);
    if (statusFilter === "unassigned") return !assigned;
    if (statusFilter === "done") return assigned && prog.percent === 100;
    if (statusFilter === "in_progress") return assigned && prog.percent < 100;
    return true;
  });

  return (
    <div className="admin-home-flat biz-stack">
      <header className="admin-surface-heading">
        <div><h1>온보딩 운영</h1><p>오늘 할 일 <strong>{totalActionItems}건</strong></p></div>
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
      <section aria-labelledby="admin-work-heading">
        <h2 id="admin-work-heading" className="admin-sr-only" tabIndex={-1}>오늘 할 일</h2>
        <div className="admin-work-views" aria-label="업무 유형">
          {workOptions.map(([key, label, count]) => <button type="button" key={key} aria-pressed={activeWork[0] === key}
            onClick={() => { filterBy("work", key); setSelectedDocument(null); }}>{label}{count ? " " + count : ""}</button>)}
        </div>
        {(taskMessage || filterMessage || locationState?.assignmentMessage) && <p className="admin-feedback" role="status">{taskMessage || filterMessage || locationState?.assignmentMessage}</p>}
        {!visibleRows.length ? <p className="admin-empty">{taskQuery ? "검색에 해당하는 업무가 없어요." : activeWork[3]}</p> :
          <div className={"admin-work-layout" + (documentOpen ? " has-detail" : "")}>
            <div className="admin-work-list">
              <div className="admin-work-columns admin-work-labels" aria-hidden="true"><span>기한·일정</span><span>업무</span><span>입사자</span><span>담당자</span><span>처리</span></div>
              {workGroups.map((group) => <section className="admin-work-group" key={group.label}>
                <h3 className={group.label === "기한 지남" ? "admin-overdue" : ""}>{group.label} <span>{group.rows.length}건</span></h3>
                <ul>{group.rows.map((row) => <li key={row.id} className={expanded === row.id || selectedDocument === row.documentId && row.documentId ? "is-selected" : undefined}>
                  <div className="admin-work-columns">
                    <span className="work-date"><span>{row.date?.slice(0, 10) || "—"}</span>
                      {row.date && row.date.length > 10 && <small>{row.date.slice(13)}</small>}</span>
                    <div className="work-title"><strong>{row.title}</strong><small>{row.status}</small></div>
                    <span className="work-hire">{row.hireName}</span>
                    <span className="work-owner">{row.owner || "미지정"}</span>
                    {row.attendance ? <button type="button" className="admin-text-action work-action" id={"work-action-" + row.id}
                      disabled={busy} aria-label={row.hireName + (expanded === row.id ? " 출석 상세 접기" : " 출석 확인")} aria-expanded={expanded === row.id} aria-controls={expanded === row.id ? "work-detail-" + row.id : undefined}
                      onClick={() => { setSelectedDocument(null); setExpanded(expanded === row.id ? "" : row.id); }}>{expanded === row.id ? "접기" : "출석 확인 ›"}</button> :
                      row.documentId ? <button type="button" className="admin-text-action work-action" id={"work-action-" + row.id}
                        aria-expanded={selectedDocument === row.documentId} aria-label={row.hireName + " " + row.title + " " + row.action} onClick={() => {
                          const next = selectedDocument === row.documentId ? null : row.documentId ?? null;
                          setSelectedDocument(next);
                          setExpanded("");
                          if (next) requestAnimationFrame(() => document.getElementById("admin-doc-inspector-title")?.focus({ preventScroll: true }));
                        }}>{row.action} ›</button> :
                        <Link className="admin-text-action work-action" to={row.href ?? "/admin"}
                          state={{ adminReturn: { search: filters.toString(), scroll: window.scrollY } }}>{row.action} ›</Link>}
                  </div>
                  {row.attendance && expanded === row.id && <div id={"work-detail-" + row.id} className="admin-work-expand">
                    <p>{row.hireName} · {row.attendance.location || "장소 미지정"}</p>
                    {row.href && <Link className="admin-text-action" to={row.href}>일정 상세</Link>}
                    <div className="admin-inline-actions">
                      <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void markAttendance(row, "absent")}>결석 기록</button>
                      <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void markAttendance(row, "attended")}>참석 확인</button>
                    </div>
                  </div>}
                </li>)}</ul>
              </section>)}
            </div>
            {documentOpen && selectedDocument && <aside className="admin-work-inspector" aria-label="선택한 서류" onKeyDown={(event) => {
              if (event.key === "Escape") { event.preventDefault(); closeDocument(); }
            }}>
              <header><h3 id="admin-doc-inspector-title" tabIndex={-1}>서류 검수</h3><button type="button" className="admin-text-action" onClick={closeDocument}>닫기</button></header>
              <AdminDocumentsView embedded={{ documentId: selectedDocument, queue: docQueue.filter((id) => actionableDocIds.has(id)), onSelect: (id, message) => {
                setSelectedDocument(id);
                if (message) {
                  setTaskMessage(message);
                  requestAnimationFrame(() => document.getElementById(id ? "work-action-" + id : "admin-work-heading")?.focus());
                }
              } }} />
            </aside>}
          </div>}
      </section>

      {activeWork[0] === "" && <OjtReviewQueue onCount={ignoreOjtCount} headingAction={
        <Link className="admin-text-action" to="/admin/ojt">전체 제출물 보기 <span aria-hidden="true">›</span></Link>
      } />}

      {upcomingHires.length > 0 && <section className="admin-home-section">
        <header className="admin-home-section-head">
          <h2>첫 출근 준비 확인 <span>{upcomingHires.length}명</span></h2>
        </header>
        <ul className="biz-action-queue">{upcomingHires.map((hire) => <li key={hire.id} className="biz-queue-row">
          <div><strong>{hire.name} · {hire.startDate}</strong>
            <p className="muted">{[!hire.preboardingFinished && "프리보딩 진행 중", !isHireAssigned(hire) && "교육 미배정",
              state.documents.some((doc) => doc.hireId === hire.id && doc.required && doc.reviewStatus !== "approved") && "필수 서류 확인 필요"].filter(Boolean).join(" · ")}</p>
            <p className="muted">{hireArrival(state, hire).siteName} · 담당 {hire.hrContactName || "미지정"}</p>
          </div>
          <Link className="admin-text-action" to={hirePath(hire.id)}>입사 준비 확인 <span aria-hidden="true">›</span></Link>
        </li>)}</ul>
      </section>}

      {plannedAttendanceItems.length > 0 && (
        <section className="admin-home-section admin-planned-attendance">
          <header className="admin-home-section-head">
            <h2>예정된 출석 일정 <span>{plannedAttendanceItems.length}건</span></h2>
            <Link className="admin-text-action" to="/admin/schedule">교육 일정 전체 보기 <span aria-hidden="true">›</span></Link>
          </header>
          <ul className="biz-action-queue">
            {plannedAttendanceItems.map((item) => (
              <li key={item.entry.id + item.hire.id} className="biz-queue-row">
                <div><strong>{item.hire.name} · {item.act.title}</strong>
                  <p className="muted">{intervalLabel(item.entry.dateIso, item.entry.meta.startTime)}</p></div>
                <Link className="admin-text-action" to={scheduleLink(item)}>일정 보기 <span aria-hidden="true">›</span></Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Cohort Progress Summary */}
      <section className="admin-home-section">
        <header className="admin-home-section-head">
          <h2>기수별 온보딩 진행 현황</h2>
          <div className="admin-inline-actions">
            <Link to="/admin/hires" className="admin-text-action">기수 관리</Link>
            <Link to={"/admin/settings?tab=report" + (cohort ? "&cohort=" + encodeURIComponent(cohort) : "")} className="admin-text-action">운영 리포트 <span aria-hidden="true">›</span></Link>
          </div>
        </header>
        <div className="admin-home-table">
          <div className="table-scroll">
            <table className="v4-table">
              <thead>
                <tr>
                  <th>기수명</th>
                  <th>입사 예정일</th>
                  <th>상태</th>
                  <th>배정 / 전체</th>
                  <th>입사 준비 완료</th><th>필수 교육 완료</th><th>평균 필수 교육 이수율</th>
                </tr>
              </thead>
              <tbody>
                {state.cohorts.filter((group) => !cohort || group.id === cohort).map((cohort) => {
                  const sum = summarizeCohort(cohort, scope);
                  return (
                    <tr key={cohort.id}>
                      <td>
                        <strong>{cohort.name}</strong>
                      </td>
                      <td>{cohort.startDate}</td>
                      <td>
                        <span
                          className={`v4-badge ${
                            cohort.status === "active"
                              ? "v4-badge-blue"
                              : "v4-badge-green"
                          }`}
                        >
                          {cohort.status === "active" ? "진행 중" : "종료"}
                        </span>
                      </td>
                      <td className="tabular-num">
                        {sum.assignedCount} / {sum.total}명 (대기{" "}
                        {sum.pendingCount}명)
                      </td>
                      <td>{scope.filter((hire) => cohort.hireIds.includes(hire.id) && hire.preboardingFinished).length}/{sum.total}명</td><td>{scope.filter((hire) => cohort.hireIds.includes(hire.id) && isHireAssigned(hire) && summarizeProgress(hire).completedAllRequired).length}/{sum.total}명</td><td className="tabular-num">{sum.avgProgress}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Individual Hire Status Table */}
      <section className="admin-home-section">
        <div className="card-header admin-home-section-head">
          <div>
            <h2>입사자별 교육 진행</h2>
          </div>
          <div className="biz-filter-bar">
            <input
              type="search"
              className="biz-search-input"
              placeholder="이름, 부서, 직무 검색..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="입사자 검색"
            />
            <div className="biz-filter-chips">
              {(
                [
                  ["all", "전체"],
                  ["in_progress", "진행 중"],
                  ["unassigned", "배정 대기"],
                  ["done", "완료"],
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
          </div>
        </div>

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>입사자</th>
                <th>배정 프로그램</th>
                <th>필수 진행률</th>
                <th>입사 서류</th>
                <th>다음 예정 활동</th>
                <th>관리</th>
              </tr>
            </thead>
            <tbody>
              {filteredHires.map((hire) => {
                const assigned = isHireAssigned(hire);
                const prog = summarizeProgress(hire);
                const nextAct = nextRecommendedActivity(hire);
                const docs = state.documents.filter(
                  (d) => d.hireId === hire.id,
                );
                const approvedCount = docs.filter(
                  (d) => d.reviewStatus === "approved",
                ).length;
                const pendingCount = docs.filter(
                  (d) => d.reviewStatus === "pending_review",
                ).length;

                return (
                  <tr key={hire.id}>
                    <td>
                      <strong>{hire.name}</strong>
                      <div className="table-sub">
                        {hire.department} · {hire.roleTitle}
                      </div>
                    </td>
                    <td>
                      {assigned ? (
                        <span className="pill pill-muted">
                          v{hire.assignedJourneyVersion}
                        </span>
                      ) : (
                        <span className="pill pill-info">배정 대기</span>
                      )}
                    </td>
                    <td>
                      {assigned ? (
                        <div className="progress-inline">
                          <div className="progress-track" aria-hidden="true">
                            <div
                              className="progress-fill"
                              style={{ width: `${prog.percent}%` }}
                            />
                          </div>
                          <span className="tabular-num">
                            {prog.completedRequiredCount}/{prog.requiredCount} (
                            {prog.percent}%)
                          </span>
                        </div>
                      ) : (
                        <span className="muted">최초 배정 전</span>
                      )}
                    </td>
                    <td>
                      승인 {approvedCount}/{docs.length}
                      {pendingCount > 0 && (
                        <span
                          className="pill pill-warn"
                          style={{ marginLeft: 6 }}
                        >
                          검수대기 {pendingCount}
                        </span>
                      )}
                    </td>
                    <td>
                      {!assigned
                        ? "최초 여정 배정 필요"
                        : nextAct
                          ? nextAct.title
                          : "모든 활동 완료"}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          void setActiveHire(hire.id);
                          navigate(hirePath(hire.id));
                        }}
                      >
                        {assigned ? "상세 보기" : "배정하기"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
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
