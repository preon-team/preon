import { AdminProgramTrial } from "../components/AdminProgramTrial";
import { AdminPreparationRules } from "../components/AdminWorkflow";
import { AdminPopover } from "../components/AdminPopover";
import { AdminChangeList, type AdminChange } from "../components/AdminChangeList";
import { useEffect, useMemo, useState, type DragEvent } from "react";
import { Link } from "react-router-dom";
import {
  IconAuditorium,
  IconBook,
  IconBuilder,
  IconCalendar,
  IconDocument,
  IconOffice,
  IconPlay,
  IconUsers,
} from "../components/Icons";
import type {
  ActivityType,
  CompletionPolicy,
  DeliveryMode,
  JourneyActivity,
  ProgramStage,
  ZoneId,
} from "../demo/contracts";
import { validateProgramForPublish } from "../demo/engine";
import {
  ACTIVITY_TYPE_CATALOG,
  activityTypeLabel,
  completionPolicyLabel,
  deliveryModeLabel,
  isHireAssigned,
  resolveActivityMeta,
  zoneLabel,
} from "../demo/helpers";
import { useDemo } from "../demo/store";
import {
  getOjtStop,
  OjtFlightMap,
  OJT_STOPS,
  type JourneyMilestone,
  type JourneyStopId,
} from "../ojt/OjtFlightMap";

const ALL_POLICIES: CompletionPolicy[] = [
  "auditorium_sessions",
  "office_visit_pass",
  "learning_pass",
  "ojt_pass",
  "admin_attendance",
  "admin_review",
];

const ALL_ZONES: ZoneId[] = [
  "auditorium",
  "lobby",
  "team-library",
  "ops-board",
  "handoff-lounge",
];

function renderActivitySymbol(type: ActivityType) {
  const toneClass =
    type === "auditorium" || type === "online_learning"
      ? "v4-badge-blue"
      : type === "office_explore" ||
          type === "offline_training" ||
          type === "team_meeting"
        ? "v4-badge-green"
        : "v4-badge-purple";

  let icon = <IconPlay size={15} />;
  if (type === "auditorium") icon = <IconAuditorium size={15} />;
  else if (type === "office_explore") icon = <IconOffice size={15} />;
  else if (type === "offline_training") icon = <IconBook size={15} />;
  else if (type === "team_meeting") icon = <IconUsers size={15} />;
  else if (type === "ojt_mission") icon = <IconDocument size={15} />;
  else if (type === "project_task") icon = <IconBuilder size={15} />;

  return <span className={`v4-symbol ${toneClass}`}>{icon}</span>;
}

function modeBadgeClass(mode: DeliveryMode): string {
  if (mode === "online") return "v4-badge-online";
  if (mode === "offline") return "v4-badge-offline";
  return "v4-badge-hybrid";
}

