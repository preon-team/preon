import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AirOnboardingLesson } from "../components/AirOnboardingLesson";
import {
  AuditoriumIsoMap,
  type AuditoriumIsoMapHandle,
} from "../components/AuditoriumIsoMap";
import { AuditoriumSeatedView } from "../components/AuditoriumSeatedView";
import { useGuide } from "../components/GuideContext";
import { SpaceMissionModal } from "../components/SpaceMissionModal";
import { isOjtActivity } from "../ojt/integration";
import {
  buildAuditoriumSessions,
  encodeAuditoriumCheckpoint,
  evaluateAuditoriumCompletionGate,
  findAuditoriumPath,
  getAssignedSeatForHire,
  getAuditoriumSeat,
  getAuditoriumWaypoint,
  parseAuditoriumCheckpoint,
  resolveAuditoriumCheckpointSync,
  type AuditoriumCheckpointState,
  type AuditoriumHotspot,
} from "../demo/auditoriumMap";
import { checkpointKey, resolveHireAuditoriumCourse } from "../demo/helpers";
import { useDemo, type ActionFeedback } from "../demo/store";

export function EmployeeAuditoriumView() {
  const [searchParams] = useSearchParams();
  const lessonParams = new URLSearchParams(searchParams);
  if (lessonParams.get("lesson") === "onboarding") {
    lessonParams.delete("lesson");
    const query = lessonParams.toString();
    return <AirOnboardingLesson auditoriumPath={query ? `?${query}` : "?"} />;
  }
  lessonParams.set("lesson", "onboarding");
  return <AuditoriumRoom lessonPath={`?${lessonParams.toString()}`} />;
}

