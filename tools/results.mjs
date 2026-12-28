#!/usr/bin/env node
// Look up results (theorems, lemmas, propositions, corollaries, definitions, notation) by name,
// so a page links the exact result: <Ref id="0190" />.
//
//   node tools/results.mjs "first isomorphism"     results whose name contains the words
//   node tools/results.mjs --page 0074             every result on a page, in order
//   node tools/results.mjs --id 0190               one result: where it is, what it uses, what uses it
//   node tools/results.mjs --unattached            proofs not yet attached to a result, by page
//   node tools/results.mjs --load-bearing          exercises that a theorem, definition or proof relies on
//   node tools/results.mjs --kind exercise "words" only one kind (exercise, check, theorem, lemma, definition, ...)
//   [--json]

import { resolve } from 'node:path';
import { loadNodeFiles, flag, DEFAULT_NODES_DIR } from './lib/graph.mjs';
import { buildIndex } from './lib/results.mjs';

const argv = process.argv.slice(2);
const dir = flag(argv, 'dir') ? resolve(flag(argv, 'dir')) : DEFAULT_NODES_DIR;
const files = loadNodeFiles(dir).filter((f) => typeof f.data.id === 'string');
const pageById = new Map(files.map((f) => [f.data.id, f.data]));
const index = buildIndex(files.map((f) => ({ id: f.data.id, body: f.body })));
const asJson = argv.includes('--json');

const strip = ({ start, openEnd, attrSrc, proofs, ...r }) => ({ ...r, proofs: proofs.length });
const line = (r) =>
  `${(r.id ?? '----').padEnd(5)} ${r.kind.padEnd(12)} ${r.name ?? ''}${r.long ? `  [${r.long}]` : ''}   ` +
  `(page ${r.page} ${pageById.get(r.page)?.title ?? ''}${r.proofs.length ? '' : r.tag === 'Theorem' ? ', no proof attached' : ''}${r.loadBearing ? ', load-bearing' : ''})`;
const out = (list) => {
  if (asJson) console.log(JSON.stringify(list.map(strip), null, 2));
  else if (!list.length) console.log('No results.');
  else for (const r of list) console.log(line(r));
};

if (flag(argv, 'page')) {
  out(index.all.filter((r) => r.page === flag(argv, 'page')));
} else if (flag(argv, 'id')) {
  const r = index.byId.get(flag(argv, 'id'));
  if (!r) {
    console.error(`No result with id ${flag(argv, 'id')}.`);
    process.exit(1);
  }
  if (asJson) console.log(JSON.stringify(strip(r), null, 2));
  else {
    console.log(line(r));
    const name = (x) => (index.byId.get(x) ? `${x} ${index.byId.get(x).name ?? index.byId.get(x).kind}` : pageById.has(x) ? `${x} (page) ${pageById.get(x).title}` : `${x} (unknown)`);
    console.log(`  uses:     ${r.allUses.map(name).join('; ') || '-'}`);
    console.log(`  used by:  ${(r.usedBy ?? []).map(name).join('; ') || '-'}`);
  }
} else if (argv.includes('--load-bearing')) {
  out(index.all.filter((r) => r.loadBearing));
} else if (argv.includes('--unattached')) {
  for (const [page, ex] of index.pages) {
    const loose = ex.proofs.filter((p) => !p.attached);
    if (loose.length) console.log(`${page} ${pageById.get(page)?.title}: body lines ${loose.map((p) => p.line).join(', ')}`);
  }
} else {
  const kind = flag(argv, 'kind')?.toLowerCase();
  const words = argv.filter((a, i) => !a.startsWith('--') && argv[i - 1] !== '--kind').join(' ').toLowerCase().split(/\s+/).filter(Boolean);
  const ofKind = (r) => !kind || r.kind.toLowerCase().replace('quick check', 'check') === kind;
  if (!words.length && kind) {
    out(index.all.filter(ofKind));
    process.exit(0);
  }
  if (!words.length) {
    console.error('usage: npm run results -- "words in the name" | --page <ID> | --id <ID> | --unattached');
    process.exit(1);
  }
  const hay = (r) => `${r.name ?? ''} ${r.long ?? ''} ${r.kind} ${r.notation.join(' ')}`.toLowerCase();
  out(index.all.filter((r) => ofKind(r) && words.every((w) => hay(r).includes(w))));
}
