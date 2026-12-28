#!/usr/bin/env node
// Validate the course graph in content/nodes.
//
//   node tools/check-graph.mjs            human-readable report
//   node tools/check-graph.mjs --json     machine-readable report on stdout
//   node tools/check-graph.mjs --dir path/to/nodes
//   node tools/check-graph.mjs --units path/to/units.yaml   (default: content/units.yaml with the default dir)
//   node tools/check-graph.mjs --strict   treat warnings as errors
//   node tools/check-graph.mjs --base origin/main
//        also compare with another revision: ids that disappeared, units removed without
//        `formerly`, and the page references (e.g. ALG 101.7) that this change renumbers
//   node tools/check-graph.mjs --base origin/main --summary-md out.md
//        write the reference changes and open needs as Markdown (CI puts it on the job page)
//
// Exit code 1 if there are errors (or warnings with --strict).

import { resolve } from 'node:path';
import { appendFileSync } from 'node:fs';
import { checkGraph, flag, DEFAULT_NODES_DIR } from './lib/graph.mjs';
import { checkDiagrams } from './lib/diagrams.mjs';

const argv = process.argv.slice(2);
const dir = flag(argv, 'dir') ? resolve(flag(argv, 'dir')) : DEFAULT_NODES_DIR;
const asJson = argv.includes('--json');
const strict = argv.includes('--strict');

const opts = {};
if (flag(argv, 'units')) opts.unitsPath = resolve(flag(argv, 'units'));
if (flag(argv, 'blocks')) opts.blocksPath = resolve(flag(argv, 'blocks'));
if (flag(argv, 'base')) opts.base = flag(argv, 'base');
const result = checkGraph(dir, opts);
// Static diagrams (content/diagrams -> site/src/diagrams): rendered, up to date, and used by name.
if (dir === DEFAULT_NODES_DIR) {
  const diagramErrors = checkDiagrams();
  result.errors.push(...diagramErrors);
  if (diagramErrors.length) result.ok = false;
}

if (flag(argv, 'summary-md')) {
  const md = [];
  md.push(`### Page references${opts.base ? ` (compared with ${opts.base})` : ''}`, '');
  if (!opts.base) md.push('Run with --base to compare.', '');
  else if (!result.refChanges.length) md.push('No page reference changes.', '');
  else {
    md.push('| page | title | was | now |', '| --- | --- | --- | --- |');
    for (const c of result.refChanges) md.push(`| ${c.id} | ${c.title.replace(/\|/g, '\\|')} | ${c.from ?? 'new'} | ${c.to ?? 'hidden'} |`);
    md.push('');
  }
  md.push('### Open needs', '');
  if (!result.needs.length) md.push('None.', '');
  else {
    for (const k of result.needs) md.push(`- \`${k.key}\`: ${k.entries.map((e) => `${e.page} (${e.concept})`).join('; ')}`);
    for (const c of result.similarNeeds.clusters) md.push(`- looks alike, triage together: ${c.map((k) => `\`${k}\``).join(', ')}`);
    md.push('');
  }
  appendFileSync(resolve(flag(argv, 'summary-md')), md.join('\n') + '\n');
}
const failed = !result.ok || (strict && result.warnings.length > 0);

if (asJson) {
  process.stdout.write(JSON.stringify({ ...result, ok: !failed }, null, 2) + '\n');
  process.exit(failed ? 1 : 0);
}

const useColor = process.stdout.isTTY && !process.env.NO_COLOR;
const c = (code) => (s) => (useColor ? `\x1b[${code}m${s}\x1b[0m` : s);
const red = c(31), yellow = c(33), green = c(32), dim = c(2), bold = c(1);

const where = (p) => [p.id, p.file && dim(`(${p.file})`)].filter(Boolean).join(' ');
for (const e of result.errors) console.log(`${red('error')}   ${where(e)}${where(e) ? ': ' : ''}${e.message} ${dim(`[${e.code}]`)}`);
for (const w of result.warnings) console.log(`${yellow('warning')} ${where(w)}${where(w) ? ': ' : ''}${w.message} ${dim(`[${w.code}]`)}`);
if (result.errors.length || result.warnings.length) console.log('');

const s = result.summary;
const fmt = (obj) => Object.entries(obj).map(([k, v]) => `${k} ${v}`).join(', ') || '-';
console.log(bold('Summary'));
console.log(`  nodes        ${s.nodes} (${s.edges} requires edges)`);
console.log(`  by status    ${fmt(s.byStatus)}`);
console.log(`  by level     ${fmt(s.byLevel)}`);
console.log(`  by kind      ${fmt(s.byKind)}`);
console.log(`  by area      ${fmt(s.byArea)}`);
if (s.units) console.log(`  units        ${s.units}: ${fmt(s.byUnit)}`);
console.log(`  results      ${s.results} (${s.resultsWithId} with ids), ${s.proofs} proofs (${s.proofsUnattached} not attached)`);
console.log(`  est. time    ${s.totalHours} h (${s.totalMinutes} min)`);
console.log(`  open needs   ${s.openNeeds} on ${s.needKeys} key(s)${s.needClusters ? `, ${s.needClusters} group(s) of similar keys to triage` : ''} (details: npm run needs)`);
if (opts.base) {
  const rc = result.refChanges;
  console.log(`  references   ${rc.length ? `${rc.length} change(s) against ${opts.base}` : `unchanged against ${opts.base}`}`);
  for (const c of rc.slice(0, 40)) console.log(`    ${c.id}  ${(c.from ?? 'new').padEnd(12)} -> ${c.to ?? 'hidden'}`);
  if (rc.length > 40) console.log(`    ... and ${rc.length - 40} more`);
}
if (s.longestChain.length) {
  console.log(`  longest prerequisite chain (${s.longestChain.length} nodes):`);
  s.longestChain.forEach((n, i) => console.log(`    ${String(i + 1).padStart(3)}. ${n.id}  ${n.title}`));
}
console.log('');
const counts = `${result.errors.length} error(s), ${result.warnings.length} warning(s)`;
console.log(failed ? red(`FAILED: ${counts}`) : green(`OK: ${counts}`));
process.exit(failed ? 1 : 0);
