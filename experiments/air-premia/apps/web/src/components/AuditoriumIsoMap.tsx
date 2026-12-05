import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from "react";
import { AirGuideRobot } from "./GuideCharacter";
import {
  AUDITORIUM_EXAMPLE_NPCS,
  AUDITORIUM_HOTSPOTS,
  getAuditoriumSeat,
  type AuditoriumHotspot,
  type AuditoriumSeat,
} from "../demo/auditoriumMap";
import type { SyntheticHire, TeamMemberProfile } from "../demo/contracts";

const AUDITORIUM_ASPECT = 1376 / 768;
const MIN_ZOOM = 0.85;
const MAX_ZOOM = 2.2;
const DEFAULT_ZOOM = 1.05;

export interface AuditoriumIsoMapHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  resetView: () => void;
  centerOnAvatar: () => void;
}

interface AuditoriumIsoMapProps {
  hire: SyntheticHire;
  hrMember: TeamMemberProfile | null;
  companyName: string;
  programTitle: string;
  assignedSeat: AuditoriumSeat;
  avatarPos: { x: number; y: number };
  activeRoute: { id: string; x: number; y: number }[];
  isMoving: boolean;
  accompanying: boolean;
  arrivedAtSeat: boolean;
  onWalkToSeat: () => void;
  onSitDown: () => void;
  onSelectHotspot: (spot: AuditoriumHotspot) => void;
  onZoomChange?: (zoom: number) => void;
}

export const AuditoriumIsoMap = forwardRef<
  AuditoriumIsoMapHandle,
  AuditoriumIsoMapProps
