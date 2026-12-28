import test from 'node:test';
import assert from 'node:assert/strict';
import { classMembers, divide, mod, spiralPoint } from './residue.ts';

test('remainders are in 0..n-1, also for negative a', () => {
  assert.equal(mod(15, 12), 3);
  assert.equal(mod(-9, 12), 3);
  assert.deepEqual(divide(-9, 12), { q: -1, r: 3 });
  assert.deepEqual(divide(27, 12), { q: 2, r: 3 });
});

test('the class of 3 mod 12 between -12 and 35', () => {
  assert.deepEqual(classMembers(15, 12, -12, 35), [-9, 3, 15, 27]);
});

test('integers a whole turn apart lie on one ray', () => {
  const [x1, y1] = spiralPoint(3, 12, 50, 36);
  const [x2, y2] = spiralPoint(15, 12, 50, 36);
  assert.ok(Math.abs(Math.atan2(y1, x1) - Math.atan2(y2, x2)) < 1e-12);
  assert.ok(Math.hypot(x2, y2) > Math.hypot(x1, y1));
});
