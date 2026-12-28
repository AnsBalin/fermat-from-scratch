/**
 * The unit map's geometry. Each unit is a card in a grid: its column is its subject, its row comes
 * after every unit it needs. The rows are worked out at build time (`placeRows`); the lines are routed
 * in the browser, once the cards have their real sizes (`routeEdges`). Pure functions, no DOM.
 */

/** The columns, left to right, by the subject letters of the unit code. `narrow` is the column on a phone. */
export const LANES: { title: string; subjects: string[]; narrow: number }[] = [
  { title: 'Algebra', subjects: ['ALG', 'LA'], narrow: 0 },
  { title: 'Number theory', subjects: ['NT', 'GAL'], narrow: 0 },
  { title: 'Analysis and topology', subjects: ['AN', 'TOP'], narrow: 1 },
  { title: 'Geometry', subjects: ['GEO', 'EC'], narrow: 1 },
  { title: 'Modular forms', subjects: ['MF', 'AUT'], narrow: 2 },
  { title: 'The proof', subjects: ['FLT'], narrow: 2 },
];
export const NARROW_LANES = ['Algebra and numbers', 'Analysis and geometry', 'Modular forms and the proof'];

export function laneOf(code: string): number {
  const subject = code.split(' ')[0];
  const lane = LANES.findIndex((l) => l.subjects.includes(subject));
  if (lane < 0) throw new Error(`Unit code "${code}": give the subject ${subject} a column in LANES (site/src/lib/unit-map.ts)`);
  return lane;
}

export interface Placeable {
  id: string;
  /** Units this one needs directly. Every one must come earlier in the list. */
  after: string[];
  col: number;
}

/** A 0-based row for each unit: below everything it needs, one unit to a cell, lines kept short. */
export function placeRows(units: Placeable[]): Map<string, number> {
  const row = new Map<string, number>();
  const taken = new Set<string>();
  const cell = (col: number, r: number) => `${col}:${r}`;
  for (const u of units) {
    let r = Math.max(-1, ...u.after.map((a) => row.get(a)!)) + 1;
    while (taken.has(cell(u.col, r))) r++;
    row.set(u.id, r);
    taken.add(cell(u.col, r));
  }
  // A unit that is first used much later moves down towards its use, if that shortens the lines overall.
  const users = new Map(units.map((u) => [u.id, units.filter((v) => v.after.includes(u.id)).map((v) => v.id)]));
  for (let pass = 0; pass < 4; pass++) {
    for (const u of [...units].reverse()) {
      const next = users.get(u.id)!;
      if (next.length <= u.after.length && u.after.length) continue;
      if (!next.length) continue;
      const from = row.get(u.id)!;
      for (let r = Math.min(...next.map((v) => row.get(v)!)) - 1; r > from; r--) {
        if (taken.has(cell(u.col, r))) continue;
        taken.delete(cell(u.col, from));
        taken.add(cell(u.col, r));
        row.set(u.id, r);
        break;
      }
    }
  }
  // Close up rows left empty.
  const used = [...new Set(row.values())].sort((a, b) => a - b);
  return new Map([...row].map(([id, r]) => [id, used.indexOf(r)]));
}

export interface Card {
  id: string;
  col: number;
  row: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
}
export interface Edge {
  from: string;
  to: string;
}
export type Point = [number, number];

/** Gives overlapping intervals different tracks; pieces of the same line (`net`) may share one. */
function assignTracks(items: { net: string; lo: number; hi: number }[]): { track: number[]; count: number } {
  const nets = new Map<string, { lo: number; hi: number }>();
  for (const { net, lo, hi } of items) {
    const n = nets.get(net);
    nets.set(net, n ? { lo: Math.min(n.lo, lo), hi: Math.max(n.hi, hi) } : { lo, hi });
  }
  const ends: number[] = [];
  const of = new Map<string, number>();
  for (const [net, { lo, hi }] of [...nets].sort((a, b) => a[1].lo - b[1].lo)) {
    let t = ends.findIndex((end) => end + 4 < lo);
    if (t < 0) t = ends.push(hi) - 1;
    ends[t] = hi;
    of.set(net, t);
  }
  return { track: items.map((i) => of.get(i.net)!), count: ends.length };
}

const PORT = 9;

/**
 * Lines from the bottom of each `from` card to the top of each `to` card, made of horizontal and
 * vertical pieces that never cross a card: they run in the gaps between rows and between columns,
 * or straight down a column where it is empty. Lines leaving the same card share their first stretch.
 */
