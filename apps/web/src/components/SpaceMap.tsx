import { useEffect, useState } from "react";
import type {
  CompletionRecord,
  JourneyActivity,
  SyntheticHire,
  ZoneId,
} from "../demo/contracts";
import { nextRecommendedActivity } from "../demo/helpers";
import {
  cellToIsoPoint,
  findShortestPath,
  GRID_SIZE,
  SPACE_ROOMS,
  WALL_CELLS,
} from "../demo/spaceMap";

interface SpaceMapProps {
  hire: SyntheticHire;
  onLaunchMission: (activityId: string) => void;
}

function renderZoneLandmark(zoneId: ZoneId, x: number, y: number) {
  switch (zoneId) {
    case "lobby":
      // Reception desk + welcome sign
      return (
        <g className="iso-landmark" aria-hidden="true">
          <polygon
            points={`${x - 14},${y - 4} ${x},${y - 11} ${x + 14},${y - 4} ${x},${y + 3}`}
            fill="#d97706"
            stroke="#92400e"
            strokeWidth="0.9"
          />
          <rect
            x={x - 10}
            y={y - 14}
            width="20"
            height="6"
            rx="2"
            fill="#1e3a5f"
          />
          <line
            x1={x - 6}
            y1={y - 11}
            x2={x + 6}
            y2={y - 11}
            stroke="#93c5fd"
            strokeWidth="1.5"
          />
        </g>
      );
    case "team-library":
      // Isometric bookshelf + study table
      return (
        <g className="iso-landmark" aria-hidden="true">
          <rect
            x={x - 11}
            y={y - 17}
            width="22"
            height="13"
            rx="2"
            fill="#8b5cf6"
            stroke="#4c1d95"
            strokeWidth="0.9"
          />
          <line
            x1={x - 9}
            y1={y - 12}
            x2={x + 9}
            y2={y - 12}
            stroke="#ede9fe"
            strokeWidth="1.4"
          />
          <line
            x1={x - 9}
            y1={y - 8}
            x2={x + 9}
            y2={y - 8}
            stroke="#ddd6fe"
            strokeWidth="1.4"
          />
        </g>
      );
    case "ops-board":
      // Kanban request pinboard
      return (
        <g className="iso-landmark" aria-hidden="true">
          <rect
            x={x - 12}
            y={y - 18}
            width="24"
            height="14"
            rx="2"
            fill="#ffffff"
            stroke="#214fae"
            strokeWidth="1.2"
          />
          <rect x={x - 9} y={y - 15} width="5" height="4" fill="#fbbf24" />
          <rect x={x - 2} y={y - 15} width="5" height="4" fill="#60a5fa" />
          <rect x={x + 5} y={y - 15} width="4" height="4" fill="#34d399" />
          <rect x={x - 9} y={y - 9} width="9" height="3" fill="#e2e8f0" />
        </g>
      );
    case "handoff-lounge":
      // Round lounge table + chairs
      return (
        <g className="iso-landmark" aria-hidden="true">
          <ellipse
            cx={x}
            cy={y - 5}
            rx="12"
            ry="6"
            fill="#0d9488"
            stroke="#115e59"
            strokeWidth="1"
          />
          <circle cx={x - 13} cy={y - 4} r="3" fill="#f59e0b" />
          <circle cx={x + 13} cy={y - 4} r="3" fill="#f59e0b" />
          <circle cx={x} cy={y - 12} r="2.5" fill="#fef3c7" />
        </g>
      );
  }
}

