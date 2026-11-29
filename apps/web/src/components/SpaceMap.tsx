import { useCallback, useEffect, useState } from "react";
import type {
  CompletionRecord,
  JourneyActivity,
  SyntheticHire,
} from "../demo/contracts";
import { nextRecommendedActivity } from "../demo/helpers";
import {
  cellToIsoPoint,
  findShortestPath,
  GRID_SIZE,
  SPACE_ROOMS,
  WALL_CELLS,
  type SpaceRoom,
  type SpaceSpotId,
} from "../demo/spaceMap";
import { GuideCharacter } from "./GuideCharacter";
import { useGuide } from "./GuideContext";
import { IconCheck } from "./Icons";

interface SpaceMapProps {
  hire: SyntheticHire;
  onLaunchMission: (activityId: string) => void;
  onDiscoverSpace: (spaceId: string) => void;
}

function tileFloorClass(index: number): string {
  const col = index % GRID_SIZE;
  const row = Math.floor(index / GRID_SIZE);
  if (col <= 1 && row <= 1) return "iso-zone-lobby";
  if (col >= 2 && col <= 3 && row <= 1) return "iso-zone-hr";
  if (col >= 4 && row <= 2) return "iso-zone-team";
  if (col <= 1 && row >= 3 && row <= 4) return "iso-zone-break";
  if (col <= 2 && row === 5) return "iso-zone-ops";
  if (col >= 4 && row >= 4) return "iso-zone-lounge";
  return "iso-zone-corridor";
}

