#!/usr/bin/env node
// Material for an end-to-end review of the proof (docs/playbook.md §7b, docs/prompts/e2e-*.md).
// A review across pages needs the statement of every result a page cites, not the cited pages, so
// this extracts them. It only reads content/ and never changes a page.
//
//   npm run review-pack -- --scan [--root 0000]            mechanical checks on every page below the root
//   npm run review-pack -- --main-line [--root 0000]       the pages of the root's unit and what they require
//   npm run review-pack -- --page 000X[,000Y] --out <dir>  one citation pack per page, <dir>/<ID>.md
//   npm run review-pack -- --load 000X,000Y --name R1 --out <dir>   one reading load: <dir>/R1/<ID>.md and R1/pack.md
//   npm run review-pack -- --size 000X[,000Y]              words to read for each page, with its pack
//
// A load is the argument of its pages only: no opening, examples, exercises (except those a proof uses), asides
// or closing section. It holds one pack for all its pages, with every statement that a statement, definition or
// proof cites, once. Statements that only prose links are listed by id and name. Lines in a load are lines of the page body.
//
// Every command takes --dir <folder> to read a copy of content/nodes instead (playbook §7b).
//
// A pack holds, for each result (or page) that the page links: where it is linked, the statement
// word for word, and the standing assumptions of the page it comes from ("Throughout, p is odd").
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { flag, loadNodeFiles, loadUnits, ROOT_ID } from './lib/graph.mjs';
import { buildIndex, displayName, REF_RE, scanBlocks } from './lib/results.mjs';

const argv = process.argv.slice(2);
const files = loadNodeFiles(flag(argv, 'dir') ?? undefined).filter((f) => f.data?.id);
const pages = new Map(files.map((f) => [f.data.id, { ...f.data, body: f.body }]));
const index = buildIndex([...pages].map(([id, p]) => ({ id, body: p.body })));
const optionalUnits = new Set(loadUnits().units.filter((u) => u.optional).map((u) => u.id));
const root = flag(argv, 'root') ?? ROOT_ID;

const words = (s) => s.split(/\s+/).filter(Boolean).length;
const pageOf = (id) => index.byId.get(id)?.page ?? (pages.has(id) ? id : undefined);
const title = (id) => pages.get(id)?.title ?? '?';
const lineAt = (body, i) => body.slice(0, i).split('\n').length;

const closureCache = new Map();
/** Every page that `id` rests on through `requires`, itself included. */
function below(id) {
  if (!closureCache.has(id)) {
    const seen = new Set([id]);
    const queue = [id];
    while (queue.length) for (const r of pages.get(queue.pop())?.requires ?? []) if (!seen.has(r)) seen.add(r) && queue.push(r);
    closureCache.set(id, seen);
  }
  return closureCache.get(id);
}

/** Links of a page: { target, line, where } with `where` = the kind of block the link stands in. */
function linksOf(id) {
  const { body } = pages.get(id);
  const blocks = scanBlocks(body);
  return [...body.matchAll(REF_RE)].map((m) => {
    const b = blocks.find((x) => m.index >= x.start && m.index < x.end);
    return { target: m[1], line: lineAt(body, m.index), where: b ? (b.tag === 'Theorem' ? 'Statement' : b.tag) : 'prose' };
  });
}

