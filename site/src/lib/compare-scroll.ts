// Temporary (src/lib/rewrites.ts): matching a place in one version of a page to the same place in the other.

/** Something both versions may have: its id, and how far down its page it stands. */
export interface Mark {
  id: string;
  y: number;
}

/**
 * Pairs [y in a, y in b] of the marks that both pages have, going down both pages at once. When the two
 * have some marks in a different order, the longest run that agrees is kept.
 */
export function sharedMarks(a: Mark[], b: Mark[]): [number, number][] {
  const there = new Map(b.map((m) => [m.id, m.y]));
  const both = a.filter((m) => there.has(m.id)).map((m): [number, number] => [m.y, there.get(m.id)!]);
  both.sort((p, q) => p[0] - q[0]);
  const best: { length: number; before: number }[] = [];
  let end = -1;
  both.forEach(([y, z], i) => {
    best[i] = { length: 1, before: -1 };
    for (let j = 0; j < i; j++) if (both[j][0] < y && both[j][1] < z && best[j].length >= best[i].length) best[i] = { length: best[j].length + 1, before: j };
    if (end < 0 || best[i].length > best[end].length) end = i;
  });
  const run: [number, number][] = [];
  for (let i = end; i >= 0; i = best[i].before) run.unshift(both[i]);
  return run;
}

/** The place in b that corresponds to `y` in a: in proportion between the marks on either side. */
export function place(y: number, marks: [number, number][], endA: number, endB: number): number {
  const all: [number, number][] = [[0, 0], ...marks, [endA, endB]];
  const after = all.findIndex(([ya], k) => k > 0 && ya >= y);
  const i = after < 0 ? all.length - 1 : after;
  const [y0, z0] = all[i - 1];
  const [y1, z1] = all[i];
  return y1 === y0 ? z1 : z0 + ((Math.min(y, y1) - y0) / (y1 - y0)) * (z1 - z0);
}
