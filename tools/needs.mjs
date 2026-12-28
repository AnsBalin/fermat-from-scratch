#!/usr/bin/env node
// List the open needs (gaps recorded in pages' front matter), grouped by key, with the groups of
// keys that look alike (triage them together) and existing pages that may already cover a key.
//
//   node tools/needs.mjs            human-readable
//   node tools/needs.mjs --json
//   node tools/needs.mjs --dir path/to/nodes

import { resolve } from 'node:path';
import { checkGraph, loadNodeFiles, flag, DEFAULT_NODES_DIR } from './lib/graph.mjs';

const argv = process.argv.slice(2);
const dir = flag(argv, 'dir') ? resolve(flag(argv, 'dir')) : DEFAULT_NODES_DIR;
const r = checkGraph(dir);
const titles = new Map();
for (const f of loadNodeFiles(dir)) titles.set(f.data.id, f.data.title);

if (argv.includes('--json')) {
  process.stdout.write(JSON.stringify({ needs: r.needs, similar: r.similarNeeds }, null, 2) + '\n');
  process.exit(0);
}

if (!r.needs.length) {
  console.log('No open needs.');
  process.exit(0);
}
console.log(`Open needs: ${r.summary.openNeeds} on ${r.summary.needKeys} key(s)\n`);
for (const k of r.needs) {
  console.log(k.key);
  for (const e of k.entries) {
    console.log(`  ${e.page}  ${titles.get(e.page) ?? ''}`);
    console.log(`        needs: ${e.concept}`);
    if (e.for) console.log(`        for:   ${e.for}`);
    if (e.target) console.log(`        triaged to existing page ${e.target} (${titles.get(e.target) ?? '?'})`);
  }
}
const { clusters, pageMatches } = r.similarNeeds;
if (clusters.length) {
  console.log('\nKeys that look alike (triage each group together):');
  for (const c of clusters) console.log(`  - ${c.join(', ')}`);
}
if (pageMatches.length) {
  console.log('\nExisting pages that may already cover a key:');
  for (const m of pageMatches) console.log(`  - ${m.key}: ${m.pages.map((p) => `${p} (${titles.get(p)})`).join(', ')}`);
}
