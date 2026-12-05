import { findAdminScheduleConflicts } from "../demo/adminReadiness";
import { useMemo, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { AdminSessionChange } from "../components/AdminSessionChange";
import { AdminMakeupAttendance } from "../components/AdminMakeupAttendance";
import {
  IconAuditorium,
  IconBook,
  IconBuilder,
  IconDocument,
  IconOffice,
  IconPlay,
  IconUsers,
} from "../components/Icons";
import type { ActivityType } from "../demo/contracts";
import {
  activityTypeLabel,
  addDaysToIsoDate,
  attendanceKey,
  buildOperationalScheduleItems,
  completionPolicyLabel,
  deliveryModeLabel,
  formatKoreanDate,
  getValidProjectSubmission,
  getWeekStartMonday,
  isAdminConfirmedPolicy,
  resolveActivityMeta,
  type OperationalScheduleItem,
} from "../demo/helpers";
import { useDemo } from "../demo/store";

type ScheduleItem = OperationalScheduleItem;

type CalendarScale = "year" | "month" | "week";

const scaleLabels = { year: "연간", month: "월간", week: "주간" } as const;
const moveLabels = { year: "해", month: "달", week: "주" } as const;
const weekdays = ["월", "화", "수", "목", "금", "토", "일"];

function monthStart(date: string, offset = 0) {
  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7));
  return new Date(Date.UTC(year, month - 1 + offset, 1)).toISOString().slice(0, 10);
}

function periodFor(date: string, scale: CalendarScale): [string, string] {
  if (scale === "year") return [date.slice(0, 4) + "-01-01", date.slice(0, 4) + "-12-31"];
  if (scale === "month") return [monthStart(date), addDaysToIsoDate(monthStart(date, 1), -1)];
  const monday = getWeekStartMonday(date);
  return [monday, addDaysToIsoDate(monday, 6)];
}

function renderToneIcon(type: ActivityType) {
  if (type === "auditorium") return <IconAuditorium size={13} />;
  if (type === "office_explore") return <IconOffice size={13} />;
  if (type === "offline_training") return <IconBook size={13} />;
  if (type === "team_meeting") return <IconUsers size={13} />;
  if (type === "ojt_mission") return <IconDocument size={13} />;
  if (type === "project_task") return <IconBuilder size={13} />;
  return <IconPlay size={13} />;
}

