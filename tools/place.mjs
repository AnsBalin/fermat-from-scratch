#!/usr/bin/env node
// Which units could a page join without breaking the unit rules (no chain leaving a unit and
// coming back, no loop in the unit map)? Best fit first.
//
//   node tools/place.mjs --requires 0072,00A3 --used-by 003S        a page that does not exist yet
//   node tools/place.mjs --id 00A5                                   an existing page (moving it)
//   [--level undergrad] [--area group-theory]   the new page's level and area, to rank better
//   [--json] [--dir path/to/nodes] [--units path/to/units.yaml]
//
// Ranking: a page usually belongs with its prerequisites (the latest unit among them scores most),
// at its own level and in a unit that already teaches its area; the units of the pages that use
// it count least, since an elementary page is often used far away.
// An empty answer means no existing unit can hold the page: it needs a new unit (the tool says
// whether a new unit would itself be legal).

import { resolve } from 'node:path';
import { layoutUnits } from './lib/order.mjs';
import { loadNodeFiles, loadUnits, unitReentries, unitEdges, findUnitCycle, findCycle, flag, DEFAULT_NODES_DIR, UNITS_PATH } from './lib/graph.mjs';

const argv = process.argv.slice(2);
const dir = flag(argv, 'dir') ? resolve(flag(argv, 'dir')) : DEFAULT_NODES_DIR;
const unitsPath = flag(argv, 'units') ? resolve(flag(argv, 'units')) : UNITS_PATH;
const list = (v) => (v ? v.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean) : []);

const byId = new Map();
for (const f of loadNodeFiles(dir)) {
  if (typeof f.data.id !== 'string') continue;
  byId.set(f.data.id, { ...f.data, requires: Array.isArray(f.data.requires) ? f.data.requires : [] });
}
const units = loadUnits(unitsPath).units.filter((u) => u && typeof u.id === 'string');

const NEW = '__page__';
let pageId = flag(argv, 'id')?.toUpperCase();
let requires = list(flag(argv, 'requires'));
let usedBy = list(flag(argv, 'used-by'));
let current;
if (pageId) {
  const n = byId.get(pageId);
  if (!n) {
    console.error(`error: unknown page ${pageId}`);
    process.exit(1);
  }
  current = n.unit;
  requires = n.requires;
  usedBy = [...byId.values()].filter((m) => m.requires.includes(pageId)).map((m) => m.id);
} else {
  pageId = NEW;
  for (const r of [...requires, ...usedBy]) {
    if (!byId.has(r)) {
      console.error(`error: unknown page ${r}`);
      process.exit(1);
    }
  }
  if (!requires.length && !usedBy.length) {
    console.error('usage: node tools/place.mjs (--id XXXX | --requires A,B --used-by C,D [--level L] [--area A])');
    process.exit(2);
  }
}

function legalIn(unit) {
  const g = new Map([...byId].map(([id, n]) => [id, { ...n, requires: [...n.requires] }]));
  g.set(pageId, { id: pageId, unit, requires: requires.filter((r) => g.has(r)) });
  for (const u of usedBy) if (!g.get(u).requires.includes(pageId)) g.get(u).requires.push(pageId);
  const reAll = unitReentries(g);
  if (reAll.length) return { ok: false, why: `chain leaves "${reAll[0].unit}" and comes back: ${reAll[0].path.map((x) => (x === NEW ? 'NEW' : x)).join(' -> ')}` };
  const cyc = findUnitCycle(unitEdges(g));
  if (cyc) return { ok: false, why: `unit map loop: ${cyc.join(' -> ')}` };
  return { ok: true };
}

{
  const g = new Map([...byId].map(([id, n]) => [id, { ...n, requires: [...n.requires] }]));
  g.set(pageId, { id: pageId, requires: requires.filter((r) => g.has(r)) });
  for (const u of usedBy) if (!g.get(u).requires.includes(pageId)) g.get(u).requires.push(pageId);
  const cyc = findCycle(g);
  if (cyc) {
    console.error(`error: these edges make a prerequisite cycle: ${cyc.map((x) => (x === NEW ? 'NEW' : x)).join(' -> ')}`);
    process.exit(1);
  }
}

