import test from 'node:test';
import assert from 'node:assert/strict';
import { fracTex, point, slopes, triple } from './circle.ts';

test('slopes 1/2, 2/3, 1/4 give (3,4,5), (5,12,13), (15,8,17)', () => {
  assert.deepEqual(triple(1, 2).prim, [3, 4, 5]);
  assert.deepEqual(triple(2, 3).prim, [5, 12, 13]);
  assert.deepEqual(triple(1, 4).prim, [15, 8, 17]);
});

test('slope 1/3: raw (8, 6, 10) halves to (4, 3, 5)', () => {
  assert.deepEqual([...triple(1, 3).raw], [8, 6, 10]);
  assert.deepEqual(triple(1, 3).prim, [4, 3, 5]);
});

test('every point is on the circle', () => {
  for (const f of slopes(6)) {
    const [x, y] = point(f.p, f.q);
    assert.ok(Math.abs(x * x + y * y - 1) < 1e-12);
  }
});

test('slopes are in lowest terms and sorted', () => {
  const L = slopes(4);
  assert.ok(L.every((f, i) => i === 0 || L[i - 1].value < f.value));
  assert.ok(!L.some((f) => f.p === 2 && f.q === 4));
});

test('fractions print in lowest terms', () => {
  assert.equal(fracTex(3, 5), '\\tfrac{3}{5}');
  assert.equal(fracTex(-6, 4), '-\\tfrac{3}{2}');
  assert.equal(fracTex(4, 2), '2');
});
