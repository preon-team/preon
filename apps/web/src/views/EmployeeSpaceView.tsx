import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { GuideCharacter } from "../components/GuideCharacter";
import { useGuide } from "../components/GuideContext";
import { SpaceMap } from "../components/SpaceMap";
import {
  contentKindLabel,
  isHireAssigned,
  nextRecommendedActivity,
  stageLabel,
} from "../demo/helpers";
import {
  findWaypointPath,
  getWaypoint,
  SPACE_ROOMS,
  type SpaceRoom,
  type SpaceSpotId,
} from "../demo/spaceMap";
import { useDemo } from "../demo/store";

export function EmployeeSpaceView() {
  const { state, activeHire, recordDiscoveredSpace } = useDemo();
  const { setSpaceBridge } = useGuide();
  const [searchParams] = useSearchParams();

  const initialSpotParam = searchParams.get("spot") as SpaceSpotId | null;
  const initialRoom =
    SPACE_ROOMS.find(
      (r) => r.id === initialSpotParam || r.zoneId === initialSpotParam,
    ) ?? SPACE_ROOMS[0]!;

  const [currentWaypointId, setCurrentWaypointId] = useState<string>(
    initialRoom.waypointId,
  );
  const [selectedRoomId, setSelectedRoomId] = useState<SpaceSpotId>(
    initialRoom.id,
  );
  const [activeRouteIds, setActiveRouteIds] = useState<string[]>([]);
  const [accompanying, setAccompanying] = useState<boolean>(false);
  const [consentModalOpen, setConsentModalOpen] = useState<boolean>(false);
  const [guideStatusText, setGuideStatusText] = useState<string>(
    "원하는 공간 핀이나 바닥을 클릭하면 열린 복도를 따라 직접 걸어 이동할 수 있어요.",
  );

  const timerRef = useRef<number | null>(null);
  const currentWpRef = useRef<string>(currentWaypointId);
  currentWpRef.current = currentWaypointId;

  const stopTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => () => stopTimer(), [stopTimer]);

  const walkToWaypoint = useCallback(
    (
      targetWaypointId: string,
      options?: { keepGuide?: boolean; targetRoom?: SpaceRoom },
    ) => {
      stopTimer();
      const fromId = currentWpRef.current;
      const route = findWaypointPath(fromId, targetWaypointId);
      const destWp = getWaypoint(targetWaypointId);
      const destRoom =
        options?.targetRoom ??
        SPACE_ROOMS.find((r) => r.waypointId === targetWaypointId);

      if (destRoom) {
        setSelectedRoomId(destRoom.id);
      }

      if (route.length === 0) {
        if (destRoom) {
          recordDiscoveredSpace(activeHire.id, destRoom.id);
        }
        setActiveRouteIds([]);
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
          setGuideStatusText(`‘${destRoom.label}’에 도착했어요.`);
        }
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
            setGuideStatusText(
              options?.keepGuide
                ? `PreOn Guide와 함께 ‘${destRoom.label}’에 도착했어요.`
                : `‘${destRoom.label}’에 도착했어요.`,
            );
          }
          return;
        }
        setCurrentWaypointId(nextId);
        currentWpRef.current = nextId;
        setActiveRouteIds(route.slice(idx + 1));
        idx += 1;
        timerRef.current = window.setTimeout(stepForward, 260);
      };

      stepForward();
    },
    [activeHire.id, recordDiscoveredSpace, stopTimer],
  );

  // Sync URL ?spot= param smoothly if navigated from Preboarding or Journey Map
  useEffect(() => {
    if (!initialSpotParam) return;
    const room = SPACE_ROOMS.find(
      (r) => r.id === initialSpotParam || r.zoneId === initialSpotParam,
    );
    if (room && room.waypointId !== currentWpRef.current) {
      walkToWaypoint(room.waypointId, { targetRoom: room });
    }
  }, [initialSpotParam, walkToWaypoint]);

  const selectedRoom =
    SPACE_ROOMS.find((r) => r.id === selectedRoomId) ?? SPACE_ROOMS[0]!;
  const currentRoom = SPACE_ROOMS.find(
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
    setGuideStatusText(
      "Guide 동행을 중단했어요. 이제 원하는 공간으로 자유롭게 이동해 보세요.",
    );
  }, [stopTimer]);

  const handleConfirmGuide = useCallback(() => {
    setConsentModalOpen(false);
    setAccompanying(true);
    setGuideStatusText(
      `PreOn Guide가 ‘${recommendedRoom.label}’까지 복도를 따라 함께 안내해요.`,
    );
    walkToWaypoint(recommendedRoom.waypointId, {
      keepGuide: true,
      targetRoom: recommendedRoom,
    });
  }, [recommendedRoom, walkToWaypoint]);

  useEffect(() => {
    setSpaceBridge({
      isGuided: accompanying,
      currentRoomLabel: currentRoom?.label ?? "중앙 복도",
      recommendedRoomLabel: recommendedRoom.label,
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
    nextAct,
    recommendedRoom.label,
    setSpaceBridge,
  ]);

  if (!activeHire.spaceEnabled) {
    return (
      <section className="pb-editorial-section">
        <div className="pb-section-header">
          <span className="pb-eyebrow">2.5D VIRTUAL OFFICE</span>
          <h1>표준 온보딩 여정으로 배정되어 있어요</h1>
          <p>
            현재 {activeHire.name}님의 여정은 일반 온보딩 중심으로 운영 중이며,
            모든 필수 교육과 OJT를 온보딩 여정 지도에서 바로 완료할 수 있습니다.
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

  return (
    <div className="vo-page">
      {/* Compact Editorial Top Bar + Optional Quick-Jump Room Strip */}
      <header className="vo-header">
        <div className="vo-header-copy">
          <span className="pb-eyebrow">
            2.5D VIRTUAL OFFICE · {state.companyName}
          </span>
          <h1>한빛테크 가상 오피스 탐험</h1>
          <p className="vo-status-line">{guideStatusText}</p>
        </div>

        <div className="vo-header-right">
          <div className="vo-metric-chip">
            <span>탐험한 공간</span>
            <strong>{activeHire.discoveredSpaces.length} / 6</strong>
          </div>
          {accompanying ? (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleStopGuide}
            >
              Guide 동행 중단
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setConsentModalOpen(true)}
            >
              PreOn Guide 동행 요청
            </button>
          )}
        </div>
      </header>

      {/* Quick-jump Room Bar (ensuring virtual exploration is never forced) */}
      <div
        className="vo-room-strip"
        role="navigation"
        aria-label="공간 빠른 이동"
      >
        {SPACE_ROOMS.map((room) => {
          const isSelected = selectedRoomId === room.id;
          const pendingCount = room.zoneId
            ? activeHire.assignedActivities.filter(
                (a) =>
                  a.zoneId === room.zoneId && !activeHire.completions[a.id],
              ).length
            : 0;
          return (
            <button
              key={room.id}
              type="button"
              className={`vo-room-chip ${isSelected ? "vo-room-chip-active" : ""}`}
              onClick={() =>
                walkToWaypoint(room.waypointId, {
                  keepGuide: accompanying,
                  targetRoom: room,
                })
              }
            >
              <span>{room.shortTag}</span>
              {pendingCount > 0 && (
                <span className="vo-chip-dot">{pendingCount}</span>
              )}
            </button>
          );
        })}
      </div>

      {/* Main Wide Stage + Sleek Contextual Inspector Drawer */}
      <div className="vo-workspace">
        <div className="vo-stage-col">
          <SpaceMap
            hire={activeHire}
            teamMembers={state.preboardingConfig.teamMembers}
            currentWaypointId={currentWaypointId}
            selectedRoomId={selectedRoomId}
            activeRouteIds={activeRouteIds}
            accompanying={accompanying}
            isMoving={activeRouteIds.length > 0}
            onSelectRoom={(room) =>
              walkToWaypoint(room.waypointId, {
                keepGuide: accompanying,
                targetRoom: room,
              })
            }
            onWalkToWaypoint={(wpId) =>
              walkToWaypoint(wpId, { keepGuide: accompanying })
            }
          />
        </div>

        <aside className="vo-drawer" aria-label="선택된 오피스 공간 정보">
          <div className="vo-drawer-head">
            <span className="pb-eyebrow">{selectedRoom.subtitle}</span>
            <h2>{selectedRoom.label}</h2>
            <p>{selectedRoom.detail}</p>
          </div>

          {/* Culture Discovery Card */}
          <div className="vo-discovery-box">
            <span className="vo-box-label">공간 문화 노트</span>
            <p>{selectedRoom.discoveryNote}</p>
          </div>

          {/* Resident Team Member (linked to Preboarding portraits!) */}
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

          {/* Linked Missions in This Room */}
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
                방 핀을 눌러 실무 미션을 확인해 보세요.
              </p>
            ) : (
              <div className="vo-mission-list">
                {roomActivities.map((act) => {
                  const done = Boolean(activeHire.completions[act.id]);
                  return (
                    <div key={act.id} className="vo-mission-item">
                      <div className="pb-doc-title-line">
                        <span
                          className={`pill ${act.required ? "pill-brand" : "pill-neutral"}`}
                        >
                          {act.required ? "필수" : "선택"}
                        </span>
                        {act.ojtCode && (
                          <span className="pill pill-info">{act.ojtCode}</span>
                        )}
                        {done && (
                          <span className="pill pill-success">완료</span>
                        )}
                      </div>
                      <h3>{act.title}</h3>
                      <p>
                        {stageLabel(act.stageId)} · {contentKindLabel(act.kind)}
                      </p>
                      <Link
                        to={`/employee/learn/${act.id}?channel=space`}
                        className={`btn btn-sm ${done ? "btn-secondary" : "btn-primary"}`}
                      >
                        {done ? "미션 복습하기" : "이 공간에서 미션 시작 →"}
                      </Link>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Guide Accompaniment Panel */}
          <div className="vo-guide-panel">
            <div className="vo-guide-panel-top">
              <GuideCharacter
                mood={accompanying ? "moving" : "guiding"}
                size={40}
              />
              <div>
                <strong>PreOn Guide 동행</strong>
                <span>
                  {accompanying
                    ? `‘${recommendedRoom.shortTag}’ 안내 중`
                    : nextAct
                      ? `추천 목적지: ${recommendedRoom.shortTag}`
                      : "모든 미션 완료! 자유 탐험 중"}
                </span>
              </div>
            </div>
            {accompanying ? (
              <button
                type="button"
                className="btn btn-secondary btn-sm vo-full-btn"
                onClick={handleStopGuide}
              >
                동행 중단하고 직접 둘러보기
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-primary btn-sm vo-full-btn"
                onClick={() => setConsentModalOpen(true)}
              >
                다음 추천 공간으로 동행 요청
              </button>
            )}
          </div>
        </aside>
      </div>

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
                <GuideCharacter mood="guiding" size={44} />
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
