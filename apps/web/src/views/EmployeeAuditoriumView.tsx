import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  AuditoriumIsoMap,
  type AuditoriumIsoMapHandle,
} from "../components/AuditoriumIsoMap";
import { AuditoriumSeatedView } from "../components/AuditoriumSeatedView";
import { useGuide } from "../components/GuideContext";
import { SpaceMissionModal } from "../components/SpaceMissionModal";
import {
  buildAuditoriumSessions,
  encodeAuditoriumCheckpoint,
  findAuditoriumPath,
  getAssignedSeatForHire,
  getAuditoriumSeat,
  getAuditoriumWaypoint,
  parseAuditoriumCheckpoint,
  type AuditoriumHotspot,
} from "../demo/auditoriumMap";
import { checkpointKey, resolveHireAuditoriumCourse } from "../demo/helpers";
import { useDemo } from "../demo/store";

export function EmployeeAuditoriumView() {
  const { state, activeHire, saveLearningCheckpoint, completeActivity } =
    useDemo();
  const { setAuditoriumBridge, triggerCelebration } = useGuide();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const isoMapRef = useRef<AuditoriumIsoMapHandle | null>(null);
  const walkTimerRef = useRef<number | null>(null);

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
  const initialAtSeat = Boolean(savedAudState?.seated);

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
  const [practiceDone, setPracticeDone] = useState<boolean>(
    Boolean(savedAudState?.practiceDone || existingCompletion),
  );
  const [practiceAttempts, setPracticeAttempts] = useState<number>(
    rawCheckpoint?.attempts ?? 1,
  );
  const [practiceModalOpen, setPracticeModalOpen] = useState<boolean>(false);
  const [justCompleted, setJustCompleted] = useState<boolean>(false);
  const [resumedBanner, setResumedBanner] = useState<boolean>(
    Boolean(
      savedAudState &&
      (savedAudState.sessionIndex > 0 || savedAudState.practiceDone),
    ),
  );

  const currentNodeRef = useRef(currentNodeId);
  currentNodeRef.current = currentNodeId;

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
    if (savedAudState) {
      setSessionIndex(savedAudState.sessionIndex);
      setVisitedIndices(savedAudState.visitedIndices);
      setPracticeDone(
        savedAudState.practiceDone || Boolean(existingCompletion),
      );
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
      setPracticeDone(Boolean(existingCompletion));
      setResumedBanner(false);
      setViewMode("iso");
      setCurrentNodeId(entranceWp.id);
      setAvatarPos({ x: entranceWp.x, y: entranceWp.y });
    }
  }, [scopeKey]);

  const persistCheckpoint = useCallback(
    (
      nextSession: number,
      nextPractice: boolean,
      nextSeated: boolean,
      nextVisited: number[],
      attemptsCount?: number,
    ) => {
      if (
        !isPublishedAndAssigned ||
        !auditoriumActivity ||
        !auditoriumContent ||
        existingCompletion ||
        activeHire.assignedJourneyVersion === null
      ) {
        return;
      }
      void saveLearningCheckpoint({
        hireId: activeHire.id,
        activityId: auditoriumActivity.id,
        assignedJourneyVersion: activeHire.assignedJourneyVersion,
        contentId: auditoriumContent.id,
        contentVersion: auditoriumContent.version,
        stepIndex: 0,
        attempts: attemptsCount ?? practiceAttempts,
        replyBox: encodeAuditoriumCheckpoint({
          sessionIndex: nextSession,
          practiceDone: nextPractice,
          seated: nextSeated,
          visitedIndices: nextVisited,
        }),
      });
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
    persistCheckpoint(sessionIndex, practiceDone, true, nextVisited);
  }, [
    assignedSeat.id,
    assignedSeat.x,
    assignedSeat.y,
    persistCheckpoint,
    practiceDone,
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
      persistCheckpoint(clamped, practiceDone, true, nextVisited);
    },
    [persistCheckpoint, practiceDone, sessions.length, visitedIndices],
  );

  const handleDeferredPracticePass = useCallback(
    (attemptsCount: number) => {
      setPracticeDone(true);
      setPracticeAttempts(attemptsCount);
      persistCheckpoint(
        sessionIndex,
        true,
        true,
        visitedIndices,
        attemptsCount,
      );
    },
    [persistCheckpoint, sessionIndex, visitedIndices],
  );

  const hasMissionSession = sessions.some((s) => s.format === "mission");
  const missingRequiredSessions = useMemo(() => {
    if (auditoriumCourse?.completionRule === "practice_only") return [];
    return sessions.filter(
      (s) =>
        s.required !== false &&
        s.format !== "summary" &&
        !visitedIndices.includes(s.index),
    );
  }, [auditoriumCourse?.completionRule, sessions, visitedIndices]);

  const handleCompleteEducation = useCallback(async () => {
    if (!isPublishedAndAssigned || !auditoriumActivity) return;
    if (hasMissionSession && !practiceDone && !existingCompletion) return;
    if (missingRequiredSessions.length > 0 && !existingCompletion) return;
    const res = await completeActivity(
      activeHire.id,
      auditoriumActivity.id,
      "space",
      practiceAttempts,
    );
    if (res.ok) {
      setJustCompleted(true);
      triggerCelebration();
    }
  }, [
    activeHire.id,
    auditoriumActivity,
    completeActivity,
    existingCompletion,
    hasMissionSession,
    isPublishedAndAssigned,
    missingRequiredSessions.length,
    practiceAttempts,
    practiceDone,
    triggerCelebration,
  ]);

  const arrivedAtSeat =
    currentNodeId === assignedSeat.id && activeRoute.length === 0;
  const isCompleted = Boolean(existingCompletion) || justCompleted;
  const currentSession = sessions[sessionIndex] ?? sessions[0]!;

  let canCompleteReason: string | null = null;
  if (!auditoriumActivity || !auditoriumContent) {
    canCompleteReason =
      "현재 배정된 대강의장 공통교육이 없습니다. 관리자 여정에서 대강의장 교육을 배정해 주세요.";
  } else if (auditoriumContent.status !== "published") {
    canCompleteReason =
      "아직 게시되지 않은 교육 콘텐츠는 완료 처리할 수 없습니다.";
  } else if (missingRequiredSessions.length > 0 && !isCompleted) {
    canCompleteReason = `필수 세션(${missingRequiredSessions.map((s) => s.code).join(", ")})을 모두 확인해야 수료 기록이 활성화됩니다.`;
  } else if (hasMissionSession && !practiceDone && !isCompleted) {
    const missionSess = sessions.find((s) => s.format === "mission");
    canCompleteReason = `${missionSess?.code ?? "실무 판단"} ‘${missionSess?.title ?? "실무 판단"}’ 활동을 완료해야 최종 수료 기록이 활성화됩니다.`;
  }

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
          : currentSession.format === "mission" && !practiceDone && !isCompleted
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
    practiceDone,
    programTitle,
    sessionIndex,
    setAuditoriumBridge,
    viewMode,
  ]);

  return (
    <div
      className={`vo-fullscreen-shell aud-fullscreen-shell ${
        viewMode === "seated" ? "aud-mode-seated" : "aud-mode-iso"
      }`}
      data-auditorium-mode={viewMode}
      data-mission-open={practiceModalOpen ? "true" : "false"}
    >
      {/* TOP-LEFT MINIMAL FLOATING HUD */}
      <div
        className="vo-hud-tl aud-hud-tl"
        aria-label="가상 대강의장 위치 및 이동"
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

        <div className="vo-hud-pill aud-hud-program">
          <strong>{state.companyName} 한빛홀</strong>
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
      <div className="vo-hud-tr aud-hud-tr" aria-label="대강의장 화면 조작">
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

      {/* Resume Notice Banner when returning to an in-progress auditorium education */}
      {resumedBanner && viewMode === "seated" && !isCompleted && (
        <div className="aud-resume-toast" role="status">
          <span>
            저장된 진행 상태(
            <strong>
              {currentSession.code} · {currentSession.title}
            </strong>
            {practiceDone ? " · 실무 판단 완료" : ""})에서 이어서 진행해요.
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
      <div className="vo-stage-surface" aria-hidden={practiceModalOpen}>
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
            canComplete={canCompleteReason === null}
            canCompleteReason={canCompleteReason}
            practiceDone={practiceDone}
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
          지정 좌석({assignedSeat.id}) 클릭 이동 · 드래그/휠 조작 · 96석 한빛홀
          (예시 참석자 연출)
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
          isOjt={Boolean(auditoriumActivity.ojtCode)}
          roomLabel={`가상 대강의장 · 한빛홀 (${assignedSeat.id})`}
          deferCompletion={!existingCompletion}
          onDeferredPass={handleDeferredPracticePass}
          returnLabel="대강의장 강의 화면으로 돌아가기"
          onClose={() => setPracticeModalOpen(false)}
          onNavigateNextActivity={() => {
            setPracticeModalOpen(false);
            handleSelectSession(4);
          }}
        />
      )}
    </div>
  );
}