const usersUnits = usedBy.map((u) => byId.get(u).unit);
const reqUnits = requires.map((r) => byId.get(r)?.unit).filter(Boolean);
const level = flag(argv, 'level') ?? (pageId !== NEW ? byId.get(pageId).level : undefined);
const area = flag(argv, 'area') ?? (pageId !== NEW ? byId.get(pageId).area : undefined);
const LEVEL_DIFFICULTY = { undergrad: 'undergraduate', grad: 'graduate', research: 'advanced' };
const position = new Map(
  layoutUnits([...byId.values()].map((n) => ({ id: n.id, unit: n.unit, requires: n.requires, redirect: n.redirect })), units)
    .units.map((u, i) => [u.id, i]),
);
const latestReq = reqUnits.sort((a, b) => (position.get(b) ?? -1) - (position.get(a) ?? -1))[0];
const areasOf = new Map();
for (const n of byId.values()) (areasOf.get(n.unit) ?? areasOf.set(n.unit, new Set()).get(n.unit)).add(n.area);
const reasons = (u) => {
  const out = [];
  if (u.id === latestReq) out.push('latest unit of its prerequisites');
  else if (reqUnits.includes(u.id)) out.push('holds prerequisites');
  if (level && LEVEL_DIFFICULTY[level] === u.difficulty) out.push('same level');
  if (area && areasOf.get(u.id)?.has(area)) out.push('same area');
  if (usersUnits.includes(u.id)) out.push('holds pages that use it');
  return out;
};
const scoreOf = (u) =>
  (u.id === latestReq ? 4 : reqUnits.includes(u.id) ? 2 : 0)
  + (level && LEVEL_DIFFICULTY[level] === u.difficulty ? 2 : 0)
  + (area && areasOf.get(u.id)?.has(area) ? 2 : 0)
  + (usersUnits.includes(u.id) ? 1 : 0);
const results = units.map((u) => ({ unit: u.id, code: u.code, score: scoreOf(u), reasons: reasons(u), ...legalIn(u.id) }));
const legal = results.filter((r) => r.ok).sort((a, b) => b.score - a.score || units.findIndex((u) => u.id === a.unit) - units.findIndex((u) => u.id === b.unit));
const fresh = legalIn('__new-unit__');

if (argv.includes('--json')) {
  process.stdout.write(JSON.stringify({ page: pageId === NEW ? null : pageId, current, legal, illegal: results.filter((r) => !r.ok), newUnit: fresh }, null, 2) + '\n');
  process.exit(0);
}

const label = pageId === NEW ? 'The new page' : `${pageId} (now in "${current}")`;
console.log(`${label}: requires ${requires.join(', ') || 'nothing'}; used by ${usedBy.join(', ') || 'nothing'}.`);
if (legal.length) {
  console.log('\nUnits it can join, best fit first:');
  const near = legal.filter((r) => r.score > 0);
  for (const r of near) console.log(`  ${r.unit.padEnd(32)} ${(r.code ?? '').padEnd(8)} ${r.reasons.join(', ')}`);
  const others = legal.filter((r) => r.score === 0);
  if (others.length) console.log(`  ${near.length ? 'and ' : ''}${others.length} unrelated unit(s): ${others.map((r) => r.unit).join(', ')}`);
} else {
  console.log('\nNo existing unit can hold it.');
}
console.log(fresh.ok ? '\nA new unit of its own would also be legal.' : `\nA new unit would not help: ${fresh.why}`);
const nearby = results.filter((r) => !r.ok && r.score > 0);
if (nearby.length) {
  console.log('\nNearby units that would break the rules:');
  for (const r of nearby) console.log(`  ${r.unit.padEnd(32)} ${r.why}`);
}