export function routeEdges(cards: Card[], edges: Edge[], width: number): Point[][] {
  const byId = new Map(cards.map((c) => [c.id, c]));
  const cols = Math.max(...cards.map((c) => c.col)) + 1;
  const rows = Math.max(...cards.map((c) => c.row)) + 1;
  const inCol = Array.from({ length: cols }, (_, k) => cards.filter((c) => c.col === k));
  const inRow = Array.from({ length: rows }, (_, k) => cards.filter((c) => c.row === k));
  const filled = new Set(cards.map((c) => `${c.col}:${c.row}`));
  const clear = (col: number, from: number, to: number) => {
    for (let r = from + 1; r < to; r++) if (filled.has(`${col}:${r}`)) return false;
    return true;
  };
  const mid = (c: Card) => (c.left + c.right) / 2;
  const gutter = Array.from({ length: cols + 1 }, (_, k) => {
    const lo = k === 0 ? 0 : Math.max(...inCol[k - 1].map((c) => c.right));
    const hi = k === cols ? width : Math.min(...inCol[k].map((c) => c.left));
    return { lo, hi };
  });
  const gap = Array.from({ length: rows - 1 }, (_, r) => ({
    lo: Math.max(...inRow[r].map((c) => c.bottom)),
    hi: Math.min(...inRow[r + 1].map((c) => c.top)),
  }));
  const at = (g: { lo: number; hi: number }, track: number, count: number) => {
    const step = Math.min(6, (g.hi - g.lo) / (count + 1));
    return (g.lo + g.hi) / 2 + (track - (count - 1) / 2) * step;
  };

  // 1. The shape of each line: straight, one bend down an empty column, or through a gutter.
  const shapes = edges.map((e) => {
    const s = byId.get(e.from)!;
    const t = byId.get(e.to)!;
    if (s.col === t.col && clear(s.col, s.row, t.row)) return { s, t, kind: 'straight' as const, k: 0 };
    if (s.col !== t.col && clear(t.col, s.row, t.row)) return { s, t, kind: 'early' as const, k: 0 };
    if (s.col !== t.col && clear(s.col, s.row, t.row)) return { s, t, kind: 'late' as const, k: 0 };
    const cost = (k: number) => {
      const x = (gutter[k].lo + gutter[k].hi) / 2;
      return Math.abs(x - mid(s)) + Math.abs(x - mid(t));
    };
    const k = [s.col, s.col + 1, t.col, t.col + 1].reduce((a, b) => (cost(b) < cost(a) - 1 ? b : a));
    return { s, t, kind: 'gutter' as const, k };
  });

  // 2. Lines that share a gutter get their own tracks in it.
  const gutterX = new Map<number, number>();
  for (let k = 0; k <= cols; k++) {
    const here = shapes.flatMap((h, i) => (h.kind === 'gutter' && h.k === k ? [i] : []));
    const { track, count } = assignTracks(here.map((i) => ({ net: shapes[i].s.id, lo: shapes[i].s.row, hi: shapes[i].t.row - 5 / 6 })));
    here.forEach((i, j) => gutterX.set(i, at(gutter[k], track[j], count)));
  }

  // 3. The horizontal pieces, then their tracks in the gaps between rows.
  const enterFrom = (t: Card, x: number) => mid(t) + (x < mid(t) ? -PORT : PORT);
  interface Piece { edge: number; gap: number; from: number; to: number; y: number }
  const pieces: Piece[] = shapes.flatMap((h, edge) => {
    const { s, t } = h;
    if (h.kind === 'straight') return [];
    if (h.kind === 'early') return [{ edge, gap: s.row, from: mid(s), to: enterFrom(t, mid(s)), y: 0 }];
    if (h.kind === 'late') return [{ edge, gap: t.row - 1, from: mid(s), to: enterFrom(t, mid(s)), y: 0 }];
    const x = gutterX.get(edge)!;
    return [
      { edge, gap: s.row, from: mid(s), to: x, y: 0 },
      { edge, gap: t.row - 1, from: x, to: enterFrom(t, x), y: 0 },
    ];
  });
  gap.forEach((g, r) => {
    const here = pieces.filter((p) => p.gap === r);
    const { track, count } = assignTracks(
      here.map((p) => ({ net: shapes[p.edge].s.id, lo: Math.min(p.from, p.to), hi: Math.max(p.from, p.to) })),
    );
    here.forEach((p, j) => (p.y = at(g, track[j], count)));
  });

  return shapes.map(({ s, t, kind }, i) => {
    if (kind === 'straight') return [[mid(s), s.bottom], [mid(s), t.top]];
    const mine = pieces.filter((p) => p.edge === i);
    const points: Point[] = [[mid(s), s.bottom]];
    for (const p of mine) points.push([p.from, p.y], [p.to, p.y]);
    points.push([mine[mine.length - 1].to, t.top]);
    return points;
  });
}

/** An SVG path through `points` with rounded corners. */
export function roundedPath(points: Point[], radius = 7): string {
  const f = (n: number) => Math.round(n * 10) / 10;
  let d = `M${f(points[0][0])} ${f(points[0][1])}`;
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i];
    const next = points[i + 1];
    if (!next) {
      d += `L${f(x)} ${f(y)}`;
      break;
    }
    const [px, py] = points[i - 1];
    const before = Math.hypot(x - px, y - py);
    const after = Math.hypot(next[0] - x, next[1] - y);
    const r = Math.min(radius, before / 2, after / 2);
    if (r < 0.5) {
      d += `L${f(x)} ${f(y)}`;
      continue;
    }
    d += `L${f(x + ((px - x) / before) * r)} ${f(y + ((py - y) / before) * r)}`;
    d += `Q${f(x)} ${f(y)} ${f(x + ((next[0] - x) / after) * r)} ${f(y + ((next[1] - y) / after) * r)}`;
  }
  return d;
}
