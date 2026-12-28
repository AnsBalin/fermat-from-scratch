import test from 'node:test';
import assert from 'node:assert/strict';
import { laneOf, placeRows, roundedPath, routeEdges, type Card } from './unit-map.ts';

// a long chain down column 0, a side branch, and two lines that must pass cards
const units = [
  { id: 'a', after: [], col: 0 },
  { id: 'b', after: ['a'], col: 0 },
  { id: 'c', after: ['b'], col: 0 },
  { id: 'side', after: [], col: 1 },
  { id: 'x', after: ['a'], col: 1 },
  { id: 'd', after: ['c', 'a', 'side'], col: 0 },
  { id: 'e', after: ['d', 'x'], col: 2 },
];

test('every unit sits below what it needs, one to a cell', () => {
  const rows = placeRows(units);
  for (const u of units) for (const a of u.after) assert.ok(rows.get(a)! < rows.get(u.id)!, `${a} above ${u.id}`);
  assert.equal(new Set(units.map((u) => `${u.col}:${rows.get(u.id)}`)).size, units.length);
  assert.equal(new Set(rows.values()).size, Math.max(...rows.values()) + 1, 'no empty rows');
});

test('lines start and end at their cards and never cross a card', () => {
  const rows = placeRows(units);
  const cards: Card[] = units.map((u) => {
    const row = rows.get(u.id)!;
    return { id: u.id, col: u.col, row, left: 20 + u.col * 120, right: 120 + u.col * 120, top: row * 80, bottom: row * 80 + 50 };
  });
  const edges = units.flatMap((u) => u.after.map((a) => ({ from: a, to: u.id })));
  routeEdges(cards, edges, 380).forEach((points, i) => {
    const s = cards.find((c) => c.id === edges[i].from)!;
    const t = cards.find((c) => c.id === edges[i].to)!;
    assert.equal(points[0][1], s.bottom);
    assert.equal(points.at(-1)![1], t.top);
    for (let k = 1; k < points.length; k++) {
      const [[x1, y1], [x2, y2]] = [points[k - 1], points[k]];
      assert.ok(x1 === x2 || y1 === y2, 'horizontal or vertical');
      for (const c of cards) {
        const hit = Math.max(x1, x2) > c.left && Math.min(x1, x2) < c.right && Math.max(y1, y2) > c.top && Math.min(y1, y2) < c.bottom;
        assert.ok(!hit, `${s.id}->${t.id} crosses ${c.id}`);
      }
    }
  });
});

test('codes find their column, and an unknown subject says what to do', () => {
  assert.equal(laneOf('ALG 101'), laneOf('LA 101'));
  assert.throws(() => laneOf('ZZZ 101'), /LANES/);
});

test('rounded paths keep their ends', () => {
  const d = roundedPath([[0, 0], [0, 20], [40, 20], [40, 60]]);
  assert.match(d, /^M0 0L/);
  assert.match(d, /L40 60$/);
});
