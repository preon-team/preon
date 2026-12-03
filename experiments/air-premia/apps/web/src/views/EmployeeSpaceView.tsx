import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { GuideCharacter } from "../components/GuideCharacter";
import { useGuide } from "../components/GuideContext";
import { SpaceMap, type SpaceMapHandle } from "../components/SpaceMap";
import { SpaceMissionModal } from "../components/SpaceMissionModal";
import { opensOjtPractice } from "../ojt/integration";
import {
  checkpointKey,
  contentKindLabel,
  isHireAssigned,
  nextRecommendedActivity,
  resolvePublishedSpaceRoomOverride,
  stageLabel,
} from "../demo/helpers";
import {
  findNeighborInDirection,
  findWaypointPath,
  getWaypoint,
  SPACE_ROOMS,
  type SpaceRoom,
  type SpaceSpotId,
} from "../demo/spaceMap";
import { useDemo } from "../demo/store";

const SPACE_VISITED_KEY = "preon.space.visited.v31";

export function EmployeeSpaceView() {
  const { state, activeHire, recordDiscoveredSpace } = useDemo();
  const { setSpaceBridge } = useGuide();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const mapRef = useRef<SpaceMapHandle | null>(null);
  const portalTimerRef = useRef<number | null>(null);

  const initialSpotParam = searchParams.get("spot") as SpaceSpotId | null;
  const enteredFromJourney = searchParams.get("from") === "journey";

  const initialRoom =
    (initialSpotParam
      ? SPACE_ROOMS.find(
          (r) => r.id === initialSpotParam || r.zoneId === initialSpotParam,
        )
      : undefined) ?? SPACE_ROOMS[0]!;

  const [isFirstVisit] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    try {
      const seen = window.sessionStorage.getItem(SPACE_VISITED_KEY);
      if (!seen) {
        window.sessionStorage.setItem(SPACE_VISITED_KEY, "1");
        return true;
      }
      return enteredFromJourney;
    } catch {
      return false;
    }
  });

  const [currentWaypointId, setCurrentWaypointId] = useState<string>(
    initialRoom.waypointId,
  );
  const [selectedRoomId, setSelectedRoomId] = useState<SpaceSpotId>(
    initialRoom.id,
  );
  // EMP-006: Detail drawer is CLOSED by default so the full-viewport 2.5D office shines!
  // Opens when a room/NPC is clicked or arrives via explicit room selection.
  const [drawerOpen, setDrawerOpen] = useState<boolean>(
    Boolean(initialSpotParam),
  );
  const [quickMenuOpen, setQuickMenuOpen] = useState<boolean>(false);
  const [zoomLevel, setZoomLevel] = useState<number>(1.06);
  const [activeRouteIds, setActiveRouteIds] = useState<string[]>([]);
  const [accompanying, setAccompanying] = useState<boolean>(false);
  const [consentModalOpen, setConsentModalOpen] = useState<boolean>(false);
  // EMP-007: In-office interactive mission modal (keeps Virtual Office mounted underneath!)
  const [activeMissionId, setActiveMissionId] = useState<string | null>(null);
  const [enteringPortal, setEnteringPortal] = useState<boolean>(false);
  const shellRef = useRef<HTMLDivElement | null>(null);
  const restoreMissionFocusIdRef = useRef<string | null>(null);

  const timerRef = useRef<number | null>(null);
  const currentWpRef = useRef<string>(currentWaypointId);
  currentWpRef.current = currentWaypointId;

  const stopTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (portalTimerRef.current !== null) {
      window.clearTimeout(portalTimerRef.current);
      portalTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => stopTimer(), [stopTimer]);

  // Escape closes room drawer, quick menu, or consent modal cleanly
  // (When activeMissionId is open, SpaceMissionModal handles Escape cleanly)
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !activeMissionId) {
        if (consentModalOpen) setConsentModalOpen(false);
        else if (quickMenuOpen) setQuickMenuOpen(false);
        else if (drawerOpen) setDrawerOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeMissionId, consentModalOpen, drawerOpen, quickMenuOpen]);

  const walkToWaypoint = useCallback(
    (
      targetWaypointId: string,
      options?: {
        keepGuide?: boolean;
        targetRoom?: SpaceRoom;
        openDrawer?: boolean;
        onArrive?: () => void;
      },
    ) => {
      stopTimer();
      setEnteringPortal(false);
      const fromId = currentWpRef.current;
      const route = findWaypointPath(fromId, targetWaypointId);
      const destWp = getWaypoint(targetWaypointId);
      const destRoom =
        options?.targetRoom ??
        SPACE_ROOMS.find((r) => r.waypointId === targetWaypointId);

      if (destRoom) {
        setSelectedRoomId(destRoom.id);
        if (options?.openDrawer !== false) {
          setDrawerOpen(true);
        }
      }

      if (route.length === 0) {
        if (destRoom) {
          recordDiscoveredSpace(activeHire.id, destRoom.id);
        }
        setActiveRouteIds([]);
        options?.onArrive?.();
        return;
      }

      const prefersReduced =
        typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

      if (prefersReduced) {
        setCurrentWaypointId(destWp.id);
        currentWpRef.current = destWp.id;
        setActiveRouteIds([]);
        if (destRoom) {
          recordDiscoveredSpace(activeHire.id, destRoom.id);
        }
        options?.onArrive?.();
        return;
      }

      setActiveRouteIds(route);
      let idx = 0;

      const stepForward = () => {
        const nextId = route[idx];
        if (!nextId) {
          setActiveRouteIds([]);
          if (destRoom) {
            recordDiscoveredSpace(activeHire.id, destRoom.id);
          }
          options?.onArrive?.();
          return;
        }
        setCurrentWaypointId(nextId);
        currentWpRef.current = nextId;
        setActiveRouteIds(route.slice(idx + 1));
        idx += 1;
        timerRef.current = window.setTimeout(stepForward, 180);
      };

      stepForward();
    },
    [activeHire.id, recordDiscoveredSpace, stopTimer],
  );

  // Smooth WASD / Arrow-key strolling across the spacious open promenade!
  useEffect(() => {
    function onKeyMove(e: KeyboardEvent) {
      if (activeMissionId || consentModalOpen) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      let dx = 0;
      let dy = 0;
      if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") dy = -1;
      else if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") dy = 1;
      else if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") dx = -1;
      else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") dx = 1;
      else return;

      const nextWp = findNeighborInDirection(currentWpRef.current, dx, dy);
      if (nextWp) {
        e.preventDefault();
        walkToWaypoint(nextWp, { keepGuide: accompanying, openDrawer: false });
      }
    }
    window.addEventListener("keydown", onKeyMove);
    return () => window.removeEventListener("keydown", onKeyMove);
  }, [accompanying, activeMissionId, consentModalOpen, walkToWaypoint]);

  const hasPendingAuditorium = useMemo(
    () =>
      activeHire.assignedActivities.some(
        (a) => a.zoneId === "auditorium" && !activeHire.completions[a.id],
      ),
    [activeHire.assignedActivities, activeHire.completions],
  );

  const handleEnterAuditoriumPortal = useCallback(() => {
    setDrawerOpen(false);
    setQuickMenuOpen(false);
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    walkToWaypoint("wp-portal", {
      keepGuide: accompanying,
      openDrawer: false,
      onArrive: () => {
        if (prefersReduced) {
          navigate("/employee/space/auditorium");
          return;
        }
        setEnteringPortal(true);
        portalTimerRef.current = window.setTimeout(() => {
          navigate("/employee/space/auditorium");
        }, 280);
      },
    });
  }, [accompanying, navigate, walkToWaypoint]);

  // Sync URL ?spot= param smoothly if navigated from Preboarding or Journey Map
  useEffect(() => {
    if (!initialSpotParam) return;
    const room = SPACE_ROOMS.find(
      (r) => r.id === initialSpotParam || r.zoneId === initialSpotParam,
    );
    if (room && room.waypointId !== currentWpRef.current) {
      walkToWaypoint(room.waypointId, { targetRoom: room, openDrawer: true });
    }
  }, [initialSpotParam, walkToWaypoint]);

  // Merge published Admin Virtual Space overrides while preserving coordinates & room IDs
  const resolvedRooms = useMemo<SpaceRoom[]>(
    () =>
      SPACE_ROOMS.filter((r) => {
        const ov = resolvePublishedSpaceRoomOverride(r.id, state);
        return ov ? ov.visible : true;
      }).map((r) => {
        const ov = resolvePublishedSpaceRoomOverride(r.id, state);
        if (!ov) return r;
        return {
          ...r,
          label: ov.label || r.label,
          shortTag: ov.shortTag || r.shortTag,
          detail: ov.detail || r.detail,
          discoveryNote: ov.guideMessage || r.discoveryNote,
        };
      }),
    [state],
  );

  const selectedRoom =
    resolvedRooms.find((r) => r.id === selectedRoomId) ??
    resolvedRooms[0] ??
    SPACE_ROOMS[0]!;
  const currentRoom = resolvedRooms.find(
    (r) => r.waypointId === currentWaypointId,
  );
  const residentMember = useMemo(
    () =>
      selectedRoom.npcId
        ? (state.preboardingConfig.teamMembers.find(
            (m) => m.id === selectedRoom.npcId,
          ) ?? null)
        : null,
    [selectedRoom.npcId, state.preboardingConfig.teamMembers],
  );

  const roomActivities = useMemo(
    () =>
      selectedRoom.zoneId
        ? activeHire.assignedActivities.filter(
            (a) => a.zoneId === selectedRoom.zoneId,
          )
        : [],
    [activeHire.assignedActivities, selectedRoom.zoneId],
  );

  const nextAct = nextRecommendedActivity(activeHire);
  const recommendedRoom = useMemo(
    () =>
      nextAct
        ? (SPACE_ROOMS.find((r) => r.zoneId === nextAct.zoneId) ??
          SPACE_ROOMS[0]!)
        : SPACE_ROOMS[0]!,
    [nextAct],
  );

  const handleStopGuide = useCallback(() => {
    stopTimer();
    setAccompanying(false);
    setActiveRouteIds([]);
  }, [stopTimer]);

  const nextActIsAuditorium = nextAct?.zoneId === "auditorium";

  const handleConfirmGuide = useCallback(() => {
    setConsentModalOpen(false);
    setAccompanying(true);
    if (nextActIsAuditorium) {
      handleEnterAuditoriumPortal();
      return;
    }
    walkToWaypoint(recommendedRoom.waypointId, {
      keepGuide: true,
      targetRoom: recommendedRoom,
      openDrawer: true,
    });
  }, [
    handleEnterAuditoriumPortal,
    nextActIsAuditorium,
    recommendedRoom,
    walkToWaypoint,
  ]);

  useEffect(() => {
    setSpaceBridge({
      isGuided: accompanying,
      isFirstVisit,
      currentRoomLabel: currentRoom?.label ?? "중앙 복도",
      recommendedRoomLabel: nextActIsAuditorium
        ? "가상 대강의장"
        : recommendedRoom.label,
      recommendedMissionTitle: nextAct?.title ?? null,
      canRequestGuide: Boolean(nextAct) && !accompanying,
      onRequestConsent: () => setConsentModalOpen(true),
      onStopGuide: handleStopGuide,
    });
    return () => setSpaceBridge(null);
  }, [
    accompanying,
    currentRoom?.label,
    handleStopGuide,
    isFirstVisit,
    nextAct,
    nextActIsAuditorium,
    recommendedRoom.label,
    setSpaceBridge,
  ]);

  const activeMission = useMemo(
    () =>
      activeMissionId
        ? (activeHire.assignedActivities.find(
            (a) => a.id === activeMissionId,
          ) ?? null)
        : null,
    [activeHire.assignedActivities, activeMissionId],
  );

  const activeMissionRoomLabel = useMemo(() => {
    if (!activeMission) return selectedRoom.label;
    const room = SPACE_ROOMS.find((r) => r.zoneId === activeMission.zoneId);
    return room?.label ?? selectedRoom.label;
  }, [activeMission, selectedRoom.label]);

  const restoreSpaceFocusAfterModal = useCallback((): boolean => {
    const shell = shellRef.current;
    if (!shell) return false;
    const targetActivityId = restoreMissionFocusIdRef.current;
    const targetBtn = targetActivityId
      ? shell.querySelector<HTMLElement>(
          `[data-mission-trigger="${targetActivityId}"]`,
        )
      : null;
    const fallback =
      targetBtn ??
      shell.querySelector<HTMLElement>('[data-drawer-close="true"]') ??
      shell.querySelector<HTMLElement>(".vo-hud-btn");
    if (fallback && typeof fallback.focus === "function") {
      fallback.focus({ preventScroll: true });
      return true;
    }
    return false;
  }, []);

  const handleNavigateNextFromMission = useCallback(
    (nextActivityId: string) => {
      const targetAct = activeHire.assignedActivities.find(
        (a) => a.id === nextActivityId,
      );
      restoreMissionFocusIdRef.current = nextActivityId;
      setActiveMissionId(null);
      if (!targetAct) return;
      const targetRoom = SPACE_ROOMS.find((r) => r.zoneId === targetAct.zoneId);
      if (targetRoom) {
        walkToWaypoint(targetRoom.waypointId, {
          keepGuide: accompanying,
          targetRoom,
          openDrawer: true,
        });
      }
    },
    [accompanying, activeHire.assignedActivities, walkToWaypoint],
  );

  if (!activeHire.spaceEnabled) {
    return (
      <section className="pb-editorial-section">
        <div className="pb-section-header">
          <span className="pb-eyebrow">2.5D VIRTUAL OFFICE</span>
          <h1>표준 온보딩 여정으로 배정되어 있어요</h1>
          <p>
            현재 {activeHire.name}님의 여정은 일반 온보딩 중심으로 운영 중이며,
            모든 필수 교육과 실무 활동을 온보딩 여정 지도에서 바로 완료할 수
            있습니다.
          </p>
          <div className="em-home-actions">
            <Link to="/employee/journey" className="btn btn-primary">
              온보딩 여정 지도로 이동 →
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const visibleDrawer = drawerOpen && !activeMission;

  return (
    <div
      ref={shellRef}
      className={`vo-fullscreen-shell ${visibleDrawer ? "vo-has-drawer" : ""} ${activeMission ? "vo-mission-active" : ""}`}
      data-drawer-open={visibleDrawer ? "true" : "false"}
      data-mission-open={activeMission ? "true" : "false"}
    >
      {/* FULL-VIEWPORT 2.5D VIRTUAL OFFICE CAMERA STAGE (Preserved live beneath mission popup) */}
      <div
        className="vo-stage-surface"
        aria-hidden={Boolean(activeMission)}
        inert={Boolean(activeMission)}
      >
        <SpaceMap
          ref={mapRef}
          hire={activeHire}
          teamMembers={state.preboardingConfig.teamMembers}
          rooms={resolvedRooms}
          currentWaypointId={currentWaypointId}
          selectedRoomId={drawerOpen ? selectedRoomId : null}
          activeRouteIds={activeRouteIds}
          accompanying={accompanying}
          isMoving={activeRouteIds.length > 0}
          onSelectRoom={(room) =>
            walkToWaypoint(room.waypointId, {
              keepGuide: accompanying,
              targetRoom: room,
              openDrawer: true,
            })
          }
          onWalkToWaypoint={(wpId) =>
            walkToWaypoint(wpId, { keepGuide: accompanying, openDrawer: false })
          }
          onEnterAuditoriumPortal={handleEnterAuditoriumPortal}
          auditoriumPending={hasPendingAuditorium}
          enteringPortal={enteringPortal}
          onZoomChange={setZoomLevel}
        />
      </div>

      {enteringPortal && (
        <div className="vo-portal-toast" role="status" aria-live="polite">
          가상 대강의장으로 이동하고 있어요...
        </div>
      )}

      {/* TOP-LEFT FLOATING HUD (Minimal Space Context + Quick Jump + Back to Journey) */}
      <div
        className="vo-hud-tl"
        aria-label="가상 오피스 현재 위치 및 이동"
        aria-hidden={Boolean(activeMission)}
        inert={Boolean(activeMission)}
      >
        <Link
          to="/employee/journey"
          className="vo-hud-pill vo-hud-back"
          aria-label="온보딩 여정 지도로 돌아가기"
        >
          ← 여정 지도
        </Link>

        <div className="vo-hud-pill vo-hud-location">
          <strong>{state.companyName}</strong>
          <span aria-hidden="true">·</span>
          <span>{currentRoom?.shortTag ?? "중앙 복도"}</span>
        </div>

        <div className="vo-hud-pill vo-hud-metric">
          탐험 <strong>{activeHire.discoveredSpaces.length}/6</strong>
        </div>

        <Link
          to="/employee/space/auditorium"
          className="vo-hud-pill vo-hud-auditorium"
          aria-label="가상 대강의장으로 이동"
        >
          대강의장 · 가상 교육장 ↗
        </Link>

        <div className="vo-quick-wrap">
          <button
            type="button"
            className={`vo-hud-pill vo-hud-btn ${quickMenuOpen ? "active" : ""}`}
            onClick={() => setQuickMenuOpen((v) => !v)}
            aria-expanded={quickMenuOpen}
            aria-label="공간 빠른 이동 메뉴"
          >
            빠른 이동 ▾
          </button>

          {quickMenuOpen && (
            <div className="vo-quick-dropdown" role="menu">
              <Link
                to="/employee/space/auditorium"
                role="menuitem"
                className="vo-quick-item vo-quick-auditorium"
                onClick={() => setQuickMenuOpen(false)}
              >
                <span>가상 대강의장</span>
                <span className="pill pill-brand">이동 ↗</span>
              </Link>
              {resolvedRooms.map((room) => {
                const pendingCount = room.zoneId
                  ? activeHire.assignedActivities.filter(
                      (a) =>
                        a.zoneId === room.zoneId &&
                        !activeHire.completions[a.id],
                    ).length
                  : 0;
                const isHere = currentRoom?.id === room.id;
                return (
                  <button
                    key={room.id}
                    type="button"
                    role="menuitem"
                    className={`vo-quick-item ${isHere ? "here" : ""}`}
                    onClick={() => {
                      setQuickMenuOpen(false);
                      walkToWaypoint(room.waypointId, {
                        keepGuide: accompanying,
                        targetRoom: room,
                        openDrawer: true,
                      });
                    }}
                  >
                    <span>{room.label}</span>
                    {pendingCount > 0 ? (
                      <span className="vo-chip-dot">{pendingCount}</span>
                    ) : isHere ? (
                      <span className="pill pill-brand">현재</span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* TOP-RIGHT FLOATING MAP CONTROLS */}
      <div
        className="vo-hud-tr"
        aria-label="지도 확대 축소 및 동행 조작"
        aria-hidden={Boolean(activeMission)}
        inert={Boolean(activeMission)}
      >
        <div className="vo-map-toolbar">
          <button
            type="button"
            className="vo-tool-btn"
            onClick={() => mapRef.current?.zoomOut()}
            aria-label="지도 축소"
            title="축소"
          >
            −
          </button>
          <span className="vo-zoom-readout">
            {Math.round(zoomLevel * 100)}%
          </span>
          <button
            type="button"
            className="vo-tool-btn"
            onClick={() => mapRef.current?.zoomIn()}
            aria-label="지도 확대"
            title="확대"
          >
            +
          </button>
          <span className="vo-tool-sep" aria-hidden="true" />
          <button
            type="button"
            className="vo-tool-btn vo-tool-text"
            onClick={() => mapRef.current?.resetView()}
          >
            전체 보기
          </button>
          <button
            type="button"
            className="vo-tool-btn vo-tool-text"
            onClick={() => mapRef.current?.centerOnAvatar()}
          >
            내 위치
          </button>
        </div>

        {accompanying ? (
          <button
            type="button"
            className="btn btn-secondary btn-sm vo-hud-guide-btn"
            onClick={handleStopGuide}
          >
            동행 중단
          </button>
        ) : (
          nextAct && (
            <button
              type="button"
              className="btn btn-primary btn-sm vo-hud-guide-btn"
              onClick={() => setConsentModalOpen(true)}
            >
              Guide 동행
            </button>
          )
        )}
      </div>

      {/* BOTTOM-LEFT SUBTLE HINT BAR */}
      <div className="vo-hud-bl" aria-hidden="true">
        바닥 클릭 · 방향키/WASD 이동 · 드래그/휠 확대·축소 · 공간 핀 클릭
      </div>

      {/* ON-DEMAND SLIDE-OVER ROOM DETAIL DRAWER (Hidden while in-office mission popup is open!) */}
      {visibleDrawer && (
        <aside
          className="vo-floating-drawer"
          aria-label="선택된 오피스 공간 상세 정보"
        >
          <div className="vo-floating-drawer-head">
            <div>
              <span className="pb-eyebrow">{selectedRoom.subtitle}</span>
              <h2>{selectedRoom.label}</h2>
            </div>
            <button
              type="button"
              className="guide-icon-btn"
              data-drawer-close="true"
              onClick={() => setDrawerOpen(false)}
              aria-label="공간 상세 패널 닫기"
              title="닫기 (Esc)"
            >
              ×
            </button>
          </div>

          <p className="vo-drawer-desc">{selectedRoom.detail}</p>

          <div className="vo-discovery-box">
            <span className="vo-box-label">공간 역할 · 문화 노트</span>
            <p>{selectedRoom.discoveryNote}</p>
          </div>

          {residentMember && (
            <div className="vo-npc-card">
              <img
                src={residentMember.photo}
                alt={residentMember.name}
                className="vo-npc-card-photo"
              />
              <div>
                <div className="pb-doc-title-line">
                  <strong>{residentMember.name}</strong>
                  <span className="pill pill-brand">
                    {residentMember.relation}
                  </span>
                </div>
                <p className="vo-npc-card-role">{residentMember.jobTitle}</p>
                <p className="vo-npc-card-quote">
                  “{residentMember.helpWhen} 편하게 들러 주세요.”
                </p>
              </div>
            </div>
          )}

          <div className="vo-mission-section">
            <div className="vo-mission-head">
              <strong>이 공간의 온보딩 미션</strong>
              {!isHireAssigned(activeHire) && (
                <span className="pill pill-neutral">여정 배정 대기</span>
              )}
            </div>

            {roomActivities.length === 0 ? (
              <p className="vo-empty-mission">
                이 공간은 회사 문화와 동료를 만나는 자유 탐험 구역이에요. 다른
                공간 핀을 눌러 실무 미션을 확인해 보세요.
              </p>
            ) : (
              <div className="vo-mission-list">
                {roomActivities.map((act) => {
                  const done = Boolean(activeHire.completions[act.id]);
                  const cp =
                    state.learningCheckpoints[
                      checkpointKey(activeHire.id, act.id)
                    ];
                  const isOjt = opensOjtPractice(
                    act,
                    state.contents.find(
                      (content) => content.id === act.contentId,
                    ),
                  );
                  const hasCheckpoint =
                    !isOjt &&
                    !done &&
                    Boolean(cp) &&
                    cp!.assignedJourneyVersion ===
                      (activeHire.assignedJourneyVersion ?? 0) &&
                    cp!.stepIndex > 0;
                  return (
                    <div key={act.id} className="vo-mission-item">
                      <div className="pb-doc-title-line">
                        <span
                          className={`pill ${act.required ? "pill-brand" : "pill-neutral"}`}
                        >
                          {act.required ? "필수" : "선택"}
                        </span>
                        {done && (
                          <span className="pill pill-success">완료</span>
                        )}
                        {hasCheckpoint && (
                          <span className="pill pill-info">
                            진행 중 ({cp!.stepIndex + 1}단계 이어하기)
                          </span>
                        )}
                      </div>
                      <h3>{act.title}</h3>
                      <p>
                        {stageLabel(act.stageId)} ·{" "}
                        {isOjt ? "업무 실습" : contentKindLabel(act.kind)}
                      </p>
                      <button
                        type="button"
                        data-mission-trigger={act.id}
                        onClick={() => {
                          setQuickMenuOpen(false);
                          if (isOjt) {
                            navigate(
                              `/employee/learn/${encodeURIComponent(act.id)}?channel=space`,
                            );
                            return;
                          }
                          restoreMissionFocusIdRef.current = act.id;
                          setActiveMissionId(act.id);
                        }}
                        className={`btn btn-sm ${done ? "btn-secondary" : "btn-primary"}`}
                      >
                        {isOjt
                          ? "OJT 실습 열기"
                          : done
                            ? "미션 복습하기"
                            : hasCheckpoint
                              ? "이 공간에서 이어서 진행 →"
                              : "이 공간에서 미션 시작 →"}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </aside>
      )}

      {/* EMP-007: In-Office Interactive Mission Popup (Preserves Live Office Background, Zoom & Avatar) */}
      {activeMission && (
        <SpaceMissionModal
          activityId={activeMission.id}
          contentKind={activeMission.kind}
          isOjt={opensOjtPractice(
            activeMission,
            state.contents.find(
              (content) => content.id === activeMission.contentId,
            ),
          )}
          roomLabel={activeMissionRoomLabel}
          onClose={() => setActiveMissionId(null)}
          onNavigateNextActivity={handleNavigateNextFromMission}
          onRestoreFocus={restoreSpaceFocusAfterModal}
        />
      )}

      {/* Explicit Guide Accompaniment Consent Modal */}
      {consentModalOpen && (
        <div
          className="pb-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="PreOn Guide 동행 동의"
          onClick={() => setConsentModalOpen(false)}
        >
          <div
            className="pb-modal pb-modal-compact"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pb-modal-head">
              <div className="pb-modal-person">
                <GuideCharacter mood="guiding" size={52} />
                <div>
                  <span className="pb-eyebrow">GUIDE ACCOMPANIMENT</span>
                  <h3>PreOn Guide가 함께 이동할까요?</h3>
                </div>
              </div>
            </div>
            <p className="pb-modal-desc">
              다음 추천 공간인 <strong>{recommendedRoom.label}</strong>
              {nextAct ? ` (${nextAct.title})` : ""}까지 열린 복도 경로를 따라
              함께 안내해 드립니다. 동행은 언제든 중단할 수 있으며, 미션 시작은
              직접 선택하실 수 있어요.
            </p>
            <div className="pb-modal-foot">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setConsentModalOpen(false)}
              >
                직접 둘러볼게요
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleConfirmGuide}
              >
                동의하고 동행 시작
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
