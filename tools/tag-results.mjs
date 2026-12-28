#!/usr/bin/env node
// Give results (Theorem, Definition and Notation blocks) their permanent ids, and attach proofs
// that are away from their statement with `of`, where the match is unambiguous.
//
//   node tools/tag-results.mjs --page 0074          one page
//   node tools/tag-results.mjs --all                every page
//   [--block 0C3]           take ids from this claimed block (default: blocks claimed by this branch)
//   [--claim "purpose"]     claim further blocks for this branch whenever the current ones run out
//   [--no-attach]           only add ids; leave proofs alone
//   [--dry-run]             print what would change, write nothing
//   [--report file.md]      write the proofs that still need a human decision, page by page
//
// Ids are never changed once given. A proof is attached only when its opening bold or italic
// heading names exactly one statement on the page (e.g. **First isomorphism theorem.**), or names
// its label when the page has exactly one statement with that label (*Of the corollary.*).
// Everything else is listed in the report for a person (or a review pass) to settle.

import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import matter from 'gray-matter';
import { loadNodeFiles, allKnownIds, flag, DEFAULT_NODES_DIR, BLOCKS_PATH } from './lib/graph.mjs';
import { loadBlocks, BLOCK_RE, nextInBlock, nextFreeBlock, appendClaim, currentBranch } from './lib/ids.mjs';
import { extractPage } from './lib/results.mjs';

const argv = process.argv.slice(2);
const dir = flag(argv, 'dir') ? resolve(flag(argv, 'dir')) : DEFAULT_NODES_DIR;
const blocksPath = flag(argv, 'blocks') ? resolve(flag(argv, 'blocks')) : BLOCKS_PATH;
const onlyPage = flag(argv, 'page');
const all = argv.includes('--all');
const dry = argv.includes('--dry-run');
const attach = !argv.includes('--no-attach');
const claimPurpose = flag(argv, 'claim');
const reportPath = flag(argv, 'report');
if (!onlyPage && !all) {
  console.error('usage: npm run tag-results -- --page <ID> | --all  [--claim "purpose"] [--dry-run] [--report file.md]');
  process.exit(1);
}

// ---------------------------------------------------------------- ids
const used = allKnownIds(dir);
const branch = flag(argv, 'by') ?? currentBranch(resolve(blocksPath, '..'));
function myBlocks() {
  const { blocks } = loadBlocks(blocksPath);
  if (!blocks) return [];
  const forced = flag(argv, 'block');
  if (forced) return [forced.toUpperCase()];
  return blocks.filter((b) => b && BLOCK_RE.test(b.block ?? '') && b.by === branch).map((b) => b.block);
}
function takeId() {
  for (const b of myBlocks()) {
    const id = nextInBlock(b, used);
    if (id) {
      used.add(id);
      return id;
    }
  }
  if (claimPurpose !== undefined && !dry) {
    if (!branch || branch === 'main' || branch === 'HEAD') throw new Error('claim from your own branch, not main');
    const { blocks } = loadBlocks(blocksPath);
    const block = nextFreeBlock(blocks ?? [], used);
    appendClaim(blocksPath, { block, by: branch, purpose: claimPurpose || 'result ids' });
    console.error(`Claimed block ${block} for ${branch}.`);
    return takeId();
  }
  if (dry) {
    const fake = `?${used.size}`;
    used.add(fake);
    return fake;
  }
  throw new Error(`no free id in a block claimed by ${branch}: rerun with --claim "result ids for <page>" (or --block XYZ)`);
}

