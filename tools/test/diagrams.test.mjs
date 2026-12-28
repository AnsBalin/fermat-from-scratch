// Tests for the diagram pipeline helpers (tools/lib/diagrams.mjs). Run: node --test tools/test/diagrams.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { themeSvg, hashOf, stampOf, fontsOf, librariesOf, packagesOf, checkDiagrams } from '../lib/diagrams.mjs';

test('named colours become CSS variables and black follows the text colour', () => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="5" viewBox="0 0 10 5"><g stroke="#000"><path stroke="#8b2e24" fill="#F3E1DA"/><text fill="#24497a" font-family="cmmi10">x</text></g></svg>';
  const out = themeSvg(svg, 'abc');
  assert.match(out, /stroke="currentColor"/);
  assert.match(out, /stroke="var\(--accent\)"/);
  assert.match(out, /fill="var\(--accent-soft\)"/);
  assert.match(out, /fill="var\(--theorem\)"/);
  assert.match(out, /<svg fill="currentColor"/);
  assert.match(out, /data-width="10" data-height="5"/);
  assert.equal(stampOf(out), 'abc');
  assert.deepEqual(fontsOf(out), ['cmmi10']);
});

test('the hash changes with the source', () => {
  assert.notEqual(hashOf('a'), hashOf('b'));
  assert.equal(hashOf('a'), hashOf('a'));
});

test('header comments choose libraries and packages', () => {
  const src = '% libraries: arrows.meta, calc\n% packages: tikz-cd\n\\begin{tikzpicture}\\end{tikzpicture}';
  assert.equal(librariesOf(src), 'arrows.meta,calc');
  assert.ok('tikz-cd' in packagesOf(src));
  assert.equal(librariesOf('\\begin{tikzpicture}\\end{tikzpicture}'), '');
});

test('the committed diagrams are rendered and up to date', () => {
  assert.deepEqual(checkDiagrams(), []);
});
