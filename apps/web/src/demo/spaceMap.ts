import type { ZoneId } from "./contracts";

export const GRID_SIZE = 6;
export const WALL_CELLS = new Set([7, 8, 14, 20, 21, 27]);

export interface SpaceRoom {
  zoneId: ZoneId;
  cell: number;
  label: string;
  shortTag: string;
  detail: string;
}

export const SPACE_ROOMS: ReadonlyArray<SpaceRoom> = [
  {
    zoneId: "lobby",
    cell: 0,
    label: "웰컴 로비",
    shortTag: "로비",
    detail: "기업 소개·일하는 방식과 온보딩 시작 안내를 확인해요.",
  },
  {
    zoneId: "team-library",
    cell: 5,
    label: "팀 자료실",
    shortTag: "자료실",
    detail: "팀 협업 방식·검토 요청 시뮬레이션 미션을 진행해요.",
  },
  {
    zoneId: "ops-board",
    cell: 30,
    label: "운영 요청 게시판",
    shortTag: "요청판",
    detail: "OJT-01 모호한 요청 접수 등 실무 요청 과제를 수행해요.",
  },
  {
    zoneId: "handoff-lounge",
    cell: 35,
    label: "인계 라운지",
    shortTag: "인계",
    detail: "OJT-27 업무 인계·수신 확인 및 자유 복습을 진행해요.",
  },
];

export function cellToIsoPoint(cell: number) {
  const column = cell % GRID_SIZE;
  const row = Math.floor(cell / GRID_SIZE);
  return {
    x: 240 + (column - row) * 34,
    y: 44 + (column + row) * 17,
  };
}

export function findShortestPath(from: number, to: number): number[] {
  const isWalkable = (cell: number) =>
    Number.isInteger(cell) &&
    cell >= 0 &&
    cell < GRID_SIZE * GRID_SIZE &&
    !WALL_CELLS.has(cell);

  if (!isWalkable(from) || !isWalkable(to)) {
    return [];
  }
  const parents = new Map<number, number>([[from, from]]);
  const queue = [from];

  for (let i = 0; i < queue.length; i += 1) {
    const current = queue[i];
    if (current === undefined) {
      continue;
    }
    if (current === to) {
      const route = [to];
      let cursor = to;
      while (cursor !== from) {
        const parent = parents.get(cursor);
        if (parent === undefined) {
          break;
        }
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