// ---------------------------------------------------------------- proof matching
const norm = (s) =>
  String(s ?? '')
    .replace(/\\[a-zA-Z]+/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .replace(/^the/, '');
const words = (s) => String(s ?? '').replace(/\$[^$]*\$/g, 'x').trim().split(/\s+/).filter(Boolean).length;
const LABELS = ['theorem', 'lemma', 'proposition', 'corollary', 'principle'];
const ORDINALS = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth'];

/** Opening heading of a proof body: **X.** or *X.* at the very start. */
function proofHeading(inner) {
  const m = /^\s*(\*\*|\*)(.+?)\1/.exec(inner);
  if (!m) return undefined;
  return m[2].replace(/[.:]\s*$/, '').trim();
}

const one = (list, how) => (list.length === 1 ? { target: list[0], how } : undefined);

function matchHead(head, thms) {
  const clean = head.replace(/^\(\d+\)\s*/, '').replace(/^(proof\s+of\s+|of\s+)/i, '').replace(/^the\s+/i, '');
  const h = norm(clean);
  if (h.length < 3) return { why: `heading "${head}" too short` };
  const named = thms.filter((s) => s.name);
  const exact = named.filter((s) => norm(s.name) === h);
  if (exact.length) return one(exact, 'name') ?? { why: `heading "${head}" names ${exact.length} statements` };
  const prefix = named.filter((s) => h.length >= 5 && (norm(s.name).startsWith(h) || (norm(s.name).length >= 5 && h.startsWith(norm(s.name)))));
  if (prefix.length) return one(prefix, 'name') ?? { why: `heading "${head}" could be ${prefix.map((p) => `"${p.name}"`).join(' or ')}` };
  // "Theorem 4", "Lemma 2": statements numbered in their names or labels.
  const num = /^(theorem|lemma|proposition|corollary)\s*(\d+)$/i.exec(clean);
  if (num) {
    const n = num[2];
    const hits = thms.filter((s) => (s.name && new RegExp(`^(${num[1]}\\s*)?${n}[.:)\\s]`, 'i').test(s.name)) || new RegExp(`\\b${n}$`).test(s.kind));
    return one(hits, 'number') ?? { why: `heading "${head}": ${hits.length} statements carry that number` };
  }
  // "second lemma", "proposition on isogenies", "corollary".
  const lab = /^(?:(first|second|third|fourth|fifth|sixth)\s+)?(theorem|lemma|proposition|corollary|principle)\b\s*(.*)$/i.exec(clean);
  if (lab) {
    const same = thms.filter((s) => s.kind.toLowerCase().replace(/\s*\d+$/, '') === lab[2].toLowerCase());
    if (lab[1]) {
      const k = ORDINALS.indexOf(lab[1].toLowerCase());
      return same[k] ? { target: same[k], how: 'ordinal' } : { why: `heading "${head}": no ${lab[1]} ${lab[2]} on the page` };
    }
    const rest = norm(lab[3].replace(/^(on|about|of)\s+/i, ''));
    const hits = rest ? same.filter((s) => s.name && norm(s.name).includes(rest)) : same;
    return one(hits, 'label') ?? { why: `heading "${head}": ${hits.length} statements fit` };
  }
  // A heading of two or more words inside exactly one name ("Modulo a prime").
  if (words(clean) >= 2 && h.length >= 8) {
    const inside = named.filter((s) => norm(s.name).includes(h));
    if (inside.length === 1) return { target: inside[0], how: 'contains' };
  }
  return undefined;
}

function matchProof(head, statements) {
  if (!head) return { why: 'no heading' };
  const thms = statements.filter((s) => s.tag === 'Theorem');
  const m = matchHead(head, thms);
  if (m) return m;
  // "Jordan-Chevalley, existence": try the part before the first comma.
  const lead = head.split(/,\s+/)[0];
  if (lead !== head) {
    const m2 = matchHead(lead, thms);
    if (m2?.target) return m2;
  }
  return { why: `heading "${head}" names no statement on the page` };
}

// ---------------------------------------------------------------- main
const files = loadNodeFiles(dir).filter((f) => !onlyPage || f.data.id === onlyPage);
if (onlyPage && !files.length) {
  console.error(`error: no page ${onlyPage}`);
  process.exit(1);
}
let nIds = 0, nAttached = 0, nRenumbered = 0;
const report = [];
for (const f of files) {
  const raw = readFileSync(f.path, 'utf8');
  const body = matter(raw, {}).content;
  const offset = raw.length - body.length;
  if (raw.slice(offset) !== body) throw new Error(`${f.file}: cannot locate body`);
  const { results, proofs } = extractPage(f.data.id, body);
  const edits = []; // [position in body, characters to delete, text to insert]
  for (const r of results) {
    const fresh = r.id === undefined;
    if (fresh) {
      r.id = takeId();
      nIds++;
    }
    // Statements numbered by hand ("4. Tychonoff's theorem", label="Theorem 5") lose the number
    // when it equals the automatic one: the site now numbers them. Only when the id is new, so a
    // number kept on purpose on an already tagged result stays.
    let attrs = r.attrSrc;
    if (fresh && r.tag === 'Theorem' && r.pos) {
      attrs = attrs
        .replace(new RegExp(`(\\sname=")${r.pos}[.:]\\s+`), '$1')
        .replace(new RegExp(`\\slabel="Theorem ${r.pos}"`), '')
        .replace(new RegExp(`(\\slabel="(?:Lemma|Proposition|Corollary|Principle)) ${r.pos}"`), '$1"');
      if (attrs !== r.attrSrc) nRenumbered++;
    }
    if (!fresh && attrs === r.attrSrc) continue;
    const head = `<${r.tag}${fresh ? ` id="${r.id}"` : ''}`;
    edits.push([r.start, 1 + r.tag.length + r.attrSrc.length, head + attrs]);
  }
  const open = [];
  if (attach) {
    const statements = results.filter((r) => r.tag !== 'Notation');
    const loose = proofs.filter((p) => !p.attached);
    const thms = statements.filter((s) => s.tag === 'Theorem');
    for (const p of proofs) {
      if (p.attached) continue;
      // One theorem and one loose proof on the page: nothing to choose between.
      if (loose.length === 1 && thms.length === 1 && thms[0].proofs.length === 0) {
        edits.push([p.start + '<Proof'.length, 0, ` of="${thms[0].id}"`]);
        nAttached++;
        continue;
      }
      const inner = body.slice(p.openEnd, body.indexOf('</Proof>', p.openEnd));
      const head = proofHeading(inner);
      const m = matchProof(head, statements);
      if (m.target) {
        if (process.env.SHOW_MATCHES) console.log(`${f.data.id}\t${m.how}\t${head}\t=>\t${m.target.kind}: ${m.target.name}`);
        edits.push([p.start + '<Proof'.length, 0, ` of="${m.target.id}"`]);
        nAttached++;
      } else {
        const preview = inner.trim().replace(/\s+/g, ' ').slice(0, 70);
        open.push(`- body line ${p.line}: ${m.why}. Starts: "${preview}"`);
      }
    }
  }
  if (open.length) report.push(`### ${f.data.id} ${f.data.title} (unit ${f.data.unit})`, '', ...open, '');
  if (!edits.length) continue;
  let out = body;
  for (const [pos, del, text] of edits.sort((a, b) => b[0] - a[0])) out = out.slice(0, pos) + text + out.slice(pos + del);
  if (dry) console.log(`${f.file}: ${edits.length} change(s)`);
  else writeFileSync(f.path, raw.slice(0, offset) + out);
}

const openCount = report.filter((l) => l.startsWith('- ')).length;
console.error(`${dry ? 'Would give' : 'Gave'} ${nIds} result id(s); ${dry ? 'would attach' : 'attached'} ${nAttached} proof(s); ${openCount} proof(s) need a decision; ${nRenumbered} hand-written number(s) removed.`);
if (reportPath) {
  writeFileSync(
    resolve(reportPath),
    ['# Proofs to attach by hand', '', 'Each proof below is not right after its statement and its heading does not pick out one statement.',
      'Settle each one: add `of="<result id>"`, move the proof under its statement, add `part="second proof"` (or similar) for',
      'a further proof or a continuation, or box the claim it proves as a new `<Theorem>`.', '', ...report].join('\n'),
  );
  console.error(`Report: ${reportPath}`);
} else if (report.length && !all) console.log(report.join('\n'));