function renderRoomFurniture(roomId: SpaceSpotId, x: number, y: number) {
  switch (roomId) {
    case "lobby":
      // Reception desk + HANBIT backdrop + potted plant
      return (
        <g className="iso-landmark" aria-hidden="true">
          <ellipse
            cx={x}
            cy={y - 1}
            rx="22"
            ry="9"
            fill="rgba(15,23,42,0.08)"
          />
          {/* Reception counter 3D */}
          <polygon
            points={`${x - 18},${y - 4} ${x - 2},${y - 12} ${x + 16},${y - 3} ${x},${y + 5}`}
            fill="#F59E0B"
            stroke="#92400E"
            strokeWidth="0.9"
          />
          <polygon
            points={`${x - 18},${y - 4} ${x},${y + 5} ${x},${y + 11} ${x - 18},${y + 2}`}
            fill="#B45309"
          />
          <polygon
            points={`${x},${y + 5} ${x + 16},${y - 3} ${x + 16},${y + 3} ${x},${y + 11}`}
            fill="#D97706"
          />
          {/* Welcome sign */}
          <rect
            x={x - 12}
            y={y - 22}
            width="24"
            height="10"
            rx="2.5"
            fill="#0F172A"
            stroke="#3584FB"
            strokeWidth="1"
          />
          <line
            x1={x - 7}
            y1={y - 17}
            x2={x + 7}
            y2={y - 17}
            stroke="#60A5FA"
            strokeWidth="2"
            strokeLinecap="round"
          />
          {/* Plant */}
          <rect
            x={x + 15}
            y={y - 12}
            width="6"
            height="6"
            rx="1"
            fill="#9A3412"
          />
          <circle cx={x + 18} cy={y - 16} r="5" fill="#15803D" />
          <circle cx={x + 16} cy={y - 18} r="3" fill="#22C55E" />
        </g>
      );
    case "hr-office":
      // HR desk, dual monitor, file cabinet
      return (
        <g className="iso-landmark" aria-hidden="true">
          <ellipse cx={x} cy={y} rx="20" ry="8" fill="rgba(15,23,42,0.08)" />
          <polygon
            points={`${x - 15},${y - 4} ${x + 1},${y - 12} ${x + 15},${y - 5} ${x - 1},${y + 3}`}
            fill="#E2E8F0"
            stroke="#64748B"
            strokeWidth="0.9"
          />
          <rect
            x={x - 9}
            y={y - 18}
            width="10"
            height="7"
            rx="1.2"
            fill="#1E3A8A"
            stroke="#93C5FD"
            strokeWidth="0.8"
          />
          <rect
            x={x + 2}
            y={y - 16}
            width="9"
            height="7"
            rx="1.2"
            fill="#1E3A8A"
            stroke="#93C5FD"
            strokeWidth="0.8"
          />
          {/* Filing shelf */}
          <rect
            x={x - 20}
            y={y - 16}
            width="8"
            height="13"
            rx="1.5"
            fill="#3B82F6"
            stroke="#1D4ED8"
            strokeWidth="0.8"
          />
          <line
            x1={x - 18}
            y1={y - 11}
            x2={x - 14}
            y2={y - 11}
            stroke="#DBEAFE"
            strokeWidth="1.2"
          />
        </g>
      );
    case "team-library":
      // Workstations + bookcase
      return (
        <g className="iso-landmark" aria-hidden="true">
          <ellipse cx={x} cy={y} rx="22" ry="9" fill="rgba(15,23,42,0.08)" />
          {/* Tall bookshelf */}
          <rect
            x={x - 16}
            y={y - 24}
            width="16"
            height="17"
            rx="2"
            fill="#7C3AED"
            stroke="#4C1D95"
            strokeWidth="0.9"
          />
          <line
            x1={x - 14}
            y1={y - 19}
            x2={x - 2}
            y2={y - 19}
            stroke="#FDE68A"
            strokeWidth="2"
          />
          <line
            x1={x - 14}
            y1={y - 14}
            x2={x - 2}
            y2={y - 14}
            stroke="#A7F3D0"
            strokeWidth="2"
          />
          <line
            x1={x - 14}
            y1={y - 9}
            x2={x - 2}
            y2={y - 9}
            stroke="#BFDBFE"
            strokeWidth="2"
          />
          {/* Team desk + glowing monitor */}
          <polygon
            points={`${x - 2},${y - 4} ${x + 12},${y - 11} ${x + 22},${y - 6} ${x + 8},${y + 1}`}
            fill="#FFFFFF"
            stroke="#0F766E"
            strokeWidth="0.9"
          />
          <rect
            x={x + 6}
            y={y - 17}
            width="10"
            height="7"
            rx="1.2"
            fill="#0F766E"
            stroke="#5EEAD4"
            strokeWidth="0.9"
          />
        </g>
      );
    case "break-lounge":
      // Cozy sofa, coffee table, espresso plant
      return (
        <g className="iso-landmark" aria-hidden="true">
          <ellipse cx={x} cy={y} rx="21" ry="8.5" fill="rgba(15,23,42,0.08)" />
          {/* Cozy teal sofa */}
          <rect
            x={x - 16}
            y={y - 17}
            width="20"
            height="10"
            rx="4"
            fill="#0D9488"
            stroke="#115E59"
            strokeWidth="0.9"
          />
          <rect
            x={x - 14}
            y={y - 11}
            width="16"
            height="6"
            rx="2.5"
            fill="#14B8A6"
          />
          {/* Round cafe table + coffee cups */}
          <ellipse
            cx={x + 10}
            cy={y - 4}
            rx="9"
            ry="4.8"
            fill="#FDE68A"
            stroke="#B45309"
            strokeWidth="0.9"
          />
          <circle cx={x + 8} cy={y - 5} r="2" fill="#FFFFFF" />
          <circle cx={x + 13} cy={y - 3.5} r="2" fill="#FFFFFF" />
        </g>
      );
    case "ops-board":
      // Glass Kanban pinboard + scrum table
      return (
        <g className="iso-landmark" aria-hidden="true">
          <ellipse cx={x} cy={y} rx="22" ry="9" fill="rgba(15,23,42,0.08)" />
          <rect
            x={x - 15}
            y={y - 24}
            width="30"
            height="17"
            rx="2.5"
            fill="#FFFFFF"
            stroke="#214FAE"
            strokeWidth="1.3"
          />
          <rect
            x={x - 11}
            y={y - 20}
            width="6"
            height="5"
            rx="0.8"
            fill="#FBBF24"
          />
          <rect
            x={x - 3}
            y={y - 20}
            width="6"
            height="5"
            rx="0.8"
            fill="#60A5FA"
          />
          <rect
            x={x + 5}
            y={y - 20}
            width="6"
            height="5"
            rx="0.8"
            fill="#34D399"
          />
          <rect
            x={x - 11}
            y={y - 13}
            width="12"
            height="3.5"
            rx="0.8"
            fill="#CBD5E1"
          />
          <rect
            x={x + 3}
            y={y - 13}
            width="8"
            height="3.5"
            rx="0.8"
            fill="#FDBA74"
          />
          {/* Board stand */}
          <line
            x1={x - 10}
            y1={y - 7}
            x2={x - 10}
            y2={y - 1}
            stroke="#475569"
            strokeWidth="1.4"
          />
          <line
            x1={x + 10}
            y1={y - 7}
            x2={x + 10}
            y2={y - 1}
            stroke="#475569"
            strokeWidth="1.4"
          />
        </g>
      );
    case "handoff-lounge":
      // Oval conference table + chairs + display screen
      return (
        <g className="iso-landmark" aria-hidden="true">
          <ellipse cx={x} cy={y} rx="23" ry="9.5" fill="rgba(15,23,42,0.09)" />
          {/* Presentation display */}
          <rect
            x={x - 11}
            y={y - 25}
            width="22"
            height="10"
            rx="2"
            fill="#1E293B"
            stroke="#38BDF8"
            strokeWidth="0.9"
          />
          <path
            d={`M${x - 6} ${y - 18} l4 -3 4 2 4 -4`}
            stroke="#34D399"
            strokeWidth="1.4"
            fill="none"
          />
          {/* Conference table */}
          <ellipse
            cx={x}
            cy={y - 6}
            rx="15"
            ry="7.5"
            fill="#0F766E"
            stroke="#134E4A"
            strokeWidth="1"
          />
          <circle cx={x - 17} cy={y - 6} r="3.4" fill="#F59E0B" />
          <circle cx={x + 17} cy={y - 6} r="3.4" fill="#F59E0B" />
          <circle cx={x - 7} cy={y + 2} r="3.2" fill="#FBBF24" />
          <circle cx={x + 7} cy={y + 2} r="3.2" fill="#FBBF24" />
        </g>
      );
  }
}

