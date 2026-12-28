#!/usr/bin/env node
// Write the graph as JSON: { nodes: [front matter...], edges: [{ from, to, type }], units: [...] }.
// `units` comes from content/units.yaml (only for the default content directory).
// Edges point from a node to its prerequisite (type "requires" or "recommended").
//   node tools/export-graph.mjs [--dir path/to/nodes] [--out site/public/graph.json]

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve, relative } from 'node:path';
import { loadNodeFiles, loadUnits, flag, DEFAULT_NODES_DIR, REPO_ROOT } from './lib/graph.mjs';

const argv = process.argv.slice(2);
const dir = flag(argv, 'dir') ? resolve(flag(argv, 'dir')) : DEFAULT_NODES_DIR;
const out = flag(argv, 'out') ? resolve(flag(argv, 'out')) : join(REPO_ROOT, 'site', 'public', 'graph.json');

const files = loadNodeFiles(dir).filter((f) => !f.parseError && typeof f.data.id === 'string');
// The file is linked from the site's footer, so the fields that only record how a page is made stay out of it.
const INTERNAL = ['status', 'depth', 'tags', 'needs', 'written_by'];
const published = (data) => Object.fromEntries(Object.entries(data).filter(([key]) => !INTERNAL.includes(key)));
const nodes = files.map((f) => ({ ...published(f.data), slug: f.file.replace(/^[0-9A-Z]{4}-/, '').replace(/\.mdx$/, '') }));
nodes.sort((a, b) => a.id.localeCompare(b.id));
const ids = new Set(nodes.map((n) => n.id));
const edges = [];
for (const n of nodes) {
  for (const type of ['requires', 'recommended']) {
    for (const to of n[type] ?? []) if (ids.has(to)) edges.push({ from: n.id, to, type });
  }
}

mkdirSync(dirname(out), { recursive: true });
const units = dir === DEFAULT_NODES_DIR ? loadUnits().units : [];
writeFileSync(out, JSON.stringify({ generated: new Date().toISOString(), nodes, edges, units }, null, 2) + '\n');
console.log(`Wrote ${nodes.length} nodes and ${edges.length} edges to ${relative(process.cwd(), out) || out}`);
