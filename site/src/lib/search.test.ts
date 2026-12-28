// Unit tests for the search. Run by `npm test` (Node strips the types).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addStatements, distance, fold, highlight, prepare, search, type SearchRecord } from './search.ts';
import { statementText } from './statement-text.ts';

const rec = (id: string, type: SearchRecord['type'], kind: string, name: string, code: string, more: Partial<SearchRecord> = {}): SearchRecord => ({
  id, type, kind, name, code, url: `/${id}`, place: '', text: '', uses: 0, ...more,
});
const index = prepare([
  rec('groups', 'unit', 'Unit', 'Groups', 'ALG 101'),
  rec('00A5', 'page', 'Page', "Cosets and Lagrange's theorem", 'ALG 101.5', { place: 'Groups' }),
  rec('0170', 'result', 'Theorem', "Lagrange's theorem", 'ALG 101.5.2'),
  rec('0171', 'result', 'Theorem', "Taylor's theorem with Lagrange remainder", 'AN 101.3.15'),
  rec('0172', 'definition', 'Definition', 'Néron model', 'GEO 304.1.1'),
  rec('0173', 'result', 'Theorem', 'The Čerednik-Drinfeld model', 'MF 304.15.3'),
  rec('0174', 'result', 'Lemma', 'Cusps of Γ₀(N)', 'MF 201.3.11'),
  rec('0175', 'page', 'Page', 'The general case: R = T by the numerical criterion', 'FLT 303.14'),
  rec('0176', 'page', 'Page', 'The numerical criterion', 'FLT 303.5'),
  rec('0177', 'definition', 'Definition', 'Semi-stable curve', 'ALG 101.5.20'),
  rec('0178', 'result', 'Theorem', 'Semistable curves are modular', 'FLT 304.10.1', { also: ['Modularity theorem'] }),
  rec('0179', 'definition', 'Definition', 'Quotient group', 'ALG 101.8.1', { uses: 30 }),
]);
const ids = (q: string) => search(index, q).records.map((r) => r.id);

test('fold: what a reader can type meets what the page prints', () => {
  assert.equal(fold('Čerednik–Drinfeld'), 'cerednik drinfeld');
  for (const s of ['Γ₀(N)', 'Gamma_0(N)', '$\\Gamma_0(N)$', 'gamma0(n)']) assert.equal(fold(s), 'gamma0 n');
  assert.equal(fold('ℓ-adic'), fold('\\ell-adic'));
  assert.equal(fold('\\mathbb{Q}'), fold('ℚ'));
  assert.equal(fold("Euclid's lemma"), 'euclid lemma');
  assert.equal(fold('ρ̄'), 'rho');
});

test('search: accents, spacing and hyphens do not matter', () => {
  assert.deepEqual(ids('neron'), ['0172']);
  assert.deepEqual(ids('Cerednik'), ['0173']);
  assert.deepEqual(ids('Gamma_0(N)'), ['0174']);
  assert.deepEqual(ids('R=T'), ['0175']);
  assert.deepEqual(ids('semistable curve').sort(), ['0177', '0178']);
});

test('search: the closest name comes first', () => {
  assert.equal(ids('numerical criterion')[0], '0176');
  assert.equal(ids('lagrange')[0], '0170');
  assert.equal(ids('modularity theorem')[0], '0178');
  assert.deepEqual(ids('quotient groups'), ['0179']);
  assert.deepEqual(ids('quot gro'), ['0179']);
});

test('search: references and permanent ids', () => {
  assert.deepEqual(ids('ALG 101.5.2'), ['0170']); // and not ALG 101.5.20
  assert.deepEqual(ids('theorem alg101.5.2'), ['0170']);
  assert.deepEqual(ids('alg 101'), ['groups', '00A5', '0170', '0177', '0179']);
  assert.deepEqual(ids('0172'), ['0172']);
});

test('search: slips of the finger, near misses and nothing at all', () => {
  const slip = search(index, 'numercial criterion');
  assert.equal(slip.respelt, 'numerical criterion');
  assert.equal(slip.records[0].id, '0176');
  const near = search(index, 'neron criterion');
  assert.equal(near.partial, true);
  assert.ok(near.records.some((r) => r.id === '0172'));
  for (const q of ['', '  ', '...', 'xyzzyq', '0ZZZ']) assert.deepEqual(ids(q), [], q);
  for (const q of ['(', '\\', '[a-z', '$', '*']) assert.doesNotThrow(() => search(index, q));
});

test('search: statements are searched once they arrive', () => {
  const late = prepare([rec('0180', 'result', 'Theorem', 'The sign', 'ALG 101.6.3')]);
  assert.equal(search(late, 'transposition').records.length, 0);
  addStatements(late, { '0180': 'Every transposition has sign −1.' });
  assert.equal(search(late, 'transposition').records.length, 1);
});

test('distance: counts a swap as one step', () => {
  assert.equal(distance('nakyama', 'nakayama', 2), 1);
  assert.equal(distance('numercial', 'numerical', 2), 1);
  assert.equal(distance('abc', 'xyz', 2), Infinity);
});

test('highlight: marks whole words and keeps the text', () => {
  const pieces = highlight('The Néron model of E', ['neron', 'e']);
  assert.equal(pieces.map((p) => p.text).join(''), 'The Néron model of E');
  assert.deepEqual(pieces.filter((p) => p.hit).map((p) => p.text), ['Néron', 'E']);
});

test('statementText: one line without markup, cut at a word', () => {
  const name = (id: string) => `<${id}>`.slice(1, -1);
  assert.equal(statementText('\nLet *$\\ell$-adic* and **bold** $A^*$, $B^*$ by <Ref id="0170" />:\n\n- one\n- two\n', name), 'Let ℓ-adic and bold A*, B* by 0170: one two');
  assert.equal(statementText('see <Ref id="0170">the theorem</Ref>. {/* note */}', name), 'see the theorem.');
  const long = statementText('word '.repeat(100), name);
  assert.ok(long.length <= 152 && long.endsWith('word …'));
});
