import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import type {
  AuditoriumCourseConfig,
  AuditoriumSessionItem,
  SpaceSpotId,
} from "../demo/contracts";
import { AUDITORIUM_SEAT_CAPACITY } from "../demo/helpers";
import { AIRPORT_POINTS } from "../demo/airportMap";
import { SPACE_ROOMS } from "../demo/spaceMap";
import { useDemo } from "../demo/store";

const FORMAT_LABELS: Record<AuditoriumSessionItem["format"], string> = {
  video: "영상",
  slides: "슬라이드",
  mission: "실무 판단 미션",
  summary: "수료 요약",
};

const SPACES = [
  { id: "office", label: "본사" },
  { id: "airport", label: "인천공항" },
  { id: "auditorium", label: "대강의장" },
] as const;
type SpaceMode = (typeof SPACES)[number]["id"];

export function AdminSpacesView() {
  const {
    state,
    updateVirtualRoomDraft,
    updateAuditoriumCourseDraft,
    createAuditoriumCourseDraft,
    publishVirtualSpaces,
  } = useDemo();
  const [searchParams, setSearchParams] = useSearchParams();

  const tab = searchParams.get("tab");
  const spaceMode = SPACES.find((space) => space.id === tab)?.id ?? "office";
  const [audVisualMode, setAudVisualMode] = useState<"seated" | "iso">(
    "seated",
  );
  const roomParam = searchParams.get("room");
  const selectedRoomId: SpaceSpotId = SPACE_ROOMS.find((room) => room.id === roomParam)?.id ?? "ops-board";
  const [roomPanel, setRoomPanel] = useState<"settings" | "activity" | "preview">("settings");
  const [spaceMessage, setSpaceMessage] = useState("");

  const courses = useMemo(
    () => Object.values(state.virtualSpaces.draftCourses),
    [state.virtualSpaces.draftCourses],
  );
  const publishedContents = useMemo(
    () => state.contents.filter((c) => c.status === "published"),
    [state.contents],
  );

  const requestedCourseId = searchParams.get("course");
  const [selectedCourseId, setSelectedCourseId] = useState<string>(
    requestedCourseId && state.virtualSpaces.draftCourses[requestedCourseId]
      ? requestedCourseId
      : (courses[0]?.id ?? "course-welcome"),
  );
  const [selectedSessionIdx, setSelectedSessionIdx] = useState<number>(0);

  // Local editable room form synced to selectedRoomId
  const currentRoomDraft = state.virtualSpaces.draftRooms[selectedRoomId];
  const [roomLabel, setRoomLabel] = useState(currentRoomDraft?.label ?? "");
  const [roomShortTag, setRoomShortTag] = useState(
    currentRoomDraft?.shortTag ?? "",
  );
  const [roomDetail, setRoomDetail] = useState(currentRoomDraft?.detail ?? "");
  const [roomGuideMsg, setRoomGuideMsg] = useState(
    currentRoomDraft?.guideMessage ?? "",
  );
  const [roomVisible, setRoomVisible] = useState<boolean>(
    currentRoomDraft?.visible ?? true,
  );

  // Local editable auditorium course form synced to selectedCourseId
  const currentCourse =
    state.virtualSpaces.draftCourses[selectedCourseId] ?? courses[0]!;
  const [courseDraft, setCourseDraft] = useState<AuditoriumCourseConfig>(
    () => ({
      ...currentCourse,
      sessions: currentCourse.sessions.map((s) => ({
        ...s,
        bullets: [...s.bullets],
      })),
    }),
  );

  // Create new auditorium course modal
  const [newCourseOpen, setNewCourseOpen] = useState(false);
  const [newCourseTitle, setNewCourseTitle] = useState("");
  const [newCourseContentId, setNewCourseContentId] = useState(
    publishedContents[0]?.id ?? "cnt-welcome",
  );

  useEffect(() => {
    const cid = searchParams.get("course");
    if (cid && state.virtualSpaces.draftCourses[cid]) {
      setSelectedCourseId(cid);
    }
  }, [searchParams, state.virtualSpaces.draftCourses]);

  useEffect(() => {
    const room = state.virtualSpaces.draftRooms[selectedRoomId];
    if (!room) return;
    setRoomLabel(room.label);
    setRoomShortTag(room.shortTag);
    setRoomDetail(room.detail);
    setRoomGuideMsg(room.guideMessage);
    setRoomVisible(room.visible);
  }, [selectedRoomId, state.virtualSpaces.draftRooms]);

  useEffect(() => {
    const c = state.virtualSpaces.draftCourses[selectedCourseId] ?? courses[0];
    if (!c) return;
    setCourseDraft({
      ...c,
      sessions: c.sessions.map((s) => ({ ...s, bullets: [...s.bullets] })),
    });
    setSelectedSessionIdx((prev) =>
      Math.max(0, Math.min(prev, Math.max(0, c.sessions.length - 1))),
    );
  }, [selectedCourseId, state.virtualSpaces.draftCourses, courses]);

  const activeSession =
    courseDraft.sessions[selectedSessionIdx] ?? courseDraft.sessions[0]!;
  const currentMapRoom = SPACE_ROOMS.find((room) => room.id === selectedRoomId);
  const linkedActivities = state.programs.flatMap((program) => program.draftActivities
    .filter((activity) => activity.zoneId === selectedRoomId)
    .map((activity) => ({ key: program.id + ":" + activity.id, label: activity.title, program: program.name, required: activity.required })));
  const roomDirty = Boolean(currentRoomDraft && (roomLabel !== currentRoomDraft.label ||
    roomShortTag !== currentRoomDraft.shortTag || roomDetail !== currentRoomDraft.detail ||
    roomGuideMsg !== currentRoomDraft.guideMessage || roomVisible !== currentRoomDraft.visible));
  const courseDirty = JSON.stringify(courseDraft) !== JSON.stringify(currentCourse);

  function canSwitch() {
    if (spaceMode === "office" ? roomDirty : spaceMode === "auditorium" && courseDirty) {
      setSpaceMessage("공간을 바꾸기 전에 현재 초안을 저장하거나 편집을 취소해 주세요.");
      return false;
    }
    setSpaceMessage("");
    return true;
  }

  function openRoom(roomId: string) {
    const room = SPACE_ROOMS.find((item) => item.id === roomId);
    if (!room) return;
    if (room.id === selectedRoomId && spaceMode === "office") { setRoomPanel("settings"); return; }
    if (!canSwitch()) return;
    setRoomPanel("settings");
    setSearchParams({ tab: "office", room: room.id });
  }

  function switchSpaceMode(mode: SpaceMode) {
    if (mode === spaceMode || !canSwitch()) return;
    setSearchParams(
      mode === "auditorium"
        ? { tab: "auditorium", course: selectedCourseId }
        : { tab: mode },
    );
  }

  function discardEdits() {
    if (spaceMode === "office" && currentRoomDraft) {
      setRoomLabel(currentRoomDraft.label);
      setRoomShortTag(currentRoomDraft.shortTag);
      setRoomDetail(currentRoomDraft.detail);
      setRoomGuideMsg(currentRoomDraft.guideMessage);
      setRoomVisible(currentRoomDraft.visible);
    } else {
      setCourseDraft(structuredClone(currentCourse));
      setSelectedSessionIdx(0);
    }
    setSpaceMessage("저장된 초안으로 돌아왔어요.");
  }

  async function handleSaveRoom() {
    return updateVirtualRoomDraft(selectedRoomId, {
      label: roomLabel,
      shortTag: roomShortTag,
      detail: roomDetail,
      guideMessage: roomGuideMsg,
      visible: roomVisible,
    });
  }

  function updateSessionField<K extends keyof AuditoriumSessionItem>(
    idx: number,
    key: K,
    value: AuditoriumSessionItem[K],
  ) {
    setCourseDraft((prev) => ({
      ...prev,
      sessions: prev.sessions.map((s, i) =>
        i === idx ? { ...s, [key]: value } : s,
      ),
    }));
  }

  function addNewSession() {
    const nextIdx = courseDraft.sessions.length;
    const newSession: AuditoriumSessionItem = {
      id: `aud-s-${Date.now().toString(36)}`,
      code: `SESSION ${String(nextIdx + 1).padStart(2, "0")}`,
      title: "신규 교육 세션",
      subtitle: `${courseDraft.title} · 추가 안내`,
      format: "slides",
      headline: "새 교육 세션 핵심 제목",
      leadCopy: "입사자에게 안내할 핵심 메시지를 입력하세요.",
      bullets: ["핵심 포인트 1을 입력하세요.", "핵심 포인트 2를 입력하세요."],
      linkedContentId: courseDraft.linkedContentId,
      required: true,
      guideMessage: "이 세션의 핵심 내용을 대형 스크린에서 확인해 보세요.",
    };
    const nextSessions = [...courseDraft.sessions];
    // Insert right before trailing summary session if present
    const lastIsSummary =
      nextSessions.length > 0 &&
      nextSessions[nextSessions.length - 1]!.format === "summary";
    const insertIdx = lastIsSummary
      ? nextSessions.length - 1
      : nextSessions.length;
    nextSessions.splice(insertIdx, 0, newSession);
    const renumbered = nextSessions.map((s, i) => ({
      ...s,
      code: `SESSION ${String(i + 1).padStart(2, "0")}`,
    }));
    setCourseDraft((prev) => ({ ...prev, sessions: renumbered }));
    setSelectedSessionIdx(insertIdx);
  }

  function deleteSession(idx: number) {
    if (courseDraft.sessions.length <= 1) return;
    const next = courseDraft.sessions
      .filter((_, i) => i !== idx)
      .map((s, i) => ({
        ...s,
        code: `SESSION ${String(i + 1).padStart(2, "0")}`,
      }));
    setCourseDraft((prev) => ({ ...prev, sessions: next }));
    setSelectedSessionIdx(Math.max(0, Math.min(idx, next.length - 1)));
  }

  function moveSession(idx: number, direction: "up" | "down") {
    const target = direction === "up" ? idx - 1 : idx + 1;
    if (target < 0 || target >= courseDraft.sessions.length) return;
    const next = [...courseDraft.sessions];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved!);
    const renumbered = next.map((s, i) => ({
      ...s,
      code: `SESSION ${String(i + 1).padStart(2, "0")}`,
    }));
    setCourseDraft((prev) => ({ ...prev, sessions: renumbered }));
    setSelectedSessionIdx(target);
  }

  async function handleSaveAuditoriumCourse() {
    return updateAuditoriumCourseDraft(courseDraft);
  }

  const requiredRooms = state.programs.flatMap((program) => program.draftActivities.filter((activity) =>
    activity.required && state.virtualSpaces.draftRooms[activity.zoneId]?.visible === false)
    .map((activity) => ({ key: program.id + activity.id, title: activity.title, room: activity.zoneId })));
  const capacityCohorts = state.cohorts.filter((group) => group.status === "active" &&
    group.hireIds.length > AUDITORIUM_SEAT_CAPACITY);
  const emptyRooms = Object.values(state.virtualSpaces.draftRooms).filter((room) =>
    room.visible && !room.linkedContentId && !room.linkedOjtCode && !state.programs.some((program) =>
      program.draftActivities.some((activity) => activity.zoneId === room.roomId)));
  const checkCount = requiredRooms.length + capacityCohorts.length + emptyRooms.length;

  return (
    <div className="admin-secondary-flat admin-space-workspace" data-space-mode={spaceMode}>
      {/* Header matching Codex space.png */}
      <div className="v4-pagehead">
        <div>
          <div className="v4-pagehead-title">
            <h1>가상 공간 관리</h1>
            <span
              className={`v4-badge ${state.virtualSpaces.dirty ? "v4-badge-amber" : "v4-badge-green"}`}
            >
              {(spaceMode === "office" && roomDirty) || (spaceMode === "auditorium" && courseDirty) ? "저장 전 편집 중" : state.virtualSpaces.dirty
                ? "미게시 변경 있음"
                : "게시 최신 상태"}
            </span>
          </div>
          <p className="v4-pagehead-sub">
            입사자가 보는 본사와 인천공항을 확인하고 대강의장 세션을 관리하세요.
          </p>
        </div>

        <div className="v4-actions-bar">
          <Link to="/admin/journey" className="v4-btn">
            온보딩 프로그램 열기
          </Link>
          {spaceMode !== "airport" && (
            <button
              type="button"
              className="v4-btn v4-btn-primary"
              onClick={async () => {
                const saved = await (spaceMode === "office" ? handleSaveRoom() : handleSaveAuditoriumCourse());
                  if (!saved.ok) { setSpaceMessage(saved.message); return; }
                  const result = await publishVirtualSpaces();
                  setSpaceMessage(result.message);
              }}
            >
              가상 공간 설정 게시
            </button>
          )}
        </div>
      </div>

      <div className="admin-space-toolbar">
      <div className="v4-seg" role="group" aria-label="가상 공간 전환">
        {SPACES.map((space) => <button key={space.id} type="button" aria-pressed={spaceMode === space.id}
          className={`v4-seg-btn ${spaceMode === space.id ? "v4-seg-btn-active" : ""}`}
          onClick={() => switchSpaceMode(space.id)}>{space.label}</button>)}
      </div>
      <details className="admin-record-details admin-space-checks">
        <summary>운영 전 공간 점검 · {checkCount}건</summary>
        {checkCount ? <ul>
          {requiredRooms.map((item) => <li key={item.key}><span>숨긴 공간에 필수 활동 연결 · {item.title}</span>
            <button type="button" className="admin-text-action" onClick={() => { openRoom(item.room); }}>공간 공개 설정 ›</button></li>)}
          {emptyRooms.map((room) => <li key={room.roomId}><span>연결 교육 없음 · {room.label}</span>
            <button type="button" className="admin-text-action" onClick={() => { openRoom(room.roomId); }}>공간 설정 열기 ›</button></li>)}
          {capacityCohorts.map((group) => <li key={group.id}><span>기수 인원이 대강의장 한 회차 정원 초과 · {group.name} {group.hireIds.length}명</span>
            <Link to={"/admin/hires?" + new URLSearchParams({ cohort: group.id })}>기수 확인 ›</Link></li>)}
        </ul> : <p>확인할 공간 설정이 없어요.</p>}
      </details>
      </div>
      {spaceMessage && <p className="admin-feedback" role="status">{spaceMessage}</p>}

      {spaceMode === "airport" ? (
        <section className="v4-panel" aria-label="인천공항 공간 미리보기">
          <header className="v4-panelhead">
            <div>
              <h2>인천공항 C 카운터</h2>
              <p className="v4-pagehead-sub">입사자 화면 미리보기</p>
            </div>
          </header>
          <div className="v4-office-stage">
            <img src="/media/air-spaces/airport.png" alt="입사자 인천공항 C 카운터 화면" className="v4-office-img" />
          </div>
          <div className="v4-pad">
            <h3>공항에서 확인할 수 있는 장소</h3>
            <ul>{AIRPORT_POINTS.filter(({ id }) => id === "counter" || id === "mentor" || id === "learning").map(({ id, label }) => <li key={id}>{label}</li>)}</ul>
            <Link className="admin-text-action" to="/admin/journey">연결된 교육 편집은 온보딩 프로그램에서 ›</Link>
          </div>
        </section>
      ) : spaceMode === "office" ? (
        /* VIRTUAL OFFICE MANAGEMENT (Real EMP-006 Semi-Photorealistic Isometric Floorplan!) */
        <div className="v4-space-grid">
          <section className="v4-panel" aria-label="가상 오피스 공간 선택">
            <header className="v4-panelhead">
              <div>
                <h2>{state.companyName} 가상 오피스</h2>
              </div>
            </header>

            <div className="v4-office-stage">
              <img
                src="/media/air-spaces/hq.png"
                alt="에어프레미아 반실사 가상 오피스 전체 도면"
                className="v4-office-img"
                draggable={false}
              />
              {SPACE_ROOMS.map((room) => {
                const draft = state.virtualSpaces.draftRooms[room.id];
                const isSel = selectedRoomId === room.id;
                const isHidden = draft ? !draft.visible : false;
                return (
                  <button
                    key={room.id}
                    type="button"
                    className={`v4-admin-room-pin ${isSel ? "v4-admin-room-pin-active" : ""} ${isHidden ? "v4-admin-room-pin-hidden" : ""}`}
                    style={{ left: `${room.pinX}%`, top: `${room.pinY}%` }}
                    onClick={() => openRoom(room.id)}
                    aria-pressed={isSel}
                  >
                    <span>{draft?.shortTag ?? room.shortTag}</span>
                    {isHidden && <span style={{ fontSize: 10 }}>(비공개)</span>}
                  </button>
                );
              })}
            </div>

            <label className="field admin-space-select">공간 선택
              <select value={selectedRoomId} onChange={(event) => {
                const room = SPACE_ROOMS.find((item) => item.id === event.target.value);
                if (room) openRoom(room.id);
              }}>{SPACE_ROOMS.map((room) => <option key={room.id} value={room.id}>
                {state.virtualSpaces.draftRooms[room.id]?.label ?? room.label}
              </option>)}</select>
            </label>
          </section>

          <aside className="v4-panel" aria-label="공간 상세 설정">
            <header className="v4-panelhead">
              <div>
                <h2>{roomLabel || currentRoomDraft?.label}</h2>
              </div>
              <span className="v4-badge">{roomVisible ? "입사자에게 공개" : "비공개"}</span>
            </header>
            <div className="admin-space-detail-tabs" role="group" aria-label="선택한 공간 편집">
              <button type="button" aria-pressed={roomPanel === "settings"} onClick={() => setRoomPanel("settings")}>설정</button>
              <button type="button" aria-pressed={roomPanel === "activity"} onClick={() => setRoomPanel("activity")}>연결 교육 {linkedActivities.length}건</button>
              <button type="button" aria-pressed={roomPanel === "preview"} onClick={() => setRoomPanel("preview")}>입사자 미리보기</button>
            </div>
            {roomPanel === "activity" && <div className="v4-pad">
              {linkedActivities.length ? <ul className="admin-space-connections">{linkedActivities.map((item) => <li key={item.key}>
                <strong>{item.label}</strong><span>{item.program} · {item.required ? "필수" : "선택"}</span>
              </li>)}</ul> : <p>연결된 교육이 없어요.</p>}
              <Link className="admin-text-action" to="/admin/journey">온보딩 프로그램에서 교육 연결 ›</Link>
            </div>}
            {roomPanel === "preview" && <div className="v4-pad admin-space-employee-preview">
              <small>{roomVisible ? "공개 예정 · 현재 편집 내용" : "비공개 예정 · 현재 편집 내용"}</small>
              <h3>{roomLabel || currentMapRoom?.label}</h3>
              <p>{roomDetail || "등록된 공간 설명이 없어요."}</p>
              {roomGuideMsg && <p><strong>입사자 안내</strong> · {roomGuideMsg}</p>}
              <span>지도 표시 · {roomShortTag || currentMapRoom?.shortTag}</span>
            </div>}
            <div className="v4-pad" hidden={roomPanel !== "settings"}>
              <label className="v4-field-label" htmlFor="room-name">
                공간 이름
              </label>
              <input
                id="room-name"
                className="v4-input"
                value={roomLabel}
                onChange={(e) => setRoomLabel(e.target.value)}
              />

              <label className="v4-field-label" htmlFor="room-short">
                지도 핀 표시명
              </label>
              <input
                id="room-short"
                className="v4-input"
                value={roomShortTag}
                onChange={(e) => setRoomShortTag(e.target.value)}
              />

              <label className="v4-field-label" htmlFor="room-desc">
                공간 설명
              </label>
              <textarea
                id="room-desc"
                className="v4-textarea"
                value={roomDetail}
                onChange={(e) => setRoomDetail(e.target.value)}
              />

              <label className="v4-field-label" htmlFor="room-guide">
                PreOn Guide 안내 메시지
              </label>
              <textarea
                id="room-guide"
                className="v4-textarea"
                value={roomGuideMsg}
                onChange={(e) => setRoomGuideMsg(e.target.value)}
              />

              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  marginTop: 12,
                  fontSize: 13.5,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                <input
                  type="checkbox"
                  checked={roomVisible}
                  onChange={(e) => setRoomVisible(e.target.checked)}
                />
                입사자 가상 오피스에 이 공간 공개
              </label>

              <div className="admin-flow-actions admin-space-edit-actions">
                {roomDirty && <button type="button" className="v4-btn" onClick={discardEdits}>편집 취소</button>}
                <button
                  type="button"
                  className="v4-btn v4-btn-primary"
                  disabled={!roomDirty}
                  onClick={() => void handleSaveRoom().then((result) => setSpaceMessage(result.message))}
                >
                  공간 설정 초안 저장
                </button>
              </div>

            </div>
          </aside>
        </div>
      ) : (
        /* VIRTUAL AUDITORIUM SESSION EDITOR (Real EMP-008 Seated Bezel + Live LED Screen Preview!) */
        <div className="v4-space-grid">
          <section
            className="v4-panel"
            aria-label="가상 대강의장 스크린 미리보기 및 세션 목록"
          >
            <header className="v4-panelhead">
              <div>
                <h2>가상 대강의장 ({AUDITORIUM_SEAT_CAPACITY}석)</h2>
              </div>
            </header>

            {/* Course Switcher Bar */}
            <div
              style={{
                padding: "12px 18px",
                borderBottom: "1px solid #e6ebf0",
                display: "flex",
                alignItems: "center",
                gap: 8,
                flexWrap: "wrap",
                background: "#fafcff",
              }}
            >
              <span className="v4-eyebrow" style={{ marginBottom: 0 }}>
                과정
              </span>
              <select
                aria-label="편집할 대강의장 과정 선택"
                className="v4-select"
                style={{ maxWidth: 320, fontWeight: 650 }}
                value={selectedCourseId}
                onChange={(e) => {
                  if (!canSwitch()) return;
                  setSearchParams({ tab: "auditorium", course: e.target.value });
                  setSelectedSessionIdx(0);
                }}
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title} ({c.sessions.length}세션)
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="v4-btn v4-btn-compact"
                onClick={() => {
                  if (!canSwitch()) return;
                  setNewCourseTitle("");
                  setNewCourseOpen(true);
                }}
              >
                + 새 대강의장 과정
              </button>
              <div className="v4-seg" style={{ marginLeft: "auto" }}>
                <button
                  type="button"
                  className={`v4-seg-btn ${audVisualMode === "seated" ? "v4-seg-btn-active" : ""}`}
                  onClick={() => setAudVisualMode("seated")}
                >
                  LED 스크린 미리보기
                </button>
                <button
                  type="button"
                  className={`v4-seg-btn ${audVisualMode === "iso" ? "v4-seg-btn-active" : ""}`}
                  onClick={() => setAudVisualMode("iso")}
                >
                  96석 배치 보기
                </button>
              </div>
            </div>

            {/* Live LED Screen Preview inside EMP-008 Seated Auditorium Graphics */}
            {audVisualMode === "seated" ? (
              <div className="v4-aud-preview-stage v4-air-aud-preview">
                <img
                  src="/media/air-spaces/auditorium.png"
                  alt="가상 교육장 착석 시점 LED 스크린 미리보기"
                  className="v4-aud-preview-bg"
                  draggable={false}
                />
                <div
                  className="v4-aud-preview-led"
                  aria-label="대형 LED 스크린 실시간 미리보기"
                >
                  <div className="v4-aud-led-top">
                    <span>
                      {state.companyName} · {activeSession.code} ·{" "}
                      {FORMAT_LABELS[activeSession.format]}
                    </span>
                    <span>
                      {selectedSessionIdx + 1} / {courseDraft.sessions.length}
                    </span>
                  </div>
                  <div className="v4-aud-led-body">
                    <h3>{activeSession.headline}</h3>
                    <p>{activeSession.leadCopy}</p>
                    <ul className="v4-aud-led-bullets">
                      {activeSession.bullets.slice(0, 3).map((b, idx) => (
                        <li key={idx}>{b}</li>
                      ))}
                    </ul>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      fontSize: 10.5,
                      color: "#9bc1f5",
                    }}
                  >
                    <span>진행: {courseDraft.ownerName}</span>
                    <span>
                      {activeSession.required
                        ? "필수 이수 세션"
                        : "선택 참고 세션"}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="v4-office-stage">
                <img
                  src="/media/hanbit-auditorium-iso.jpg"
                  alt="가상 교육장 96석 아이소메트릭 전경"
                  className="v4-office-img"
                  draggable={false}
                />
                <div
                  style={{
                    position: "absolute",
                    bottom: 12,
                    left: 12,
                    background: "rgba(18, 38, 59, 0.88)",
                    color: "#fff",
                    padding: "6px 12px",
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                >
                  A~F열 × 16석 = 총 {AUDITORIUM_SEAT_CAPACITY}석 · 동일 동시
                  회차 중복 좌석 배정 방지 적용
                </div>
              </div>
            )}

            {/* Session Order List */}
            <div className="v4-pad">
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  marginBottom: 10,
                }}
              >
                <div>
                  <h3 style={{ margin: 0, fontSize: 15 }}>
                    스크린 재생 세션 목록 ({courseDraft.sessions.length}개)
                  </h3>
                  <small style={{ fontSize: 12, color: "#586c7d" }}>
                    세션을 클릭해 우측에서 편집하고 순서를 조정하세요.
                  </small>
                </div>
                <button
                  type="button"
                  className="v4-btn v4-btn-compact"
                  onClick={addNewSession}
                >
                  + 세션 추가
                </button>
              </div>

              {courseDraft.sessions.map((sess, idx) => {
                const isSel = idx === selectedSessionIdx;
                return (
                  <div
                    key={sess.id}
                    className={`v4-session-row ${isSel ? "v4-session-row-active" : ""}`}
                    onClick={() => setSelectedSessionIdx(idx)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedSessionIdx(idx);
                      }
                    }}
                  >
                    <span className="v4-step-tag">{sess.code}</span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <strong style={{ fontSize: 13.5, display: "block" }}>
                        {sess.title}
                      </strong>
                      <small style={{ fontSize: 11.5, color: "#586c7d" }}>
                        {sess.headline}
                      </small>
                    </div>
                    <span
                      className={`v4-badge ${
                        sess.format === "mission"
                          ? "v4-badge-purple"
                          : sess.format === "video"
                            ? "v4-badge-blue"
                            : sess.format === "summary"
                              ? "v4-badge-green"
                              : ""
                      }`}
                    >
                      {FORMAT_LABELS[sess.format]}
                    </span>
                    <span className="v4-badge">
                      {sess.required ? "필수" : "선택"}
                    </span>
                    <button
                      type="button"
                      className="v4-btn v4-btn-compact v4-btn-quiet"
                      disabled={idx === 0}
                      onClick={(e) => {
                        e.stopPropagation();
                        moveSession(idx, "up");
                      }}
                      aria-label={`${sess.title} 위로 이동`}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className="v4-btn v4-btn-compact v4-btn-quiet"
                      disabled={idx === courseDraft.sessions.length - 1}
                      onClick={(e) => {
                        e.stopPropagation();
                        moveSession(idx, "down");
                      }}
                      aria-label={`${sess.title} 아래로 이동`}
                    >
                      ↓
                    </button>
                    {courseDraft.sessions.length > 1 && (
                      <button
                        type="button"
                        className="v4-btn v4-btn-compact v4-btn-quiet"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteSession(idx);
                        }}
                        aria-label={`${sess.title} 삭제`}
                      >
                        삭제
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Right Pane: Auditorium Course & Selected Session Inspector */}
          <aside className="v4-panel" aria-label="대강의장 세션 상세 편집">
            <header className="v4-panelhead">
              <div>
                <h2>{activeSession.code} 상세 편집</h2>
              </div>
              <span className="v4-badge v4-badge-blue">
                {FORMAT_LABELS[activeSession.format]}
              </span>
            </header>

            <div className="v4-pad">
              {/* Course-level metadata */}
              <div
                style={{
                  paddingBottom: 14,
                  marginBottom: 14,
                  borderBottom: "1px solid #e6ebf0",
                }}
              >
                <div className="v4-eyebrow">과정 기본 정보</div>
                <label className="v4-field-label" htmlFor="aud-course-title">
                  교육 프로그램 제목
                </label>
                <input
                  id="aud-course-title"
                  className="v4-input"
                  value={courseDraft.title}
                  onChange={(e) =>
                    setCourseDraft((prev) => ({
                      ...prev,
                      title: e.target.value,
                    }))
                  }
                />

                <div className="v4-form-row-2">
                  <div>
                    <label
                      className="v4-field-label"
                      htmlFor="aud-course-owner"
                    >
                      교육 담당자
                    </label>
                    <input
                      id="aud-course-owner"
                      className="v4-input"
                      value={courseDraft.ownerName}
                      onChange={(e) =>
                        setCourseDraft((prev) => ({
                          ...prev,
                          ownerName: e.target.value,
                        }))
                      }
                    />
                  </div>
                  <div>
                    <label className="v4-field-label" htmlFor="aud-course-rule">
                      완료 조건
                    </label>
                    <select
                      id="aud-course-rule"
                      className="v4-select"
                      value={courseDraft.completionRule}
                      onChange={(e) =>
                        setCourseDraft((prev) => ({
                          ...prev,
                          completionRule: e.target
                            .value as AuditoriumCourseConfig["completionRule"],
                        }))
                      }
                    >
                      <option value="all_required_and_practice">
                        필수 세션 전체 + 실무 판단 완료
                      </option>
                      <option value="practice_only">실무 판단 활동 완료</option>
                    </select>
                  </div>
                </div>

                <label className="v4-field-label" htmlFor="aud-course-obj">
                  교육 목표
                </label>
                <textarea
                  id="aud-course-obj"
                  className="v4-textarea"
                  style={{ minHeight: 54 }}
                  value={courseDraft.objective}
                  onChange={(e) =>
                    setCourseDraft((prev) => ({
                      ...prev,
                      objective: e.target.value,
                    }))
                  }
                />
              </div>

              {/* Selected Session fields */}
              <div className="v4-eyebrow">
                선택한 세션 ({activeSession.code})
              </div>

              <div className="v4-form-row-2">
                <div>
                  <label className="v4-field-label" htmlFor="sess-title">
                    세션 제목
                  </label>
                  <input
                    id="sess-title"
                    className="v4-input"
                    value={activeSession.title}
                    onChange={(e) =>
                      updateSessionField(
                        selectedSessionIdx,
                        "title",
                        e.target.value,
                      )
                    }
                  />
                </div>
                <div>
                  <label className="v4-field-label" htmlFor="sess-format">
                    세션 유형
                  </label>
                  <select
                    id="sess-format"
                    className="v4-select"
                    value={activeSession.format}
                    onChange={(e) =>
                      updateSessionField(
                        selectedSessionIdx,
                        "format",
                        e.target.value as AuditoriumSessionItem["format"],
                      )
                    }
                  >
                    <option value="video">영상</option>
                    <option value="slides">슬라이드</option>
                    <option value="mission">실무 판단 미션</option>
                    <option value="summary">수료 요약</option>
                  </select>
                </div>
              </div>

              <label className="v4-field-label" htmlFor="sess-headline">
                대형 LED 스크린 헤드라인
              </label>
              <input
                id="sess-headline"
                className="v4-input"
                value={activeSession.headline}
                onChange={(e) =>
                  updateSessionField(
                    selectedSessionIdx,
                    "headline",
                    e.target.value,
                  )
                }
              />

              <label className="v4-field-label" htmlFor="sess-lead">
                본문 설명
              </label>
              <textarea
                id="sess-lead"
                className="v4-textarea"
                value={activeSession.leadCopy}
                onChange={(e) =>
                  updateSessionField(
                    selectedSessionIdx,
                    "leadCopy",
                    e.target.value,
                  )
                }
              />

              <label className="v4-field-label" htmlFor="sess-bullets">
                핵심 포인트 (줄바꿈으로 항목 구분)
              </label>
              <textarea
                id="sess-bullets"
                className="v4-textarea"
                value={activeSession.bullets.join("\n")}
                onChange={(e) =>
                  updateSessionField(
                    selectedSessionIdx,
                    "bullets",
                    e.target.value.split("\n"),
                  )
                }
              />

              <label className="v4-field-label" htmlFor="sess-content">
                연결할 게시 콘텐츠
              </label>
              <select
                id="sess-content"
                className="v4-select"
                value={
                  activeSession.linkedContentId ?? courseDraft.linkedContentId
                }
                onChange={(e) =>
                  updateSessionField(
                    selectedSessionIdx,
                    "linkedContentId",
                    e.target.value || null,
                  )
                }
              >
                {publishedContents.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title} (v{c.version})
                  </option>
                ))}
              </select>

              <label className="v4-field-label" htmlFor="sess-guide">
                PreOn Guide 세션 안내
              </label>
              <input
                id="sess-guide"
                className="v4-input"
                value={activeSession.guideMessage}
                onChange={(e) =>
                  updateSessionField(
                    selectedSessionIdx,
                    "guideMessage",
                    e.target.value,
                  )
                }
              />

              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  marginTop: 12,
                  fontSize: 13.5,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                <input
                  type="checkbox"
                  checked={activeSession.required}
                  onChange={(e) =>
                    updateSessionField(
                      selectedSessionIdx,
                      "required",
                      e.target.checked,
                    )
                  }
                />
                필수 이수 세션 (건너뛰기 시 수료 불가)
              </label>

              <div className="admin-flow-actions admin-space-edit-actions">
                {courseDirty && <button type="button" className="v4-btn" onClick={discardEdits}>편집 취소</button>}
                <button
                  type="button"
                  className="v4-btn v4-btn-primary"
                  disabled={!courseDirty}
                  onClick={() => void handleSaveAuditoriumCourse().then((result) => setSpaceMessage(result.message))}
                >
                  세션 편집 내용 저장
                </button>
              </div>

              <div className="v4-hint-box">
                대강의장 변경은 새 프로그램 버전을 배정할 때
                해당 버전의 스냅샷으로 고정되어 입사자 가상 교육장 LED 스크린에
                그대로 반영됩니다.
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Create New Auditorium Course Modal */}
      {newCourseOpen && (
        <div
          className="v4-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="새 대강의장 과정 만들기"
          onClick={() => setNewCourseOpen(false)}
        >
          <div className="v4-modal" onClick={(e) => e.stopPropagation()}>
            <div className="v4-modal-head">
              <h2>새 대강의장 과정 추가</h2>
              <button
                type="button"
                className="v4-btn v4-btn-compact v4-btn-quiet"
                onClick={() => setNewCourseOpen(false)}
                aria-label="닫기"
              >
                ×
              </button>
            </div>
            <label className="v4-field-label" htmlFor="new-aud-title">
              과정 제목
            </label>
            <input
              id="new-aud-title"
              className="v4-input"
              placeholder="예: 정보보안 및 윤리 공통교육"
              value={newCourseTitle}
              onChange={(e) => setNewCourseTitle(e.target.value)}
            />
            <label className="v4-field-label" htmlFor="new-aud-content">
              대표 게시 콘텐츠
            </label>
            <select
              id="new-aud-content"
              className="v4-select"
              value={newCourseContentId}
              onChange={(e) => setNewCourseContentId(e.target.value)}
            >
              {publishedContents.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title} (v{c.version})
                </option>
              ))}
            </select>
            <div className="v4-modal-foot">
              <button
                type="button"
                className="v4-btn"
                onClick={() => setNewCourseOpen(false)}
              >
                취소
              </button>
              <button
                type="button"
                className="v4-btn v4-btn-primary"
                onClick={async () => {
                  const res = await createAuditoriumCourseDraft(
                    newCourseTitle,
                    newCourseContentId,
                  );
                  if (res.ok) setNewCourseOpen(false);
                }}
              >
                과정 생성
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
