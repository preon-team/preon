import type { ZoneId } from "./contracts";

export type SpaceSpotId =
  | "lobby"
  | "hr-office"
  | "team-library"
  | "break-lounge"
  | "ops-board"
  | "handoff-lounge";

export interface NavWaypoint {
  id: string;
  /** Horizontal percentage (0..100) aligned to /media/air-spaces/hq.png */
  x: number;
  /** Vertical percentage (0..100) aligned to /media/air-spaces/hq.png */
  y: number;
  roomId?: SpaceSpotId | undefined;
}

export interface SpaceRoom {
  id: SpaceSpotId;
  zoneId: ZoneId | null;
  waypointId: string;
  /** Room label pin anchor (%) */
  pinX: number;
  pinY: number;
  /** Resident NPC position (%) if present */
  npcId?: string | undefined;
  npcX?: number | undefined;
  npcY?: number | undefined;
  label: string;
  shortTag: string;
  subtitle: string;
  detail: string;
  discoveryNote: string;
  category: "mission" | "culture";
}

/**
 * Spacious collision-free open-promenade navigation graph calibrated to the
 * expanded 16:9 isometric cutaway floorplan (/media/air-spaces/hq.png).
 * Wide central oak promenade + open room aisles let the employee stroll freely
 * between all 6 spaces and the Auditorium Portal without crossing partitions or desks.
 */
// Synthetic HQ scene (1672x941); not an actual corporate floor plan.
export const OFFICE_WAYPOINTS: ReadonlyArray<NavWaypoint> = [
  { id: "wp-lobby", x: 50, y: 76, roomId: "lobby" },
  { id: "wp-entry-foyer", x: 50, y: 91 },
  { id: "wp-prom-s", x: 33, y: 76 },
  { id: "wp-prom-w", x: 33, y: 54 },
  { id: "wp-prom-nw", x: 35, y: 42 },
  { id: "wp-prom-n", x: 38, y: 40 },
  { id: "wp-portal", x: 63, y: 43 },
  { id: "wp-prom-ne", x: 67, y: 43 },
  { id: "wp-prom-c", x: 50, y: 44 },
  { id: "wp-prom-e", x: 67, y: 61 },
  { id: "wp-prom-se", x: 69, y: 77 },
  { id: "wp-hr", x: 32, y: 35, roomId: "hr-office" },
  { id: "wp-edu", x: 73, y: 39, roomId: "handoff-lounge" },
  { id: "wp-proj-door", x: 63, y: 38 },
  { id: "wp-proj", x: 63, y: 32, roomId: "ops-board" },
  { id: "wp-lounge", x: 74, y: 76, roomId: "break-lounge" },
  { id: "wp-team", x: 30, y: 52, roomId: "team-library" },
  { id: "wp-team-w", x: 22, y: 52 },
  { id: "wp-team-nw", x: 30, y: 42 },
];
export const OFFICE_EDGES: ReadonlyArray<[string, string]> = [
  ["wp-entry-foyer", "wp-lobby"],
  ["wp-lobby", "wp-prom-s"],
  ["wp-prom-s", "wp-prom-w"],
  ["wp-prom-w", "wp-prom-nw"],
  ["wp-prom-nw", "wp-prom-n"],
  ["wp-prom-n", "wp-prom-c"],
  ["wp-prom-c", "wp-portal"],
  ["wp-portal", "wp-prom-ne"],
  ["wp-prom-ne", "wp-prom-e"],
  ["wp-prom-e", "wp-prom-se"],
  ["wp-prom-se", "wp-lounge"],
  ["wp-prom-nw", "wp-hr"],
  ["wp-prom-ne", "wp-edu"],
  ["wp-portal", "wp-proj-door"],
  ["wp-proj-door", "wp-proj"],
  ["wp-prom-w", "wp-team"],
  ["wp-team", "wp-team-w"],
  ["wp-team", "wp-team-nw"],
];

const WAYPOINT_MAP = new Map(OFFICE_WAYPOINTS.map((w) => [w.id, w]));

const ADJACENCY = (() => {
  const map = new Map<string, string[]>();
  for (const w of OFFICE_WAYPOINTS) {
    map.set(w.id, []);
  }
  for (const [a, b] of OFFICE_EDGES) {
    map.get(a)?.push(b);
    map.get(b)?.push(a);
  }
  return map;
})();

