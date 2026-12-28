#!/usr/bin/env node
// Look up works in the bibliography (content/references.yaml) and where they are cited.
//
//   node tools/refs.mjs "silverman"          entries whose key, short label, authors or title contain the words
//   node tools/refs.mjs --key ddt            one entry, formatted, with the pages that cite it
//   node tools/refs.mjs --unused             entries nothing cites
//   node tools/refs.mjs --unverified         entries whose details are not yet checked against the work
//   node tools/refs.mjs --bibtex [file.bib]  export the whole file as BibTeX (to stdout, or a file)

import { writeFileSync } from 'node:fs';
import { loadNodeFiles, flag, DEFAULT_NODES_DIR, REFERENCES_PATH } from './lib/graph.mjs';
import { extractPage } from './lib/results.mjs';
import { loadReferences, parseSource, citesIn, formatReference, toBibtex } from './lib/references.mjs';

const argv = process.argv.slice(2);
const { list, byKey, problems } = loadReferences(flag(argv, 'file') ?? REFERENCES_PATH);
for (const p of problems) console.error(`${p.code}: ${p.message}`);
const files = loadNodeFiles(DEFAULT_NODES_DIR).filter((f) => typeof f.data.id === 'string');
const citedBy = new Map();
for (const f of files) {
  const keys = new Set([...(f.data.sources ?? []).map((s) => parseSource(s).key), ...citesIn(f.body).map((c) => c.key), ...extractPage(f.data.id, f.body).results.flatMap((r) => (r.sources ?? []).map((s) => s.key))]);
  for (const k of keys) (citedBy.get(k) ?? citedBy.set(k, []).get(k)).push(f.data.id);
}
const line = (r) => `${r.key.padEnd(28)} ${formatReference(r, byKey)}${r.verified ? '' : '   [unverified]'}  (${(citedBy.get(r.key) ?? []).length} pages)`;

if (argv.includes('--bibtex')) {
  const out = list.filter((r) => r?.key).map((r) => toBibtex(r, byKey)).join('\n');
  const file = flag(argv, 'bibtex');
  if (file) writeFileSync(file, out); else process.stdout.write(out);
} else if (flag(argv, 'key')) {
  const r = byKey.get(flag(argv, 'key'));
  if (!r) {
    console.error(`No entry with key ${flag(argv, 'key')}.`);
    process.exit(1);
  }
  console.log(line(r));
  console.log(`  cited on: ${(citedBy.get(r.key) ?? []).join(' ') || '-'}`);
  for (const f of files) {
    for (const x of extractPage(f.data.id, f.body).results) {
      for (const s of x.sources ?? []) {
        if (s.key === r.key) console.log(`  source of ${x.kind} ${x.id ?? '?'} on ${f.data.id}: ${s.adapted ? 'adapted from ' : ''}${s.at ?? '(no locator)'}  (${x.name ?? ''})`);
      }
    }
  }
} else if (argv.includes('--unused')) {
  for (const r of list) if (r?.key && !citedBy.has(r.key)) console.log(line(r));
} else if (argv.includes('--unverified')) {
  for (const r of list) if (r?.key && !r.verified) console.log(line(r));
} else {
  const words = argv.filter((a) => !a.startsWith('--')).join(' ').toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) {
    console.error('usage: npm run refs -- "words" | --key <key> | --unused | --unverified | --bibtex [file]');
    process.exit(1);
  }
  const hay = (r) => `${r.key} ${r.short ?? ''} ${(r.authors ?? []).join(' ')} ${(r.editors ?? []).join(' ')} ${r.title ?? ''}`.toLowerCase();
  for (const r of list) if (r?.key && words.every((w) => hay(r).includes(w))) console.log(line(r));
}
