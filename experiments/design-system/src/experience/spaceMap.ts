// The existing interaction experiment uses a small grid and BFS. This map
// keeps the same movement rule with Preview-specific room placement.
export const size = 6;
export const walls = new Set([8, 14, 20]);
export const rooms = [
  {
    cell: 0,
    label: "로비",
    detail: "공간과 열린 학습 경로를 확인할 수 있어요.",
  },
  {
    cell: 5,
    label: "라운지",
    detail: "선택 공간이에요. 여정 진행률에는 반영되지 않아요.",
  },
  {
    cell: 35,
    label: "팀 자료실",
    detail: "교육 게시판에서 협업 미션을 열 수 있어요.",
  },
];

export function point(cell: number) {
  const column = cell % size;
  const row = Math.floor(cell / size);
  return { x: 210 + (column - row) * 31, y: 38 + (column + row) * 16 };
}

export function path(from: number, to: number): number[] {
  const isWalkable = (cell: number) =>
    Number.isInteger(cell) &&
    cell >= 0 &&
    cell < size * size &&
    !walls.has(cell);
  if (!isWalkable(from) || !isWalkable(to)) return [];
  const parents = new Map<number, number>([[from, from]]);
  const queue = [from];
  for (let i = 0; i < queue.length; i += 1) {
    const cell = queue[i];
    if (cell === to) {
      const route = [to];
      while (route[0] !== from) route.unshift(parents.get(route[0])!);
      return route.slice(1);
    }
    const col = cell % size;
    for (const next of [
      col > 0 ? cell - 1 : -1,
      col < size - 1 ? cell + 1 : -1,
      cell - size,
      cell + size,
    ]) {
      if (isWalkable(next) && !parents.has(next)) {
        parents.set(next, cell);
        queue.push(next);
      }
    }
  }
  return [];
}