export function AdminJourneyView() {
  const {
    state,
    selectProgram,
    createProgram,
    duplicateProgram,
    renameProgram,
    addProgramStage,
    updateProgramStage,
    deleteProgramStage,
    moveProgramStage,
    addBuilderActivity,
    updateBuilderActivity,
    duplicateBuilderActivity,
    removeBuilderActivity,
    moveBuilderActivity,
    saveActiveProgramDraft,
    publishActiveProgram,
  } = useDemo();

  const activeProgram =
    state.programs.find((p) => p.id === state.activeProgramId) ??
    state.programs[0]!;

  const publishedContents = useMemo(
    () => state.contents.filter((c) => c.status === "published"),
    [state.contents],
  );
  const auditoriumCourses = useMemo(
    () => Object.values(state.virtualSpaces.draftCourses),
    [state.virtualSpaces.draftCourses],
  );

  const [compactPane, setCompactPane] = useState<"sequence" | "library" | "details">("sequence");
  const [libTab, setLibTab] = useState<"types" | "contents">("types");
  const [libSearch, setLibSearch] = useState("");
  const [targetStageKey, setTargetStageKey] = useState<string>(
    activeProgram.stages[0]?.id ?? "",
  );
  const [selectedActivityId, setSelectedActivityId] = useState("");
  const [addingActivity, setAddingActivity] = useState(false);
  const [activityFields, setActivityFields] = useState<Partial<Record<"title" | "dayOffset" | "startTime" | "durationMinutes" | "locationLabel" | "ownerName", string>>>({});
  const [savingFields, setSavingFields] = useState(false);
  const [activityMessage, setActivityMessage] = useState("");
  const dirtyFields = Object.keys(activityFields).length > 0;
  function canLeaveFields() {
    if (!dirtyFields && !savingFields) return true;
    setActivityMessage("편집 중인 활동을 저장하거나 변경을 취소해 주세요.");
    requestAnimationFrame(() => document.getElementById("save-activity-fields")?.focus({ preventScroll: true }));
    return false;
  }
  const [dropOverStageId, setDropOverStageId] = useState<string | null>(null);

  // Modals
  const [programModal, setProgramModal] = useState<"create" | "rename" | null>(
    null,
  );
  const [progNameInput, setProgNameInput] = useState("");
  const [progDescInput, setProgDescInput] = useState("");

  const [stageModal, setStageModal] = useState<{
    mode: "add" | "edit";
    stage?: ProgramStage | undefined;
  } | null>(null);
  const [stageTitleInput, setStageTitleInput] = useState("");
  const [stageDayInput, setStageDayInput] = useState(0);
  const [stageDurInput, setStageDurInput] = useState(1);

  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewStop, setPreviewStop] = useState<JourneyStopId>("prep");
  const [publishModalOpen, setPublishModalOpen] = useState(false);
  const [publishTitleInput, setPublishTitleInput] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);

  // Sync stage & activity selection cleanly when switching programs
  useEffect(() => {
    if (!activeProgram.stages.some((s) => s.id === targetStageKey)) {
      setTargetStageKey(activeProgram.stages[0]?.id ?? "");
    }
    if (
      !activeProgram.draftActivities.some((a) => a.id === selectedActivityId)
    ) {
      setSelectedActivityId("");
      setActivityFields({});
      if (compactPane === "details") setCompactPane("sequence");
    }
  }, [activeProgram, compactPane, selectedActivityId, targetStageKey]);

  const selectedActivity =
    activeProgram.draftActivities.find((a) => a.id === selectedActivityId) ??
    null;

  const selectedMeta = selectedActivity
    ? resolveActivityMeta(selectedActivity)
    : null;

  const activitiesForStage = (stage: ProgramStage): JourneyActivity[] => {
    const firstStageId = activeProgram.stages[0]?.id;
    return activeProgram.draftActivities.filter((act) => {
      if (act.stageKey) {
        if (activeProgram.stages.some((s) => s.id === act.stageKey)) {
          return act.stageKey === stage.id;
        }
      }
      const matched = activeProgram.stages.find(
        (s) => s.legacyStageId === act.stageId,
      );
      return (matched?.id ?? firstStageId) === stage.id;
    });
  };

  const filteredTypes = useMemo(() => {
    const q = libSearch.trim().toLowerCase();
    if (!q) return ACTIVITY_TYPE_CATALOG;
    return ACTIVITY_TYPE_CATALOG.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q),
    );
  }, [libSearch]);

  const filteredContents = useMemo(() => {
    const q = libSearch.trim().toLowerCase();
    if (!q) return publishedContents;
    return publishedContents.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.sourceTitle.toLowerCase().includes(q) ||
        (c.ojtCode?.toLowerCase().includes(q) ?? false),
    );
  }, [libSearch, publishedContents]);

  const publishErrors = useMemo(
    () => validateProgramForPublish(state, activeProgram),
    [activeProgram, state],
  );

  const assignedHireCount = useMemo(
    () => state.hires.filter(isHireAssigned).length,
    [state.hires],
  );

  const programVersions = useMemo(
    () =>
      state.publishedJourneys.filter(
        (j) =>
          j.programId === activeProgram.id ||
          activeProgram.publishedVersions.includes(j.version),
      ),
    [
      activeProgram.id,
      activeProgram.publishedVersions,
      state.publishedJourneys,
    ],
  );

  const latestVersionNum =
    programVersions[0]?.version ?? state.publishedJourneys[0]?.version ?? 1;

  // Drag-and-drop handlers (also paired with explicit click/button alternatives!)
  function handleLibDragStart(
    ev: DragEvent,
    payload:
      | { kind: "type"; activityType: ActivityType }
      | { kind: "content"; contentId: string },
  ) {
    ev.dataTransfer.setData("application/json", JSON.stringify(payload));
    ev.dataTransfer.effectAllowed = "copy";
  }

  function handleActivityDragStart(ev: DragEvent, activityId: string) {
    ev.dataTransfer.setData(
      "application/json",
      JSON.stringify({ kind: "move", activityId }),
    );
    ev.dataTransfer.effectAllowed = "move";
  }

  async function handleStageDrop(
    ev: DragEvent,
    stageId: string,
    beforeActivityId?: string | null,
  ) {
    ev.preventDefault();
    ev.stopPropagation();
    setDropOverStageId(null);
    const raw = ev.dataTransfer.getData("application/json");
    if (!raw) return;
    try {
      const data = JSON.parse(raw) as
        | { kind: "type"; activityType: ActivityType }
        | { kind: "content"; contentId: string }
        | { kind: "move"; activityId: string };
      if (data.kind === "type") {
        await addBuilderActivity({
          activityType: data.activityType,
          stageKey: stageId,
        });
      } else if (data.kind === "content") {
        const content = publishedContents.find((c) => c.id === data.contentId);
        if (content) {
          const inferredType: ActivityType = content.ojtCode
            ? "ojt_mission"
            : content.id === "cnt-welcome"
              ? "auditorium"
              : "online_learning";
          await addBuilderActivity({
            activityType: inferredType,
            stageKey: stageId,
            contentId: content.id,
            title: content.title,
          });
        }
      } else if (data.kind === "move") {
        await moveBuilderActivity(data.activityId, stageId, beforeActivityId);
        setSelectedActivityId(data.activityId);
      }
    } catch {
      // ignore malformed drop payload
    }
  }

  async function handleMoveSelectedInStage(direction: "up" | "down") {
    if (!selectedActivity) return;
    const stageId =
      selectedActivity.stageKey ?? activeProgram.stages[0]?.id ?? "";
    const stage = activeProgram.stages.find((s) => s.id === stageId);
    if (!stage) return;
    const list = activitiesForStage(stage);
    const idx = list.findIndex((a) => a.id === selectedActivity.id);
    if (idx < 0) return;
    if (direction === "up" && idx > 0) {
      await moveBuilderActivity(
        selectedActivity.id,
        stage.id,
        list[idx - 1]!.id,
      );
    } else if (direction === "down" && idx < list.length - 1) {
      const afterTarget = list[idx + 2]?.id ?? null;
      await moveBuilderActivity(selectedActivity.id, stage.id, afterTarget);
    }
  }

  function openCreateProgramModal() {
    setProgNameInput("");
    setProgDescInput("");
    setProgramModal("create");
  }

  function openRenameProgramModal() {
    setProgNameInput(activeProgram.name);
    setProgDescInput(activeProgram.description);
    setProgramModal("rename");
  }

  async function handleSubmitProgramModal() {
    if (programModal === "create") {
      const res = await createProgram(progNameInput, progDescInput);
      if (res.ok) setProgramModal(null);
    } else if (programModal === "rename") {
      const res = await renameProgram(
        activeProgram.id,
        progNameInput,
        progDescInput,
      );
      if (res.ok) setProgramModal(null);
    }
  }

  function openAddStageModal() {
    const lastStage = activeProgram.stages[activeProgram.stages.length - 1];
    const nextDay = lastStage
      ? lastStage.dayOffset + lastStage.durationDays
      : 0;
    setStageTitleInput("");
    setStageDayInput(nextDay);
    setStageDurInput(1);
    setStageModal({ mode: "add" });
  }

  function openEditStageModal(stage: ProgramStage) {
    setStageTitleInput(stage.title);
    setStageDayInput(stage.dayOffset);
    setStageDurInput(stage.durationDays);
    setStageModal({ mode: "edit", stage });
  }

  async function handleSubmitStageModal() {
    if (!stageModal) return;
    const res =
      stageModal.mode === "add"
        ? await addProgramStage(stageTitleInput, stageDayInput, stageDurInput)
        : await updateProgramStage(
            stageModal.stage!.id,
            stageTitleInput,
            stageDayInput,
            stageDurInput,
          );
    if (res.ok) setStageModal(null);
  }

  // Ordered activities for read-only Employee Journey Map preview
  const orderedPreviewActivities = useMemo(() => {
    const ordered: { stage: ProgramStage; act: JourneyActivity }[] = [];
    for (const st of activeProgram.stages) {
      const list = activeProgram.draftActivities.filter(
        (a) => (a.stageKey ?? activeProgram.stages[0]?.id) === st.id,
      );
      for (const act of list) {
        ordered.push({ stage: st, act });
      }
    }
    return ordered;
  }, [activeProgram.draftActivities, activeProgram.stages]);

  const previewActivities = orderedPreviewActivities.map(({ stage, act }) => {
    const code = act.ojtCode ?? state.contents.find((content) => content.id === act.contentId)?.ojtCode;
    return { stage, act, code, stop: getOjtStop(code)?.id ?? "activities" };
  });
  const previewAssignments = new Map<string, { completion: boolean }>();
  for (const { code } of previewActivities) {
    if (code) previewAssignments.set(code, { completion: false });
  }
  const previewMilestones: JourneyMilestone[] = [
    { id: "prep", title: "입사 준비", summary: "합격 안내, 입사 제안, 회사와 팀 소개를 확인하는 구간입니다.", done: false },
    { id: "documents", title: "서류 제출", summary: "입사자가 필수 서류를 제출하고 승인 상태를 확인하는 구간입니다.", done: false },
    { id: "first-day", title: "첫 출근", summary: "첫 출근 시간, 장소, 일정을 확인하는 구간입니다.", done: false },
  ];
  if (previewActivities.some(({ stop }) => stop === "activities")) {
    previewMilestones.push({
      id: "activities",
      title: "입사 활동",
      summary: "프로그램에 포함된 오리엔테이션과 팀 활동입니다.",
      done: false,
    });
  }
  const previewFinish: JourneyMilestone = {
    id: "finish",
    title: "여정 완료",
    summary: "입사 전 안내, 필수 활동, 배정된 OJT를 마치면 완료로 표시됩니다.",
    done: false,
  };
  const previewStopActivities = previewActivities.filter(({ stop }) => stop === previewStop);

  async function saveActivityFields() {
    if (!selectedActivity || !dirtyFields || savingFields) return;
    const { title, dayOffset, startTime, durationMinutes, locationLabel, ownerName } = activityFields;
    if ((title !== undefined && !title.trim()) ||
      (dayOffset !== undefined && (!dayOffset.trim() || !Number.isInteger(Number(dayOffset)))) ||
      (startTime !== undefined && !/^\d{2}:\d{2}$/.test(startTime)) ||
      (durationMinutes !== undefined && (!Number.isInteger(Number(durationMinutes)) || Number(durationMinutes) < 5))) {
      setActivityMessage("활동 이름과 교육 시점을 확인하고 소요 시간을 5분 이상 입력해 주세요.");
      return;
    }
    setSavingFields(true);
    setActivityMessage("");
    try {
      const result = await updateBuilderActivity(selectedActivity.id, {
        ...(title !== undefined ? { title } : {}),
        ...(dayOffset !== undefined ? { dayOffset: Number(dayOffset) } : {}),
        ...(startTime !== undefined ? { startTime } : {}),
        ...(durationMinutes !== undefined ? { durationMinutes: Number(durationMinutes) } : {}),
        ...(locationLabel !== undefined ? { locationLabel } : {}),
        ...(ownerName !== undefined ? { ownerName } : {}),
      });
      if (result.ok) setActivityFields({});
      setActivityMessage(result.ok ? "활동 변경을 저장했어요." : result.message);
    } catch {
      setActivityMessage("활동을 저장하지 못했어요. 다시 시도해 주세요.");
    } finally { setSavingFields(false); }
  }

  const published = programVersions[0];
  const publishChanges: AdminChange[] = [];
  const compare = (key: string, label: string, before: string, after: string) => {
    if (before !== after) publishChanges.push({ key, label, before, after });
  };
  const previousStages = published?.stages ?? [];
  for (const stage of [...previousStages, ...activeProgram.stages.filter((item) => !previousStages.some((previous) => previous.id === item.id))]) {
    const format = (item: ProgramStage | undefined, rank: number) => item ? item.title + " · 순서 " + (rank + 1) + " · " +
      (item.dayOffset < 0 ? "입사 " + Math.abs(item.dayOffset) + "일 전" : "입사 " + (item.dayOffset + 1) + "일차") + " · " + item.durationDays + "일" : "";
    const after = activeProgram.stages.find((item) => item.id === stage.id);
    const before = previousStages.find((item) => item.id === stage.id);
    compare("stage-" + stage.id, "교육 단계 · " + stage.title, format(before, previousStages.findIndex((item) => item.id === stage.id)),
      format(after, activeProgram.stages.findIndex((item) => item.id === stage.id)));
  }
  const previousActivities = published?.activities ?? [];
  const draft = activeProgram.draftActivities;
  for (const entry of [...previousActivities, ...draft.filter((item) => !previousActivities.some((previous) => previous.id === item.id))]) {
    const before = previousActivities.find((item) => item.id === entry.id);
    const after = draft.find((item) => item.id === entry.id);
    const details = (item: typeof entry) => {
      const meta = resolveActivityMeta(item);
      return {
        "이름": item.title, "교육 단계": (activeProgram.stages.find((stage) => stage.id === item.stageKey) ?? previousStages.find((stage) => stage.id === item.stageKey))?.title ?? item.stageId, "진행 방식": deliveryModeLabel(meta.deliveryMode),
        "활동 유형": activityTypeLabel(meta.activityType), "시각": meta.startTime, "입사일 기준": meta.dayOffset + "일",
        "소요 시간": meta.durationMinutes + "분", "장소": meta.locationLabel, "담당자": meta.ownerName,
        "완료 조건": completionPolicyLabel(meta.completionPolicy), "필수 여부": item.required ? "필수" : "선택",
        "교육 자료": state.contents.find((content) => content.id === item.contentId)?.title ?? item.contentId,
        "세션 과정": auditoriumCourses.find((course) => course.id === item.auditoriumCourseId)?.title ?? "",
        "가상 공간": zoneLabel(item.zoneId),
      };
    };
    if (!before || !after) {
      const text = (item: typeof entry | undefined) => item ? item.title + " · " + resolveActivityMeta(item).startTime : "";
      compare(entry.id, entry.title, text(before), text(after));
      continue;
    }
    const oldDetails = details(before);
    const newDetails = details(after);
    for (const key of Object.keys(oldDetails) as Array<keyof typeof oldDetails>) {
      compare(entry.id + key, after.title + " · " + key, oldDetails[key], newDetails[key]);
    }
  }
  if (published) {
    const retained = new Set(draft.filter((item) => previousActivities.some((entry) => entry.id === item.id)).map((item) => item.id));
    const oldOrder = previousActivities.filter((item) => retained.has(item.id)).map((item) => item.title).join(" → ");
    const newOrder = draft.filter((item) => retained.has(item.id)).map((item) => item.title).join(" → ");
    const retainedIds = (values: typeof draft) => values.filter((item) => retained.has(item.id)).map((item) => item.id).join("|");
    if (retainedIds(previousActivities) !== retainedIds(draft)) {
      publishChanges.push({ key: "activity-order", label: "교육 활동 순서", before: oldOrder, after: newOrder });
    }
    const courseIds = new Set(draft.flatMap((item) => resolveActivityMeta(item).activityType === "auditorium" ? [item.auditoriumCourseId ?? "course-welcome"] : []));
    for (const id of courseIds) {
      const old = published.auditoriumCoursesSnapshot?.[id];
      const next = state.virtualSpaces.draftCourses[id];
      if (old && next && JSON.stringify(old.sessions) !== JSON.stringify(next.sessions)) {
        const displaySessions = (course: typeof next) => course.sessions.map((session) => session.headline).join(" → ");
        publishChanges.push({ key: "course-" + id, label: next.title + " · 세션", before: displaySessions(old), after: displaySessions(next) });
      }
    }
  }
  async function addFromLibrary(input: Parameters<typeof addBuilderActivity>[0]) {
    if (addingActivity) return;
    setAddingActivity(true);
    try {
      const result = await addBuilderActivity(input);
      if (result.ok) {
        setCompactPane("sequence");
        requestAnimationFrame(() => document.getElementById("stage-add-" + input.stageKey)?.focus());
      }
    } finally { setAddingActivity(false); }
  }
  function openLibrary(stageId: string) {
    if (!canLeaveFields()) return;
    setLibSearch("");
    setLibTab("types");
    setTargetStageKey(stageId);
    setCompactPane("library");
    requestAnimationFrame(() => document.getElementById("v4-lib-search")?.focus());
  }
  function closeInspector() {
    if (!canLeaveFields()) return;
    setCompactPane("sequence");
    requestAnimationFrame(() => document.getElementById(compactPane === "library" ?
      "stage-add-" + targetStageKey : "activity-open-" + selectedActivityId)?.focus());
  }

  return (
    <div className="v4-builder-page admin-builder-flat">
      {/* Page Header matching Codex builder.png */}
      <div className="v4-pagehead">
        <div>
          <div className="v4-pagehead-title">
            <h1>{activeProgram.name}</h1>
            <span
              className={`v4-badge ${activeProgram.dirty ? "v4-badge-blue" : "v4-badge-green"}`}
            >
              {activeProgram.dirty ? "편집 초안" : "게시 완료"}
            </span>
          </div>
          <p className="v4-pagehead-sub">
            {activeProgram.stages.length}개 단계 · 활동{" "}
            {activeProgram.draftActivities.length}개 · 필수{" "}
            {activeProgram.draftActivities.filter((a) => a.required).length}개 ·
            최신 게시 v{latestVersionNum}
            {activeProgram.savedAt
              ? ` · 저장됨 (${activeProgram.savedAt})`
              : ""}
          </p>
        </div>

        <div className="v4-actions-bar">
          {activeProgram.dirty && <button type="button" className="admin-text-action" onClick={() => { if (canLeaveFields()) void saveActiveProgramDraft(); }}>초안 저장</button>}
          <button
            type="button"
            className="v4-btn v4-btn-primary"
            onClick={() => {
              if (!canLeaveFields()) return;
              setPublishTitleInput(
                `${activeProgram.name} v${Math.max(0, ...state.publishedJourneys.map((j) => j.version)) + 1}`,
              );
              setPublishModalOpen(true);
            }}
          >
            게시 검토
          </button>
        </div>
      </div>

      {/* Program Switcher & Lifecycle Toolbar */}
      <div className="v4-program-bar" aria-label="온보딩 프로그램 선택 및 관리">
        <span className="v4-eyebrow" style={{ marginBottom: 0 }}>
          프로그램
        </span>
        <select
          aria-label="편집할 온보딩 프로그램 선택"
          className="v4-select v4-program-select"
          value={activeProgram.id}
          onChange={(e) => { if (!canLeaveFields()) return; setCompactPane("sequence"); setSelectedActivityId(""); void selectProgram(e.target.value); }}
        >
          {state.programs.map((prog) => (
            <option key={prog.id} value={prog.id}>
              {prog.name} ({prog.draftActivities.length}개 활동)
            </option>
          ))}
        </select>
        <AdminPopover className="admin-more" label="프로그램 관리">
          {(close) => <div className="admin-menu-options" onClick={(event) => {
            if (event.target instanceof HTMLButtonElement) close();
          }}>
            <button type="button" onClick={() => { if (canLeaveFields()) openCreateProgramModal(); }}>새 프로그램</button>
            <button type="button" onClick={() => { if (canLeaveFields()) openRenameProgramModal(); }}>이름 변경</button>
            <button type="button" onClick={() => { if (canLeaveFields()) void duplicateProgram(activeProgram.id); }}>프로그램 복제</button>
            <button type="button" onClick={() => setHistoryOpen(true)}>버전 이력 ({programVersions.length})</button>
          </div>}
        </AdminPopover>
        <Link
          to="/admin/spaces?tab=auditorium"
          className="v4-btn v4-btn-compact"
          style={{ marginLeft: "auto" }}
        >
          <IconAuditorium size={14} /> 대강의장 세션 편집
        </Link>
      </div>

      <details className="admin-record-details admin-program-trial">
        <summary>미리보기·시험</summary>
        <div className="admin-inline-actions">
          <button type="button" className="v4-btn" onClick={() => {
            if (!canLeaveFields()) return;
            setPreviewStop("prep");
            setPreviewOpen(true);
          }}><IconPlay size={14} /> 전체 여정 미리보기</button>
          <Link to="/admin/schedule?mode=draft" className="v4-btn"><IconCalendar size={14} /> 일정 미리보기</Link>
        </div>
        <AdminProgramTrial key={activeProgram.id} state={state} version={published?.version} />
      </details>
      <AdminPreparationRules key={activeProgram.id} programId={activeProgram.id} />
      <div className="admin-journey-flat" data-inspector={compactPane}>
        {/* CENTER PANE: CURRICULUM CANVAS */}
        <section
          className="admin-sequence"
          data-journey-pane="sequence"
          aria-label="온보딩 교육 순서"
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 14,
              gap: 10,
            }}
          >
            <div>
              <h2 className="admin-sequence-heading">교육 순서</h2>
            </div>
            <button
              type="button"
              className="v4-btn v4-btn-compact"
              onClick={openAddStageModal}
            >
              + 단계 추가
            </button>
          </div>

          {activeProgram.stages.map((stage, stageIdx) => {
            const stageActs = activitiesForStage(stage);
            const isOver = dropOverStageId === stage.id;
            const dayLabel =
              stage.dayOffset < 0
                ? `입사 ${Math.abs(stage.dayOffset)}일 전`
                : `입사 ${stage.dayOffset + 1}일차`;

            return (
              <section
                key={stage.id}
                className={`v4-stage-card ${isOver ? "v4-stage-drop-over" : ""}`}
                onDragOver={(ev) => {
                  ev.preventDefault();
                  setDropOverStageId(stage.id);
                }}
                onDragLeave={() => {
                  if (dropOverStageId === stage.id) setDropOverStageId(null);
                }}
                onDrop={(ev) => void handleStageDrop(ev, stage.id, null)}
                aria-label={`${stage.title} 단계`}
              >
                <div className="v4-stage-head">
                  <h3>{stage.title.replace(/^(?:Day|Week|Month) \d+\s*·\s*/, "")}</h3>
                  <span className="v4-stage-meta">
                    {dayLabel}
                    {stage.durationDays > 1
                      ? ` · ${stage.durationDays}일간`
                      : ""}
                  </span>
                  <AdminPopover className="admin-more v4-stage-actions" label="⋯" accessibleLabel={stage.title + " 단계 관리"}>
                    {(close) => <div className="admin-menu-options" onClick={(event) => {
                      if (event.target instanceof HTMLButtonElement) close();
                    }}>
                    <button
                      type="button"
                      className="v4-btn v4-btn-compact v4-btn-quiet"
                      disabled={stageIdx === 0}
                      onClick={() => void moveProgramStage(stage.id, "up")}
                      aria-label={`${stage.title} 위로 이동`}
                      title="단계 위로 이동"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className="v4-btn v4-btn-compact v4-btn-quiet"
                      disabled={stageIdx === activeProgram.stages.length - 1}
                      onClick={() => void moveProgramStage(stage.id, "down")}
                      aria-label={`${stage.title} 아래로 이동`}
                      title="단계 아래로 이동"
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      className="v4-btn v4-btn-compact v4-btn-quiet"
                      onClick={() => openEditStageModal(stage)}
                    >
                      편집
                    </button>
                    {activeProgram.stages.length > 1 && (
                      <button
                        type="button"
                        className="v4-btn v4-btn-compact v4-btn-quiet"
                        onClick={() => void deleteProgramStage(stage.id)}
                        aria-label={`${stage.title} 삭제`}
                      >
                        삭제
                      </button>
                    )}
                    </div>}
                  </AdminPopover>
                </div>

                <div className="v4-act-list">
                  {stageActs.length === 0 ? (
                    <div className="v4-empty-drop">
                      아직 추가한 활동이 없어요.
                    </div>
                  ) : (
                    stageActs.map((act) => {
                      const meta = resolveActivityMeta(act);
                      const isSel = compactPane === "details" && act.id === selectedActivityId;
                      const ownerAction = meta.completionPolicy === "admin_attendance" ? "출석 확인" :
                        meta.completionPolicy === "admin_review" ? "제출물 검토" : "진행 담당";
                      const accountDependent = meta.activityType === "ojt_mission" || meta.activityType === "project_task";
                      const activityDay = meta.dayOffset < 0 ? "입사 " + Math.abs(meta.dayOffset) + "일 전" : "입사 " + (meta.dayOffset + 1) + "일차";
                      return (
                        <button
                          key={act.id}
                          type="button"
                          draggable
                          onDragStart={(ev) =>
                            handleActivityDragStart(ev, act.id)
                          }
                          onDragOver={(ev) => ev.preventDefault()}
                          onDrop={(ev) =>
                            void handleStageDrop(ev, stage.id, act.id)
                          }
                          onClick={() => {
                            if (selectedActivityId !== act.id && !canLeaveFields()) return;
                            if (selectedActivityId !== act.id) setActivityMessage("");
                            setSelectedActivityId(act.id);
                            setTargetStageKey(stage.id);
                            setCompactPane("details");
                            requestAnimationFrame(() => document.getElementById("admin-activity-details-heading")?.focus());
                          }}
                          className={`v4-act-card ${isSel ? "v4-act-card-selected" : ""}`}
                          id={"activity-open-" + act.id}
                          aria-pressed={isSel}
                        >
                          <span className="v4-drag-handle" aria-hidden="true">
                            ⠿
                          </span>
                          <span className="admin-activity-time">
                            {meta.dayOffset !== stage.dayOffset && <small>{activityDay}</small>}
                            <time>{meta.startTime}</time>
                          </span>
                          <span className="v4-act-body">
                            <strong>{act.title}</strong>
                            <small>
                              {meta.locationLabel} · {meta.durationMinutes}분
                              {accountDependent && <span> · 시작 전 실습 도구 접근 확인</span>}
                            </small>
                          </span>
                          <span className="admin-activity-owner">
                            <span>{ownerAction}</span>
                            <small>{meta.ownerName || "담당자 미지정"}</small>
                          </span>
                          <span className="v4-act-badges">
                            <span
                              className={`v4-badge ${modeBadgeClass(meta.deliveryMode)}`}
                            >
                              {deliveryModeLabel(meta.deliveryMode)}
                            </span>
                            <span className="v4-badge">
                              {act.required ? "필수" : "선택"}
                            </span>
                          </span>
                        </button>
                      );
                    })
                  )}
                  <button type="button" className="admin-text-action admin-stage-add" id={"stage-add-" + stage.id}
                    aria-label={stage.title + " 활동 추가"} aria-expanded={compactPane === "library" && targetStageKey === stage.id}
                    onClick={() => compactPane === "library" && targetStageKey === stage.id ? closeInspector() : openLibrary(stage.id)}>+ 활동 추가</button>
                </div>
              </section>
            );
          })}
        </section>

        {/* LEFT PANE: LIBRARY */}
        <section className="admin-builder-inspector" data-journey-pane="library" hidden={compactPane !== "library"} aria-label="추가할 활동">
          <header className="v4-panelhead">
            <div>
              <h2>활동 추가</h2>
              <p>{activeProgram.stages.find((stage) => stage.id === targetStageKey)?.title}</p>
            </div>
            <button type="button" className="admin-text-action" onClick={closeInspector}>닫기</button>
          </header>

          <div className="v4-pad">
            <div className="v4-seg" role="tablist" aria-label="라이브러리 탭">
              <button
                type="button"
                role="tab"
                aria-selected={libTab === "types"}
                className={`v4-seg-btn ${libTab === "types" ? "v4-seg-btn-active" : ""}`}
                onClick={() => setLibTab("types")}
              >
                활동 유형
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={libTab === "contents"}
                className={`v4-seg-btn ${libTab === "contents" ? "v4-seg-btn-active" : ""}`}
                onClick={() => setLibTab("contents")}
              >
                게시 콘텐츠 ({publishedContents.length})
              </button>
            </div>

            <label className="v4-field-label" htmlFor="v4-lib-search">
              검색
            </label>
            <input
              id="v4-lib-search"
              type="search"
              className="v4-input"
              placeholder="활동 유형 또는 콘텐츠 검색..."
              value={libSearch}
              onChange={(e) => setLibSearch(e.target.value)}
            />

            <div style={{ marginTop: 10 }}>
              {libTab === "types" ? (
                filteredTypes.map((item) => (
                  <button
                    key={item.type}
                    type="button"
                    disabled={addingActivity}
                    draggable
                    onDragStart={(ev) =>
                      handleLibDragStart(ev, {
                        kind: "type",
                        activityType: item.type,
                      })
                    }
                    onClick={() =>
                      void addFromLibrary({
                        activityType: item.type,
                        stageKey:
                          targetStageKey || activeProgram.stages[0]?.id || "",
                      })
                    }
                    className="v4-lib-tool"
                    title={`${item.label} 추가 (클릭 또는 단계로 드래그)`}
                  >
                    {renderActivitySymbol(item.type)}
                    <span className="v4-lib-tool-copy">
                      <strong>{item.label}</strong>
                      <small>
                        {deliveryModeLabel(item.defaultMode)} ·{" "}
                        {item.defaultDuration}분
                      </small>
                    </span>
                    <span className="v4-lib-plus" aria-hidden="true">
                      +
                    </span>
                  </button>
                ))
              ) : (
                <>
                  {filteredContents.map((content) => {
                    const inferredType: ActivityType = content.ojtCode
                      ? "ojt_mission"
                      : content.id === "cnt-welcome"
                        ? "auditorium"
                        : "online_learning";
                    return (
                      <button
                        key={content.id}
                        type="button"
                        disabled={addingActivity}
                    draggable
                        onDragStart={(ev) =>
                          handleLibDragStart(ev, {
                            kind: "content",
                            contentId: content.id,
                          })
                        }
                        onClick={() =>
                          void addFromLibrary({
                            activityType: inferredType,
                            stageKey:
                              targetStageKey ||
                              activeProgram.stages[0]?.id ||
                              "",
                            contentId: content.id,
                            title: content.title,
                          })
                        }
                        className="v4-lib-tool"
                      >
                        {renderActivitySymbol(inferredType)}
                        <span className="v4-lib-tool-copy">
                          <strong>{content.title}</strong>
                          <small>
                            {content.ojtCode ?? `${content.kind}유형`} · v
                            {content.version} 게시됨
                          </small>
                        </span>
                        <span className="v4-lib-plus" aria-hidden="true">
                          +
                        </span>
                      </button>
                    );
                  })}
                  <div style={{ marginTop: 10 }}>
                    <Link
                      to="/admin/studio"
                      className="v4-btn v4-btn-compact v4-btn-full"
                    >
                      교육 스튜디오에서 새 콘텐츠 제작 →
                    </Link>
                  </div>
                </>
              )}
            </div>


          </div>
        </section>

        {/* RIGHT PANE: ACTIVITY INSPECTOR */}
        <aside className="admin-builder-inspector" data-journey-pane="details" hidden={compactPane !== "details"} aria-label="활동 상세 설정">
          <header className="v4-panelhead">
            <div>
              <h2 id="admin-activity-details-heading" tabIndex={-1}>활동 설정</h2>
              <p>편집 초안{published ? " · 최신 게시 v" + published.version : " · 게시 전"}</p>
            </div>
            <button type="button" className="admin-text-action" aria-label="활동 설정 닫기" onClick={closeInspector}>닫기</button>
          </header>

          <div className="v4-pad">
            {selectedActivity && selectedMeta ? (
              <>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    marginBottom: 12,
                  }}
                >
                  {renderActivitySymbol(selectedMeta.activityType)}
                  <div>
                    <strong style={{ display: "block", fontSize: 14 }}>
                      {activityTypeLabel(selectedMeta.activityType)}
                    </strong>

                  </div>
                </div>

                <section className="admin-activity-preview" aria-label="활동 콘텐츠 미리보기">
                  <h3>활동 콘텐츠</h3>
                  <p>{selectedActivity.description || "활동 안내가 아직 없어요."}</p>
                  {state.contents.filter((content) => content.id === selectedActivity.contentId).map((content) =>
                    <div key={content.id}>
                      <strong>{content.title}</strong>
                      {content.summaryCards.slice(0, 2).map((card, index) => <p key={index}>{card}</p>)}
                    </div>)}
                </section>
                <label className="v4-field-label" htmlFor="insp-title">
                  활동 이름
                </label>
                <input
                  id="insp-title"
                  className="v4-input"
                  value={activityFields.title ?? selectedActivity.title}
                  disabled={savingFields}
                  onChange={(event) => setActivityFields({ ...activityFields, title: event.target.value })}
                />

                <div className="v4-form-row-2">
                  <div>
                    <label className="v4-field-label" htmlFor="insp-type">
                      활동 유형
                    </label>
                    <select
                      id="insp-type"
                      className="v4-select"
                      value={selectedMeta.activityType}
                      onChange={(e) =>
                        void updateBuilderActivity(selectedActivity.id, {
                          activityType: e.target.value as ActivityType,
                        })
                      }
                    >
                      {ACTIVITY_TYPE_CATALOG.map((item) => (
                        <option key={item.type} value={item.type}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="v4-field-label" htmlFor="insp-mode">
                      진행 방식
                    </label>
                    <select
                      id="insp-mode"
                      className="v4-select"
                      value={selectedMeta.deliveryMode}
                      onChange={(e) =>
                        void updateBuilderActivity(selectedActivity.id, {
                          deliveryMode: e.target.value as DeliveryMode,
                        })
                      }
                    >
                      <option value="online">온라인</option>
                      <option value="offline">오프라인</option>
                      <option value="hybrid">혼합</option>
                    </select>
                  </div>
                </div>

                <label className="v4-field-label" htmlFor="insp-stage">
                  교육 단계
                </label>
                <select
                  id="insp-stage"
                  className="v4-select"
                  value={
                    selectedActivity.stageKey ??
                    activeProgram.stages[0]?.id ??
                    ""
                  }
                  onChange={(e) =>
                    void updateBuilderActivity(selectedActivity.id, {
                      stageKey: e.target.value,
                    })
                  }
                >
                  {activeProgram.stages.map((st, idx) => (
                    <option key={st.id} value={st.id}>
                      STEP {String(idx + 1).padStart(2, "0")} · {st.title}
                    </option>
                  ))}
                </select>

                <div className="v4-form-row-2">
                  <div>
                    <label className="v4-field-label" htmlFor="insp-day">
                      교육 시점 (입사일 +N일)
                    </label>
                    <input
                      id="insp-day"
                      type="number"
                      className="v4-input"
                      value={activityFields.dayOffset ?? selectedMeta.dayOffset}
                  disabled={savingFields}
                  onChange={(event) => setActivityFields({ ...activityFields, dayOffset: event.target.value })}
                    />
                  </div>
                  <div>
                    <label className="v4-field-label" htmlFor="insp-time">
                      시작 시각
                    </label>
                    <input
                      id="insp-time"
                      type="time"
                      className="v4-input"
                      value={activityFields.startTime ?? selectedMeta.startTime}
                  disabled={savingFields}
                  onChange={(event) => setActivityFields({ ...activityFields, startTime: event.target.value })}
                    />
                  </div>
                </div>

                <div className="v4-form-row-2">
                  <div>
                    <label className="v4-field-label" htmlFor="insp-dur">
                      예상 소요 (분)
                    </label>
                    <input
                      id="insp-dur"
                      type="number"
                      min={5}
                      step={5}
                      className="v4-input"
                      value={activityFields.durationMinutes ?? selectedMeta.durationMinutes}
                  disabled={savingFields}
                  onChange={(event) => setActivityFields({ ...activityFields, durationMinutes: event.target.value })}
                    />
                  </div>
                  <div>
                    <label className="v4-field-label" htmlFor="insp-zone">
                      연결 가상 공간
                    </label>
                    <select
                      id="insp-zone"
                      className="v4-select"
                      value={selectedActivity.zoneId}
                      onChange={(e) =>
                        void updateBuilderActivity(selectedActivity.id, {
                          zoneId: e.target.value as ZoneId,
                        })
                      }
                    >
                      {ALL_ZONES.map((z) => (
                        <option key={z} value={z}>
                          {zoneLabel(z)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <label className="v4-field-label" htmlFor="insp-loc">
                  실제 장소 / 공간 표기
                </label>
                <input
                  id="insp-loc"
                  className="v4-input"
                  value={activityFields.locationLabel ?? selectedMeta.locationLabel}
                  disabled={savingFields}
                  onChange={(event) => setActivityFields({ ...activityFields, locationLabel: event.target.value })}
                />

                <label className="v4-field-label" htmlFor="insp-owner">
                  담당자
                </label>
                <input
                  id="insp-owner"
                  className="v4-input"
                  value={activityFields.ownerName ?? selectedMeta.ownerName}
                  disabled={savingFields}
                  onChange={(event) => setActivityFields({ ...activityFields, ownerName: event.target.value })}
                />

                <details className="admin-advanced"><summary>콘텐츠와 완료 조건</summary>
                <label className="v4-field-label" htmlFor="insp-content">
                  연결 교육 콘텐츠 (게시 완료본)
                </label>
                <select
                  id="insp-content"
                  className="v4-select"
                  value={selectedActivity.contentId}
                  onChange={(e) =>
                    void updateBuilderActivity(selectedActivity.id, {
                      contentId: e.target.value,
                    })
                  }
                >
                  {publishedContents.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title} (v{c.version})
                    </option>
                  ))}
                </select>

                {selectedMeta.activityType === "auditorium" && (
                  <>
                    <label className="v4-field-label" htmlFor="insp-aud-course">
                      연결 대강의장 세션 과정
                    </label>
                    <select
                      id="insp-aud-course"
                      className="v4-select"
                      value={
                        selectedActivity.auditoriumCourseId ?? "course-welcome"
                      }
                      onChange={(e) =>
                        void updateBuilderActivity(selectedActivity.id, {
                          auditoriumCourseId: e.target.value,
                        })
                      }
                    >
                      {auditoriumCourses.map((course) => (
                        <option key={course.id} value={course.id}>
                          {course.title} ({course.sessions.length}세션)
                        </option>
                      ))}
                    </select>
                    <div style={{ marginTop: 6 }}>
                      <Link
                        to={`/admin/spaces?tab=auditorium&course=${selectedActivity.auditoriumCourseId ?? "course-welcome"}`}
                        className="v4-btn v4-btn-compact v4-btn-full"
                      >
                        이 과정의 LED 세션 편집하기 →
                      </Link>
                    </div>
                  </>
                )}

                <label className="v4-field-label" htmlFor="insp-policy">
                  완료 조건 (시스템 검증 정책)
                </label>
                <select
                  id="insp-policy"
                  className="v4-select"
                  value={selectedMeta.completionPolicy}
                  onChange={(e) =>
                    void updateBuilderActivity(selectedActivity.id, {
                      completionPolicy: e.target.value as CompletionPolicy,
                    })
                  }
                >
                  {ALL_POLICIES.map((pol) => (
                    <option key={pol} value={pol}>
                      {completionPolicyLabel(pol)}
                    </option>
                  ))}
                </select>

                </details>

                <label
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    marginTop: 14,
                    paddingTop: 12,
                    borderTop: "1px solid #e6ebf0",
                    fontSize: 13.5,
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={selectedActivity.required}
                    onChange={(e) =>
                      void updateBuilderActivity(selectedActivity.id, {
                        required: e.target.checked,
                      })
                    }
                  />
                  필수 활동
                </label>

                <details className="admin-advanced"><summary>활동 관리</summary><div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    marginTop: 12,
                    paddingTop: 12,
                    borderTop: "1px solid #e6ebf0",
                    flexWrap: "wrap",
                  }}
                >
                  <button
                    type="button"
                    className="v4-btn v4-btn-compact"
                    onClick={() => void handleMoveSelectedInStage("up")}
                    aria-label="활동 위로 이동"
                  >
                    ↑ 위로
                  </button>
                  <button
                    type="button"
                    className="v4-btn v4-btn-compact"
                    onClick={() => void handleMoveSelectedInStage("down")}
                    aria-label="활동 아래로 이동"
                  >
                    ↓ 아래로
                  </button>
                  <button
                    type="button"
                    className="v4-btn v4-btn-compact"
                    onClick={() =>
                      void duplicateBuilderActivity(selectedActivity.id)
                    }
                  >
                    복제
                  </button>
                  <button
                    type="button"
                    className="v4-btn v4-btn-compact v4-btn-danger"
                    style={{ marginLeft: "auto" }}
                    onClick={() => { if (canLeaveFields()) void removeBuilderActivity(selectedActivity.id); }}
                  >
                    삭제
                  </button>
                </div></details>
              </>
            ) : (
              <p className="muted" style={{ fontSize: 13 }}>
                캔버스에서 활동을 선택하면 상세 설정을 편집할 수 있습니다.
              </p>
            )}

            {(dirtyFields || activityMessage) && <div className="admin-activity-footer">
              {activityMessage && <p role="status">{activityMessage}</p>}
              {dirtyFields && <div className="admin-inline-actions">
                <button type="button" className="btn btn-secondary" disabled={savingFields} onClick={() => {
                  setActivityFields({}); setActivityMessage("");
                }}>변경 취소</button>
                <button type="button" id="save-activity-fields" className="btn btn-primary" disabled={savingFields}
                  onClick={() => void saveActivityFields()}>{savingFields ? "저장 중…" : "활동 변경 저장"}</button>
              </div>}
            </div>}
            <div className="v4-hint-box">
              게시한 변경 사항은 기존 배정자({assignedHireCount}명)의 스냅샷을
              덮어쓰지 않고, 새로 배정하는 입사자 및 기수에 적용됩니다.
            </div>
          </div>
        </aside>
      </div>

      {/* Create / Rename Program Modal */}
      {programModal && (
        <div
          className="v4-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={
            programModal === "create"
              ? "새 온보딩 프로그램 생성"
              : "프로그램 이름 변경"
          }
          onClick={() => setProgramModal(null)}
        >
          <div className="v4-modal" onClick={(e) => e.stopPropagation()}>
            <div className="v4-modal-head">
              <h2>
                {programModal === "create"
                  ? "새 온보딩 프로그램 생성"
                  : "프로그램 이름 및 설명 변경"}
              </h2>
              <button
                type="button"
                className="v4-btn v4-btn-compact v4-btn-quiet"
                onClick={() => setProgramModal(null)}
                aria-label="닫기"
              >
                ×
              </button>
            </div>
            <label className="v4-field-label" htmlFor="prog-modal-name">
              프로그램 이름
            </label>
            <input
              id="prog-modal-name"
              className="v4-input"
              placeholder="예: 2026 하반기 신입 공채 온보딩"
              value={progNameInput}
              onChange={(e) => setProgNameInput(e.target.value)}
            />
            <label className="v4-field-label" htmlFor="prog-modal-desc">
              프로그램 설명
            </label>
            <textarea
              id="prog-modal-desc"
              className="v4-textarea"
              placeholder="대상 직군, 운영 기간, 온라인·오프라인 구성 요약을 입력하세요."
              value={progDescInput}
              onChange={(e) => setProgDescInput(e.target.value)}
            />
            <div className="v4-modal-foot">
              <button
                type="button"
                className="v4-btn"
                onClick={() => setProgramModal(null)}
              >
                취소
              </button>
              <button
                type="button"
                className="v4-btn v4-btn-primary"
                onClick={() => void handleSubmitProgramModal()}
              >
                {programModal === "create" ? "프로그램 생성" : "변경 저장"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Stage Modal */}
      {stageModal && (
        <div
          className="v4-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={
            stageModal.mode === "add" ? "교육 단계 추가" : "교육 단계 편집"
          }
          onClick={() => setStageModal(null)}
        >
          <div className="v4-modal" onClick={(e) => e.stopPropagation()}>
            <div className="v4-modal-head">
              <h2>
                {stageModal.mode === "add"
                  ? "교육 단계 추가"
                  : "교육 단계 편집"}
              </h2>
              <button
                type="button"
                className="v4-btn v4-btn-compact v4-btn-quiet"
                onClick={() => setStageModal(null)}
                aria-label="닫기"
              >
                ×
              </button>
            </div>
            <label className="v4-field-label" htmlFor="stg-name">
              단계 이름
            </label>
            <input
              id="stg-name"
              className="v4-input"
              placeholder="예: 팀 업무 익히기"
              value={stageTitleInput}
              onChange={(e) => setStageTitleInput(e.target.value)}
            />
            <div className="v4-form-row-2">
              <div>
                <label className="v4-field-label" htmlFor="stg-day">
                  입사일 기준 시작일 (0 = 입사 1일차)
                </label>
                <input
                  id="stg-day"
                  type="number"
                  className="v4-input"
                  value={stageDayInput}
                  onChange={(e) =>
                    setStageDayInput(Number(e.target.value) || 0)
                  }
                />
              </div>
              <div>
                <label className="v4-field-label" htmlFor="stg-dur">
                  기간 (일)
                </label>
                <input
                  id="stg-dur"
                  type="number"
                  min={1}
                  className="v4-input"
                  value={stageDurInput}
                  onChange={(e) =>
                    setStageDurInput(Math.max(1, Number(e.target.value) || 1))
                  }
                />
              </div>
            </div>
            <div className="v4-modal-foot">
              <button
                type="button"
                className="v4-btn"
                onClick={() => setStageModal(null)}
              >
                취소
              </button>
              <button
                type="button"
                className="v4-btn v4-btn-primary"
                onClick={() => void handleSubmitStageModal()}
              >
                적용
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Read-Only Employee Journey Map Preview Modal (Zero state mutation!) */}
      {previewOpen && (
        <div
          className="v4-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="입사자 온보딩 여정 미리보기"
          onClick={() => setPreviewOpen(false)}
        >
          <div
            className="v4-modal v4-modal-wide"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="v4-modal-head">
              <div>
                <h2>입사자 화면 미리보기</h2>
                <p className="v4-pagehead-sub">
                  ‘{activeProgram.name}’ 초안이 입사자 항로에 어떻게 보이는지 확인하세요. 실제 업무앱 배정 현황은 공통 OJT에서 확인할 수 있어요.
                </p>
              </div>
              <button
                type="button"
                className="v4-btn v4-btn-compact v4-btn-quiet"
                onClick={() => setPreviewOpen(false)}
                aria-label="미리보기 닫기"
              >
                ×
              </button>
            </div>

            <OjtFlightMap
              catalog={state.ojtCatalog}
              assignments={previewAssignments}
              milestones={previewMilestones}
              finish={previewFinish}
              selected={previewStop}
              flightTarget={null}
              onSelect={setPreviewStop}
              showMap
              preview
            />
            {previewStopActivities.map(({ stage, act }) => {
              const meta = resolveActivityMeta(act);
              return (
                <details className="v4-hint-box" key={act.id}>
                  <summary>{act.title} · {act.required ? "필수" : "선택"}</summary>
                  <p>{stage.title} · {deliveryModeLabel(meta.deliveryMode)} · {meta.locationLabel}</p>
                  <p>입사 {meta.dayOffset + 1}일차 {meta.startTime} · {meta.durationMinutes}분 · {meta.ownerName}</p>
                  <p>완료 기준 · {completionPolicyLabel(meta.completionPolicy)}</p>
                </details>
              );
            })}
            {previewStop === "documents" && <Link to="/admin/documents">입사 서류 관리</Link>}
            {OJT_STOPS.some(({ id }) => id === previewStop) && (
              <Link to="/admin/ojt">공통 OJT 배정 현황</Link>
            )}

            <div className="v4-modal-foot">
              <button
                type="button"
                className="v4-btn v4-btn-primary"
                onClick={() => setPreviewOpen(false)}
              >
                편집기로 돌아가기
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pre-Publish Validation Modal */}
      {publishModalOpen && (
        <div
          className="v4-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="프로그램 게시 전 검토"
          onClick={() => setPublishModalOpen(false)}
        >
          <div className="v4-modal" onClick={(e) => e.stopPropagation()}>
            <div className="v4-modal-head">
              <h2>게시 전 검토</h2>
              <button
                type="button"
                className="v4-btn v4-btn-compact v4-btn-quiet"
                onClick={() => setPublishModalOpen(false)}
                aria-label="닫기"
              >
                ×
              </button>
            </div>

            {publishErrors.length > 0 ? (
              <div>
                <p
                  style={{
                    marginBottom: 10,
                    color: "#b42318",
                    fontWeight: 650,
                  }}
                >
                  아래 항목을 먼저 보완해야 새 버전을 게시할 수 있습니다.
                </p>
                {publishErrors.map((err, idx) => (
                  <div key={idx} className="v4-hint-box v4-hint-warn">
                    {err}
                  </div>
                ))}
              </div>
            ) : (
              <div>
                <label className="v4-field-label" htmlFor="pub-title-input">
                  게시 버전 이름
                </label>
                <input
                  id="pub-title-input"
                  className="v4-input"
                  value={publishTitleInput}
                  onChange={(e) => setPublishTitleInput(e.target.value)}
                />
                <h3>변경한 내용</h3>
                <AdminChangeList rows={publishChanges} empty="활동과 교육 순서에서 바뀐 항목이 없어요." />
                <section className="v4-hint-box admin-readable-form" aria-label="게시 영향">
                  <strong>게시 후 새 버전을 배정할 수 있는 기수</strong>
                  {state.cohorts.filter((item) => item.programId === activeProgram.id && item.status === "active").length ?
                    <ul className="admin-review-list">{state.cohorts.filter((item) => item.programId === activeProgram.id && item.status === "active")
                      .map((item) => <li key={item.id}>{item.name} · 입사일 {item.startDate}</li>)}</ul> : <p>진행 중인 연결 기수가 없어요.</p>}
                  <p>게시 후 입사자·기수에서 새 버전을 선택할 수 있어요.</p>
                  <p><strong>기존 배정 유지 · {assignedHireCount}명</strong> · 기존 버전과 이수 기록은 그대로 유지돼요.</p>
                </section>
              </div>
            )}

            <div className="v4-modal-foot">
              <button
                type="button"
                className="v4-btn"
                onClick={() => setPublishModalOpen(false)}
              >
                닫기
              </button>
              {publishErrors.length === 0 && (
                <button
                  type="button"
                  className="v4-btn v4-btn-primary"
                  onClick={async () => {
                    const res = await publishActiveProgram(publishTitleInput);
                    if (res.ok) setPublishModalOpen(false);
                  }}
                >
                  프로그램 새 버전 게시
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Published Version History Modal */}
      {historyOpen && (
        <div
          className="v4-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="게시 버전 이력"
          onClick={() => setHistoryOpen(false)}
        >
          <div className="v4-modal" onClick={(e) => e.stopPropagation()}>
            <div className="v4-modal-head">
              <h2>게시 버전 이력</h2>
              <button
                type="button"
                className="v4-btn v4-btn-compact v4-btn-quiet"
                onClick={() => setHistoryOpen(false)}
                aria-label="닫기"
              >
                ×
              </button>
            </div>

            {state.publishedJourneys.map((ver) => {
              const assignedCount = state.hires.filter(
                (h) => h.assignedJourneyVersion === ver.version,
              ).length;
              return (
                <div key={ver.version} className="v4-list-row">
                  <div>
                    <strong>
                      v{ver.version} · {ver.title}
                    </strong>
                    <div style={{ fontSize: 12, color: "#586c7d" }}>
                      게시일 {ver.publishedAt ?? "-"} · 필수{" "}
                      {ver.activities.filter((a) => a.required).length}개 / 전체{" "}
                      {ver.activities.length}개
                    </div>
                  </div>
                  <span className="v4-badge v4-badge-blue">
                    배정 {assignedCount}명
                  </span>
                </div>
              );
            })}

            <div className="v4-modal-foot">
              <Link
                to="/admin/hires"
                className="v4-btn v4-btn-primary"
                onClick={() => setHistoryOpen(false)}
              >
                입사자 및 기수 배정으로 이동 →
              </Link>
              <button
                type="button"
                className="v4-btn"
                onClick={() => setHistoryOpen(false)}
              >
                닫기
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
