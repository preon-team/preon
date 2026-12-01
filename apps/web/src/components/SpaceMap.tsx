import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
} from "react";
import type {
  JourneyActivity,
  SyntheticHire,
  TeamMemberProfile,
} from "../demo/contracts";
import {
  findNearestWaypoint,
  getWaypoint,
  SPACE_ROOMS,
  type SpaceRoom,
} from "../demo/spaceMap";

const OFFICE_ASPECT = 16 / 9;
const MIN_ZOOM = 0.85;
const MAX_ZOOM = 2.2;

export interface SpaceMapHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  resetView: () => void;
  centerOnAvatar: () => void;
}

interface SpaceMapProps {
  hire: SyntheticHire;
  teamMembers: TeamMemberProfile[];
  rooms?: ReadonlyArray<SpaceRoom>;
  currentWaypointId: string;
  selectedRoomId: SpaceRoom["id"] | null;
  activeRouteIds: string[];
  accompanying: boolean;
  isMoving: boolean;
  onSelectRoom: (room: SpaceRoom) => void;
  onWalkToWaypoint: (waypointId: string) => void;
  onEnterAuditoriumPortal?: () => void;
  auditoriumPending?: boolean;
  enteringPortal?: boolean;
  onZoomChange?: (zoom: number) => void;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export const SpaceMap = forwardRef<SpaceMapHandle, SpaceMapProps>(
  function SpaceMap(
    {
      hire,
      teamMembers,
      rooms = SPACE_ROOMS,
      currentWaypointId,
      selectedRoomId,
      activeRouteIds,
      accompanying,
      isMoving,
      onSelectRoom,
      onWalkToWaypoint,
      onEnterAuditoriumPortal,
      auditoriumPending = false,
      enteringPortal = false,
      onZoomChange,
    },
    ref,
  ) {
    const viewportRef = useRef<HTMLDivElement | null>(null);
    const worldRef = useRef<HTMLDivElement | null>(null);

    const [viewportSize, setViewportSize] = useState({
      width: 1280,
      height: 720,
    });
    const [zoom, setZoom] = useState(1.06);
    const [pan, setPan] = useState({ x: 0, y: 0 });
    const [isDragging, setIsDragging] = useState(false);

    // Track active pointers for drag-pan and 2-finger pinch-to-zoom
    const pointersRef = useRef<Map<number, { x: number; y: number }>>(
      new Map(),
    );
    const dragStartRef = useRef<{
      x: number;
      y: number;
      panX: number;
      panY: number;
      moved: boolean;
    } | null>(null);
    const pinchStartRef = useRef<{ dist: number; zoom: number } | null>(null);
    const suppressNextClickRef = useRef(false);

    const avatarWp = getWaypoint(currentWaypointId);
    const memberById = new Map(teamMembers.map((m) => [m.id, m]));

    // Measure viewport dynamically on resize so original 16:9 aspect ratio is ALWAYS preserved
    useEffect(() => {
      const el = viewportRef.current;
      if (!el) return;
      const update = () => {
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          setViewportSize({ width: rect.width, height: rect.height });
        }
      };
      update();
      const ro = new ResizeObserver(update);
      ro.observe(el);
      return () => ro.disconnect();
    }, []);

    // Compute exact distortion-free 16:9 world dimensions that fill the viewport comfortably
    const vpAspect = viewportSize.width / Math.max(1, viewportSize.height);
    let worldW: number;
    let worldH: number;
    if (viewportSize.width <= 768) {
      // On mobile portrait, render a comfortable pannable landscape canvas
      worldH = Math.max(viewportSize.height * 0.88, 520);
      worldW = worldH * OFFICE_ASPECT;
    } else if (vpAspect >= OFFICE_ASPECT) {
      // Wider than 16:9: fill height cleanly while keeping full office visible
      worldH = viewportSize.height * 0.98;
      worldW = worldH * OFFICE_ASPECT;
    } else {
      // Taller than 16:9: fill width cleanly
      worldW = viewportSize.width * 0.98;
      worldH = worldW / OFFICE_ASPECT;
    }

    const clampPan = useCallback(
      (nextX: number, nextY: number, nextZoom: number) => {
        const scaledW = worldW * nextZoom;
        const scaledH = worldH * nextZoom;
        const maxX = Math.max(120, (scaledW - viewportSize.width) / 2 + 120);
        const maxY = Math.max(90, (scaledH - viewportSize.height) / 2 + 90);
        return {
          x: clamp(nextX, -maxX, maxX),
          y: clamp(nextY, -maxY, maxY),
        };
      },
      [viewportSize.height, viewportSize.width, worldH, worldW],
    );

    const applyZoom = useCallback(
      (nextZoomRaw: number) => {
        const nextZoom = clamp(
          Number(nextZoomRaw.toFixed(2)),
          MIN_ZOOM,
          MAX_ZOOM,
        );
        setZoom(nextZoom);
        setPan((prev) => clampPan(prev.x, prev.y, nextZoom));
        onZoomChange?.(nextZoom);
      },
      [clampPan, onZoomChange],
    );

    const centerOnAvatar = useCallback(() => {
      const targetZoom = Math.max(zoom, 1.25);
      const offsetX = ((50 - avatarWp.x) / 100) * worldW * targetZoom;
      const offsetY = ((50 - avatarWp.y) / 100) * worldH * targetZoom;
      setZoom(targetZoom);
      setPan(clampPan(offsetX, offsetY, targetZoom));
      onZoomChange?.(targetZoom);
    }, [avatarWp.x, avatarWp.y, clampPan, onZoomChange, worldH, worldW, zoom]);

    const resetView = useCallback(() => {
      const defaultZoom = viewportSize.width <= 768 ? 1 : 1.04;
      setZoom(defaultZoom);
      setPan({ x: 0, y: 0 });
      onZoomChange?.(defaultZoom);
    }, [onZoomChange, viewportSize.width]);

    useImperativeHandle(
      ref,
      () => ({
        zoomIn: () => applyZoom(zoom + 0.2),
        zoomOut: () => applyZoom(zoom - 0.2),
        resetView,
        centerOnAvatar,
      }),
      [applyZoom, centerOnAvatar, resetView, zoom],
    );

    // Mouse wheel zoom (non-passive so wheel zooms map instead of scrolling page)
    useEffect(() => {
      const el = viewportRef.current;
      if (!el) return;
      const onWheel = (e: WheelEvent) => {
        e.preventDefault();
        const delta = e.deltaY < 0 ? 0.14 : -0.14;
        setZoom((prev) => {
          const next = clamp(
            Number((prev + delta).toFixed(2)),
            MIN_ZOOM,
            MAX_ZOOM,
          );
          setPan((p) => clampPan(p.x, p.y, next));
          onZoomChange?.(next);
          return next;
        });
      };
      el.addEventListener("wheel", onWheel, { passive: false });
      return () => el.removeEventListener("wheel", onWheel);
    }, [clampPan, onZoomChange]);

    function handlePointerDown(e: PointerEvent<HTMLDivElement>) {
      const target = e.target as HTMLElement;
      if (target.closest("button")) return;
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      e.currentTarget.setPointerCapture(e.pointerId);

      if (pointersRef.current.size === 1) {
        dragStartRef.current = {
          x: e.clientX,
          y: e.clientY,
          panX: pan.x,
          panY: pan.y,
          moved: false,
        };
        pinchStartRef.current = null;
      } else if (pointersRef.current.size === 2) {
        const pts = [...pointersRef.current.values()];
        const dist = Math.hypot(pts[0]!.x - pts[1]!.x, pts[0]!.y - pts[1]!.y);
        pinchStartRef.current = { dist: Math.max(1, dist), zoom };
        dragStartRef.current = null;
      }
    }

    function handlePointerMove(e: PointerEvent<HTMLDivElement>) {
      if (!pointersRef.current.has(e.pointerId)) return;
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (pointersRef.current.size === 2 && pinchStartRef.current) {
        const pts = [...pointersRef.current.values()];
        const dist = Math.hypot(pts[0]!.x - pts[1]!.x, pts[0]!.y - pts[1]!.y);
        const ratio = dist / pinchStartRef.current.dist;
        applyZoom(pinchStartRef.current.zoom * ratio);
        suppressNextClickRef.current = true;
        return;
      }

      if (pointersRef.current.size === 1 && dragStartRef.current) {
        const dx = e.clientX - dragStartRef.current.x;
        const dy = e.clientY - dragStartRef.current.y;
        if (Math.hypot(dx, dy) > 6) {
          dragStartRef.current.moved = true;
          setIsDragging(true);
          setPan(
            clampPan(
              dragStartRef.current.panX + dx,
              dragStartRef.current.panY + dy,
              zoom,
            ),
          );
        }
      }
    }

    function handlePointerUp(e: PointerEvent<HTMLDivElement>) {
      pointersRef.current.delete(e.pointerId);
      if (dragStartRef.current?.moved) {
        suppressNextClickRef.current = true;
      }
      if (pointersRef.current.size < 2) {
        pinchStartRef.current = null;
      }
      if (pointersRef.current.size === 0) {
        dragStartRef.current = null;
        setIsDragging(false);
      }
    }

    // Unified coordinate conversion: worldRef.getBoundingClientRect() already includes
    // exact current pan & zoom so floor clicks stay 100% aligned at every zoom/resize!
    function handleFloorClick(e: MouseEvent<HTMLDivElement>) {
      if (suppressNextClickRef.current) {
        suppressNextClickRef.current = false;
        return;
      }
      const target = e.target as HTMLElement;
      if (target.closest("button")) return;
      const worldEl = worldRef.current;
      if (!worldEl) return;
      const rect = worldEl.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const clickX = ((e.clientX - rect.left) / rect.width) * 100;
      const clickY = ((e.clientY - rect.top) / rect.height) * 100;
      if (clickX < 0 || clickX > 100 || clickY < 0 || clickY > 100) return;
      const nearest = findNearestWaypoint(clickX, clickY);
      onWalkToWaypoint(nearest.id);
    }

    const guideX = Math.min(91, avatarWp.x + 6.4);
    const guideY = Math.min(86, avatarWp.y + 2.4);

    const trailPoints =
      activeRouteIds.length > 0
        ? [avatarWp, ...activeRouteIds.map(getWaypoint)]
        : [];
    const trailPolyline = trailPoints.map((pt) => `${pt.x},${pt.y}`).join(" ");

    function getRoomMissionStats(room: SpaceRoom): {
      total: number;
      pending: number;
      activities: JourneyActivity[];
    } {
      if (!room.zoneId) return { total: 0, pending: 0, activities: [] };
      const activities = hire.assignedActivities.filter(
        (a) => a.zoneId === room.zoneId,
      );
      const pending = activities.filter((a) => !hire.completions[a.id]).length;
      return { total: activities.length, pending, activities };
    }

    return (
      <div
        ref={viewportRef}
        className={`vo-viewport-v31 ${isDragging ? "vo-dragging" : ""}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onClick={handleFloorClick}
        role="region"
        aria-label="한빛테크 전체 화면 2.5D 가상 오피스"
      >
        <div
          ref={worldRef}
          className="vo-world-v31"
          data-zoom={zoom}
          style={{
            width: `${worldW}px`,
            height: `${worldH}px`,
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
          }}
        >
          {/* LAYER 1: Original Semi-Photorealistic Isometric Office (aspect ratio locked) */}
          <img
            src="/media/hanbit-office.jpg"
            alt="한빛테크 2.5D 가상 오피스 건축 아이소메트릭 전경"
            className="vo-env-image vo-env-image-v31"
            draggable={false}
          />

          {/* LAYER 2: Corridor Navigation Trail */}
          {trailPoints.length > 1 && (
            <svg
              className="vo-path-layer"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <polyline points={trailPolyline} className="vo-path-line" />
              <circle
                cx={trailPoints[trailPoints.length - 1]!.x}
                cy={trailPoints[trailPoints.length - 1]!.y}
                r="1.15"
                className="vo-path-dest"
              />
            </svg>
          )}

          {/* LAYER 3A: Resident Team NPCs */}
          {rooms.map((room) => {
            if (
              !room.npcId ||
              room.npcX === undefined ||
              room.npcY === undefined
            ) {
              return null;
            }
            const member = memberById.get(room.npcId);
            if (!member) return null;
            return (
              <button
                key={`npc-${room.id}`}
                type="button"
                className="vo-npc-token"
                style={{
                  left: `${room.npcX}%`,
                  top: `${room.npcY}%`,
                  zIndex: Math.round(room.npcY),
                }}
                onClick={(ev) => {
                  ev.stopPropagation();
                  onSelectRoom(room);
                }}
                aria-label={`${member.name} ${member.relation} (${room.label}) 만나기`}
              >
                <span className="vo-token-shadow" aria-hidden="true" />
                <span className="vo-npc-ring">
                  <img src={member.photo} alt={member.name} />
                </span>
                <span className="vo-npc-tag">
                  {member.name} · {member.relation}
                </span>
              </button>
            );
          })}

          {/* LAYER 3B: Movable Employee Character */}
          <div
            className={`vo-actor vo-actor-employee ${isMoving ? "vo-actor-walking" : ""}`}
            style={{
              left: `${avatarWp.x}%`,
              top: `${avatarWp.y}%`,
              zIndex: Math.round(avatarWp.y) + 12,
            }}
            data-waypoint={avatarWp.id}
            aria-label={`${hire.name} 현재 위치`}
          >
            <span
              className="vo-token-shadow vo-token-shadow-lg"
              aria-hidden="true"
            />
            <span className="vo-employee-disc">
              <span className="vo-employee-initial">
                {hire.name.slice(0, 1)}
              </span>
            </span>
            <span className="vo-actor-caption">나 ({hire.name})</span>
          </div>

          {/* LAYER 3C: Movable PreOn Guide Companion (during consent-approved accompaniment) */}
          {accompanying && (
            <div
              className={`vo-actor vo-actor-guide ${isMoving ? "vo-actor-walking" : ""}`}
              style={{
                left: `${guideX}%`,
                top: `${guideY}%`,
                zIndex: Math.round(guideY) + 11,
              }}
              aria-label="PreOn Guide 동행 캐릭터"
            >
              <span className="vo-token-shadow" aria-hidden="true" />
              <span className="vo-guide-disc">
                <img src="/media/guide-avatar.jpg" alt="PreOn Guide" />
                <span className="vo-guide-beacon" aria-hidden="true" />
              </span>
              <span className="vo-actor-caption vo-actor-caption-guide">
                PreOn Guide
              </span>
            </div>
          )}

          {/* LAYER 4: Frosted Room Hotspot Pins */}
          {rooms.map((room) => {
            const stats = getRoomMissionStats(room);
            const isSelected = selectedRoomId === room.id;
            const isHere = avatarWp.roomId === room.id;
            const isDiscovered = hire.discoveredSpaces.includes(room.id);

            return (
              <button
                key={room.id}
                type="button"
                className={`vo-room-pin ${isSelected ? "vo-room-pin-active" : ""} ${isHere ? "vo-room-pin-here" : ""}`}
                style={{
                  left: `${room.pinX}%`,
                  top: `${room.pinY}%`,
                  zIndex: isSelected ? 120 : 95,
                }}
                onClick={(ev) => {
                  ev.stopPropagation();
                  onSelectRoom(room);
                }}
                aria-pressed={isSelected}
              >
                <span
                  className={`vo-pin-dot ${
                    stats.pending > 0
                      ? "vo-pin-dot-mission"
                      : stats.total > 0 || isDiscovered
                        ? "vo-pin-dot-done"
                        : "vo-pin-dot-culture"
                  }`}
                  aria-hidden="true"
                />
                <span className="vo-pin-label">{room.shortTag}</span>
                {stats.pending > 0 && (
                  <span className="vo-pin-count">{stats.pending}</span>
                )}
              </button>
            );
          })}
          {/* LAYER 4B: Physical In-Office Portal to Virtual Auditorium (Hanbit Hall) */}
          {onEnterAuditoriumPortal && (
            <button
              type="button"
              className={`vo-auditorium-portal ${enteringPortal ? "vo-portal-active" : ""}`}
              style={{ left: "51.8%", top: "36.2%", zIndex: 102 }}
              onClick={(ev) => {
                ev.stopPropagation();
                onEnterAuditoriumPortal();
              }}
              aria-label="가상 대강의장 한빛홀 포탈로 이동하기"
              title="클릭하여 한빛홀 대강의장으로 이동"
            >
              <span className="vo-portal-ring" aria-hidden="true">
                <span className="vo-portal-core">⇧</span>
              </span>
              <span className="vo-portal-pill">
                <span className="vo-portal-title">대강의장 포탈</span>
                <span className="vo-portal-sub">한빛홀 ↗</span>
                {auditoriumPending && (
                  <span className="vo-portal-badge">환영식</span>
                )}
              </span>
            </button>
          )}
        </div>
      </div>
    );
  },
);
