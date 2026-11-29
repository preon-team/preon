import type { ZoneId } from "./contracts";

export const GRID_SIZE = 6;
// Clean architectural partition walls forming corridors between rooms
export const WALL_CELLS = new Set([7, 8, 14, 20, 21, 27]);

export type SpaceSpotId =
  | "lobby"
  | "hr-office"
  | "team-library"
  | "break-lounge"
  | "ops-board"
  | "handoff-lounge";

export interface SpaceRoom {
  id: SpaceSpotId;
  zoneId: ZoneId | null;
  cell: number;
  label: string;
  shortTag: string;
  subtitle: string;
  detail: string;
  discoveryNote: string;
  category: "mission" | "culture";
}

export const SPACE_ROOMS: ReadonlyArray<SpaceRoom> = [
  {
    id: "lobby",
    zoneId: "lobby",
    cell: 0,
    label: "웰컴 로비 · 리셉션",
    shortTag: "로비",
    subtitle: "한빛테크 첫인사 & 방문 안내",
    detail:
      "한빛테크의 일하는 방식과 온보딩 시작 안내를 확인할 수 있는 메인 로비입니다.",
    discoveryNote:
      "한빛테크는 매일 오전 10시 코어타임을 기준으로 자율 출근제를 운영하며, 로비 데스크에서 방문객·신규 입사자 웰컴 키트를 안내합니다.",
    category: "mission",
  },
  {
    id: "hr-office",
    zoneId: null,
    cell: 3,
    label: "HR 오피스",
    shortTag: "HR",
    subtitle: "피플팀 · 입사 지원 데스크",
    detail:
      "입사 서류, 장비 지급, 전자근로계약 등 온보딩 행정 문의를 지원하는 공간입니다.",
    discoveryNote:
      "피플팀 한지민 매니저가 입사 첫 달 적응을 전담 지원합니다. 급여·계약·보안 서류 문의는 HR 전용 채널로 안전하게 처리됩니다.",
    category: "culture",
  },
  {
    id: "team-library",
    zoneId: "team-library",
    cell: 5,
    label: "소속팀 업무 공간",
    shortTag: "팀 공간",
    subtitle: "프로덕트 디자인 · 플랫폼 개발",
    detail:
      "팀의 협업 방식과 문서 검토·피드백 반영 등 실무 협업 미션을 진행하는 업무 공간입니다.",
    discoveryNote:
      "모든 일정 변경과 의사결정 근거는 팀 공유 보드에 1차 기록해 원격·오피스 구성원 모두가 동일한 맥락으로 협업합니다.",
    category: "mission",
  },
  {
    id: "break-lounge",
    zoneId: null,
    cell: 18,
    label: "휴게 라운지",
    shortTag: "휴게실",
    subtitle: "커피 바 & 캐주얼 티타임",
    detail:
      "동료들과 가볍게 커피를 나누며 팀 문화를 익히는 편안한 휴식 공간입니다.",
    discoveryNote:
      "입사 첫 주에는 팀 버디와 함께하는 웰컴 커피챗이 자동 배정됩니다. 라운지 커피 바와 간식 코너는 상시 자유롭게 이용할 수 있어요.",
    category: "culture",
  },
  {
    id: "ops-board",
    zoneId: "ops-board",
    cell: 30,
    label: "프로젝트룸 · 요청 보드",
    shortTag: "프로젝트룸",
    subtitle: "실무 요청 접수 & 칸반 협업",
    detail:
      "모호한 요청 접수(OJT-01) 등 실제 업무 요청을 해석하고 합의하는 실무 공간입니다.",
    discoveryNote:
      "한빛테크 프로젝트룸에서는 모호한 요청을 추측으로 시작하지 않고 목적·대상·산출물·기한 4가지를 먼저 확인하는 습관을 지향합니다.",
    category: "mission",
  },
  {
    id: "handoff-lounge",
    zoneId: "handoff-lounge",
    cell: 35,
    label: "교육 라운지 · 회의실",
    shortTag: "교육 라운지",
    subtitle: "업무 인계 · 리뷰 & 세미나",
    detail:
      "업무 인계와 수신 확인(OJT-27) 및 심화 온보딩 세션을 진행하는 라운지입니다.",
    discoveryNote:
      "업무 인계는 단순 링크 공유로 끝내지 않고, 최종본·남은 과제·담당자의 명시적 수신 확인까지 남겨 완료합니다.",
    category: "mission",
  },
];

export function cellToIsoPoint(cell: number) {
  const column = cell % GRID_SIZE;
  const row = Math.floor(cell / GRID_SIZE);
  return {
    x: 280 + (column - row) * 40,
    y: 88 + (column + row) * 20,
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
