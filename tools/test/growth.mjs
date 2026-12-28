#!/usr/bin/env node
// Tests for the growth protocol: needs, id blocks, unit order, redirects, anchoring, length,
// literal reference codes, comparison with a base revision, and the place tool.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync, execFileSync } from 'node:child_process';
import { mkdtempSync, cpSync, readFileSync, readdirSync, rmSync, writeFileSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkGraph, allocateId, proseWords } from '../lib/graph.mjs';
import { layoutUnits } from '../lib/order.mjs';
import { tokens } from '../lib/needs.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const tools = join(here, '..');
const good = join(here, 'fixtures', 'good');
const codes = (items) => items.map((i) => i.code).sort();

function runCli(script, args, cwd) {
  const r = spawnSync(process.execPath, [join(tools, script), ...args], { cwd, encoding: 'utf8', env: { ...process.env, NO_COLOR: '1' } });
  return { code: r.status, stdout: r.stdout, stderr: r.stderr };
}

/**
 * A workspace: the good fixture with every page in one unit "basics" (overview 0003), a units
 * file and an id-blocks ledger claiming block 000.
 */
function workspace(t) {
  const dir = mkdtempSync(join(tmpdir(), 'flt-growth-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const nodes = join(dir, 'content', 'nodes');
  cpSync(good, nodes, { recursive: true });
  for (const f of readdirSync(nodes)) edit(join(nodes, f), (s) => s.replace(/^(level: .*\n)/m, '$1unit: basics\n'));
  const unitsPath = join(dir, 'content', 'units.yaml');
  writeFileSync(unitsPath, '- {id: basics, code: BAS 101, title: Basics, difficulty: undergraduate, summary: First things., overview: "0003"}\n');
  const blocksPath = join(dir, 'content', 'id-blocks.yaml');
  writeFileSync(blocksPath, '- { block: "000", by: "seed", for: "fixture" }\n');
  const file = (id) => join(nodes, readdirSync(nodes).find((f) => f.startsWith(`${id}-`)));
  const check = (extra = {}) => checkGraph(nodes, { unitsPath, blocksPath, ...extra });
  return { dir, nodes, unitsPath, blocksPath, file, check };
}

function edit(path, fn) {
  writeFileSync(path, fn(readFileSync(path, 'utf8')));
}
const addFrontMatter = (path, yaml) => edit(path, (s) => s.replace(/\n---\n/, `\n${yaml}\n---\n`));

test('the workspace starts clean (only the fixture warnings)', (t) => {
  const w = workspace(t);
  const r = w.check();
  assert.deepEqual(r.errors, []);
  // 0003 is the overview hub; 000Z is reached only through the root, so it is anchored.
  assert.deepEqual(codes(r.warnings), ['empty-hub', 'long-node', 'redundant-edge']);
});

test('needs: recorded, reported, and blocked from reviewed pages', (t) => {
  const w = workspace(t);
  addFrontMatter(w.file('0001'), [
    'needs:',
    '  - { key: sylow-existence, concept: "Sylow p-subgroups exist", for: "counting argument" }',
  ].join('\n'));
  addFrontMatter(w.file('0004'), [
    'needs:',
    '  - { key: sylow-conjugacy, concept: "Sylow p-subgroups are conjugate" }',
    '  - { key: zorn, concept: "Zorn\'s lemma", target: "0099" }',
  ].join('\n'));
  edit(w.file('0004'), (s) => s + '\nUses {/* NEEDS: zorn */} and {/* NEEDS: missing-key */}.\n');
  let r = w.check();
  assert.deepEqual(codes(r.errors), ['dangling']);
  assert.ok(r.warnings.some((x) => x.code === 'needs-marker' && /missing-key/.test(x.message)));
  assert.equal(r.summary.openNeeds, 3);
  assert.deepEqual(r.needs.map((k) => k.key), ['sylow-conjugacy', 'sylow-existence', 'zorn']);
  assert.deepEqual(r.similarNeeds.clusters, [['sylow-conjugacy', 'sylow-existence']]);

  // A drafted page may have open needs; a reviewed one may not.
  edit(w.file('0004'), (s) => s.replace('target: "0099"', 'target: "0002"').replace('status: stub', 'status: drafted'));
  r = w.check();
  assert.deepEqual(r.errors, []);
  edit(w.file('0004'), (s) => s.replace('status: drafted', 'status: reviewed'));
  r = w.check();
  assert.deepEqual(codes(r.errors), ['open-needs-reviewed']);

  // A key that names an existing page is reported as possibly covered.
  edit(w.file('0002'), (s) => s.replace('title: "Beta"', 'title: "Sylow theorems"'));
  r = w.check();
  assert.ok(r.similarNeeds.pageMatches.some((m) => m.key === 'sylow-existence' && m.pages.includes('0002')));

  const cli = runCli('needs.mjs', ['--dir', w.nodes]);
  assert.equal(cli.code, 0, cli.stderr);
  assert.match(cli.stdout, /sylow-conjugacy, sylow-existence/);
});

test('written_by: required on drafted pages, optional on stubs, a kebab-case id', (t) => {
  const w = workspace(t);
  edit(w.file('0002'), (s) => s.replace(/^written_by: .*\n/m, ''));
  assert.deepEqual(w.check().errors, []);
  edit(w.file('0002'), (s) => s.replace('status: stub', 'status: drafted'));
  assert.deepEqual(codes(w.check().errors), ['written-by-missing']);
  addFrontMatter(w.file('0002'), 'written_by: "Opus 5.6"');
  assert.deepEqual(codes(w.check().errors), ['schema']);
});

test('needs: schema rejects a need without a concept or with a bad key', (t) => {
  const w = workspace(t);
  addFrontMatter(w.file('0001'), 'needs:\n  - { key: "Not Kebab" }');
  const r = w.check();
  assert.ok(r.errors.filter((e) => e.code === 'schema').length >= 2);
});

test('similarity tokens ignore filler words and plurals', () => {
  assert.deepEqual([...tokens('The Sylow theorems: existence of Sylow p-subgroups')].sort(), ['subgroup', 'sylow']);
});

test('prose length: maths and components do not count; a long page is flagged, never an error', (t) => {
  assert.equal(proseWords('One two $x^2 + y^2$ three.\n\n$$\na b c d\n$$\n<Ref id="0001" /> {/* hidden words here */}'), 4);
  const w = workspace(t);
  const long = Array.from({ length: 3100 }, () => 'word').join(' ');
  edit(w.file('0002'), (s) => s + `\n${long}\n`);
  let r = w.check();
  assert.ok(r.warnings.some((x) => x.code === 'long-page' && x.id === '0002'));
  edit(w.file('0002'), (s) => s.replace('status: stub', 'status: drafted'));
  r = w.check();
  assert.deepEqual(r.errors, []);
  assert.ok(r.warnings.some((x) => x.code === 'long-page' && x.id === '0002'));
});

test('id blocks: ids must lie in claimed blocks; allocation follows the branch', (t) => {
  const w = workspace(t);
  writeFileSync(w.blocksPath, '- { block: "001", by: "b1", for: "x" }\n- { block: "001", by: "b2", for: "y" }\n');
  let r = w.check();
  assert.ok(r.errors.some((e) => e.code === 'duplicate-block'));
  assert.equal(r.errors.filter((e) => e.code === 'id-unclaimed').length, 6);

  writeFileSync(w.blocksPath, '- { block: "000", by: "seed", for: "x" }\n- { block: "002", by: "feature", for: "y" }\n');
  assert.equal(allocateId({ dir: w.nodes, blocksPath: w.blocksPath, branch: 'feature' }).id, '0020');
  assert.equal(allocateId({ dir: w.nodes, blocksPath: w.blocksPath, block: '000' }).id, '0005');
  assert.match(allocateId({ dir: w.nodes, blocksPath: w.blocksPath, branch: 'other' }).error, /no id block is claimed/);
  assert.match(allocateId({ dir: w.nodes, blocksPath: w.blocksPath, block: '00X' }).error, /not claimed/);

  // --claim appends the next free block for the given owner.
  const claim = runCli('next-id.mjs', ['--dir', w.nodes, '--blocks', w.blocksPath, '--claim', 'more pages', '--by', 'feature2']);
  assert.equal(claim.code, 0, claim.stderr);
  assert.equal(claim.stdout.trim(), '0030');
  assert.match(readFileSync(w.blocksPath, 'utf8'), /block: "003", by: "feature2", for: "more pages"/);

  // new-node takes its id from the block.
  const made = runCli('new-node.mjs', ['Fresh page', '--area', 'foundations', '--kind', 'definition', '--level', 'undergrad',
    '--unit', 'basics', '--dir', w.nodes, '--blocks', w.blocksPath, '--block', '003']);
  assert.equal(made.code, 0, made.stderr);
  assert.ok(readdirSync(w.nodes).includes('0030-fresh-page.mdx'));
});

test('unit order: followed where requires allows; conflicts and omissions reported', (t) => {
  const nodes = [
    { id: 'A001', unit: 'u', requires: [] },
    { id: 'A002', unit: 'u', requires: [] },
    { id: 'A003', unit: 'u', requires: ['A001'] },
    { id: 'A004', unit: 'u', requires: [], redirect: true },
  ];
  const plain = layoutUnits(nodes, [{ id: 'u', code: 'U 101' }]);
  assert.deepEqual(plain.units[0].pages, ['A001', 'A003', 'A002']);
  assert.deepEqual(plain.units[0].hidden, ['A004']);
  assert.equal(plain.refs.get('A002'), 'U 101.3');
  assert.equal(plain.refs.has('A004'), false);
  // The overview is page 0, a redirect hub or not, and the other pages count from 1.
  const withIntro = layoutUnits(nodes, [{ id: 'u', code: 'U 101', overview: 'A004' }]);
  assert.equal(withIntro.refs.get('A004'), 'U 101.0');
  assert.equal(withIntro.refs.get('A001'), 'U 101.1');
  const ordered = layoutUnits(nodes, [{ id: 'u', code: 'U 101', order: ['A002', 'A003', 'A001'] }]);
  // A003 needs A001, so A001 moves up just enough.
  assert.deepEqual(ordered.units[0].pages, ['A002', 'A001', 'A003']);

  const w = workspace(t);
  // 0001 requires 0004 requires 0002; 000Z stands alone.
  writeFileSync(w.unitsPath, '- {id: basics, code: BAS 101, title: Basics, difficulty: undergraduate, summary: First things., overview: "0003", order: ["0001", "0002", "0004", "0099"]}\n');
  const r = w.check();
  assert.deepEqual(codes(r.errors), ['order-conflict', 'order-conflict', 'order-unknown']);
  assert.ok(r.warnings.some((x) => x.code === 'order-missing' && x.id === '000Z'));
});

test('pages of an optional unit need not reach the root, and nothing on the route may use them', (t) => {
  const w = workspace(t);
  const basics = readFileSync(w.unitsPath, 'utf8');
  const extra = (o) => writeFileSync(w.unitsPath, `${basics}- {id: extra, code: BAS 102, title: Extra, difficulty: undergraduate, summary: More things.${o}}\n`);
  edit(w.file('000Z'), (s) => s.replace('unit: basics', 'unit: extra'));
  extra(', optional: true');
  assert.ok(w.check().errors.some((e) => e.code === 'optional-required' && e.id === '000Z'));
  edit(w.file('0000'), (s) => s.replace(', "000Z"', ''));
  assert.deepEqual(w.check().errors, []);
  extra('');
  assert.deepEqual(w.check().errors.map((e) => [e.code, e.id]), [['orphan', '000Z']]);
});

test('a link to a unit must name one', (t) => {
  const w = workspace(t);
  edit(w.file('0004'), (s) => s + '\nSee <Ref unit="basics" />.\n');
  assert.deepEqual(w.check().errors, []);
  edit(w.file('0004'), (s) => s + '\nSee <Ref unit="nowhere" />.\n');
  assert.deepEqual(codes(w.check().errors), ['dangling-ref']);
});

test('a page nothing uses is an orphan unless marked scope: course', (t) => {
  const w = workspace(t);
  for (const id of ['0000', '0001', '0003', '0004', '000Z']) edit(w.file(id), (s) => s.replace(/"0002"(, )?/g, '').replace('<Ref id="0002" />', ''));
  assert.deepEqual(w.check().errors.map((e) => [e.code, e.id]), [['orphan', '0002']]);
  addFrontMatter(w.file('0002'), 'scope: course');
  assert.deepEqual(w.check().errors, []);
});

test('redirect hubs must be hubs', (t) => {
  const w = workspace(t);
  addFrontMatter(w.file('0002'), 'redirect: true');
  assert.deepEqual(codes(w.check().errors), ['redirect-not-hub']);
});

test('unanchored pages are warned unless marked scope: course', (t) => {
  const w = workspace(t);
  // 0002 reached only via the overview hub 0003.
  edit(w.file('0001'), (s) => s.replace('requires: ["0002", "0004"]', 'requires: []').replace('<Ref id="0002" />', ''));
  edit(w.file('0004'), (s) => s.replace('requires: ["0002"]', 'requires: []'));
  edit(w.file('000Z'), (s) => s.replace('requires: ["0002"]', 'requires: []'));
  edit(w.file('0000'), (s) => s.replace('"000Z"]', '"000Z", "0004"]'));
  edit(w.file('0003'), (s) => s.replace('requires: []', 'requires: ["0002"]'));
  let r = w.check();
  assert.deepEqual(r.warnings.filter((x) => x.code === 'unanchored').map((x) => x.id), ['0002']);
  addFrontMatter(w.file('0002'), 'scope: course');
  r = w.check();
  assert.ok(!r.warnings.some((x) => x.code === 'unanchored'));
});

test('literal reference codes in bodies are errors', (t) => {
  const w = workspace(t);
  edit(w.file('0002'), (s) => s + '\nSee BAS 101.2 for more. Not a code: BAS 1012.\n');
  const r = w.check();
  assert.deepEqual(codes(r.errors), ['ref-code-literal']);
  assert.match(r.errors[0].message, /BAS 101\.2/);
});

test('comparison with a base revision: removed ids, removed units, reference changes', (t) => {
  const w = workspace(t);
  const git = (...args) => execFileSync('git', args, { cwd: w.dir, stdio: 'pipe' });
  git('init', '-q');
  git('-c', 'user.email=t@t', '-c', 'user.name=t', 'add', '.');
  git('-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qm', 'base');
  const opts = { base: 'HEAD', repoRoot: w.dir };
  assert.deepEqual(w.check(opts).errors, []);
  assert.deepEqual(w.check(opts).refChanges, []);

  // Rename the unit without `formerly`, and delete page 000Z.
  writeFileSync(w.unitsPath, readFileSync(w.unitsPath, 'utf8').replace('id: basics', 'id: firsts'));
  for (const f of readdirSync(w.nodes)) edit(join(w.nodes, f), (s) => s.replace('unit: basics', 'unit: firsts'));
  edit(w.file('0000'), (s) => s.replace(', "000Z"]', ']'));
  unlinkSync(w.file('000Z'));
  let r = w.check(opts);
  assert.deepEqual(codes(r.errors), ['id-removed', 'unit-removed']);
  // A page listed as removed may go, but its id is not used again.
  const removedPath = join(w.dir, 'content', 'removed-ids.yaml');
  writeFileSync(removedPath, '- { id: "000Z", title: "Omega", now: ["0002"], results: ["ZZZ1"] }\n');
  assert.deepEqual(codes(w.check({ ...opts, removedPath }).errors), ['unit-removed']);
  writeFileSync(removedPath, '- { id: "0002", title: "Beta", now: ["ZZZ9"] }\n');
  assert.deepEqual(codes(w.check({ removedPath }).errors), ['removed-reused', 'removed-schema']);
  writeFileSync(w.unitsPath, readFileSync(w.unitsPath, 'utf8').replace('summary: First things.', 'summary: First things., formerly: [basics]'));
  r = w.check(opts);
  assert.deepEqual(codes(r.errors), ['id-removed']);
  // The root's reference moved because 000Z left the unit.
  assert.ok(r.refChanges.length > 0);
  const cli = runCli('check-graph.mjs', ['--dir', w.nodes, '--units', w.unitsPath, '--blocks', w.blocksPath]);
  assert.equal(cli.code, 0, cli.stdout);
});

test('place lists the legal units, best fit first', (t) => {
  const w = workspace(t);
  writeFileSync(w.unitsPath, [
    '- {id: basics, code: BAS 101, title: Basics, difficulty: undergraduate, summary: First things., overview: "0003"}',
    '- {id: other, code: OTH 101, title: Other, difficulty: undergraduate, summary: Other things.}',
  ].join('\n'));
  edit(w.file('000Z'), (s) => s.replace('unit: basics', 'unit: other').replace('requires: ["0002"]', 'requires: []'));
  // A page needing 0002 and used by 0001: "other" would make basics -> other -> basics.
  const r = runCli('place.mjs', ['--dir', w.nodes, '--units', w.unitsPath, '--requires', '0002', '--used-by', '0001', '--json']);
  assert.equal(r.code, 0, r.stderr);
  const out = JSON.parse(r.stdout);
  assert.deepEqual(out.legal.map((x) => x.unit), ['basics']);
  assert.deepEqual(out.illegal.map((x) => x.unit), ['other']);
  assert.equal(out.newUnit.ok, false);
  const cyc = runCli('place.mjs', ['--dir', w.nodes, '--units', w.unitsPath, '--requires', '0001', '--used-by', '0002']);
  assert.equal(cyc.code, 1);
  assert.match(cyc.stderr, /cycle/);
});

test('MDX syntax lint: bare braces and < outside maths, code and components', (t) => {
  const w = workspace(t);
  edit(w.file('0002'), (s) => s + '\nFine: $\\{1, 2\\}$, `{x}`, \\{ok\\}, a < b, <Ref id="0001" />, {/* note {x} */}.\n');
  assert.deepEqual(w.check().errors, []);
  edit(w.file('0002'), (s) => s + '\nBroken: g^{-1} and a <= b.\n');
  const r = w.check();
  assert.deepEqual(codes(r.errors), ['mdx-syntax']);
  assert.match(r.errors[0].message, /Broken/);
});

test('a redirect must be the overview of a unit; hubs may list a chain of children', (t) => {
  const w = workspace(t);
  // 0003 lists 0002 and 0004 although 0004 requires 0002: no redundant-edge for a hub.
  edit(w.file('0003'), (s) => s.replace('requires: []', 'requires: ["0002", "0004"]'));
  let r = w.check();
  assert.ok(!r.warnings.some((x) => x.code === 'redundant-edge' && x.id === '0003'));
  // An overview with `redirect` that nothing requires is not an orphan.
  edit(w.file('0000'), (s) => s.replace('"0003", ', ''));
  r = w.check();
  assert.deepEqual(r.errors.map((e) => [e.code, e.id]), [['orphan', '0003']]);
  addFrontMatter(w.file('0003'), 'redirect: true');
  assert.deepEqual(w.check().errors, []);
  // Any other page with it would be a leftover that no reading order reaches.
  edit(w.unitsPath, (s) => s.replace(', overview: "0003"', ''));
  assert.deepEqual(w.check().errors.map((e) => [e.code, e.id]), [['redirect-not-overview', '0003']]);
});

test('needs: generic words do not group keys; triaged keys stay apart', (t) => {
  const w = workspace(t);
  const need = (key, concept, extra = '') => `  - { key: ${key}, concept: "${concept}"${extra} }`;
  addFrontMatter(w.file('0001'), ['needs:',
    need('dihedral-groups', 'dihedral groups of order 2n'),
    need('dual-group', 'the dual group of a finite abelian group'),
    need('p-groups', 'finite p-groups have nontrivial centre'),
    need('solvable-groups', 'solvable groups and derived series'),
    need('sylow-existence', 'Sylow subgroups exist'),
  ].join('\n'));
  addFrontMatter(w.file('0004'), ['needs:', need('sylow-conjugacy', 'Sylow subgroups are conjugate')].join('\n'));
  let r = w.check();
  assert.deepEqual(r.similarNeeds.clusters, [['sylow-conjugacy', 'sylow-existence']]);
  // Triage judged the two Sylow keys distinct: the group clears.
  edit(w.file('0001'), (s) => s.replace('"Sylow subgroups exist" }', '"Sylow subgroups exist", triaged: true }'));
  edit(w.file('0004'), (s) => s.replace('"Sylow subgroups are conjugate" }', '"Sylow subgroups are conjugate", triaged: true }'));
  r = w.check();
  assert.deepEqual(r.errors, []);
  assert.deepEqual(r.similarNeeds.clusters, []);
});

test('place ranks the unit of the prerequisites above the unit of the users', (t) => {
  const w = workspace(t);
  writeFileSync(w.unitsPath, [
    '- {id: basics, code: BAS 101, title: Basics, difficulty: undergraduate, summary: First things.}',
    '- {id: top, code: TOP 301, title: Top, difficulty: advanced, summary: Last things.}',
  ].join('\n'));
  edit(w.file('0000'), (s) => s.replace('unit: basics', 'unit: top'));
  edit(w.file('0003'), (s) => s.replace('unit: basics', 'unit: top'));
  // A page needing 0002 (basics) and used by the root (top): both legal, basics first.
  const r = runCli('place.mjs', ['--dir', w.nodes, '--units', w.unitsPath, '--requires', '0002', '--used-by', '0000', '--level', 'undergrad', '--json']);
  assert.equal(r.code, 0, r.stderr);
  const out = JSON.parse(r.stdout);
  assert.deepEqual(out.legal.map((x) => x.unit), ['basics', 'top']);
  assert.ok(out.legal[0].reasons.includes('latest unit of its prerequisites'));
});
