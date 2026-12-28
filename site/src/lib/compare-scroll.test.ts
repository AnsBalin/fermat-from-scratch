// Run by `npm test`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { place, sharedMarks } from './compare-scroll.ts';

const m = (o: Record<string, number>) => Object.entries(o).map(([id, y]) => ({ id, y }));

test('only marks on both pages count', () => {
  assert.deepEqual(sharedMarks(m({ a: 10, b: 20, c: 30 }), m({ a: 15, x: 18, c: 90 })), [[10, 15], [30, 90]]);
});

test('a mark that moved is left out', () => {
  assert.deepEqual(sharedMarks(m({ a: 10, b: 20, c: 30, d: 40 }), m({ a: 10, c: 50, d: 60, b: 70 })), [[10, 10], [30, 50], [40, 60]]);
  assert.deepEqual(sharedMarks([], m({ a: 1 })), []);
});

test('a place between two marks keeps its proportion', () => {
  const marks: [number, number][] = [[100, 200], [200, 600]];
  assert.equal(place(100, marks, 300, 700), 200);
  assert.equal(place(150, marks, 300, 700), 400);
  assert.equal(place(50, marks, 300, 700), 100);
  assert.equal(place(250, marks, 300, 700), 650);
  assert.equal(place(999, marks, 300, 700), 700);
  assert.equal(place(0, marks, 300, 700), 0);
});