export function SpaceMap({ hire, onLaunchMission }: SpaceMapProps) {
  const recommended = nextRecommendedActivity(hire);
  const recommendedRoom =
    SPACE_ROOMS.find((r) => r.zoneId === recommended?.zoneId) ??
    SPACE_ROOMS[2]!;

  const [movement, setMovement] = useState({
    cell: 0,
    route: [] as number[],
    guided: false,
    message:
      "오피스 구역을 클릭하거나 ‘Guide 동행 요청’으로 다음 미션 구역으로 이동하세요.",
  });
  const [consentOpen, setConsentOpen] = useState(false);

  const { cell, route, guided, message } = movement;
  const currentRoom = SPACE_ROOMS.find((item) => item.cell === cell) ?? null;
  const character = cellToIsoPoint(cell);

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
            : "목적지에 도착했어요. 아래 구역 미션을 바로 시작할 수 있어요.",
        };
      });
    }, 165);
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
        message: "목적지에 즉시 이동했습니다.",
      });
      return;
    }
    setMovement({
      cell,
      route: next,
      guided: withGuide,
      message: withGuide
        ? `Guide와 함께 ‘${targetLabel ?? "목표 구역"}’으로 이동 중이에요.`
        : `‘${targetLabel ?? "선택 위치"}’로 직접 이동 중이에요.`,
    });
  }

  const roomActivities: JourneyActivity[] = currentRoom
    ? hire.assignedActivities.filter((a) => a.zoneId === currentRoom.zoneId)
    : [];

  const bubbleText = guided
    ? `Guide 동행 중 · ${recommendedRoom.shortTag}`
    : currentRoom
      ? roomActivities.some((a) => !hire.completions[a.id])
        ? `${currentRoom.shortTag} 미션이 열렸어요!`
        : `${currentRoom.shortTag} 완료 구역`
      : "이동 중...";

  return (
    <div className="space-layout">
      <div className="card">
        <div className="card-header">
          <div>
            <h2>2.5D 가상 회사 탐험 (한빛테크 합성 오피스)</h2>
            <p className="muted">
              타일이나 구역 버튼을 클릭하면 BFS 경로로 이동합니다. 공간에서
              완료해도 일반 여정과 동일한 이수로 기록됩니다.
            </p>
          </div>
          <span className="pill pill-info">SVG + DOM · 4개 오피스 구역</span>
        </div>

        <div className="space-map-frame">
          <svg
            viewBox="0 -24 480 292"
            role="img"
            aria-label="한빛테크 6x6 가상 오피스 지도"
          >
            <defs>
              <linearGradient id="officeBg" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#f5f8eb" />
                <stop offset="100%" stopColor="#e8f1da" />
              </linearGradient>
            </defs>
            <rect y="-24" width="480" height="292" fill="url(#officeBg)" />

            {Array.from({ length: GRID_SIZE * GRID_SIZE }, (_, index) => {
              const { x, y } = cellToIsoPoint(index);
              const isWall = WALL_CELLS.has(index);
              const room = SPACE_ROOMS.find((r) => r.cell === index);
              const roomActs = room
                ? hire.assignedActivities.filter(
                    (a) => a.zoneId === room.zoneId,
                  )
                : [];
              const hasPending = roomActs.some((a) => !hire.completions[a.id]);
              const isCurrent = cell === index;

              return (
                <g
                  key={index}
                  className={isWall ? undefined : "iso-tile-clickable"}
                  onClick={() =>
                    !isWall && moveToCell(index, false, room?.label)
                  }
                >
                  <path
                    className={`iso-floor ${room ? "iso-floor-room" : ""} ${
                      isCurrent ? "iso-floor-active" : ""
                    }`}
                    d={`M${x} ${y - 17} l34 17 -34 17 -34 -17z`}
                  />
                  {room && (
                    <g>
                      {renderZoneLandmark(room.zoneId, x, y)}
                      <circle
                        cx={x + 17}
                        cy={y - 14}
                        r={6.5}
                        className={
                          hasPending ? "iso-dot-pending" : "iso-dot-done"
                        }
                      />
                      <text
                        x={x + 17}
                        y={y - 11.5}
                        textAnchor="middle"
                        className="iso-dot-symbol"
                      >
                        {hasPending ? "!" : "✓"}
                      </text>
                      <rect
                        x={x - 20}
                        y={y + 4}
                        width="40"
                        height="13"
                        rx="6"
                        fill="rgba(255,255,255,0.9)"
                        stroke="#b5c9a8"
                        strokeWidth="0.7"
                      />
                      <text
                        x={x}
                        y={y + 13}
                        textAnchor="middle"
                        className="iso-room-tag"
                      >
                        {room.shortTag}
                      </text>
                    </g>
                  )}
                  {isWall && (
                    <g>
                      <path
                        className="iso-wall"
                        d={`M${x - 34} ${y} v-18 l34 17 34 -17 v18 l-34 17z`}
                      />
                      <path
                        className="iso-wall-top"
                        d={`M${x} ${y - 35} l34 17 -34 17 -34 -17z`}
                      />
                    </g>
                  )}
                </g>
              );
            })}

            {route.length > 0 && (
              <polyline
                className="iso-route"
                points={[cell, ...route]
                  .map((idx) => {
                    const pt = cellToIsoPoint(idx);
                    return `${pt.x},${pt.y}`;
                  })
                  .join(" ")}
              />
            )}
          </svg>

          <div
            className="iso-sprite-wrap"
            style={{
              left: `${(character.x / 480) * 100}%`,
              top: `${((character.y + 24) / 292) * 100}%`,
            }}
            aria-hidden="true"
          >
            <span className="guide-bubble">{bubbleText}</span>
            <div className="sprite-row">
              {guided && <span className="sprite-guide">G</span>}
              <span className="sprite-player">나</span>
            </div>
          </div>
        </div>

        <div className="space-zone-buttons" aria-label="구역 빠른 이동">
          {SPACE_ROOMS.map((room) => {
            const count = hire.assignedActivities.filter(
              (a) => a.zoneId === room.zoneId,
            ).length;
            const doneCount = hire.assignedActivities.filter(
              (a) =>
                a.zoneId === room.zoneId && Boolean(hire.completions[a.id]),
            ).length;
            return (
              <button
                key={room.zoneId}
                type="button"
                className={`btn btn-secondary btn-sm ${
                  cell === room.cell ? "btn-active-zone" : ""
                }`}
                onClick={() => moveToCell(room.cell, false, room.label)}
              >
                {room.label} ({doneCount}/{count})
              </button>
            );
          })}
        </div>
      </div>

      <div className="card space-guide-panel">
        <div className="card-header">
          <div>
            <h3>
              {currentRoom
                ? `현재 구역 · ${currentRoom.label}`
                : "오피스 통로 이동 중"}
            </h3>
            <p className="muted">
              {currentRoom?.detail ??
                "지정한 구역으로 이동하고 있어요. 도착하면 해당 구역의 미션이 열립니다."}
            </p>
          </div>
        </div>

        <div className="status-banner" role="status">
          <strong>Guide 안내:</strong> {message}
        </div>

        <div className="guide-actions-row">
          {guided ? (
            <button
              type="button"
              className="btn btn-danger"
              onClick={() =>
                setMovement((prev) => ({
                  ...prev,
                  route: [],
                  guided: false,
                  message:
                    "Guide 동행을 중단했어요. 원하는 구역을 직접 클릭해 이동할 수 있어요.",
                }))
              }
            >
              동행 중단
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              disabled={
                !recommended ||
                (cell === recommendedRoom.cell && route.length === 0)
              }
              onClick={() => setConsentOpen(true)}
            >
              {recommended
                ? `Guide 동행 요청 (${recommendedRoom.shortTag}로 이동)`
                : "모든 필수·선택 미션 완료됨"}
            </button>
          )}
        </div>

        <div className="zone-missions-box">
          <h4>현재 구역의 배정 미션 ({roomActivities.length}건)</h4>
          {roomActivities.length === 0 ? (
            <p className="muted">
              이 위치에 연결된 미션이 없습니다. 위 구역 버튼이나 ‘Guide 동행
              요청’을 눌러 이동해 보세요.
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
                              ? "2.5D 공간"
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
            <h3 id="guide-modal-title">Guide와 함께 이동할까요?</h3>
            <p className="muted">
              다음 권장 미션(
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
