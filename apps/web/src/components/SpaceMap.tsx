import type { MouseEvent } from "react";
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

interface SpaceMapProps {
  hire: SyntheticHire;
  teamMembers: TeamMemberProfile[];
  currentWaypointId: string;
  selectedRoomId: SpaceRoom["id"];
  activeRouteIds: string[];
  accompanying: boolean;
  isMoving: boolean;
  onSelectRoom: (room: SpaceRoom) => void;
  onWalkToWaypoint: (waypointId: string) => void;
}

export function SpaceMap({
  hire,
  teamMembers,
  currentWaypointId,
  selectedRoomId,
  activeRouteIds,
  accompanying,
  isMoving,
  onSelectRoom,
  onWalkToWaypoint,
}: SpaceMapProps) {
  const avatarWp = getWaypoint(currentWaypointId);

  const memberById = new Map(teamMembers.map((m) => [m.id, m]));

  // Subtle guide companion trails gracefully beside the employee when accompanying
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

  function handleFloorClick(e: MouseEvent<HTMLDivElement>) {
    const target = e.target as HTMLElement;
    if (target.closest("button")) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const clickX = ((e.clientX - rect.left) / rect.width) * 100;
    const clickY = ((e.clientY - rect.top) / rect.height) * 100;
    const nearest = findNearestWaypoint(clickX, clickY);
    onWalkToWaypoint(nearest.id);
  }

  return (
    <div
      className="vo-stage"
      onClick={handleFloorClick}
      role="region"
      aria-label="한빛테크 2.5D 가상 오피스 공간 지도"
    >
      {/* LAYER 1: High-resolution semi-photorealistic isometric cutaway environment */}
      <img
        src="/media/hanbit-office.jpg"
        alt="한빛테크 2.5D 가상 오피스 건축 아이소메트릭 전경"
        className="vo-env-image"
        draggable={false}
      />

      {/* LAYER 2: Invisible architectural corridor navigation path (shown subtly ONLY while moving) */}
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

      {/* LAYER 3A: Resident Team NPCs (real studio portraits positioned in their rooms) */}
      {SPACE_ROOMS.map((room) => {
        if (!room.npcId || room.npcX === undefined || room.npcY === undefined) {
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
          <span className="vo-employee-initial">{hire.name.slice(0, 1)}</span>
        </span>
        <span className="vo-actor-caption">나 ({hire.name})</span>
      </div>

      {/* LAYER 3C: Movable PreOn Guide Companion (ONLY visible during consent-approved accompaniment) */}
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

      {/* LAYER 4: Subtle Frosted Room Hotspot Pins */}
      {SPACE_ROOMS.map((room) => {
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
    </div>
  );
}