function AuditoriumRoom({ lessonPath }: { lessonPath: string }) {
  const { state, activeHire, saveLearningCheckpoint, completeActivity } =
    useDemo();
  const { setAuditoriumBridge, triggerCelebration } = useGuide();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const shellRef = useRef<HTMLDivElement | null>(null);
  const isoMapRef = useRef<AuditoriumIsoMapHandle | null>(null);
  const walkTimerRef = useRef<number | null>(null);
  const saveSeqRef = useRef<number>(0);

  // Locate ALL assigned auditorium activities (supports multiple independent auditorium courses!)
  const auditoriumActivities = useMemo(
    () =>
      activeHire.assignedActivities.filter(
        (a) => a.zoneId === "auditorium" || a.activityType === "auditorium",
      ),
    [activeHire.assignedActivities],
  );

  const requestedActivityId = searchParams.get("activityId");
  const auditoriumActivity = useMemo(
    () =>
      (requestedActivityId
        ? auditoriumActivities.find((a) => a.id === requestedActivityId)
        : undefined) ??
      auditoriumActivities[0] ??
      null,
    [auditoriumActivities, requestedActivityId],
  );

  // Use collision-free synchronous seat allocation if assigned, otherwise deterministic seat
  const assignedSeat = useMemo(() => {
    if (auditoriumActivity) {
      for (const [sessionKey, map] of Object.entries(state.synchronousSeats)) {
        if (sessionKey.endsWith(`::${auditoriumActivity.id}`)) {
          const allocatedId = map[activeHire.id];
          if (allocatedId) return getAuditoriumSeat(allocatedId);
        }
      }
    }
    return getAssignedSeatForHire(activeHire);
  }, [activeHire, auditoriumActivity, state.synchronousSeats]);

  const auditoriumCourse = useMemo(
    () => resolveHireAuditoriumCourse(activeHire, auditoriumActivity, state),
    [activeHire, auditoriumActivity, state],
  );

  const auditoriumContent = useMemo(
    () =>
      auditoriumActivity
        ? (state.contents.find((c) => c.id === auditoriumActivity.contentId) ??
          null)
        : null,
    [auditoriumActivity, state.contents],
  );

  const sessions = useMemo(
    () =>
      buildAuditoriumSessions(
        state.companyName,
        state.preboardingConfig,
        auditoriumContent,
        activeHire,
        auditoriumCourse,
      ),
    [
      activeHire,
      auditoriumContent,
      auditoriumCourse,
      state.companyName,
      state.preboardingConfig,
    ],
  );

  const isPublishedAndAssigned = Boolean(
    auditoriumActivity &&
    auditoriumContent &&
    auditoriumContent.status === "published" &&
    activeHire.assignedJourneyVersion !== null,
  );

  const existingCompletion = auditoriumActivity
    ? activeHire.completions[auditoriumActivity.id]
    : undefined;

  const cpKey = auditoriumActivity
    ? checkpointKey(activeHire.id, auditoriumActivity.id)
    : "";
  const rawCheckpoint = cpKey ? state.learningCheckpoints[cpKey] : undefined;
  const savedAudState = useMemo(() => {
    if (
      !rawCheckpoint ||
      !auditoriumActivity ||
      !auditoriumContent ||
      existingCompletion
    ) {
      return null;
    }
    if (
      rawCheckpoint.hireId !== activeHire.id ||
      rawCheckpoint.activityId !== auditoriumActivity.id ||
      rawCheckpoint.assignedJourneyVersion !==
        (activeHire.assignedJourneyVersion ?? 0)
    ) {
      return null;
    }
    return parseAuditoriumCheckpoint(rawCheckpoint.replyBox, sessions.length);
  }, [
    activeHire.assignedJourneyVersion,
    activeHire.id,
    auditoriumActivity,
    auditoriumContent,
    existingCompletion,
    rawCheckpoint,
    sessions.length,
  ]);

  const entranceWp = getAuditoriumWaypoint("wp-entrance");
  const persistedCheckpoint: AuditoriumCheckpointState = useMemo(
    () =>
      savedAudState ?? {
        sessionIndex: 0,
        practiceDone: Boolean(existingCompletion),
        seated: false,
        visitedIndices: [0],
      },
    [existingCompletion, savedAudState],
  );
  const persistedPracticeDone =
    persistedCheckpoint.practiceDone || Boolean(existingCompletion);
  const initialAtSeat = Boolean(savedAudState?.seated);

  // Transient UI navigation state (separated from confirmed persistedCheckpoint)
  const [viewMode, setViewMode] = useState<"iso" | "seated">(
    savedAudState?.seated ? "seated" : "iso",
  );
  const [currentNodeId, setCurrentNodeId] = useState<string>(
    initialAtSeat ? assignedSeat.id : entranceWp.id,
  );
  const [avatarPos, setAvatarPos] = useState<{ x: number; y: number }>(
    initialAtSeat
      ? { x: assignedSeat.x, y: assignedSeat.y }
      : { x: entranceWp.x, y: entranceWp.y },
  );
  const [activeRoute, setActiveRoute] = useState<
    { id: string; x: number; y: number }[]
  >([]);
  const [accompanying, setAccompanying] = useState<boolean>(false);
  const [zoomLevel, setZoomLevel] = useState<number>(1.05);
  const [activeHotspot, setActiveHotspot] = useState<AuditoriumHotspot | null>(
    null,
  );
  const [sessionIndex, setSessionIndex] = useState<number>(
    savedAudState?.sessionIndex ?? 0,
  );
  const [visitedIndices, setVisitedIndices] = useState<number[]>(
    savedAudState?.visitedIndices ?? [0],
  );
  const [practiceAttempts, setPracticeAttempts] = useState<number>(
    rawCheckpoint?.attempts ?? 1,
  );
  const [practiceModalOpen, setPracticeModalOpen] = useState<boolean>(false);
  const [justCompleted, setJustCompleted] = useState<boolean>(false);
  const [checkpointSaveError, setCheckpointSaveError] = useState<{
    message: string;
    pending: AuditoriumCheckpointState;
    attempts?: number | undefined;
  } | null>(null);
  const [retryingSave, setRetryingSave] = useState<boolean>(false);
  const [completeError, setCompleteError] = useState<string | null>(null);
  const [resumedBanner, setResumedBanner] = useState<boolean>(
    Boolean(
      savedAudState &&
      (savedAudState.sessionIndex > 0 || savedAudState.practiceDone),
    ),
  );

  const currentNodeRef = useRef(currentNodeId);
  currentNodeRef.current = currentNodeId;
  const persistedCheckpointRef = useRef(persistedCheckpoint);
  persistedCheckpointRef.current = persistedCheckpoint;

  const stopWalk = useCallback(() => {
    if (walkTimerRef.current !== null) {
      window.clearTimeout(walkTimerRef.current);
      walkTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => stopWalk(), [stopWalk]);

  // Reset local view state cleanly if activeHire, selected auditorium activity, or resetEpoch changes
  const scopeKey = `${activeHire.id}|${auditoriumActivity?.id ?? "none"}|${state.resetEpoch}`;
  useEffect(() => {
    stopWalk();
    setActiveRoute([]);
    setActiveHotspot(null);
    setPracticeModalOpen(false);
    setJustCompleted(false);
    setCheckpointSaveError(null);
    setCompleteError(null);
    if (savedAudState) {
      setSessionIndex(savedAudState.sessionIndex);
      setVisitedIndices(savedAudState.visitedIndices);
      setResumedBanner(
        savedAudState.sessionIndex > 0 || savedAudState.practiceDone,
      );
      if (savedAudState.seated) {
        setViewMode("seated");
        setCurrentNodeId(assignedSeat.id);
        setAvatarPos({ x: assignedSeat.x, y: assignedSeat.y });
      } else {
        setViewMode("iso");
        setCurrentNodeId(entranceWp.id);
        setAvatarPos({ x: entranceWp.x, y: entranceWp.y });
      }
    } else {
      setSessionIndex(0);
      setVisitedIndices([0]);
      setResumedBanner(false);
      setViewMode("iso");
      setCurrentNodeId(entranceWp.id);
      setAvatarPos({ x: entranceWp.x, y: entranceWp.y });
    }
  }, [scopeKey]);

  const persistCheckpoint = useCallback(
    async (
      nextSession: number,
      nextPractice: boolean,
      nextSeated: boolean,
      nextVisited: number[],
      attemptsCount?: number,
    ): Promise<ActionFeedback> => {
      if (existingCompletion) {
        return {
          ok: true,
          message: "이미 이수 완료된 활동입니다.",
          kind: "committed",
        };
      }
      if (
        !isPublishedAndAssigned ||
        !auditoriumActivity ||
        !auditoriumContent ||
        activeHire.assignedJourneyVersion === null
      ) {
        return {
          ok: false,
          message:
            "게시 및 배정된 대강의장 교육이 아니어서 진행 상태를 저장할 수 없습니다.",
          kind: "rejected",
        };
      }

      const attempted: AuditoriumCheckpointState = {
        sessionIndex: nextSession,
        practiceDone: nextPractice,
        seated: nextSeated,
        visitedIndices: nextVisited,
      };
      const seq = ++saveSeqRef.current;

      const res = await saveLearningCheckpoint({
        hireId: activeHire.id,
        activityId: auditoriumActivity.id,
        assignedJourneyVersion: activeHire.assignedJourneyVersion,
        contentId: auditoriumContent.id,
        contentVersion: auditoriumContent.version,
        stepIndex: 0,
        attempts: attemptsCount ?? practiceAttempts,
        replyBox: encodeAuditoriumCheckpoint(attempted),
      });

      const outcome = resolveAuditoriumCheckpointSync(
        persistedCheckpointRef.current,
        attempted,
        res,
      );

      if (seq === saveSeqRef.current) {
        if (res.ok) {
          setCheckpointSaveError(null);
        } else {
          setCheckpointSaveError({
            message: outcome.error!,
            pending: attempted,
            attempts: attemptsCount,
          });
        }
      }

      return res;
    },
    [
      activeHire.assignedJourneyVersion,
      activeHire.id,
      auditoriumActivity,
      auditoriumContent,
      existingCompletion,
      isPublishedAndAssigned,
      practiceAttempts,
      saveLearningCheckpoint,
    ],
  );

  const hrMember = useMemo(
    () =>
      state.preboardingConfig.teamMembers.find((m) => m.id === "mem-hr") ??
      null,
    [state.preboardingConfig.teamMembers],
  );

  const programTitle =
    auditoriumCourse?.title ??
    auditoriumActivity?.title ??
    auditoriumContent?.title ??
    "신규 입사자 환영식 · 공통교육";

  const walkToTarget = useCallback(
    (
      targetId: string,
      options?: {
        withGuide?: boolean;
        instant?: boolean;
        keepHotspot?: boolean;
      },
    ) => {
      stopWalk();
      if (!options?.keepHotspot) setActiveHotspot(null);
      if (options?.withGuide) setAccompanying(true);

      const route = findAuditoriumPath(currentNodeRef.current, targetId);
      if (route.length === 0) {
        setActiveRoute([]);
        return;
      }

      const prefersReduced =
        options?.instant ||
        (typeof window !== "undefined" &&
          window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

      if (prefersReduced) {
        const dest = route[route.length - 1]!;
        setCurrentNodeId(dest.id);
        currentNodeRef.current = dest.id;
        setAvatarPos({ x: dest.x, y: dest.y });
        setActiveRoute([]);
        return;
      }

      setActiveRoute(route);
      let idx = 0;

      const stepForward = () => {
        const pt = route[idx];
        if (!pt) {
          setActiveRoute([]);
          return;
        }
        setCurrentNodeId(pt.id);
        currentNodeRef.current = pt.id;
        setAvatarPos({ x: pt.x, y: pt.y });
        setActiveRoute(route.slice(idx + 1));
        idx += 1;
        walkTimerRef.current = window.setTimeout(stepForward, 210);
      };

      stepForward();
    },
    [stopWalk],
  );

  const handleWalkToSeat = useCallback(
    (withGuide = false, instant = false) => {
      walkToTarget(assignedSeat.id, { withGuide, instant });
    },
    [assignedSeat.id, walkToTarget],
  );

  const handleSitDown = useCallback(() => {
    stopWalk();
    setActiveRoute([]);
    setActiveHotspot(null);
    setCurrentNodeId(assignedSeat.id);
    setAvatarPos({ x: assignedSeat.x, y: assignedSeat.y });
    setViewMode("seated");
    const nextVisited = visitedIndices.includes(sessionIndex)
      ? visitedIndices
      : [...visitedIndices, sessionIndex];
    setVisitedIndices(nextVisited);
    void persistCheckpoint(
      sessionIndex,
      persistedPracticeDone,
      true,
      nextVisited,
    );
  }, [
    assignedSeat.id,
    assignedSeat.x,
    assignedSeat.y,
    persistCheckpoint,
    persistedPracticeDone,
    sessionIndex,
    stopWalk,
    visitedIndices,
  ]);

  const handleSelectSession = useCallback(
    (nextIdx: number) => {
      const clamped = Math.max(0, Math.min(sessions.length - 1, nextIdx));
      const nextVisited = visitedIndices.includes(clamped)
        ? visitedIndices
        : [...visitedIndices, clamped];
      setSessionIndex(clamped);
      setVisitedIndices(nextVisited);
      setResumedBanner(false);
      void persistCheckpoint(clamped, persistedPracticeDone, true, nextVisited);
    },
    [persistCheckpoint, persistedPracticeDone, sessions.length, visitedIndices],
  );

  const handleDeferredPracticePass = useCallback(
    async (attemptsCount: number): Promise<ActionFeedback> => {
      const res = await persistCheckpoint(
        sessionIndex,
        true,
        true,
        visitedIndices,
        attemptsCount,
      );
      if (res.ok) {
        setPracticeAttempts(attemptsCount);
      }
      return res;
    },
    [persistCheckpoint, sessionIndex, visitedIndices],
  );

  const isCompleted = Boolean(existingCompletion) || justCompleted;
  const completionGate = useMemo(
    () =>
      evaluateAuditoriumCompletionGate({
        sessions,
        sessionIndex,
        visitedIndices,
        completionRule: auditoriumCourse?.completionRule,
        practiceDone: persistedPracticeDone,
        hasAssignedActivity: Boolean(auditoriumActivity && auditoriumContent),
        isContentPublished: auditoriumContent?.status === "published",
        isCompleted,
      }),
    [
      auditoriumActivity,
      auditoriumContent,
      auditoriumCourse?.completionRule,
      isCompleted,
      persistedPracticeDone,
      sessionIndex,
      sessions,
      visitedIndices,
    ],
  );

  const handleRetryCheckpointSave = useCallback(async () => {
    if (retryingSave) return;
    const pending = checkpointSaveError?.pending ?? {
      sessionIndex,
      practiceDone: persistedPracticeDone,
      seated: viewMode === "seated",
      visitedIndices,
    };
    setRetryingSave(true);
    try {
      const res = await persistCheckpoint(
        pending.sessionIndex,
        pending.practiceDone,
        pending.seated,
        pending.visitedIndices,
        checkpointSaveError?.attempts,
      );
      if (res.ok && checkpointSaveError?.attempts !== undefined) {
        setPracticeAttempts(checkpointSaveError.attempts);
      }
    } finally {
      setRetryingSave(false);
    }
  }, [
    checkpointSaveError,
    persistCheckpoint,
    persistedPracticeDone,
    retryingSave,
    sessionIndex,
    viewMode,
    visitedIndices,
  ]);

  const handleCompleteEducation = useCallback(async () => {
    if (!isPublishedAndAssigned || !auditoriumActivity) return;
    if (!completionGate.canComplete && !existingCompletion) return;
    setCompleteError(null);
    const res = await completeActivity(
      activeHire.id,
      auditoriumActivity.id,
      "space",
      practiceAttempts,
    );
    if (res.ok) {
      setJustCompleted(true);
      setCheckpointSaveError(null);
      triggerCelebration();
    } else {
      setCompleteError(
        res.message ||
          "최종 수료 기록을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.",
      );
    }
  }, [
    activeHire.id,
    auditoriumActivity,
    completeActivity,
    completionGate.canComplete,
    existingCompletion,
    isPublishedAndAssigned,
    practiceAttempts,
    triggerCelebration,
  ]);

  const restoreAuditoriumFocusAfterModal = useCallback((): boolean => {
    const shell = shellRef.current;
    if (!shell) return false;
    const target =
      shell.querySelector<HTMLElement>('[data-aud-practice-trigger="true"]') ??
      shell.querySelector<HTMLElement>(".aud-ctrl-btn");
    if (target && typeof target.focus === "function") {
      target.focus({ preventScroll: true });
      return true;
    }
    return false;
  }, []);

  const arrivedAtSeat =
    currentNodeId === assignedSeat.id && activeRoute.length === 0;
  const currentSession = sessions[sessionIndex] ?? sessions[0]!;
  const persistedSession =
    sessions[persistedCheckpoint.sessionIndex] ?? sessions[0]!;
  const canCompleteReason = completionGate.blockedReason;

  // Synchronize contextual PreOn Guide for all 6 auditorium phases
  useEffect(() => {
    const phase =
      isCompleted &&
      viewMode === "seated" &&
      sessionIndex === sessions.length - 1
        ? "completed"
        : viewMode === "iso"
          ? activeRoute.length > 0
            ? "moving"
            : arrivedAtSeat
              ? "arrived"
              : "entry"
          : currentSession.format === "mission" &&
              !persistedPracticeDone &&
              !isCompleted
            ? "practice"
            : "seated";

    setAuditoriumBridge({
      phase,
      seatId: assignedSeat.id,
      programTitle,
      sessionCode: currentSession.code,
      sessionTitle: currentSession.title,
      sessionGuideMessage: currentSession.guideMessage,
      onWalkWithGuide: () => handleWalkToSeat(true, false),
      onSitDown: handleSitDown,
      onOpenPractice: auditoriumActivity
        ? () => setPracticeModalOpen(true)
        : null,
      onGoToVirtualOffice: () => navigate("/employee/space"),
    });
    return () => setAuditoriumBridge(null);
  }, [
    activeRoute.length,
    arrivedAtSeat,
    assignedSeat.id,
    auditoriumActivity,
    currentSession.code,
    currentSession.format,
    currentSession.guideMessage,
    currentSession.title,
    handleSitDown,
    handleWalkToSeat,
    isCompleted,
    navigate,
    persistedPracticeDone,
    programTitle,
    sessionIndex,
    setAuditoriumBridge,
    viewMode,
  ]);

  return (
    <div
      ref={shellRef}
      className={`vo-fullscreen-shell aud-fullscreen-shell ${
        viewMode === "seated" ? "aud-mode-seated" : "aud-mode-iso"
      }`}
      data-auditorium-mode={viewMode}
      data-mission-open={practiceModalOpen ? "true" : "false"}
      data-saved-session={persistedCheckpoint.sessionIndex}
      data-saved-practice={persistedPracticeDone ? "true" : "false"}
    >
      {/* TOP-LEFT MINIMAL FLOATING HUD */}
      <div
        className="vo-hud-tl aud-hud-tl"
        aria-label="가상 대강의장 위치 및 이동"
        aria-hidden={practiceModalOpen}
        inert={practiceModalOpen}
      >
        <Link
          to="/employee/space"
          className="vo-hud-pill vo-hud-back"
          aria-label="가상 오피스로 돌아가기"
        >
          ← 가상 오피스
        </Link>

        <Link
          to="/employee/journey"
          className="vo-hud-pill vo-hud-back"
          aria-label="온보딩 여정 지도로 이동"
        >
          여정 지도
        </Link>
        <Link to={lessonPath} className="vo-hud-pill air-lesson-entry">
          ▶ 신입 온보딩 브리핑
        </Link>

        <div className="vo-hud-pill aud-hud-program">
          <strong>{state.companyName} 가상 교육장</strong>
          <span aria-hidden="true">·</span>
          {auditoriumActivities.length > 1 ? (
            <select
              aria-label="대강의장 교육 과정 선택"
              value={auditoriumActivity?.id ?? ""}
              onChange={(e) => setSearchParams({ activityId: e.target.value })}
              style={{
                border: "1px solid #cbd5e1",
                borderRadius: 6,
                padding: "2px 6px",
                fontSize: 12,
                background: "#fff",
                color: "#1e293b",
                fontWeight: 600,
              }}
            >
              {auditoriumActivities.map((act) => (
                <option key={act.id} value={act.id}>
                  {act.title}
                  {activeHire.completions[act.id] ? " (수료)" : ""}
                </option>
              ))}
            </select>
          ) : (
            <span>{programTitle}</span>
          )}
        </div>

        <div className="vo-hud-pill aud-hud-seat">
          좌석 <strong>{assignedSeat.id}</strong>
          {isCompleted && <span className="aud-hud-done-dot">수료</span>}
        </div>
      </div>

      {/* TOP-RIGHT FLOATING VIEW & MAP CONTROLS */}
      <div
        className="vo-hud-tr aud-hud-tr"
        aria-label="대강의장 화면 조작"
        aria-hidden={practiceModalOpen}
        inert={practiceModalOpen}
      >
        {viewMode === "iso" ? (
          <>
            <div className="vo-map-toolbar">
              <button
                type="button"
                className="vo-tool-btn"
                onClick={() => isoMapRef.current?.zoomOut()}
                aria-label="강의장 축소"
              >
                −
              </button>
              <span className="vo-zoom-readout">
                {Math.round(zoomLevel * 100)}%
              </span>
              <button
                type="button"
                className="vo-tool-btn"
                onClick={() => isoMapRef.current?.zoomIn()}
                aria-label="강의장 확대"
              >
                +
              </button>
              <span className="vo-tool-sep" aria-hidden="true" />
              <button
                type="button"
                className="vo-tool-btn vo-tool-text"
                onClick={() => isoMapRef.current?.resetView()}
              >
                전체 보기
              </button>
              <button
                type="button"
                className="vo-tool-btn vo-tool-text"
                onClick={() => isoMapRef.current?.centerOnAvatar()}
              >
                내 위치
              </button>
            </div>

            {arrivedAtSeat ? (
              <button
                type="button"
                className="btn btn-primary btn-sm aud-hud-primary"
                onClick={handleSitDown}
              >
                {assignedSeat.id} 착석하기 →
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-primary btn-sm aud-hud-primary"
                onClick={() => handleWalkToSeat(true, false)}
              >
                내 좌석({assignedSeat.id}) 이동
              </button>
            )}
          </>
        ) : (
          <button
            type="button"
            className="vo-hud-pill vo-hud-btn"
            onClick={() => setViewMode("iso")}
          >
            강의장 전체 보기
          </button>
        )}
      </div>

      {/* Storage / Checkpoint Save Error Banner (Preserves Last Confirmed Resume Position + Retry) */}
      {(checkpointSaveError || completeError) && !isCompleted && (
        <div
          className="aud-resume-toast aud-save-error-toast"
          role="alert"
          data-aud-save-error="true"
        >
          <span>
            <strong>저장 실패:</strong>{" "}
            {completeError ?? checkpointSaveError?.message} · 마지막 저장 위치:{" "}
            <strong>
              {persistedSession.code} {persistedSession.title}
            </strong>
            {persistedPracticeDone
              ? " (실무 판단 저장됨)"
              : " (실무 판단 미저장)"}
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-sm aud-retry-btn"
            data-aud-retry-save="true"
            disabled={retryingSave}
            onClick={() => {
              if (completeError) {
                void handleCompleteEducation();
              } else {
                void handleRetryCheckpointSave();
              }
            }}
          >
            {retryingSave ? "재시도 중..." : "진행 저장 재시도"}
          </button>
        </div>
      )}

      {/* Resume Notice Banner when returning to an in-progress auditorium education */}
      {resumedBanner &&
        !checkpointSaveError &&
        !completeError &&
        viewMode === "seated" &&
        !isCompleted && (
          <div className="aud-resume-toast" role="status">
            <span>
              저장된 진행 상태(
              <strong>
                {persistedSession.code} · {persistedSession.title}
              </strong>
              {persistedPracticeDone ? " · 실무 판단 완료" : ""})에서 이어서
              진행해요.
            </span>
            <button
              type="button"
              className="guide-icon-btn guide-icon-btn-sm"
              onClick={() => setResumedBanner(false)}
              aria-label="안내 닫기"
            >
              ×
            </button>
          </div>
        )}

      {/* MAIN STAGE: 2.5D Isometric View OR Seated First-Person View */}
      <div
        className="vo-stage-surface"
        aria-hidden={practiceModalOpen}
        inert={practiceModalOpen}
      >
        {viewMode === "iso" ? (
          <AuditoriumIsoMap
            ref={isoMapRef}
            hire={activeHire}
            hrMember={hrMember}
            companyName={state.companyName}
            programTitle={programTitle}
            assignedSeat={assignedSeat}
            avatarPos={avatarPos}
            activeRoute={activeRoute}
            isMoving={activeRoute.length > 0}
            accompanying={accompanying}
            arrivedAtSeat={arrivedAtSeat}
            onWalkToSeat={() => handleWalkToSeat(false, false)}
            onSitDown={handleSitDown}
            onSelectHotspot={(spot) => {
              setActiveHotspot(spot);
              walkToTarget(spot.waypointId, {
                withGuide: accompanying,
                keepHotspot: true,
              });
            }}
            onZoomChange={setZoomLevel}
          />
        ) : (
          <AuditoriumSeatedView
            companyName={state.companyName}
            programTitle={programTitle}
            assignedSeat={assignedSeat}
            sessions={sessions}
            sessionIndex={sessionIndex}
            content={auditoriumContent}
            canComplete={completionGate.canComplete}
            canCompleteReason={canCompleteReason}
            showCompletionControl={completionGate.showCompletionControl}
            firstMissingRequiredIndex={completionGate.firstMissingRequiredIndex}
            missionSessionIndex={completionGate.missionSessionIndex}
            practiceDone={persistedPracticeDone}
            isCompleted={isCompleted}
            completedAt={existingCompletion?.completedAt ?? null}
            isReviewMode={Boolean(existingCompletion)}
            onSelectSession={handleSelectSession}
            onOpenPracticeModal={() => {
              if (auditoriumActivity) setPracticeModalOpen(true);
            }}
            onCompleteEducation={handleCompleteEducation}
            onGoToVirtualOffice={() => navigate("/employee/space")}
            onGoToJourney={() => navigate("/employee/journey")}
          />
        )}
      </div>

      {/* Bottom-left subtle helper hint in Isometric Mode */}
      {viewMode === "iso" && (
        <div className="vo-hud-bl aud-iso-hint" aria-hidden="true">
          지정 좌석({assignedSeat.id}) 클릭 이동 · 드래그/휠 조작 · 96석 가상
          교육장 (예시 참석자 연출)
        </div>
      )}

      {/* Optional On-Demand Hotspot Info Card in Isometric Mode */}
      {viewMode === "iso" && activeHotspot && (
        <aside
          className="aud-hotspot-card"
          aria-label={`${activeHotspot.label} 안내`}
        >
          <div className="aud-hotspot-card-head">
            <strong>{activeHotspot.label}</strong>
            <button
              type="button"
              className="guide-icon-btn guide-icon-btn-sm"
              onClick={() => setActiveHotspot(null)}
              aria-label="공간 안내 닫기"
            >
              ×
            </button>
          </div>
          <p>{activeHotspot.description}</p>
          <div className="aud-hotspot-card-actions">
            {activeHotspot.id === "entrance" ? (
              <>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => navigate("/employee/space")}
                >
                  ← 가상 오피스 포탈로 이동
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => handleWalkToSeat(true, false)}
                >
                  내 좌석({assignedSeat.id}) 이동
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => handleWalkToSeat(true, false)}
                >
                  내 좌석({assignedSeat.id})으로 이동 →
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    handleWalkToSeat(false, true);
                    handleSitDown();
                  }}
                >
                  바로 착석하기
                </button>
              </>
            )}
          </div>
        </aside>
      )}

      {/* EMP-007 Mission Popup Reused Inside Seated Auditorium (SESSION 04 Practice) */}
      {practiceModalOpen && auditoriumActivity && (
        <SpaceMissionModal
          activityId={auditoriumActivity.id}
          contentKind={auditoriumActivity.kind}
          isOjt={isOjtActivity(auditoriumActivity, auditoriumContent)}
          roomLabel={`가상 대강의장 (${assignedSeat.id})`}
          deferCompletion={!existingCompletion}
          onDeferredPass={handleDeferredPracticePass}
          returnLabel="대강의장 강의 화면으로 돌아가기"
          onClose={() => setPracticeModalOpen(false)}
          onNavigateNextActivity={() => {
            setPracticeModalOpen(false);
            handleSelectSession(4);
          }}
          onRestoreFocus={restoreAuditoriumFocusAfterModal}
        />
      )}
    </div>
  );
}