export function getWaypoint(id: string): NavWaypoint {
  return WAYPOINT_MAP.get(id) ?? OFFICE_WAYPOINTS[0]!;
}

/**
 * Find the best connected neighbor waypoint in a given screen direction (dx, dy)
 * for smooth WASD / Arrow-key keyboard exploration.
 */
export function findNeighborInDirection(
  fromId: string,
  dx: number,
  dy: number,
): string | null {
  const origin = WAYPOINT_MAP.get(fromId);
  if (!origin) return null;
  const neighbors = ADJACENCY.get(fromId) ?? [];
  let bestId: string | null = null;
  let bestScore = 0.25; // require clear directional alignment
  for (const nbId of neighbors) {
    const nb = WAYPOINT_MAP.get(nbId);
    if (!nb) continue;
    const vx = nb.x - origin.x;
    const vy = nb.y - origin.y;
    const len = Math.hypot(vx, vy);
    if (len < 0.01) continue;
    const dot = (vx / len) * dx + (vy / len) * dy;
    if (dot > bestScore) {
      bestScore = dot;
      bestId = nbId;
    }
  }
  return bestId;
}

/**
 * BFS shortest path across the collision-free corridor navigation graph.
 * Returns intermediate & destination waypoint IDs excluding `fromId`.
 */
export function findWaypointPath(fromId: string, toId: string): string[] {
  if (!WAYPOINT_MAP.has(fromId) || !WAYPOINT_MAP.has(toId)) return [];
  if (fromId === toId) return [];

  const parents = new Map<string, string>([[fromId, fromId]]);
  const queue = [fromId];

  for (let i = 0; i < queue.length; i += 1) {
    const current = queue[i];
    if (!current) continue;
    if (current === toId) {
      const route = [toId];
      let cursor = toId;
      while (cursor !== fromId) {
        const parent = parents.get(cursor);
        if (!parent) break;
        route.unshift(parent);
        cursor = parent;
      }
      return route.slice(1);
    }
    for (const neighbor of ADJACENCY.get(current) ?? []) {
      if (!parents.has(neighbor)) {
        parents.set(neighbor, current);
        queue.push(neighbor);
      }
    }
  }
  return [];
}

/**
 * Given a click at percentage coordinates (x, y) inside the office canvas,
 * returns the nearest reachable walkable waypoint ID.
 */
export function findNearestWaypoint(x: number, y: number): NavWaypoint {
  let best = OFFICE_WAYPOINTS[0]!;
  let bestDist = Number.POSITIVE_INFINITY;
  for (const wp of OFFICE_WAYPOINTS) {
    const dx = wp.x - x;
    const dy = wp.y - y;
    const dist = dx * dx + dy * dy;
    if (dist < bestDist) {
      bestDist = dist;
      best = wp;
    }
  }
  return best;
}

