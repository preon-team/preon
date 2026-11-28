export const size = 6;
export const walls = new Set([8, 14, 20]);
export const stops = { 5: "동료 NPC", 35: "교육 게시판" };
export function point(i) {
  const x = i % size,
    y = Math.floor(i / size);
  return [235 + (x - y) * 34, 52 + (x + y) * 17];
}
export function path(from, to) {
  const queue = [[from]],
    seen = new Set([from]);
  for (const trail of queue) {
    const at = trail.at(-1);
    if (at === to) return trail.slice(1);
    for (const next of [at - 6, at + 6, at - 1, at + 1]) {
      if (
        next < 0 ||
        next >= 36 ||
        Math.abs((next % 6) - (at % 6)) > 1 ||
        walls.has(next) ||
        seen.has(next)
      )
        continue;
      seen.add(next);
      queue.push([...trail, next]);
    }
  }
  return [];
}
