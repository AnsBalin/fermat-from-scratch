import test from 'node:test';
import assert from 'node:assert/strict';
import { orbit, presets, snap, symmetries } from './orbit.ts';

const sizes = (n: number, x: [number, number]) => {
  const o = orbit(n, x);
  return { orbit: o.places.length, stab: o.counts[0], equal: o.counts.every((c) => c === o.counts[0]) };
};

test('orbit size times stabiliser size is 2n, and every place is reached equally often', () => {
  for (let n = 3; n <= 6; n++) {
    for (const p of presets(n)) {
      const s = sizes(n, p.at);
      assert.equal(s.orbit * s.stab, 2 * n, `${n} ${p.label}`);
      assert.ok(s.equal, `${n} ${p.label}`);
    }
  }
});

test('hand-computed cases for the square', () => {
  const [centre, vertex, mid, general] = presets(4).map((p) => sizes(4, p.at));
  assert.deepEqual([centre.orbit, centre.stab], [1, 8]);
  assert.deepEqual([vertex.orbit, vertex.stab], [4, 2]);
  assert.deepEqual([mid.orbit, mid.stab], [4, 2]);
  assert.deepEqual([general.orbit, general.stab], [8, 1]);
});

test('triangle: an edge midpoint has 3 images; a pentagon vertex has 5', () => {
  assert.equal(sizes(3, presets(3)[2].at).orbit, 3);
  assert.equal(sizes(5, presets(5)[1].at).orbit, 5);
});

test('symmetries are distinct isometries (2n of them)', () => {
  const g = symmetries(6);
  assert.equal(g.length, 12);
  const imgs = new Set(g.map((s) => s.apply([0.2, 0.05]).map((v) => v.toFixed(6)).join()));
  assert.equal(imgs.size, 12);
});

test('snap pulls points onto the centre and mirror lines, and back inside', () => {
  assert.deepEqual(snap(4, [0.02, 0.01]), [0, 0]);
  const p = snap(4, [0.3, 0.32]); // near the diagonal mirror of the square
  assert.ok(Math.abs(p[0] - p[1]) < 1e-9);
  const q = snap(3, [0, -2]);
  assert.ok(Math.hypot(q[0], q[1]) < 1);
});