export function AdminScheduleView() {
  const { state, confirmActivityAttendance } = useDemo();

  const [params, setParams] = useSearchParams();
  const returnSearch = (useLocation().state as { adminReturn?: { search: string; scroll: number } } | null)?.adminReturn;
  const target = params.get("item");
  const targetHire = params.get("hire");
  const [sourceMode, setSourceMode] = useState<"live" | "draft">(params.get("mode") === "draft" ? "draft" : "live");
  const [viewMode, setViewMode] = useState<"list" | "calendar">("calendar");
  const [scale, setScale] = useState<CalendarScale>("week");
  const [focusDate, setFocusDate] = useState<string | null>(null);
  const [cohortId, setCohortId] = useState<string>(
    target ? "all" : params.get("cohort") || (targetHire ? state.cohorts.find((group) => group.hireIds.includes(targetHire))?.id : undefined) || state.cohorts[0]?.id || "all",
  );
  const [typeFilter, setTypeFilter] = useState<
    "all" | "online" | "offline" | "ojt"
  >("all");
  const [selectedItemId, setSelectedItemId] = useState<string>("");
  const [checked, setChecked] = useState<{ item: string; ids: string[] }>({ item: "", ids: [] });
  const [batchStatus, setBatchStatus] = useState("");
  const [savingBatch, setSavingBatch] = useState(false);

  const selectedCohort = useMemo(
    () => state.cohorts.find((c) => c.id === cohortId) ?? null,
    [cohortId, state.cohorts],
  );

  const cohortHires = useMemo(() => {
    if (!selectedCohort) return state.hires;
    const idSet = new Set(selectedCohort.hireIds);
    return state.hires.filter((h) => idSet.has(h.id));
  }, [selectedCohort, state.hires]);

  const baseAnchorDate =
    selectedCohort?.startDate ?? cohortHires[0]?.startDate ?? "2026-12-07";

  const activeProgram =
    (selectedCohort
      ? state.programs.find((p) => p.id === selectedCohort.programId)
      : undefined) ??
    state.programs.find((p) => p.id === state.activeProgramId) ??
    state.programs[0]!;

  // Build schedule items strictly from either:
  // (A) Live Published & Assigned Hires' Snapshots (preserving version, cohort, actual date, time & policy), OR
  // (B) Program Draft Preview (clearly separated!)
  const scheduleItems = useMemo<ScheduleItem[]>(() => {
    if (sourceMode === "draft") {
      return activeProgram.draftActivities.map((act) => {
        const meta = resolveActivityMeta(act);
        const byKeyIdx = act.stageKey
          ? activeProgram.stages.findIndex((s) => s.id === act.stageKey)
          : -1;
        const stIdx =
          byKeyIdx >= 0
            ? byKeyIdx
            : activeProgram.stages.findIndex(
                (s) => s.legacyStageId === act.stageId,
              );
        const stage = activeProgram.stages[Math.max(0, stIdx)];
        const dateIso = addDaysToIsoDate(baseAnchorDate, meta.dayOffset);
        return {
          id: `draft::${act.id}`,
          activity: act,
          assignedJourneyVersion: null,
          cohortId: selectedCohort?.id ?? null,
          cohortName: selectedCohort?.name ?? null,
          stageTitle: stage?.title ?? "교육 단계",
          stageOrder: Math.max(0, stIdx),
          dateIso,
          meta,
          attendees: [],
          isDraftOnly: true,
        };
      });
    }

    return buildOperationalScheduleItems(state, selectedCohort?.id ?? null);
  }, [
    activeProgram.draftActivities,
    activeProgram.stages,
    baseAnchorDate,
    selectedCohort?.id,
    selectedCohort?.name,
    sourceMode,
    state,
  ]);

  const filteredItems = useMemo(() => {
    return scheduleItems.filter((item) => {
      if (typeFilter === "all") return true;
      return item.meta.categoryTone === typeFilter;
    });
  }, [scheduleItems, typeFilter]);

  const requestedItem = filteredItems.find((item) =>
    item.id === (target ?? selectedItemId) &&
    (!target || !targetHire || item.attendees.some(({ hire }) => hire.id === targetHire)),
  ) ?? null;
  const linkedDate = target ? scheduleItems.find(({ id }) => id === target)?.dateIso : undefined;
  const currentDate = focusDate ?? linkedDate ?? baseAnchorDate;
  const [periodStart, periodEnd] = periodFor(currentDate, scale);
  const periodItems = filteredItems.filter(({ dateIso }) => dateIso >= periodStart && dateIso <= periodEnd);
  const selectedItem = requestedItem && periodItems.some(({ id }) => id === requestedItem.id) ? requestedItem : null;
  const weekStartLabel = formatKoreanDate(periodStart);
  const weekEndLabel = formatKoreanDate(periodEnd);
  const periodTitle = scale === "year" ? currentDate.slice(0, 4) + "년"
    : scale === "month" ? currentDate.slice(0, 4) + "년 " + Number(currentDate.slice(5, 7)) + "월"
    : (periodStart.slice(0, 4) !== periodEnd.slice(0, 4)
      ? periodStart.slice(0, 4) + "년 " + weekStartLabel + " – " + periodEnd.slice(0, 4) + "년 "
      : periodStart.slice(0, 4) + "년 " + weekStartLabel + " – ") + weekEndLabel;

  function movePeriod(direction: -1 | 1) {
    if (scale === "week") setFocusDate(addDaysToIsoDate(currentDate, direction * 7));
    else setFocusDate(monthStart(currentDate, direction * (scale === "year" ? 12 : 1)));
  }

  function openPeriod(date: string, nextScale: CalendarScale) {
    setFocusDate(date);
    setScale(nextScale);
    setViewMode("calendar");
  }

  const attendanceTotals = { attended: 0, absent: 0, pending: 0, makeupPending: 0, makeupComplete: 0 };
  const allOperationalItems = useMemo(() => buildOperationalScheduleItems(state, null), [state]);
  const collisions = sourceMode === "live" && selectedItem
    ? findAdminScheduleConflicts(allOperationalItems, selectedItem) : [];
  if (selectedItem?.meta.completionPolicy === "admin_attendance") {
    for (const { hire, activity } of selectedItem.attendees) {
      const version = hire.assignedJourneyVersion;
      const record = version === null ? undefined : state.attendanceRecords[attendanceKey(hire.id, version, activity.id)];
      if (record?.status === "absent") {
        attendanceTotals.absent++;
        const makeup = version === null ? undefined : state.adminOperations?.makeup?.[attendanceKey(hire.id, version, activity.id) + ":" + record.confirmedAt];
        if (makeup?.completed) attendanceTotals.makeupComplete++;
        else attendanceTotals.makeupPending++;
      }
      else if (record?.status === "attended" || hire.completions[activity.id]) attendanceTotals.attended++;
      else attendanceTotals.pending++;
    }
  }
  function chooseItem(item: ScheduleItem) {
    setFocusDate(item.dateIso);
    setBatchStatus("");
    if (target) setParams({}, { preventScrollReset: true });
    setSelectedItemId(item.id);
    if (window.matchMedia("(max-width: 1320px)").matches) requestAnimationFrame(() =>
      document.getElementById("admin-schedule-detail")?.scrollIntoView({ block: "start" }));
  }

  const selectedIds = checked.item === selectedItem?.id ? checked.ids : [];
  const candidates = selectedItem?.attendees.filter(({ hire, activity, meta }) =>
    isAdminConfirmedPolicy(meta.completionPolicy) && meta.completionPolicy !== "admin_review" &&
    !hire.completions[activity.id] && selectedIds.includes(hire.id)) ?? [];
  async function confirmSelected() {
    if (!selectedItem || savingBatch || !candidates.length) return;
    setSavingBatch(true);
    const failed: string[] = [];
    try {
      for (const person of candidates) {
        try {
          const result = await confirmActivityAttendance({ hireId: person.hire.id, activityId: person.activity.id,
            status: "attended", confirmedBy: person.meta.ownerName || "정민호 (HR)" });
          if (!result.ok) failed.push(person.hire.id);
        } catch {
          failed.push(person.hire.id);
        }
      }
      setChecked({ item: selectedItem.id, ids: failed });
      setBatchStatus((candidates.length - failed.length) + "명 출석 확인" + (failed.length ? " · 실패 " + failed.length + "명, 다시 확인해 주세요." : " 완료"));
    } finally {
      setSavingBatch(false);
    }
  }

  async function confirmAttendee(payload: Parameters<typeof confirmActivityAttendance>[0]) {
    try {
      const result = await confirmActivityAttendance(payload);
      setBatchStatus(result.message);
      if (!result.ok || !target || !selectedItem || payload.status !== "attended") return;
      const next = selectedItem.attendees.find(({ hire, activity }) => hire.id !== payload.hireId && !hire.completions[activity.id]);
      if (next) {
        const query = new URLSearchParams(params);
        query.set("hire", next.hire.id);
        setParams(query, { replace: true, preventScrollReset: true, state: returnSearch ? { adminReturn: returnSearch } : null });
      }
    } catch {
      setBatchStatus("처리 결과를 확인하지 못했어요. 다시 시도해 주세요.");
    }
  }

  const byDate = new Map<string, ScheduleItem[]>();
  const monthCounts = Array<number>(12).fill(0);
  const listGroups = new Map<string, { dateIso: string; title: string; items: ScheduleItem[] }>();
  for (const item of periodItems) {
    const day = byDate.get(item.dateIso) ?? [];
    day.push(item);
    byDate.set(item.dateIso, day);
    const monthIndex = Number(item.dateIso.slice(5, 7)) - 1;
    monthCounts[monthIndex] = (monthCounts[monthIndex] ?? 0) + 1;
    const key = item.dateIso + "::" + item.stageTitle;
    const group = listGroups.get(key) ?? { dateIso: item.dateIso, title: item.stageTitle, items: [] };
    group.items.push(item);
    listGroups.set(key, group);
  }
  const calendarStart = getWeekStartMonday(periodStart);
  const calendarEnd = addDaysToIsoDate(getWeekStartMonday(periodEnd), 6);
  const calendarDays: string[] = [];
  if (scale !== "year" && viewMode === "calendar") {
    for (let date = calendarStart; date <= calendarEnd; date = addDaysToIsoDate(date, 1)) {
      calendarDays.push(date);
    }
  }

  function renderCalendarEvent(item: ScheduleItem) {
    const active = selectedItem?.id === item.id;
    return <button key={item.id} type="button" data-schedule-item-id={item.id}
      className={"v4-cal-chip v4-cal-chip-" + item.meta.categoryTone + (active ? " v4-cal-chip-selected" : "")}
      aria-pressed={active} title={item.meta.startTime + " " + item.activity.title}
      onClick={() => chooseItem(item)}>
      <span className="admin-calendar-event-time">{renderToneIcon(item.meta.activityType)} {item.meta.startTime}</span>
      <span className="admin-calendar-event-title">{item.activity.title}</span>
    </button>;
  }

  return (
    <div className="admin-secondary-flat admin-schedule" data-calendar={viewMode === "calendar"} data-period={scale} data-selected={Boolean(selectedItem)}
      data-guide-schedule={selectedItem?.id}>
      {/* Page Header matching Codex schedule.png */}
      <div className="v4-pagehead">
        <div>
          <div className="v4-pagehead-title">
            <h1>교육 일정 및 출석</h1>
            <span
              className={`v4-badge ${sourceMode === "live" ? "v4-badge-green" : "v4-badge-blue"}`}
            >
              {sourceMode === "live"
                ? "게시·배정 운영 일정"
                : "편집 초안 미리보기"}
            </span>
          </div>
          <p className="v4-pagehead-sub">
            온보딩 프로그램 활동과 기수 입사 예정일({baseAnchorDate})을 기준으로
            산출된 교육 일정 및 오프라인 출석·과제 검토 현황입니다.
          </p>
        </div>

        <div className="v4-actions-bar">
          <div className="v4-seg" role="tablist" aria-label="일정 기준 선택">
            <button
              type="button"
              role="tab"
              aria-selected={sourceMode === "live"}
              className={`v4-seg-btn ${sourceMode === "live" ? "v4-seg-btn-active" : ""}`}
              onClick={() => setSourceMode("live")}
            >
              운영 일정
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={sourceMode === "draft"}
              className={`v4-seg-btn ${sourceMode === "draft" ? "v4-seg-btn-active" : ""}`}
              onClick={() => setSourceMode("draft")}
            >
              편집 초안
            </button>
          </div>

          {returnSearch && <Link className="admin-text-action"
            to={{ pathname: "/admin", search: returnSearch.search }}
            state={{ restoreScroll: returnSearch.scroll }}>오늘 할 일로 돌아가기</Link>}
          <Link to="/admin/journey" className="v4-btn">
            프로그램 편집
          </Link>
        </div>
      </div>

      <section className="admin-calendar-controls" aria-label="일정 보기 설정">
        <div className="admin-calendar-toolbar">
          <div className="admin-calendar-navigation">
            <button type="button" className="v4-btn" aria-label={"이전 " + moveLabels[scale]} onClick={() => movePeriod(-1)}>‹</button>
            <h2 aria-live="polite">{periodTitle}</h2>
            <button type="button" className="v4-btn" aria-label={"다음 " + moveLabels[scale]} onClick={() => movePeriod(1)}>›</button>
            <button type="button" className="v4-btn" onClick={() => setFocusDate(null)}>{linkedDate ? "선택 일정" : "입사일 기준"}</button>
          </div>
          <div className="admin-calendar-options">
            <select aria-label="기수 필터" className="v4-select" value={cohortId}
              onChange={(event) => {
                if (target) setParams({}, { preventScrollReset: true });
                setCohortId(event.target.value);
                setFocusDate(null);
                setSelectedItemId("");
              }}>
              <option value="all">전체 기수·입사자</option>
              {state.cohorts.map((cohort) => <option key={cohort.id} value={cohort.id}>{cohort.name}</option>)}
            </select>
            <div className="v4-seg" role="group" aria-label="보기 방식 전환">
              {(Object.entries(scaleLabels) as [CalendarScale, string][]).map(([value, label]) =>
                <button key={value} type="button" className={"v4-seg-btn" + (viewMode === "calendar" && scale === value ? " v4-seg-btn-active" : "")}
                  aria-pressed={viewMode === "calendar" && scale === value}
                  onClick={() => { setScale(value); setViewMode("calendar"); }}>{label}</button>)}
              <button type="button" className={"v4-seg-btn" + (viewMode === "list" ? " v4-seg-btn-active" : "")}
                aria-pressed={viewMode === "list"} onClick={() => setViewMode("list")}>목록</button>
            </div>
          </div>
        </div>

            {/* Type Filter Chips (Color + Icon + Text — never color-only!) */}
            <div
              style={{
                width: "100%",
                display: "flex",
                gap: 6,
                flexWrap: "wrap",
              }}
              aria-label="활동 유형 필터"
            >
              {(
                [
                  ["all", "전체", ""],
                  ["online", "온라인 교육", "v4-badge-blue"],
                  ["offline", "오프라인 교육", "v4-badge-green"],
                  ["ojt", "OJT · 프로젝트", "v4-badge-purple"],
                ] as const
              ).map(([key, label, tone]) => (
                <button
                  key={key}
                  type="button"
                  className={`v4-btn v4-btn-compact ${
                    typeFilter === key ? "v4-btn-primary" : ""
                  }`}
                  aria-pressed={typeFilter === key}
                  onClick={() => setTypeFilter(key)}
                >
                  {tone && (
                    <span
                      className={`v4-swatch`}
                      style={{
                        marginRight: 2,
                        background:
                          key === "online"
                            ? "#3578d8"
                            : key === "offline"
                              ? "#238c6e"
                              : "#6c4ec2",
                      }}
                    />
                  )}
                  {label}
                </button>
              ))}
            </div>
      </section>

      <div className="v4-ops-grid">
        <section className="v4-panel" aria-label={viewMode === "list" ? "단계별 교육 일정" : scaleLabels[scale] + " 교육 캘린더"}>
          {viewMode === "list" ? (
            <div className="v4-pad">
              {listGroups.size === 0 ? (
                <p className="muted" style={{ fontSize: 13.5 }}>
                  선택한 조건에 해당하는 교육 일정이 없습니다.
                </p>
              ) : (
                [...listGroups].sort(([, a], [, b]) => a.dateIso.localeCompare(b.dateIso)).map(([key, group]) => (
                  <div key={key} style={{ marginBottom: 16 }}>
                    <div
                      style={{
                        fontSize: 13,
                        fontWeight: 700,
                        color: "#4b647b",
                        marginBottom: 6,
                      }}
                    >
                      {formatKoreanDate(group.dateIso)} · {group.title}
                    </div>
                    {group.items.map((item) => {
                      const isSel = selectedItem?.id === item.id;
                      const tone = item.meta.categoryTone;
                      const completedCount = item.attendees.filter((a) =>
                        Boolean(a.hire.completions[a.activity.id]),
                      ).length;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          data-schedule-item-id={item.id}
                          className={`v4-timeline-event ${isSel ? "v4-timeline-event-selected" : ""}`}
                          onClick={() => chooseItem(item)}
                          aria-pressed={isSel}
                        >
                          <strong
                            className="tabular-num"
                            style={{ fontSize: 13.5 }}
                          >
                            {item.meta.startTime}
                          </strong>
                          <span
                            className={`v4-event-stripe v4-stripe-${tone}`}
                            aria-hidden="true"
                          />
                          <span style={{ minWidth: 0 }}>
                            <strong
                              style={{
                                display: "block",
                                fontSize: 14,
                                color: "#172c41",
                              }}
                            >
                              {item.activity.title}
                            </strong>
                            <small
                              style={{
                                display: "block",
                                fontSize: 12,
                                color: "#586c7d",
                                marginTop: 2,
                              }}
                            >
                              {item.meta.locationLabel} · {item.meta.ownerName}{" "}
                              · {item.meta.durationMinutes}분
                              {!item.isDraftOnly &&
                                item.assignedJourneyVersion !== null &&
                                ` · v${item.assignedJourneyVersion}`}
                              {!item.isDraftOnly &&
                                !selectedCohort &&
                                item.cohortName &&
                                ` · ${item.cohortName}`}
                              {!item.isDraftOnly &&
                                ` · 이수 ${completedCount}/${item.attendees.length}명`}
                            </small>
                          </span>
                          <span
                            className={`v4-badge ${
                              tone === "online"
                                ? "v4-badge-blue"
                                : tone === "offline"
                                  ? "v4-badge-green"
                                  : "v4-badge-purple"
                            }`}
                          >
                            {renderToneIcon(item.meta.activityType)}
                            {deliveryModeLabel(item.meta.deliveryMode)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ))
              )}
            </div>
          ) : scale === "year" ? (
            <div className="admin-calendar-year">
              {monthCounts.map((count, index) => {
                const month = currentDate.slice(0, 4) + "-" + String(index + 1).padStart(2, "0");
                return <button key={month} type="button" data-calendar-month={month}
                  aria-current={month === currentDate.slice(0, 7) ? "date" : undefined}
                  onClick={() => openPeriod(month === currentDate.slice(0, 7) ? currentDate : month + "-01", "month")}>
                  <strong>{index + 1}월</strong>
                  <span>{count ? "일정 " + count + "건" : "일정 없음"}</span>
                </button>;
              })}
            </div>
          ) : scale === "month" ? (
            <div className="admin-calendar-month">
              {weekdays.map((day) => <span className="admin-calendar-weekday" key={day}>{day}</span>)}
              {calendarDays.map((date) => {
                const inMonth = date >= periodStart && date <= periodEnd;
                const items = byDate.get(date) ?? [];
                return <div className="admin-calendar-day" key={date} data-outside={!inMonth}>
                  {inMonth ? <>
                    <button type="button" className="admin-calendar-date" aria-label={formatKoreanDate(date) + " 주간 보기"}
                      aria-current={date === currentDate ? "date" : undefined} onClick={() => openPeriod(date, "week")}>
                      {Number(date.slice(8))}
                    </button>
                    <div className="admin-calendar-month-events">{items.slice(0, 2).map(renderCalendarEvent)}</div>
                    {items.length > 0 && <button type="button" className="admin-calendar-more" data-overflow={items.length > 2}
                      onClick={() => openPeriod(date, "week")}>
                      <span className="admin-count-total">일정 {items.length}건</span>
                      {items.length > 2 && <span className="admin-count-overflow">+{items.length - 2}건</span>}
                    </button>}
                  </> : <span className="admin-calendar-date" aria-hidden="true">{Number(date.slice(8))}</span>}
                </div>;
              })}
            </div>
          ) : (
            <div className="v4-week-grid">
              {calendarDays.map((date) => (
                <div key={date} className="v4-week-col">
                  <div className="v4-week-col-head">{formatKoreanDate(date)}</div>
                  <div className="v4-week-col-body">{byDate.get(date)?.map(renderCalendarEvent)}</div>
                </div>
              ))}
            </div>
          )}
        {viewMode === "calendar" && !periodItems.length && <p className="admin-calendar-empty muted">이 기간에 해당하는 교육 일정이 없어요.</p>}
        </section>

        {/* RIGHT PANE: ACTIVITY DETAILS & ADMIN ATTENDANCE / REVIEW CONFIRMATION */}
        <aside id="admin-schedule-detail" className="v4-panel" aria-label="교육 상세 및 출석 확인">
          <header className="v4-panelhead">
            <div>
              <h2>
                {selectedItem ? selectedItem.activity.title : "일정 상세"}
              </h2>
            </div>
          </header>

          <div className="v4-pad">
            {selectedItem ? (
              <>
                <div
                  style={{
                    display: "flex",
                    gap: 6,
                    flexWrap: "wrap",
                    marginBottom: 10,
                  }}
                >
                  <span
                    className={`v4-badge ${
                      selectedItem.meta.categoryTone === "online"
                        ? "v4-badge-blue"
                        : selectedItem.meta.categoryTone === "offline"
                          ? "v4-badge-green"
                          : "v4-badge-purple"
                    }`}
                  >
                    {renderToneIcon(selectedItem.meta.activityType)}
                    {activityTypeLabel(selectedItem.meta.activityType)}
                  </span>
                  <span className="v4-badge">
                    {deliveryModeLabel(selectedItem.meta.deliveryMode)}
                  </span>
                  <span className="v4-badge">
                    {selectedItem.activity.required ? "필수" : "선택"}
                  </span>
                  {selectedItem.assignedJourneyVersion !== null && (
                    <span className="v4-badge">
                      배정 v{selectedItem.assignedJourneyVersion}
                    </span>
                  )}
                  {selectedItem.cohortName && (
                    <span className="v4-badge">{selectedItem.cohortName}</span>
                  )}
                </div>

                <div className="v4-list-row">
                  <span style={{ color: "#586c7d" }}>일시</span>
                  <strong>
                    {formatKoreanDate(selectedItem.dateIso)}{" "}
                    {selectedItem.meta.startTime} (
                    {selectedItem.meta.durationMinutes}분)
                  </strong>
                </div>
                <div className="v4-list-row">
                  <span style={{ color: "#586c7d" }}>장소 · 공간</span>
                  <strong>{selectedItem.meta.locationLabel}</strong>
                </div>
                <div className="v4-list-row">
                  <span style={{ color: "#586c7d" }}>담당자</span>
                  <strong>{selectedItem.meta.ownerName}</strong>
                </div>
                <div className="v4-list-row">
                  <span style={{ color: "#586c7d" }}>완료 조건</span>
                  <strong>
                    {completionPolicyLabel(selectedItem.meta.completionPolicy)}
                  </strong>
                </div>

                {!selectedItem.isDraftOnly && !selectedItem.activity.ojtCode && selectedItem.meta.completionPolicy === "admin_attendance" &&
                  <AdminSessionChange key={selectedItem.id} item={selectedItem} onSaved={() => {
                    if (target) setParams({}, { replace: true, preventScrollReset: true });
                    setSelectedItemId("");
                    setBatchStatus("교육 일정을 저장했어요. 운영 홈에서 변경 안내를 확인해 주세요.");
                  }} />}
                {!selectedItem.isDraftOnly && !selectedItem.activity.ojtCode && <ul className="admin-schedule-notice-list">
                  {selectedItem.attendees.flatMap(({ hire }) => {
                    const notice = state.adminOperations?.hires?.[hire.id]?.notice;
                    if (!notice?.text.includes(selectedItem.activity.title)) return [];
                    const status = notice.status === "pending" ? "게시 대기" : notice.acknowledgedAt ? "입사자 확인" : "게시 완료";
                    return [<li key={hire.id}><Link to={"/admin/hires?" + new URLSearchParams({ hire: hire.id, task: "notice" })}>{hire.name} · {status} ›</Link></li>];
                  })}
                </ul>}
                {collisions.length > 0 && <details className="admin-record-details">
                  <summary>겹치는 일정 {collisions.length}건</summary>
                  <ul>{collisions.map(({ item, reasons }) => <li key={item.id}>
                    <span>{item.activity.title} · {reasons.join("·")} 중복</span>
                    <Link className="admin-text-action" to={"/admin/schedule?" + new URLSearchParams({ item: item.id })} onClick={() => setFocusDate(null)}>일정 열기 ›</Link>
                  </li>)}</ul>
                </details>}
                {selectedItem.isDraftOnly ? (
                  <div className="v4-hint-box">
                    현재 보고 있는 일정은 <strong>편집 초안 미리보기</strong>
                    입니다. 프로그램을 게시하고 입사자·기수에 배정하면 운영 일정
                    탭에서 실제 참석자 목록과 출석 확인을 관리할 수 있습니다.
                  </div>
                ) : (
                  <div className="admin-attendance-detail">
                  <div className="admin-attendance-heading">
                      <strong style={{ fontSize: 14 }}>
                        대상 입사자 ({selectedItem.attendees.length}명)
                      </strong>
                      {isAdminConfirmedPolicy(
                        selectedItem.meta.completionPolicy,
                      ) ? (
                        <span className="v4-badge v4-badge-green">
                          담당자 확인 대상
                        </span>
                      ) : (
                        <span className="v4-badge v4-badge-blue">
                          학습 완료 자동 연동
                        </span>
                      )}
                    </div>
                    {!target && selectedItem.meta.completionPolicy === "admin_attendance" &&
                      <div className="admin-attendance-batch">
                        <button type="button" className="v4-btn admin-attendance-button"
                          disabled={!candidates.length || savingBatch} onClick={() => void confirmSelected()}>
                          {candidates.length ? "선택한 " + candidates.length + "명 출석 확인" : "선택 인원 출석 확인"}
                        </button>
                      </div>}
                    {batchStatus && <p role="status">{batchStatus}</p>}

                    {selectedItem.meta.completionPolicy === "admin_attendance" && <dl className="admin-workflow-status admin-attendance-totals" aria-label="일정 전체 출석 집계">
                      <div><dt>참석</dt><dd>{attendanceTotals.attended}명</dd></div>
                      <div><dt>결석</dt><dd>{attendanceTotals.absent}명</dd></div>
                      <div><dt>미확인</dt><dd>{attendanceTotals.pending}명</dd></div>
                      <div><dt>보충교육 대기</dt><dd>{attendanceTotals.makeupPending}명</dd></div>
                      <div><dt>보충교육 완료</dt><dd>{attendanceTotals.makeupComplete}명</dd></div>
                    </dl>}

                    {selectedItem.attendees.filter((person) => !targetHire || !target || person.hire.id === targetHire).map(
                      ({ hire, activity, meta: attendeeMeta }) => {
                        const completion = hire.completions[activity.id];
                        const attKey =
                          hire.assignedJourneyVersion !== null
                            ? attendanceKey(
                                hire.id,
                                hire.assignedJourneyVersion,
                                activity.id,
                              )
                            : "";
                        const attRec = attKey
                          ? state.attendanceRecords[attKey]
                          : undefined;
                        const isAdminPolicy = isAdminConfirmedPolicy(
                          attendeeMeta.completionPolicy,
                        );
                        const isReviewPolicy =
                          attendeeMeta.completionPolicy === "admin_review";
                        const validSubmission = isReviewPolicy
                          ? getValidProjectSubmission(state, hire, activity)
                          : null;
                        const submittedNote = validSubmission?.note ?? null;
                        const canConfirmReview =
                          !isReviewPolicy || Boolean(validSubmission);

                        return (
                          <div
                            key={`${hire.id}-${hire.assignedJourneyVersion}-${activity.id}`}
                            data-attendee-row={`${hire.id}::v${hire.assignedJourneyVersion}::${activity.id}`}
                            style={{
                              border: "1px solid #e3eaf2",
                              borderRadius: 9,
                              padding: "10px 11px",
                              marginBottom: 8,
                              background: "#fafcff",
                            }}
                          >
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                                gap: 8,
                              }}
                            >
                              <div>
                                <strong style={{ fontSize: 13.5 }}>
                                  {hire.name}
                                </strong>
                                <span
                                  style={{
                                    fontSize: 11.5,
                                    color: "#586c7d",
                                    marginLeft: 6,
                                  }}
                                >
                                  {hire.department} · 배정 v
                                  {hire.assignedJourneyVersion}
                                </span>
                              </div>
                              {completion ? (
                                <span className="v4-badge v4-badge-green">
                                  {isReviewPolicy
                                    ? "검토 완료"
                                    : isAdminPolicy
                                      ? "참석 확인"
                                      : "학습 이수"}
                                </span>
                              ) : attRec?.status === "absent" ? (
                                <span className="v4-badge v4-badge-red">
                                  결석
                                </span>
                              ) : submittedNote ? (
                                <span className="v4-badge v4-badge-purple">
                                  과제 제출됨 · 검토 대기
                                </span>
                              ) : (
                                <span className="v4-badge v4-badge-amber">
                                  {isReviewPolicy
                                    ? "과제 미제출"
                                    : isAdminPolicy
                                      ? "확인 대기"
                                      : "미완료"}
                                </span>
                              )}
                            </div>

                            {submittedNote && (
                              <div
                                style={{
                                  marginTop: 6,
                                  fontSize: 12,
                                  color: "#3e4f63",
                                  background: "#ffffff",
                                  border: "1px solid #e0e7f0",
                                  borderRadius: 6,
                                  padding: "6px 8px",
                                }}
                              >
                                제출 요약: {submittedNote}
                              </div>
                            )}

                            {isReviewPolicy &&
                              !completion &&
                              !validSubmission && (
                                <div
                                  style={{
                                    marginTop: 6,
                                    fontSize: 11.5,
                                    color: "#8a5a18",
                                  }}
                                  data-review-blocked-hint="true"
                                >
                                  입사자가 현재 배정 버전의 과제를 먼저 제출해야
                                  검토 완료 및 이수 반영이 활성화됩니다.
                                </div>
                              )}

                            {attRec && (
                              <div
                                style={{
                                  marginTop: 5,
                                  fontSize: 11.5,
                                  color: "#586c7d",
                                }}
                              >
                                확인 담당: {attRec.confirmedBy} (
                                {attRec.confirmedAt})
                              </div>
                            )}

                            {attendeeMeta.completionPolicy === "admin_attendance" && attRec?.status === "absent" && (
                              <AdminMakeupAttendance
                                key={state.resetEpoch + ":" + attKey + ":" + attRec.confirmedAt}
                                confirmedAt={attRec.confirmedAt}
                                recordKey={attKey + ":" + attRec.confirmedAt}
                                earliestDate={selectedItem.dateIso}
                                defaultOwner={attendeeMeta.ownerName}
                              />
                            )}

                            {isAdminPolicy && (
                              <div className="admin-attendee-actions">
                                {!target && !isReviewPolicy && !completion && <label className="admin-attendee-select">
                                  <input type="checkbox" checked={selectedIds.includes(hire.id)} disabled={savingBatch}
                                    onChange={(event) => setChecked({ item: selectedItem.id, ids: event.target.checked
                                      ? [...selectedIds, hire.id] : selectedIds.filter((id) => id !== hire.id) })} /> 일괄 확인 대상
                                </label>}
                                <div className="admin-attendee-buttons">
                                {!completion ? (
                                  <>
                                    <button
                                      type="button"
                                      className="v4-btn admin-attendance-button v4-btn-primary"
                                      disabled={!canConfirmReview}
                                      data-confirm-action={
                                        isReviewPolicy ? "review" : "attendance"
                                      }
                                      onClick={() =>
                                        void confirmAttendee({
                                          hireId: hire.id,
                                          activityId: activity.id,
                                          status: isReviewPolicy
                                            ? "reviewed"
                                            : "attended",
                                          confirmedBy:
                                            attendeeMeta.ownerName ||
                                            "정민호 (HR)",
                                        })
                                      }
                                    >
                                      {isReviewPolicy
                                        ? "검토 완료 · 이수 반영"
                                        : "참석 확인 · 이수 반영"}
                                    </button>
                                    {!isReviewPolicy && (
                                      <button
                                        type="button"
                                        className="v4-btn admin-attendance-button"
                                        onClick={() =>
                                          void confirmAttendee({
                                            hireId: hire.id,
                                            activityId: activity.id,
                                            status: "absent",
                                            confirmedBy:
                                              attendeeMeta.ownerName ||
                                              "정민호 (HR)",
                                          })
                                        }
                                      >
                                        결석 기록
                                      </button>
                                    )}
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    className="v4-btn admin-attendance-button"
                                    onClick={() =>
                                      void confirmAttendee({
                                        hireId: hire.id,
                                        activityId: activity.id,
                                        status: "pending",
                                        confirmedBy: "정민호 (HR)",
                                      })
                                    }
                                  >
                                    확인 대기로 되돌리기
                                  </button>
                                )}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      },
                    )}

                    {!isAdminConfirmedPolicy(
                      selectedItem.meta.completionPolicy,
                    ) && (
                      <div className="v4-hint-box">
                        온라인 학습·가상 대강의장·실무 OJT는 출석 체크가 아닌
                        입사자의 학습 완료 조건 충족 시 자동으로 이수 기록이
                        반영됩니다.
                      </div>
                    )}
                  </div>
                )}
              </>
            ) : (
              <p className="muted" style={{ fontSize: 13 }}>
                {target && !linkedDate ? "선택한 일정을 찾을 수 없어요. 일정 목록에서 다시 선택해 주세요." : "일정을 선택해 참석자 현황을 확인하세요."}
              </p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