const STANDING = /\b(throughout|standing (assumption|hypothes|notation|convention)|(on|in) this (page|section)|for the rest of|from now on|we (always )?(fix|assume|keep|write|normalise)|\bfix (a|an|the|once)\b|as (always|usual|before) in this)/i;
const STRICT = /\b(throughout|standing (assumption|hypothes)|on this page|for the rest of|from now on)/i;
/** Prose paragraphs of a page that set assumptions or conventions, outside results and proofs. */
function standing(id, beforeIndex = Infinity) {
  const { body } = pages.get(id);
  const blocks = scanBlocks(body);
  const out = [];
  let i = 0;
  for (const para of body.split(/\n\s*\n/)) {
    const at = body.indexOf(para, i);
    i = at + para.length;
    if (at > beforeIndex || blocks.some((b) => at >= b.start && at < b.end)) continue;
    if (/^#|^\{\/\*/.test(para.trim()) || !STANDING.test(para)) continue;
    out.push(para.trim());
  }
  return out;
}

/**
 * The argument of a page, one entry per line of the body; left-out lines are null. Left out: the opening, the
 * sections Examples, Exercises and Where this leads, asides, diagrams, and exercises that no proof uses.
 * A paragraph of the opening that sets assumptions stays.
 */
function argument(id) {
  const { body } = pages.get(id);
  const lines = body.split('\n');
  let drop = /^## /m.test(body);
  const keep = lines.map((l) => {
    if (/^## /.test(l)) drop = /^## (Examples?|Exercises?|Where this leads)\b/.test(l);
    return !drop;
  });
  const mark = (from, to, value) => { for (let i = lineAt(body, from) - 1; i < lineAt(body, to); i++) keep[i] = value; };
  for (const m of body.matchAll(/<(Aside|Diagram|Figure)\b[\s\S]*?<\/\1>/g)) mark(m.index, m.index + m[0].length, false);
  const opening = body.search(/^## /m);
  for (const para of standing(id, opening)) mark(body.indexOf(para), body.indexOf(para) + para.length, true);
  for (const b of scanBlocks(body)) {
    if (b.tag === 'Notation') continue;
    const needed = b.tag !== 'Exercise' || index.byId.get(b.attrs.id)?.loadBearing;
    mark(b.start, b.end, needed);
  }
  return lines.map((l, i) => (keep[i] ? l : null));
}

const statement = (r) => {
  const b = scanBlocks(pages.get(r.page).body).find((x) => x.start === r.start);
  return b.inner.trim();
};
const heading = (r) => `${r.id} ${r.kind}: ${displayName(r)}`;

/** The pack of some pages: every statement they link on other pages, once. `core` skips examples and exercises. */
function pack(ids, core = false) {
  const byTarget = new Map();
  for (const id of ids) {
    const kept = core ? argument(id) : null;
    const add = (l) => {
      if (!pageOf(l.target) || ids.includes(pageOf(l.target)) || (kept && kept[l.line - 1] === null)) return;
      (byTarget.get(l.target) ?? byTarget.set(l.target, []).get(l.target)).push({ ...l, on: id });
    };
    linksOf(id).forEach(add);
    // `uses` attributes name results the text relies on without a link.
    for (const r of index.pages.get(id).results)
      for (const u of [...r.uses, ...r.proofs.flatMap((p) => p.uses)]) if (!byTarget.has(u)) add({ target: u, line: r.line, where: 'uses' });
  }
  const onlyProse = core ? [...byTarget].filter(([, ls]) => ls.every((l) => l.where === 'prose')).map(([t]) => t) : [];
  for (const t of onlyProse) byTarget.delete(t);
  const bySource = new Map();
  for (const t of byTarget.keys()) {
    const p = pageOf(t);
    if (p) (bySource.get(p) ?? bySource.set(p, []).get(p)).push(t);
  }
  const at = (t) => byTarget.get(t).map((l) => `${ids.length > 1 ? `${l.on} ` : ''}${l.where} at body line ${l.line}`).join('; ');
  const out = [`# Citation pack for ${ids.map((id) => `${id}: ${title(id)}`).join('; ')}`, '',
    'Statements are copied word for word from the pages. Body lines count from the first line after the front matter.', ''];
  for (const [p, targets] of [...bySource].sort()) {
    const citing = new Set(targets.flatMap((t) => byTarget.get(t).map((l) => l.on)));
    const outside = [...citing].filter((id) => !below(id).has(p));
    const reach = outside.length ? ` (NOT among the prerequisites of ${outside.join(', ')})` : '';
    out.push(`## From ${p}: ${title(p)} [${pages.get(p).unit}, ${pages.get(p).status}]${reach}`, '');
    const last = Math.max(...targets.map((t) => index.byId.get(t)?.start ?? Infinity));
    const st = standing(p, last).filter((x) => !core || STRICT.test(x));
    if (st.length) out.push('Possible standing assumptions on that page:', '', ...st.map((s) => `> ${s.replace(/\n/g, '\n> ')}\n`));
    for (const t of targets) {
      const r = index.byId.get(t);
      if (r) out.push(`### ${heading(r)}`, '', `Linked: ${at(t)}`, '', statement(r), '');
      else {
        out.push(`### ${t} (link to the whole page)`, '', `Linked: ${at(t)}`, '', `Summary: ${pages.get(t).summary ?? ''}`, '');
        if (byTarget.get(t).some((l) => l.where !== 'prose'))
          for (const x of index.pages.get(t).results) if (x.tag === 'Theorem') out.push(`#### ${heading(x)}`, '', statement(x), '');
      }
    }
  }
  if (onlyProse.length) out.push('## Linked in prose only', '', ...onlyProse.map((t) => `- ${index.byId.has(t) ? heading(index.byId.get(t)) : title(t)} (${pageOf(t)})`));
  return out.join('\n');
}

const PHRASES = /\b(it is (well[- ])?known|well[- ]known|standard (fact|result|argument|theorem)s?|one (can show|checks|shows)|can be shown|it is easy to|easily (seen|checked|verified)|clearly|obviously|we omit|is omitted|left to the reader|beyond (the scope|this book)|without proof|we (accept|take) (this|it) (as|on)|black box|see the literature)\b/gi;

/** Mechanical findings on every page below the root. */
function scan() {
  const scope = below(root);
  const found = [];
  const add = (code, page, line, text) => found.push({ code, page, line, text });
  for (const id of scope) {
    const p = pages.get(id);
    const ex = index.pages.get(id);
    if (p.status !== 'reviewed' && p.status !== 'polished') add('not-reviewed', id, 0, p.status);
    if (p.depth !== 'full') add('not-full', id, 0, String(p.depth));
    if (optionalUnits.has(p.unit)) add('optional-unit', id, 0, p.unit);
    for (const r of ex.results) if (r.tag === 'Theorem' && !r.proofs.length) add('no-proof', id, r.line, heading(r));
    for (const m of p.body.matchAll(/TODO|FIXME|NEEDS:|REVIEW\(/g)) add('open-marker', id, lineAt(p.body, m.index), m[0]);
    const blocks = scanBlocks(p.body);
    for (const m of p.body.matchAll(PHRASES)) {
      const b = blocks.find((x) => m.index >= x.start && m.index < x.end);
      if (b?.tag === 'Proof') add('phrase-in-proof', id, lineAt(p.body, m.index), p.body.slice(Math.max(0, m.index - 60), m.index + 100).replace(/\s+/g, ' '));
    }
    for (const l of linksOf(id)) {
      const q = pageOf(l.target);
      if (!q) { add('dead-link', id, l.line, l.target); continue; }
      if (q === id || !['Statement', 'Proof', 'Definition'].includes(l.where)) continue;
      const what = `${l.where} links ${l.target} on ${q} (${title(q)})`;
      if (below(q).has(id)) add('circular', id, l.line, what);
      else if (!below(id).has(q)) add('not-a-prerequisite', id, l.line, what);
      if (!index.byId.has(l.target) && l.where === 'Proof') add('page-cited-in-proof', id, l.line, what);
      if (index.byId.get(l.target)?.tag === 'Exercise') add('exercise-cited', id, l.line, what);
    }
  }
  return { scope, found };
}

/** The root, its unit, and everything those pages require directly. */
function mainLine() {
  const unit = pages.get(root).unit;
  const core = [...below(root)].filter((id) => pages.get(id).unit === unit);
  return { core, direct: [...new Set(core.flatMap((id) => pages.get(id).requires ?? []))].filter((id) => !core.includes(id)) };
}

const list = (name) => (flag(argv, name) ?? '').split(',').filter(Boolean);

if (argv.includes('--scan')) {
  const { scope, found } = scan();
  const counts = {};
  for (const f of found) counts[f.code] = (counts[f.code] ?? 0) + 1;
  for (const f of found) console.log(`${f.code}\t${f.page}:${f.line}\t${f.text}`);
  console.log(`\n${scope.size} pages below ${root}, ${[...scope].reduce((n, id) => n + words(pages.get(id).body), 0)} words`);
  console.log(counts);
} else if (argv.includes('--main-line')) {
  const { core, direct } = mainLine();
  console.log(`unit: ${core.join(',')}\ndirect: ${direct.join(',')}`);
} else if (argv.includes('--page')) {
  const dir = flag(argv, 'out');
  if (!dir) throw new Error('--page needs --out <dir>');
  mkdirSync(dir, { recursive: true });
  for (const id of list('page')) {
    if (!pages.has(id)) throw new Error(`no page ${id}`);
    writeFileSync(join(dir, `${id}.md`), pack([id]));
    console.log(join(dir, `${id}.md`));
  }
} else if (argv.includes('--load')) {
  const dir = join(flag(argv, 'out'), flag(argv, 'name'));
  const ids = list('load');
  mkdirSync(dir, { recursive: true });
  const text = Object.fromEntries(ids.map((id) => [id, argument(id).map((l, i) => (l === null ? null : `${i + 1}\t${l}`)).filter((l) => l !== null).join('\n')]));
  for (const id of ids) writeFileSync(join(dir, `${id}.md`), `# ${id}: ${title(id)}\n\n${text[id]}\n`);
  const cited = pack(ids, true);
  writeFileSync(join(dir, 'pack.md'), cited);
  console.log(`${flag(argv, 'name')}\tpages ${words(Object.values(text).join(' '))}\tpack ${words(cited)}\t${ids.join(',')}`);
} else if (argv.includes('--size')) {
  for (const id of list('size')) console.log(`${id}\tpage ${words(pages.get(id).body)}\tpack ${words(pack([id]))}\t${title(id)}`);
} else {
  console.error('usage: review-pack --scan | --main-line | --page <ids> --out <folder> | --load <ids> --name <name> --out <folder> | --size <ids>   [--root <id>] [--dir <folder>]');
  process.exitCode = 1;
}
