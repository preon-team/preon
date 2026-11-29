import { useEffect, useState } from "react";
import type { CompletionRecord, JourneyActivity } from "../demo/contracts";
import { nextRecommendedActivity } from "../demo/helpers";
import {
  cellToIsoPoint,
  findShortestPath,
  GRID_SIZE,
  SPACE_ROOMS,
  WALL_CELLS,
} from "../demo/spaceMap";
import type { SyntheticHire } from "../demo/contracts";

interface SpaceMapProps {
  hire: SyntheticHire;
  onLaunchMission: (activityId: string) => void;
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
          <span className="pill pill-info">SVG + DOM · BFS 경로</span>
        </div>

        <div className="space-map-frame">
          <svg
            viewBox="0 0 480 260"
            role="img"
            aria-label="한빛테크 6x6 가상 오피스 지도"
          >
            {Array.from({ length: GRID_SIZE * GRID_SIZE }, (_, index) => {
              const { x, y } = cellToIsoPoint(index);
              const isWall = WALL_CELLS.has(index);
              const room = SPACE_ROOMS.find((r) => r.cell === index);
              const hasPending = room
                ? hire.assignedActivities.some(
                    (a) => a.zoneId === room.zoneId && !hire.completions[a.id],
                  )
                : false;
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
                      <circle
                        cx={x}
                        cy={y - 2}
                        r={5}
                        className={
                          hasPending ? "iso-dot-pending" : "iso-dot-done"
                        }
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
                    <path
                      className="iso-wall"
                      d={`M${x - 34} ${y} v-18 l34 17 34 -17 v18 l-34 17z`}
                    />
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
              top: `${(character.y / 260) * 100}%`,
            }}
            aria-hidden="true"
          >
            {guided && <span className="sprite-guide">G</span>}
            <span className="sprite-player">나</span>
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
          <strong>Guide 상태:</strong> {message}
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