>(function AuditoriumIsoMap(
  {
    hire,
    hrMember,
    companyName,
    programTitle,
    assignedSeat,
    avatarPos,
    activeRoute,
    isMoving,
    accompanying,
    arrivedAtSeat,
    onWalkToSeat,
    onSitDown,
    onSelectHotspot,
    onZoomChange,
  },
  ref,
) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [vpSize, setVpSize] = useState({ width: 1280, height: 760 });
  const [zoom, setZoom] = useState(DEFAULT_ZOOM);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const dragStartRef = useRef<{
    clientX: number;
    clientY: number;
    panX: number;
    panY: number;
    moved: boolean;
  } | null>(null);
  const pinchStartRef = useRef<{ dist: number; zoom: number } | null>(null);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setVpSize({ width: rect.width, height: rect.height });
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const vpAspect = vpSize.width / Math.max(1, vpSize.height);
  const baseWidth =
    vpAspect > AUDITORIUM_ASPECT
      ? vpSize.height * AUDITORIUM_ASPECT * 0.96
      : vpSize.width * 0.97;
  const worldW = Math.max(320, baseWidth);
  const worldH = worldW / AUDITORIUM_ASPECT;

  const clampPan = useCallback(
    (nextX: number, nextY: number, z: number) => {
      const scaledW = worldW * z;
      const scaledH = worldH * z;
      const maxPanX = Math.max(80, (scaledW - vpSize.width) / 2 + 120);
      const maxPanY = Math.max(60, (scaledH - vpSize.height) / 2 + 100);
      return {
        x: Math.max(-maxPanX, Math.min(maxPanX, nextX)),
        y: Math.max(-maxPanY, Math.min(maxPanY, nextY)),
      };
    },
    [vpSize.height, vpSize.width, worldH, worldW],
  );

  const updateZoom = useCallback(
    (updater: (prev: number) => number) => {
      setZoom((prev) => {
        const next = Math.max(
          MIN_ZOOM,
          Math.min(MAX_ZOOM, Number(updater(prev).toFixed(2))),
        );
        setPan((p) => clampPan(p.x, p.y, next));
        onZoomChange?.(next);
        return next;
      });
    },
    [clampPan, onZoomChange],
  );

  const centerOnAvatar = useCallback(() => {
    const targetZoom = Math.max(zoom, 1.25);
    const offsetX = -((avatarPos.x - 50) / 100) * worldW * targetZoom;
    const offsetY = -((avatarPos.y - 50) / 100) * worldH * targetZoom;
    setZoom(targetZoom);
    setPan(clampPan(offsetX, offsetY, targetZoom));
    onZoomChange?.(targetZoom);
  }, [avatarPos.x, avatarPos.y, clampPan, onZoomChange, worldH, worldW, zoom]);

  useImperativeHandle(
    ref,
    () => ({
      zoomIn: () => updateZoom((z) => z + 0.2),
      zoomOut: () => updateZoom((z) => z - 0.2),
      resetView: () => {
        setZoom(DEFAULT_ZOOM);
        setPan({ x: 0, y: 0 });
        onZoomChange?.(DEFAULT_ZOOM);
      },
      centerOnAvatar,
    }),
    [centerOnAvatar, onZoomChange, updateZoom],
  );

  function handleWheel(e: ReactWheelEvent<HTMLDivElement>) {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.14 : -0.14;
    updateZoom((z) => z + delta);
  }

  function handlePointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest("button")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[0]!.x - pts[1]!.x, pts[0]!.y - pts[1]!.y);
      pinchStartRef.current = { dist, zoom };
      dragStartRef.current = null;
      return;
    }

    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      panX: pan.x,
      panY: pan.y,
      moved: false,
    };
  }

  function handlePointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[0]!.x - pts[1]!.x, pts[0]!.y - pts[1]!.y);
      const ratio = dist / Math.max(1, pinchStartRef.current.dist);
      updateZoom(() => pinchStartRef.current!.zoom * ratio);
      return;
    }

    const drag = dragStartRef.current;
    if (!drag) return;
    const dx = e.clientX - drag.clientX;
    const dy = e.clientY - drag.clientY;
    if (!drag.moved && Math.hypot(dx, dy) > 5) {
      drag.moved = true;
      setIsDragging(true);
    }
    if (drag.moved) {
      setPan(clampPan(drag.panX + dx, drag.panY + dy, zoom));
    }
  }

  function handlePointerUp(e: ReactPointerEvent<HTMLDivElement>) {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }
    dragStartRef.current = null;
    setIsDragging(false);
  }

  const trailPoints =
    activeRoute.length > 0
      ? [
          `${avatarPos.x},${avatarPos.y}`,
          ...activeRoute.map((pt) => `${pt.x},${pt.y}`),
        ].join(" ")
      : "";

  const guidePos = {
    x: Math.max(12, avatarPos.x - 3.6),
    y: Math.min(86, avatarPos.y + 3.2),
  };

  return (
    <div
      ref={viewportRef}
      className={`vo-viewport-v31 aud-iso-viewport ${isDragging ? "vo-dragging" : ""}`}
      role="application"
      aria-label={`${companyName} 가상 대강의장 2.5D 전체 보기 — 지정 좌석 ${assignedSeat.id}`}
      onWheel={handleWheel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      <div
        className="vo-world-v31 aud-iso-world"
        style={{
          width: `${worldW}px`,
          height: `${worldH}px`,
          transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
        }}
      >
        {/* Semi-Photorealistic Architectural Auditorium Base Layer */}
        <img
          src="/media/hanbit-auditorium-iso.jpg"
          alt={`${companyName} 2.5D 가상 대강의장`}
          className="vo-env-image vo-env-image-v31"
          draggable={false}
        />

        {/* Miniature Live LED Screen Overlay on Stage Wall */}
        <div className="aud-iso-mini-screen" aria-hidden="true">
          <span className="aud-iso-mini-kicker">{companyName}</span>
          <strong>{programTitle}</strong>
        </div>

        {/* Animated Aisle Walking Path (Zero Seat/Furniture Clipping) */}
        {trailPoints && (
          <svg
            className="vo-path-layer"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <polyline points={trailPoints} className="vo-path-line" />
          </svg>
        )}

        {/* HR Presenter at Podium */}
        {hrMember && (
          <div
            className="aud-iso-presenter"
            style={{ left: "61.4%", top: "30.8%" }}
            title={`${hrMember.name} · ${hrMember.relation} (진행)`}
          >
            <img src={hrMember.photo} alt={hrMember.name} />
            <span>{hrMember.name} · 진행</span>
          </div>
        )}

        {/* Illustrative Example Colleague Attendees (Explicitly non-live visual atmosphere) */}
        {AUDITORIUM_EXAMPLE_NPCS.map((npc) => {
          const seat = getAuditoriumSeat(npc.seatId);
          return (
            <span
              key={npc.id}
              className="aud-iso-npc-dot"
              style={{
                left: `${seat.x}%`,
                top: `${seat.y}%`,
                background: npc.color,
              }}
              aria-hidden="true"
              title={`${npc.label} (${npc.seatId})`}
            >
              {npc.initial}
            </span>
          );
        })}

        {/* Clickable Architectural Zone Hotspots */}
        {AUDITORIUM_HOTSPOTS.map((spot) => (
          <button
            key={spot.id}
            type="button"
            className="aud-hotspot-pin"
            style={{ left: `${spot.x}%`, top: `${spot.y}%` }}
            onClick={(e) => {
              e.stopPropagation();
              onSelectHotspot(spot);
            }}
            aria-label={`${spot.label} 안내 보기`}
          >
            <span className="aud-hotspot-dot" aria-hidden="true" />
            <span>{spot.shortTag}</span>
          </button>
        ))}

        {/* Dynamic Personal Assigned Seat Highlight (e.g. D-07) */}
        <button
          type="button"
          className={`aud-seat-marker ${arrivedAtSeat ? "aud-seat-arrived" : ""}`}
          style={{ left: `${assignedSeat.x}%`, top: `${assignedSeat.y}%` }}
          onClick={(e) => {
            e.stopPropagation();
            if (arrivedAtSeat) {
              onSitDown();
            } else {
              onWalkToSeat();
            }
          }}
          aria-label={
            arrivedAtSeat
              ? `내 지정 좌석 ${assignedSeat.id}에 착석하기`
              : `내 지정 좌석 ${assignedSeat.id}로 이동하기`
          }
        >
          <span className="aud-seat-ring" aria-hidden="true" />
          <span className="aud-seat-badge">
            내 좌석 <strong>{assignedSeat.id}</strong>
          </span>
        </button>

        {/* Sit-Down Callout right beside Seat upon Arrival */}
        {arrivedAtSeat && !isMoving && (
          <div
            className="aud-sit-callout"
            style={{
              left: `${assignedSeat.x}%`,
              top: `${Math.max(12, assignedSeat.y - 9.5)}%`,
            }}
          >
            <button
              type="button"
              className="btn btn-primary btn-sm aud-sit-btn"
              onClick={(e) => {
                e.stopPropagation();
                onSitDown();
              }}
            >
              {assignedSeat.id} 자리에 착석하기 →
            </button>
          </div>
        )}

        {/* Accompanying PreOn Guide Character */}
        {accompanying && (
          <div
            className={`vo-actor vo-actor-guide ${isMoving ? "vo-actor-walking" : ""}`}
            style={{
              left: `${guidePos.x}%`,
              top: `${guidePos.y}%`,
              zIndex: 82,
            }}
            aria-hidden="true"
          >
            <span className="vo-token-shadow" aria-hidden="true" />
            <span className="vo-guide-disc">
              <AirGuideRobot />
              <span className="vo-guide-beacon" aria-hidden="true" />
            </span>
            <span className="vo-actor-caption vo-actor-caption-guide">
              PreOn Guide
            </span>
          </div>
        )}

        {/* Employee Avatar */}
        <div
          className={`vo-actor vo-actor-player ${isMoving ? "vo-actor-walking" : ""}`}
          style={{
            left: `${avatarPos.x}%`,
            top: `${avatarPos.y}%`,
            zIndex: 86,
          }}
          aria-label={`내 아바타 (${hire.name})`}
        >
          <span
            className="vo-token-shadow vo-token-shadow-lg"
            aria-hidden="true"
          />
          <span className="vo-employee-disc">
            <span className="vo-employee-initial">{hire.name.slice(0, 1)}</span>
          </span>
          <span className="vo-actor-caption">나 ({hire.name})</span>
        </div>
      </div>
    </div>
  );
});
