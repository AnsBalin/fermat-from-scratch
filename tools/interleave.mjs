#!/usr/bin/env node
// Move each proof directly under the statement it proves (theorem, proof, theorem, proof).
//
//   node tools/interleave.mjs --page 0074          one page
//   node tools/interleave.mjs --unit groups        every page of a unit
//   [--dry-run]                                     report only
//
// Only proofs attached to a result on the same page are moved (see CONTRACT.md, "Results"); a
// further proof (`part`) follows the one before it. A proof that sat away from its statement loses
// its `of` (no longer needed) and, when its first words were a bold or italic heading that merely
// named the statement ("**First isomorphism theorem.**"), that heading too. Prose is never moved or
// rewritten: the paragraphs that linked the proofs in the old "## Proof" section stay where they
// were, for the session doing the pass to rehome or rewrite, and the old section headings stay for
// it to replace with topic headings.

import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import matter from 'gray-matter';
import { loadNodeFiles, flag, DEFAULT_NODES_DIR } from './lib/graph.mjs';
import { extractPage } from './lib/results.mjs';

const argv = process.argv.slice(2);
const dir = flag(argv, 'dir') ? resolve(flag(argv, 'dir')) : DEFAULT_NODES_DIR;
const page = flag(argv, 'page');
const unit = flag(argv, 'unit');
const dry = argv.includes('--dry-run');
if (!page && !unit) {
  console.error('usage: node tools/interleave.mjs --page <ID> | --unit <unit id> [--dry-run]');
  process.exit(1);
}

const norm = (s) => String(s ?? '').replace(/\\[a-zA-Z]+/g, '').toLowerCase().replace(/[^a-z0-9]/g, '').replace(/^the/, '');

/** Drop a leading **Name.** / *Name.* that only repeats the statement's name or label. */
function dropNameHeading(text, result) {
  const m = /^(\s*)(\*\*|\*)(.+?)\2[ \t]*\n?[ \t]*/.exec(text);
  if (!m) return text;
  const head = m[3].replace(/[.:]\s*$/, '').replace(/^(proof\s+of\s+|of\s+)/i, '');
  const h = norm(head);
  const names = [result.name, result.kind, `${result.kind} ${result.pos}`].filter(Boolean).map(norm);
  const same = names.some((n) => n && (n === h || (h.length >= 5 && n.startsWith(h))));
  return same ? m[1] + text.slice(m[0].length) : text;
}

let moved = 0;
const files = loadNodeFiles(dir).filter((f) => (page ? f.data.id === page : f.data.unit === unit));
for (const f of files) {
  const raw = readFileSync(f.path, 'utf8');
  let body = matter(raw, {}).content;
  const offset = raw.length - body.length;
  // One proof at a time, re-reading positions after each move.
  for (let guard = 0; guard < 200; guard++) {
    const { results, proofs } = extractPage(f.data.id, body);
    const byId = new Map(results.filter((r) => r.id).map((r) => [r.id, r]));
    // The first proof (in page order) that is attached by `of` to a statement on this page.
    const p = proofs.find((q) => q.of && byId.has(q.of));
    if (!p) break;
    const target = byId.get(p.of);
    const end = body.indexOf('</Proof>', p.openEnd) + '</Proof>'.length;
    // Where it goes: after the statement, and after proofs already attached to it.
    let insertAt = body.indexOf(`</${target.tag}>`, target.openEnd) + target.tag.length + 3;
    for (;;) {
      const next = proofs.find((q) => q !== p && !q.of && q.target === target && q.start >= insertAt && /^\s*$/.test(body.slice(insertAt, q.start)));
      if (!next) break;
      insertAt = body.indexOf('</Proof>', next.openEnd) + '</Proof>'.length;
    }
    let open = body.slice(p.start, p.openEnd).replace(/\s+of="[^"]*"/, '');
    let inner = body.slice(p.openEnd, end - '</Proof>'.length);
    inner = dropNameHeading(inner, target);
    const block = `${open}${inner}</Proof>`;
    if (p.start === insertAt || /^\s*$/.test(body.slice(insertAt, p.start))) {
      // Already in place: just drop the `of`.
      body = body.slice(0, p.start) + block + body.slice(end);
    } else {
      // Cut (with the blank line after it), then insert.
      let cutEnd = end;
      while (body[cutEnd] === '\n' && cutEnd - end < 1) cutEnd++;
      const without = body.slice(0, p.start) + body.slice(cutEnd);
      const at = insertAt > p.start ? insertAt - (cutEnd - p.start) : insertAt;
      body = without.slice(0, at) + `\n\n${block}` + without.slice(at);
    }
    moved++;
  }
  // Tidy runs of blank lines left by the cuts.
  body = body.replace(/\n{3,}/g, '\n\n');
  if (!dry) writeFileSync(f.path, raw.slice(0, offset) + body);
}
console.error(`${dry ? 'Would move' : 'Moved'} ${moved} proof(s) on ${files.length} page(s).`);