export const SPACE_ROOMS: ReadonlyArray<SpaceRoom> = [
  {
    id: "lobby",
    zoneId: "lobby",
    waypointId: "wp-lobby",
    pinX: 50,
    pinY: 59,
    label: "웰컴 로비 · 리셉션",
    shortTag: "로비",
    subtitle: "1층 · 에어프레미아 첫인사 & 방문 안내",
    detail:
      "에어프레미아의 일하는 방식과 온보딩 시작 안내를 확인할 수 있는 메인 리셉션 공간입니다.",
    discoveryNote:
      "매일 오전 10시 코어타임을 기준으로 유연하게 출근하며, 첫 출근 날 로비 데스크에서 출입증과 웰컴 키트를 수령해요.",
    category: "mission",
  },
  {
    id: "hr-office",
    zoneId: null,
    waypointId: "wp-hr",
    pinX: 23,
    pinY: 24,
    npcId: "mem-hr",
    npcX: 32,
    npcY: 35,
    label: "HR 오피스",
    shortTag: "HR 오피스",
    subtitle: "4층 · 피플팀 입사 지원 데스크",
    detail:
      "입사 서류, 장비 지급, 전자근로계약 등 온보딩 행정 문의를 지원하는 전용 오피스입니다.",
    discoveryNote:
      "피플팀 정민호 매니저가 입사 첫 달 적응을 전담 지원합니다. 급여·계약·보안 서류는 HR 전용 경로로 안전하게 처리돼요.",
    category: "culture",
  },
  {
    id: "team-library",
    zoneId: "team-library",
    waypointId: "wp-team",
    pinX: 18,
    pinY: 45,
    npcId: "mem-lead",
    npcX: 29,
    npcY: 52,
    label: "소속팀 업무 공간",
    shortTag: "팀 공간",
    subtitle: "2층 · 여객서비스 실습 공간",
    detail:
      "팀의 협업 방식과 문서 검토·피드백 반영 등 실무 협업 미션을 진행하는 업무 공간입니다.",
    discoveryNote:
      "서유진 팀장과 함께 매주 짧은 실행·리뷰를 진행하며, 모든 의사결정 근거는 팀 공유 보드에 투명하게 기록해요.",
    category: "mission",
  },
  {
    id: "break-lounge",
    zoneId: null,
    waypointId: "wp-lounge",
    pinX: 82,
    pinY: 46,
    npcId: "mem-buddy",
    npcX: 74,
    npcY: 76,
    label: "휴게 라운지 · 커피 바",
    shortTag: "휴게 라운지",
    subtitle: "1층 · 에스프레소 바 & 버디 티타임",
    detail:
      "동료들과 가볍게 커피를 나누며 팀 문화를 익히는 편안한 라운지 공간입니다.",
    discoveryNote:
      "버디 윤하늘 매니저와 함께 첫 주 웰컴 커피챗을 진행해요. 에스프레소 머신과 라운지 소파는 상시 자유롭게 이용할 수 있습니다.",
    category: "culture",
  },
  {
    id: "ops-board",
    zoneId: "ops-board",
    waypointId: "wp-proj",
    pinX: 52,
    pinY: 25,
    npcId: "mem-mentor",
    npcX: 63,
    npcY: 32,
    label: "프로젝트룸 · 요청 보드",
    shortTag: "프로젝트룸",
    subtitle: "3층 · 실무 요청 접수 & 칸반 협업",
    detail:
      "모호한 요청 접수(OJT-01) 등 실제 업무 요청을 해석하고 합의하는 유리 벽면 프로젝트룸입니다.",
    discoveryNote:
      "사수 박도현 매니저와 함께 일하는 공간입니다. 모호한 요청은 추측으로 시작하지 않고 목적·대상·산출물·기한 4가지를 먼저 합의해요.",
    category: "mission",
  },
  {
    id: "handoff-lounge",
    zoneId: "handoff-lounge",
    waypointId: "wp-edu",
    pinX: 79,
    pinY: 25,
    label: "교육 라운지 · 회의실",
    shortTag: "교육 라운지",
    subtitle: "4층 · 업무 인계 · 리뷰 & 세미나",
    detail:
      "업무 인계와 수신 확인(OJT-27) 및 심화 온보딩 세션을 진행하는 대형 회의 공간입니다.",
    discoveryNote:
      "업무 인계는 링크 전달로 끝내지 않고, 최종본·남은 과제·담당자의 명시적 수신 확인까지 남겨 안전하게 마무리합니다.",
    category: "mission",
  },
];

// Legacy grid helpers retained for backward compatibility with regression assertions
export const GRID_SIZE = 6;
export const WALL_CELLS = new Set([7, 8, 14, 20, 21, 27]);

export function findShortestPath(from: number, to: number): number[] {
  const isWalkable = (cell: number) =>
    Number.isInteger(cell) &&
    cell >= 0 &&
    cell < GRID_SIZE * GRID_SIZE &&
    !WALL_CELLS.has(cell);
  if (!isWalkable(from) || !isWalkable(to)) return [];
  const parents = new Map<number, number>([[from, from]]);
  const queue = [from];
  for (let i = 0; i < queue.length; i += 1) {
    const current = queue[i];
    if (current === undefined) continue;
    if (current === to) {
      const route = [to];
      let cursor = to;
      while (cursor !== from) {
        const parent = parents.get(cursor);
        if (parent === undefined) break;
        route.unshift(parent);
        cursor = parent;
      }
      return route.slice(1);
    }
    const col = current % GRID_SIZE;
    const neighbors = [
      col > 0 ? current - 1 : -1,
      col < GRID_SIZE - 1 ? current + 1 : -1,
      current - GRID_SIZE,
      current + GRID_SIZE,
    ];
    for (const next of neighbors) {
      if (isWalkable(next) && !parents.has(next)) {
        parents.set(next, current);
        queue.push(next);
      }
    }
  }
  return [];
}