export function SpaceMap({
  hire,
  onLaunchMission,
  onDiscoverSpace,
}: SpaceMapProps) {
  const { setSpaceBridge } = useGuide();
  const recommended = nextRecommendedActivity(hire);
  const recommendedRoom =
    SPACE_ROOMS.find((r) => r.zoneId === recommended?.zoneId) ??
    SPACE_ROOMS.find((r) => r.zoneId === "team-library") ??
    SPACE_ROOMS[0]!;

  const [movement, setMovement] = useState({
    cell: 0,
    route: [] as number[],
    guided: false,
    message:
      "오피스 구역을 클릭하거나 ‘Guide 동행 요청’으로 원하는 공간으로 이동해 보세요.",
  });
  const [consentOpen, setConsentOpen] = useState(false);

  const { cell, route, guided, message } = movement;
  const currentRoom: SpaceRoom | null =
    SPACE_ROOMS.find((item) => item.cell === cell) ?? null;
  const character = cellToIsoPoint(cell);

  useEffect(() => {
    if (currentRoom && route.length === 0) {
      onDiscoverSpace(currentRoom.id);
    }
  }, [currentRoom, route.length, onDiscoverSpace]);

  useEffect(() => {
    if (!route.length) return;
    const timeout = window.setTimeout(() => {
      setMovement((current) => {
        const [next, ...remaining] = current.route;
        if (next === undefined) return current;
        return {
          ...current,
          cell: next,
          route: remaining,
          guided: current.guided && remaining.length > 0,
          message: remaining.length
            ? current.message
            : "목적지에 도착했어요! 이 공간의 안내와 연결된 활동을 확인해 보세요.",
        };
      });
    }, 210);
    return () => window.clearTimeout(timeout);
  }, [route]);

  useEffect(() => {
    if (!consentOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setConsentOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [consentOpen]);

  const stopGuide = useCallback(() => {
    setMovement((prev) => ({
      ...prev,
      route: [],
      guided: false,
      message:
        "Guide 동행을 중단했어요. 원하는 구역을 직접 클릭해 자유롭게 이동할 수 있어요.",
    }));
  }, []);

  const canRequestGuide = Boolean(
    recommended && !(cell === recommendedRoom.cell && route.length === 0),
  );

  useEffect(() => {
    setSpaceBridge({
      isGuided: guided,
      currentRoomLabel: currentRoom?.label ?? null,
      recommendedRoomLabel: recommendedRoom.label,
      recommendedMissionTitle: recommended?.title ?? null,
      canRequestGuide,
      onRequestConsent: () => setConsentOpen(true),
      onStopGuide: stopGuide,
    });
    return () => setSpaceBridge(null);
  }, [
    guided,
    currentRoom,
    recommendedRoom,
    recommended,
    canRequestGuide,
    stopGuide,
    setSpaceBridge,
  ]);

  function moveToCell(
    destination: number,
    withGuide: boolean,
    targetLabel?: string,
  ) {
    if (WALL_CELLS.has(destination)) return;
    const next = findShortestPath(cell, destination);
    if (!next.length) {
      setMovement((prev) => ({
        ...prev,
        route: [],
        guided: false,
        message: "이미 선택한 위치에 있습니다.",
      }));
      return;
    }
    const reducedMotion =
      !withGuide &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) {
      setMovement({
        cell: destination,
        route: [],
        guided: false,
        message: "목적지로 즉시 이동했습니다.",
      });
      return;
    }
    setMovement({
      cell,
      route: next,
      guided: withGuide,
      message: withGuide
        ? `Guide와 함께 ‘${targetLabel ?? "목표 구역"}’으로 이동 중이에요.`
        : `‘${targetLabel ?? "선택 위치"}’로 이동 중이에요.`,
    });
  }

  const roomActivities: JourneyActivity[] =
    currentRoom && currentRoom.zoneId
      ? hire.assignedActivities.filter((a) => a.zoneId === currentRoom.zoneId)
      : [];

  // Isometric outer diorama slab corners for 6x6 grid
  const topCorner = cellToIsoPoint(0);
  const rightCorner = cellToIsoPoint(GRID_SIZE - 1);
  const bottomCorner = cellToIsoPoint(GRID_SIZE * GRID_SIZE - 1);
  const leftCorner = cellToIsoPoint((GRID_SIZE - 1) * GRID_SIZE);

  const pTop = `${topCorner.x},${topCorner.y - 24}`;
  const pRight = `${rightCorner.x + 44},${rightCorner.y}`;
  const pBottom = `${bottomCorner.x},${bottomCorner.y + 24}`;
  const pLeft = `${leftCorner.x - 44},${leftCorner.y}`;
  const pRightDrop = `${rightCorner.x + 44},${rightCorner.y + 18}`;
  const pBottomDrop = `${bottomCorner.x},${bottomCorner.y + 42}`;
  const pLeftDrop = `${leftCorner.x - 44},${leftCorner.y + 18}`;

  const bubbleText = guided
    ? `Guide와 함께 이동 중`
    : currentRoom
      ? currentRoom.shortTag
      : "이동 중...";

  return (
    <div className="space-layout-v2">
      <div className="em-card space-stage-card">
        <div className="card-header">
          <div>
            <span className="pill pill-success">
              탐험 진행 {hire.discoveredSpaces.length}/{SPACE_ROOMS.length}곳
            </span>
            <h2 style={{ marginTop: 6 }}>한빛테크 2.5D 가상 오피스</h2>
            <p className="muted">
              원하는 공간이나 바닥을 클릭해 직접 걸어다니거나, Guide 동행을
              요청해 다음 미션 구역으로 이동해 보세요.
            </p>
          </div>
        </div>

        <div className="space-map-frame-v2">
          <svg
            viewBox="0 0 560 352"
            role="img"
            aria-label="한빛테크 2.5D 가상 오피스 지도"
          >
            <defs>
              <linearGradient id="officeBackdropV2" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#EFF6FF" />
                <stop offset="50%" stopColor="#F4F9F4" />
                <stop offset="100%" stopColor="#ECF4E8" />
              </linearGradient>
              <filter
                id="dioramaShadow"
                x="-10%"
                y="-10%"
                width="120%"
                height="130%"
              >
                <feDropShadow
                  dx="0"
                  dy="10"
                  stdDeviation="8"
                  floodColor="#0F172A"
                  floodOpacity="0.14"
                />
              </filter>
            </defs>

            <rect width="560" height="352" fill="url(#officeBackdropV2)" />

            {/* 3D Architectural Diorama Base Plinth */}
            <g filter="url(#dioramaShadow)">
              <polygon
                points={`${pTop} ${pRight} ${pBottom} ${pLeft}`}
                fill="#FFFFFF"
                stroke="#CBD5E1"
                strokeWidth="1.5"
              />
              <polygon
                points={`${pLeft} ${pBottom} ${pBottomDrop} ${pLeftDrop}`}
                fill="#94A3B8"
              />
              <polygon
                points={`${pRight} ${pBottom} ${pBottomDrop} ${pRightDrop}`}
                fill="#64748B"
              />
            </g>

            {/* Walkable Isometric Floor & Rooms */}
            {Array.from({ length: GRID_SIZE * GRID_SIZE }, (_, index) => {
              const { x, y } = cellToIsoPoint(index);
              const isWall = WALL_CELLS.has(index);
              const room = SPACE_ROOMS.find((r) => r.cell === index);
              const roomActs =
                room && room.zoneId
                  ? hire.assignedActivities.filter(
                      (a) => a.zoneId === room.zoneId,
                    )
                  : [];
              const hasPending = roomActs.some((a) => !hire.completions[a.id]);
              const isDiscovered = room
                ? hire.discoveredSpaces.includes(room.id)
                : false;
              const isCurrent = cell === index;
              const isDestination =
                route.length > 0 && route[route.length - 1] === index;

              return (
                <g
                  key={index}
                  className={isWall ? undefined : "iso-tile-clickable"}
                  onClick={() =>
                    !isWall && moveToCell(index, false, room?.label)
                  }
                >
                  <path
                    className={`iso-floor-v2 ${tileFloorClass(index)} ${
                      room ? "iso-floor-room-v2" : ""
                    } ${isCurrent ? "iso-floor-active-v2" : ""} ${
                      isDestination ? "iso-floor-dest-v2" : ""
                    }`}
                    d={`M${x} ${y - 20} l40 20 -40 20 -40 -20z`}
                  />
                  {room && (
                    <g>
                      {renderRoomFurniture(room.id, x, y)}
                      {/* Status badge */}
                      {room.category === "mission" ? (
                        <g>
                          <circle
                            cx={x + 21}
                            cy={y - 18}
                            r={7.5}
                            className={
                              hasPending ? "iso-dot-pending" : "iso-dot-done"
                            }
                          />
                          <text
                            x={x + 21}
                            y={y - 15}
                            textAnchor="middle"
                            className="iso-dot-symbol"
                          >
                            {hasPending ? "!" : "✓"}
                          </text>
                        </g>
                      ) : (
                        <g>
                          <circle
                            cx={x + 21}
                            cy={y - 18}
                            r={7}
                            fill={isDiscovered ? "#3584FB" : "#64748B"}
                            stroke="#FFFFFF"
                            strokeWidth="1.2"
                          />
                          <text
                            x={x + 21}
                            y={y - 15.2}
                            textAnchor="middle"
                            className="iso-dot-symbol"
                          >
                            {isDiscovered ? "★" : "i"}
                          </text>
                        </g>
                      )}
                      {/* Floating room pill label */}
                      <rect
                        x={x - 27}
                        y={y + 6}
                        width="54"
                        height="15"
                        rx="7.5"
                        fill="rgba(255, 255, 255, 0.94)"
                        stroke={isCurrent ? "#0F766E" : "#CBD5E1"}
                        strokeWidth={isCurrent ? "1.2" : "0.8"}
                      />
                      <text
                        x={x}
                        y={y + 16.2}
                        textAnchor="middle"
                        className="iso-room-tag-v2"
                      >
                        {room.shortTag}
                      </text>
                    </g>
                  )}
                  {isWall && (
                    <g>
                      {/* Architectural partition wall with light/dark sides + frosted top */}
                      <polygon
                        points={`${x - 40},${y} ${x},${y + 20} ${x},${y - 2} ${x - 40},${y - 22}`}
                        fill="#475569"
                        stroke="#334155"
                        strokeWidth="0.7"
                      />
                      <polygon
                        points={`${x},${y + 20} ${x + 40},${y} ${x + 40},${y - 22} ${x},${y - 2}`}
                        fill="#64748B"
                        stroke="#334155"
                        strokeWidth="0.7"
                      />
                      <polygon
                        points={`${x},${y - 42} ${x + 40},${y - 22} ${x},${y - 2} ${x - 40},${y - 22}`}
                        fill="#CBD5E1"
                        stroke="#94A3B8"
                        strokeWidth="0.8"
                      />
                      <polygon
                        points={`${x},${y - 38} ${x + 31},${y - 22} ${x},${y - 6} ${x - 31},${y - 22}`}
                        fill="#E2E8F0"
                      />
                    </g>
                  )}
                </g>
              );
            })}

            {/* Animated BFS Route Line */}
            {route.length > 0 && (
              <polyline
                className="iso-route-v2"
                points={[cell, ...route]
                  .map((idx) => {
                    const pt = cellToIsoPoint(idx);
                    return `${pt.x},${pt.y}`;
                  })
                  .join(" ")}
              />
            )}
          </svg>

          {/* Character & PreOn Guide Sprite Overlay */}
          <div
            className="iso-sprite-wrap-v2"
            style={{
              left: `${(character.x / 560) * 100}%`,
              top: `${(character.y / 352) * 100}%`,
            }}
            aria-hidden="true"
          >
            <span className="guide-bubble">{bubbleText}</span>
            <div className="sprite-row">
              {guided && <GuideCharacter mood="moving" size={32} />}
              <span className="sprite-player-v2">{hire.name.slice(0, 1)}</span>
            </div>
          </div>
        </div>

        <div className="space-zone-buttons" aria-label="공간 빠른 이동">
          {SPACE_ROOMS.map((room) => {
            const count = room.zoneId
              ? hire.assignedActivities.filter((a) => a.zoneId === room.zoneId)
                  .length
              : 0;
            const doneCount = room.zoneId
              ? hire.assignedActivities.filter(
                  (a) =>
                    a.zoneId === room.zoneId && Boolean(hire.completions[a.id]),
                ).length
              : 0;
            const discovered = hire.discoveredSpaces.includes(room.id);
            return (
              <button
                key={room.id}
                type="button"
                className={`btn btn-secondary btn-sm ${
                  cell === room.cell ? "btn-active-zone" : ""
                }`}
                onClick={() => moveToCell(room.cell, false, room.label)}
              >
                {room.shortTag}{" "}
                {room.category === "mission"
                  ? `(${doneCount}/${count})`
                  : discovered
                    ? "★"
                    : "· 안내"}
              </button>
            );
          })}
        </div>
      </div>

      <div className="em-card space-guide-panel">
        <div
          className="card-header space-panel-header"
          style={{ marginBottom: 10 }}
        >
          <div>
            <span className="pill pill-brand">
              {currentRoom ? currentRoom.subtitle : "오피스 이동 중"}
            </span>
            <h3 style={{ marginTop: 6 }}>
              {currentRoom ? currentRoom.label : "오피스 통로 이동 중"}
            </h3>
            <p className="muted">
              {currentRoom?.detail ??
                "목적지로 이동 중이에요. 도착하면 공간 정보와 연결된 미션이 열립니다."}
            </p>
          </div>
        </div>

        <div className="status-banner" role="status">
          <strong>안내:</strong> {message}
        </div>

        <div className="guide-actions-row">
          {guided ? (
            <button
              type="button"
              className="btn btn-danger"
              onClick={stopGuide}
            >
              동행 중단
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              disabled={!canRequestGuide}
              onClick={() => setConsentOpen(true)}
            >
              {recommended
                ? `Guide 동행 요청 (${recommendedRoom.shortTag} 이동)`
                : "모든 배정 미션 완료됨"}
            </button>
          )}
        </div>

        {currentRoom && (
          <div className="space-discovery-card">
            <div className="mission-item-badges">
              <span className="pill pill-info">
                <IconCheck size={12} /> 공간 발견 정보
              </span>
            </div>
            <p>{currentRoom.discoveryNote}</p>
          </div>
        )}

        <div className="zone-missions-box">
          <h4>이 공간의 온보딩 활동 ({roomActivities.length}건)</h4>
          {roomActivities.length === 0 ? (
            <p className="muted">
              {currentRoom?.category === "culture"
                ? "이 공간은 회사 문화와 지원 안내를 확인하는 탐험 공간이에요. 다른 미션 구역으로 이동해 학습을 이어갈 수 있어요."
                : "현재 위치에 연결된 미션이 없습니다. 위 공간 버튼이나 ‘Guide 동행 요청’을 눌러 이동해 보세요."}
            </p>
          ) : (
            <ul className="zone-mission-list">
              {roomActivities.map((act) => {
                const completion: CompletionRecord | undefined =
                  hire.completions[act.id];
                return (
                  <li key={act.id} className="zone-mission-item">
                    <div>
                      <div className="mission-item-badges">
                        <span
                          className={`pill ${act.required ? "pill-brand" : "pill-muted"}`}
                        >
                          {act.required ? "필수" : "선택"}
                        </span>
                        <span className="pill pill-muted">유형 {act.kind}</span>
                        {act.ojtCode && (
                          <span className="pill pill-accent">
                            {act.ojtCode}
                          </span>
                        )}
                        {completion ? (
                          <span className="pill pill-success">
                            완료됨 (
                            {completion.channel === "space"
                              ? "가상 오피스"
                              : "일반 여정"}
                            )
                          </span>
                        ) : (
                          <span className="pill pill-warn">미완료</span>
                        )}
                      </div>
                      <strong>{act.title}</strong>
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => onLaunchMission(act.id)}
                    >
                      {completion ? "복습하기" : "미션 시작"}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {consentOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="guide-modal-title"
        >
          <div className="modal-card">
            <div className="guide-modal-head">
              <GuideCharacter mood="guiding" size={48} />
              <h3 id="guide-modal-title">Guide와 함께 이동할까요?</h3>
            </div>
            <p className="muted">
              다음 추천 활동(
              <strong>{recommended?.title ?? recommendedRoom.label}</strong>)이
              있는 <strong>{recommendedRoom.label}</strong>까지 안내합니다. 이동
              중 언제든 ‘동행 중단’을 누를 수 있습니다.
            </p>
            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setConsentOpen(false)}
              >
                취소
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setConsentOpen(false);
                  moveToCell(recommendedRoom.cell, true, recommendedRoom.label);
                }}
              >
                함께 이동
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
