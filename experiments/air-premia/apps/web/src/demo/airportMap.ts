// Public perimeter corridors of the synthetic image, not a real airport map.
export const AIRPORT_POINTS = [
  {
    id: "entry",
    x: 50,
    y: 94,
    label: "입구",
    neighbors: ["west", "east", "learning"],
  },
  {
    id: "west",
    x: 4,
    y: 94,
    label: "서측 통로",
    neighbors: ["entry", "counter"],
  },
  { id: "counter", x: 4, y: 64, label: "카운터 안내", neighbors: ["west"] },
  {
    id: "east",
    x: 95,
    y: 94,
    label: "동측 통로",
    neighbors: ["entry", "mentor", "learning"],
  },
  { id: "mentor", x: 95, y: 68, label: "담당자 만나기", neighbors: ["east"] },
  {
    id: "learning",
    x: 88,
    y: 94,
    label: "학습 활동",
    neighbors: ["entry", "east"],
  },
] as const;
export type AirportPointId = (typeof AIRPORT_POINTS)[number]["id"];
export function airportPath(
  from: AirportPointId,
  to: AirportPointId,
): AirportPointId[] {
  const queue: AirportPointId[][] = [[from]];
  const seen = new Set<AirportPointId>([from]);
  while (queue.length) {
    const path = queue.shift()!;
    const last = path.at(-1)!;
    if (last === to) return path.slice(1);
    for (const next of AIRPORT_POINTS.find((p) => p.id === last)!.neighbors) {
      if (!seen.has(next)) {
        seen.add(next);
        queue.push([...path, next]);
      }
    }
  }
  return [];
}
