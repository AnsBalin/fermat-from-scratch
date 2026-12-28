#!/usr/bin/env node
// Tests for the graph tools. Run with `npm test` (or `node tools/test/run.mjs`).
// Uses node:test so there are no extra dependencies.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, cpSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkGraph, nextId } from '../lib/graph.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const fixtures = join(here, 'fixtures');
const tools = join(here, '..');
const fx = (name) => join(fixtures, name);
const codes = (items) => items.map((i) => i.code).sort();

function runCli(script, args) {
  const r = spawnSync(process.execPath, [join(tools, script), ...args], { encoding: 'utf8', env: { ...process.env, NO_COLOR: '1' } });
  return { code: r.status, stdout: r.stdout, stderr: r.stderr };
}

test('good graph passes with the expected warnings', () => {
  const r = checkGraph(fx('good'));
  assert.deepEqual(r.errors, []);
  assert.equal(r.ok, true);
  assert.deepEqual(codes(r.warnings), ['empty-hub', 'long-node', 'redundant-edge']);
  const red = r.warnings.find((w) => w.code === 'redundant-edge');
  assert.equal(red.id, '0001');
  assert.match(red.message, /0002 is implied via 0004/);
});

test('good graph summary', () => {
  const { summary } = checkGraph(fx('good'));
  assert.equal(summary.nodes, 6);
  assert.equal(summary.byStatus.stub, 6);
  assert.equal(summary.byArea.foundations, 6);
  assert.equal(summary.totalMinutes, 20 * 5 + 75);
  assert.deepEqual(summary.longestChain.map((n) => n.id), ['0002', '0004', '0001', '0000']);
  assert.equal(summary.longestChain.at(-1).title, 'Root');
});

test('cycle is detected and reported', () => {
  const r = checkGraph(fx('cycle'));
  assert.equal(r.ok, false);
  const c = r.errors.find((e) => e.code === 'cycle');
  assert.ok(c, 'expected a cycle error');
  assert.equal(c.cycle.length, 4);
  assert.equal(c.cycle[0], c.cycle.at(-1));
  assert.deepEqual(new Set(c.cycle), new Set(['0001', '0002', '0003']));
});

test('orphan is detected', () => {
  const r = checkGraph(fx('orphan'));
  assert.equal(r.ok, false);
  assert.deepEqual(r.errors.map((e) => [e.code, e.id]), [['orphan', '0002']]);
});

test('dangling requires and Ref are detected', () => {
  const r = checkGraph(fx('dangling'));
  assert.equal(r.ok, false);
  assert.deepEqual(codes(r.errors), ['dangling', 'dangling-ref']);
  assert.match(r.errors.find((e) => e.code === 'dangling').message, /0099/);
});

test('schema errors, id mismatch and duplicates are detected', () => {
  const r = checkGraph(fx('invalid'));
  const c = codes(r.errors);
  assert.ok(c.includes('id-mismatch'), c.join());
  assert.ok(c.includes('duplicate-id'), c.join());
  assert.ok(r.errors.some((e) => e.code === 'schema' && /kind/.test(e.message)));
  assert.ok(r.errors.some((e) => e.code === 'schema' && /est_minutes/.test(e.message)));
  assert.ok(r.errors.some((e) => e.code === 'schema' && /quote the id/.test(e.message)));
  assert.ok(r.errors.some((e) => e.code === 'schema' && /colour/.test(e.message)));
});

test('CLI exit codes and --json', () => {
  const good = runCli('check-graph.mjs', ['--dir', fx('good')]);
  assert.equal(good.code, 0, good.stdout + good.stderr);
  assert.match(good.stdout, /OK: 0 error\(s\), 3 warning\(s\)/);
  assert.match(good.stdout, /longest prerequisite chain \(4 nodes\)/);
  for (const bad of ['cycle', 'orphan', 'dangling', 'invalid']) {
    const r = runCli('check-graph.mjs', ['--dir', fx(bad)]);
    assert.equal(r.code, 1, `${bad} should fail`);
  }
  const j = runCli('check-graph.mjs', ['--dir', fx('cycle'), '--json']);
  assert.equal(j.code, 1);
  const parsed = JSON.parse(j.stdout);
  assert.equal(parsed.ok, false);
  assert.ok(parsed.errors.some((e) => e.code === 'cycle'));
  const strict = runCli('check-graph.mjs', ['--dir', fx('good'), '--strict']);
  assert.equal(strict.code, 1);
});

test('units: unknown or missing units, overview checks and re-entry are detected', () => {
  const dir = mkdtempSync(join(tmpdir(), 'flt-units-'));
  try {
    const nodes = join(dir, 'nodes');
    cpSync(fx('good'), nodes, { recursive: true });
    const setUnit = (file, unit) => {
      const p = join(nodes, file);
      writeFileSync(p, readFileSync(p, 'utf8').replace(/^unit: .*\n/m, '').replace(/^(level: .*\n)/m, `$1unit: ${unit}\n`));
    };
    const unitsPath = join(dir, 'units.yaml');
    writeFileSync(unitsPath, [
      '- {id: basics, code: BAS 101, title: Basics, difficulty: undergraduate, summary: First things.}',
      '- {id: middle, code: BAS 201, title: Middle, difficulty: graduate, summary: Next things.}',
      '- {id: top, code: TOP 301, title: Top, difficulty: advanced, summary: Last things., overview: "0003"}',
      '- {id: unused, code: BAS 302, title: Unused, difficulty: advanced, summary: Nothing yet.}',
    ].join('\n'));
    // 0001 -> 0004 -> 0002: putting 0004 in another unit makes a chain leave "basics" and come back.
    setUnit('0001-alpha.mdx', 'basics');
    setUnit('0002-beta.mdx', 'basics');
    setUnit('0004-delta.mdx', 'middle');
    setUnit('0000-root.mdx', 'top');
    setUnit('0003-gamma-hub.mdx', 'top');
    setUnit('000Z-zeta.mdx', 'nowhere');
    let r = checkGraph(nodes, { unitsPath });
    assert.deepEqual(codes(r.errors), ['unit-reentry', 'unknown-unit']);
    const re = r.errors.find((e) => e.code === 'unit-reentry');
    assert.equal(re.unit, 'basics');
    assert.deepEqual(re.path, ['0001', '0004', '0002']);
    assert.ok(r.warnings.some((w) => w.code === 'empty-unit' && /unused/.test(w.message)));
    assert.equal(r.summary.byUnit.basics, 2);

    // Fix it: 0004 joins "basics", 000Z joins "middle". Now clean.
    setUnit('0004-delta.mdx', 'basics');
    setUnit('000Z-zeta.mdx', 'middle');
    r = checkGraph(nodes, { unitsPath });
    assert.deepEqual(r.errors, []);

    // A page with no unit, and an overview page from another unit.
    writeFileSync(join(nodes, '000Z-zeta.mdx'), readFileSync(join(nodes, '000Z-zeta.mdx'), 'utf8').replace(/^unit: .*\n/m, ''));
    setUnit('0003-gamma-hub.mdx', 'middle');
    r = checkGraph(nodes, { unitsPath });
    assert.deepEqual(codes(r.errors), ['no-unit', 'unit-overview']);

    // Codes must be unique and their first digit must match the difficulty.
    writeFileSync(unitsPath, readFileSync(unitsPath, 'utf8').replace('code: BAS 302', 'code: BAS 101').replace('code: TOP 301', 'code: TOP 201'));
    r = checkGraph(nodes, { unitsPath });
    assert.ok(r.errors.some((e) => e.code === 'duplicate-unit-code'));
    assert.ok(r.errors.some((e) => e.code === 'unit-code-level' && /TOP 201/.test(e.message)));

    // The fixture directories have no units file, so units are not checked there.
    assert.equal(checkGraph(fx('good')).summary.units, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('next-id', () => {
  assert.equal(nextId(new Set()), '0000');
  assert.equal(nextId(new Set(['0000', '0009'])), '000A');
  assert.equal(nextId(new Set(['000Z', '0001'])), '0010');
  assert.equal(nextId(new Set(['0AZZ'])), '0B00');
  assert.equal(runCli('next-id.mjs', ['--dir', fx('good')]).stdout.trim(), '0010');
});

test('new-node creates a valid stub that the checker accepts once linked', () => {
  const dir = mkdtempSync(join(tmpdir(), 'flt-new-node-'));
  try {
    cpSync(fx('good'), dir, { recursive: true });
    const r = runCli('new-node.mjs', ['The Frey curve', '--area', 'elliptic-curves', '--kind', 'construction', '--level', 'grad', '--requires', '0002', '--dir', dir]);
    assert.equal(r.code, 0, r.stderr);
    const file = readdirSync(dir).find((f) => f.startsWith('0010-'));
    assert.equal(file, '0010-the-frey-curve.mdx');
    const text = readFileSync(join(dir, file), 'utf8');
    assert.match(text, /^- TODO: opening prose/m);
    assert.doesNotMatch(text, /^## (Why this matters|Intuition)$/m);
    for (const h of ['Definitions', 'Proof', 'Examples', 'Exercises', 'Where this leads']) {
      assert.match(text, new RegExp(`^## ${h}$`, 'm'));
    }
    // Unlinked, it is an orphan; nothing else is wrong.
    let res = checkGraph(dir);
    assert.deepEqual(res.errors.map((e) => [e.code, e.id]), [['orphan', '0010']]);
    // Link it from the root and the graph is clean again.
    const rootPath = join(dir, '0000-root.mdx');
    const root = readFileSync(rootPath, 'utf8').replace('"000Z"]', '"000Z", "0010"]');
    writeFileSync(rootPath, root);
    res = checkGraph(dir);
    assert.deepEqual(res.errors, []);

    const bad = runCli('new-node.mjs', ['X', '--area', 'nowhere', '--kind', 'lemma', '--level', 'grad', '--requires', '0999', '--dir', dir]);
    assert.equal(bad.code, 1);
    assert.match(bad.stderr, /area/);
    assert.match(bad.stderr, /kind/);
    assert.match(bad.stderr, /unknown prerequisite id 0999/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('export-graph writes nodes and typed edges', () => {
  const dir = mkdtempSync(join(tmpdir(), 'flt-export-'));
  try {
    const out = join(dir, 'graph.json');
    const r = runCli('export-graph.mjs', ['--dir', fx('good'), '--out', out]);
    assert.equal(r.code, 0, r.stderr);
    const g = JSON.parse(readFileSync(out, 'utf8'));
    assert.equal(g.nodes.length, 6);
    assert.ok(g.nodes.every((n) => !('body' in n) && !('content' in n)));
    assert.ok(g.edges.some((e) => e.from === '0000' && e.to === '0001' && e.type === 'requires'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('results: extraction, proof attachment and uses', async () => {
  const { extractPage } = await import('../lib/results.mjs');
  const body = [
    '<Definition id="0A10" name="Widget" notation="$W$ $\\bar w$">A widget.</Definition>',
    '',
    '<Theorem id="0A11" name="1. Widgets exist">Uses <Ref id="0A10" />.</Theorem>',
    '',
    'Some prose between the statement and its proof is fine.',
    '',
    '<Proof>By <Ref id="0002" />.</Proof>',
    '',
    '<Proof part="second proof">Again.</Proof>',
    '',
    '<Theorem id="0A12" label="Lemma" uses="0A10">Small.</Theorem>',
    '',
    '## Proof',
    '',
    '<Proof>Loose: a heading stands between.</Proof>',
    '',
    '<Proof of="0A12">Attached by id.</Proof>',
    '',
    '```mdx',
    '<Theorem name="inside a code fence is ignored">x</Theorem>',
    '```',
  ].join('\n');
  const { results, proofs } = extractPage('0001', body);
  assert.deepEqual(results.map((r) => [r.id, r.kind, r.pos]), [['0A10', 'Definition', 1], ['0A11', 'Theorem', 1], ['0A12', 'Lemma', 2]]);
  assert.deepEqual(results[0].notation, ['W', '\\bar w']);
  assert.deepEqual(results[1].statementRefs, ['0A10']);
  assert.deepEqual(results[2].uses, ['0A10']);
  assert.deepEqual(proofs.map((p) => [p.attached, p.attachedTo ?? null]), [[true, '0A11'], [true, '0A11'], [false, null], [true, '0A12']]);
  assert.equal(results[1].proofs.length, 2);
});

test('results: checker codes', () => {
  const dir = mkdtempSync(join(tmpdir(), 'flt-results-'));
  try {
    cpSync(fx('good'), dir, { recursive: true });
    const p1 = join(dir, '0001-alpha.mdx');
    writeFileSync(p1, readFileSync(p1, 'utf8') + [
      '',
      '<Theorem id="0A11" name="Alpha theorem">Statement.</Theorem>',
      '',
      '## Proof',
      '',
      '<Proof>Loose.</Proof>',
      '',
      '<Proof of="0ZZZ">Unknown target.</Proof>',
      '',
      '<Theorem id="0002" name="Clashes with a page id">x</Theorem>',
      '',
    ].join('\n'));
    const p4 = join(dir, '0004-delta.mdx');
    // 0004 does not require 0001, so using a result of 0001 is a missing requirement.
    writeFileSync(p4, readFileSync(p4, 'utf8') + '\n<Theorem id="0A20" name="Delta">By <Ref id="0A11" />.</Theorem>\n\n<Proof>Done.</Proof>\n');
    const r = checkGraph(dir);
    const got = (code) => [...r.errors, ...r.warnings].filter((x) => x.code === code);
    assert.equal(got('proof-unattached').length, 1);
    assert.ok(r.warnings.some((x) => x.code === 'proof-unattached'), 'a loose proof on a stub is a warning');
    writeFileSync(p1, readFileSync(p1, 'utf8').replace(/^status: stub$/m, 'status: drafted'));
    assert.ok(checkGraph(dir).errors.some((x) => x.code === 'proof-unattached'), 'a loose proof on a drafted page is an error');
    assert.equal(got('proof-of-unknown').length, 1);
    assert.equal(got('duplicate-id').length, 1);
    assert.equal(got('missing-require').length, 1);
    assert.match(got('missing-require')[0].message, /0A11 \(on 0001\)/);
    assert.equal(got('dangling-ref').length, 0, 'a Ref may point at a result');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('exercises: extraction, numbering, hints and checks', () => {
  return import('../lib/results.mjs').then(({ extractPage, buildIndex }) => {
    const body = [
      '<Theorem id="0A11" name="Alpha">S.</Theorem>',
      '',
      '<Proof>P.</Proof>',
      '',
      '<Exercise id="0A30" difficulty="2" about="0A11">Use <Ref id="0A11" />.',
      '',
      '<Hint>',
      '',
      'h',
      '',
      '</Hint>',
      '',
      '<Solution>s</Solution></Exercise>',
      '',
      '<Exercise id="0A31" kind="check">c</Exercise>',
      '',
      '<Exercise id="0A32" difficulty="1">t<Solution>s</Solution></Exercise>',
      '',
      '<Proof>Loose after an exercise.</Proof>',
    ].join('\n');
    const { results, proofs } = extractPage('0001', body);
    assert.deepEqual(results.map((r) => [r.id, r.kind, r.pos ?? null]), [['0A11', 'Theorem', 1], ['0A30', 'Exercise', 1], ['0A31', 'Quick check', null], ['0A32', 'Exercise', 2]]);
    assert.deepEqual(results[1].about, ['0A11']);
    assert.equal(results[1].hints, 1);
    assert.equal(results[1].hasSolution, true);
    assert.equal(results[2].hasSolution, false);
    assert.deepEqual(proofs.map((p) => p.attached), [true, false], 'a proof never attaches to an exercise');
    // A theorem whose proof cites an exercise makes it load-bearing.
    const idx = buildIndex([{ id: '0001', body }, { id: '0002', body: '<Theorem id="0A40" name="B">x</Theorem>\n\n<Proof>By <Ref id="0A32" />.</Proof>' }]);
    assert.equal(idx.byId.get('0A32').loadBearing, true);
    assert.equal(idx.byId.get('0A30').loadBearing, false);
  });
});

test('exercises: checker codes', () => {
  const dir = mkdtempSync(join(tmpdir(), 'flt-exercises-'));
  try {
    cpSync(fx('good'), dir, { recursive: true });
    const p1 = join(dir, '0001-alpha.mdx');
    writeFileSync(p1, readFileSync(p1, 'utf8').replace(/^status: stub$/m, 'status: drafted') + [
      '',
      '<Theorem id="0A11" name="Alpha theorem">Statement.</Theorem>',
      '',
      '<Proof>Proof.</Proof>',
      '',
      '## Exercises',
      '',
      '<Exercise id="0A30" difficulty="2" about="0ZZZ">No solution.</Exercise>',
      '',
      '<Exercise difficulty="4">No id.<Solution>s</Solution></Exercise>',
      '',
      '<Hint>Stray.</Hint>',
      '',
    ].join('\n'));
    const r = checkGraph(dir);
    const got = (code) => [...r.errors, ...r.warnings].filter((x) => x.code === code);
    assert.equal(got('exercise-solution-missing').length, 1);
    assert.equal(got('exercise-about-unknown').length, 1);
    assert.equal(got('exercise-difficulty').length, 1);
    assert.equal(got('hint-outside-exercise').length, 1);
    assert.equal(got('result-id-missing').length, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('references: sources and citations name works in the reference file', () => {
  const dir = mkdtempSync(join(tmpdir(), 'flt-refs-'));
  try {
    cpSync(fx('good'), dir, { recursive: true });
    const refs = join(dir, 'references.yaml');
    writeFileSync(refs, [
      '- key: ddt', '  type: chapter', '  authors: [Darmon, Diamond, Taylor]', "  title: Fermat's Last Theorem",
      '- key: ddt', '  type: book', '  authors: [X]', '  title: Duplicate',
      '- key: Bad_Key', '  type: book', '  authors: [Y]', '  title: T',
    ].join('\n'));
    const p1 = join(dir, '0001-alpha.mdx');
    writeFileSync(p1, readFileSync(p1, 'utf8').replace(/^status: stub$/m, 'status: stub\nsources: ["ddt Ch. 2", "nosuch §1"]') + '\nSee <Cite key="ddt" at="Lemma 4.11" /> and <Cite key="gone" />.\n\n<Theorem name="T" source="adapted from ddt Theorem 1; absent §2">\nX.\n</Theorem>\n');
    const r = checkGraph(dir, { refsPath: refs });
    const got = (code) => r.errors.filter((x) => x.code === code);
    assert.equal(got('source-unknown').length, 2);
    assert.match(got('source-unknown')[0].message, /nosuch/);
    assert.match(got('source-unknown')[1].message, /source of Theorem.*absent/);
    assert.equal(got('cite-unknown').length, 1);
    assert.equal(got('reference-duplicate').length, 1);
    assert.equal(got('reference-key').length, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('references: parsing and formatting', async () => {
  const { parseSource, parseResultSource, citesIn, formatReference } = await import('../lib/references.mjs');
  assert.deepEqual(parseSource('ddt Ch. 2 (the Frey curve)'), { key: 'ddt', at: 'Ch. 2 (the Frey curve)' });
  assert.deepEqual(parseResultSource('ribet1990 Theorem 1.1; adapted from ddt'), [{ key: 'ribet1990', at: 'Theorem 1.1', adapted: false }, { key: 'ddt', at: undefined, adapted: true }]);
  assert.deepEqual(parseResultSource(undefined), []);
  assert.deepEqual(parseSource('wiles1995'), { key: 'wiles1995', at: undefined });
  assert.deepEqual(citesIn('x\n<Cite key="ddt" at="§2" />').map((c) => [c.key, c.at, c.line]), [['ddt', '§2', 2]]);
  const byKey = new Map([['css', { key: 'css', editors: ['Cornell', 'Silverman', 'Stevens'], title: 'Modular Forms' }]]);
  assert.equal(formatReference({ key: 't', authors: ['Tate'], title: 'Finite flat group schemes', in: 'css' }, byKey), 'Tate, Finite flat group schemes, in Cornell, Silverman and Stevens (eds), Modular Forms');
  assert.equal(formatReference({ key: 'w', authors: ['Wiles'], title: 'Modular elliptic curves', journal: 'Ann. of Math.', volume: '141', year: 1995 }), 'Wiles, Modular elliptic curves, Ann. of Math. 141 (1995)');
});
