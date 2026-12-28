// Results: the theorems, lemmas, propositions, corollaries, definitions and notation inside page
// bodies. Each is written inline as a component (<Theorem id="0C33" ...>, <Definition ...>,
// <Notation ... />) and carries a permanent id from the same id space and block ledger as pages.
// Proofs say which result they prove (`of`), or sit right after it.
//
// Exercises (<Exercise id="..." difficulty="2" about="0190">, and quick checks with kind="check")
// are indexed here too, with tag 'Exercise', so they share ids, links, uses and checks. They are
// not results in the reader's sense: proofs never attach to them, and they have their own counter.
//
// This module extracts them from MDX bodies with no rendering, so the checker, the command-line
// tools and the site all read the same index. Plain ESM.

import { parseResultSource } from './references.mjs';

export const RESULT_TAGS = ['Theorem', 'Definition', 'Notation', 'Exercise'];
const TAG_RE = /<(Theorem|Definition|Notation|Exercise|Proof)((?:\s+[A-Za-z][A-Za-z0-9-]*(?:=(?:"[^"]*"|'[^']*'|\{[^}]*\}))?)*)\s*(\/?)>/g;
const ATTR_RE = /([A-Za-z][A-Za-z0-9-]*)(?:=(?:"([^"]*)"|'([^']*)'|\{([^}]*)\}))?/g;
export const REF_RE = /<Ref\s+[^>]*?id\s*=\s*["']([^"']*)["']/g;
const ID_LIST_RE = /[0-9A-Z]{4}/g;

/** Attributes of a component tag, as strings (`{...}` values are kept raw). */
export function parseAttrs(src) {
  const out = {};
  for (const m of String(src ?? '').matchAll(ATTR_RE)) out[m[1]] = m[2] ?? m[3] ?? m[4] ?? true;
  return out;
}

/** "0B7K 0B9C" or "0B7K, 0B9C" -> ['0B7K', '0B9C'] */
export function idList(value) {
  return typeof value === 'string' ? value.match(ID_LIST_RE) ?? [] : [];
}

/** Each $...$ group is one symbol: "$G/N$ $\pi$" -> ['G/N', '\pi']. */
export function notationList(value) {
  return typeof value === 'string' ? [...value.matchAll(/\$([^$]+)\$/g)].map((m) => m[1].trim()) : [];
}

const refsIn = (s) => [...new Set([...s.matchAll(REF_RE)].map((m) => m[1]))];
const lineAt = (body, index) => body.slice(0, index).split('\n').length;

/**
 * Blocks of one page body, in order. Each block:
 *   { tag, attrs, start, end, openEnd, inner, line }
 * `start`/`end` span the whole block, `openEnd` is the end of the opening tag.
 * Blocks inside code fences are skipped.
 */
export function scanBlocks(body) {
  body = String(body ?? '');
  const fences = [...body.matchAll(/```[\s\S]*?```/g)].map((m) => [m.index, m.index + m[0].length]);
  const inFence = (i) => fences.some(([a, b]) => i >= a && i < b);
  const out = [];
  TAG_RE.lastIndex = 0;
  let m;
  while ((m = TAG_RE.exec(body))) {
    if (inFence(m.index)) continue;
    const [open, tag, attrSrc, selfClose] = m;
    const openEnd = m.index + open.length;
    let end = openEnd;
    let inner = '';
    if (!selfClose) {
      const close = body.indexOf(`</${tag}>`, openEnd);
      if (close === -1) continue; // MDX itself will complain
      inner = body.slice(openEnd, close);
      end = close + tag.length + 3;
      TAG_RE.lastIndex = end;
    }
    out.push({ tag, attrs: parseAttrs(attrSrc), start: m.index, end, openEnd, inner, line: lineAt(body, m.index), attrSrc });
  }
  return out;
}

/**
 * Extract the results and proofs of one page.
 * Returns { results: [...], proofs: [...] } where
 *   result = { id?, tag, kind, label, name?, long?, page, pos, line, statementRefs, uses, notation, lean, sources, proofs: [] }
 *   exercises add { about, difficulty, check, hints, hasSolution }
 *   proof  = { of?, attachedTo?, part?, line, refs, uses, explicit }
 * `pos` numbers the Theorem blocks of the page from 1 (lemmas, propositions and corollaries share
 * the counter), and separately the Definition blocks, and separately the exercises (quick checks
 * excluded); Notation blocks and quick checks get none.
 */
export function extractPage(pageId, body) {
  body = String(body ?? '');
  const blocks = scanBlocks(body);
  const headings = [...body.matchAll(/^##\s/gm)].map((m) => m.index);
  const results = [];
  const proofs = [];
  let thmPos = 0;
  let defPos = 0;
  let exPos = 0;
  let prev = null; // previous Theorem/Definition/Proof block, for attaching proofs
  for (const b of blocks) {
    if (b.tag === 'Proof') {
      const p = {
        of: typeof b.attrs.of === 'string' ? b.attrs.of : undefined,
        part: typeof b.attrs.part === 'string' ? b.attrs.part : undefined,
        line: b.line,
        refs: refsIn(b.inner),
        uses: idList(b.attrs.uses),
        explicit: false,
        start: b.start,
        openEnd: b.openEnd,
      };
      if (p.of) p.explicit = true; else if (prev && !headings.some((h) => h > prev.end && h < b.start)) {
        if (prev.kind === 'result' && prev.result.tag !== 'Notation') p.target = prev.result;
        else if (prev.kind === 'proof' && p.part && prev.proof.target) p.target = prev.proof.target;
      }
      proofs.push(p);
      prev = { kind: 'proof', proof: p, end: b.end };
      continue;
    }
    const a = b.attrs;
    if (b.tag === 'Exercise') {
      const check = a.kind === 'check';
      const r = {
        id: typeof a.id === 'string' ? a.id : undefined,
        tag: 'Exercise',
        kind: check ? 'Quick check' : 'Exercise',
        name: typeof a.name === 'string' ? a.name : undefined,
        page: pageId,
        pos: check ? undefined : ++exPos,
        line: b.line,
        statementRefs: refsIn(b.inner),
        uses: idList(a.uses),
        about: idList(a.about),
        difficulty: typeof a.difficulty === 'string' ? a.difficulty : undefined,
        check,
        hints: (b.inner.match(/<Hint[\s>]/g) ?? []).length,
        hasSolution: /<Solution[\s>]/.test(b.inner),
        notation: [],
        lean: [],
        proofs: [],
        start: b.start,
        openEnd: b.openEnd,
        attrSrc: b.attrSrc,
      };
      results.push(r);
      prev = { kind: 'exercise', end: b.end }; // a proof after an exercise attaches to nothing
      continue;
    }
    const r = {
      id: typeof a.id === 'string' ? a.id : undefined,
      tag: b.tag,
      kind: b.tag === 'Theorem' ? String(a.label ?? 'Theorem') : b.tag,
      name: typeof a.name === 'string' ? a.name : b.tag === 'Notation' && typeof a.symbol === 'string' ? a.symbol : undefined,
      long: typeof a.long === 'string' ? a.long : undefined,
      page: pageId,
      pos: b.tag === 'Theorem' ? ++thmPos : b.tag === 'Definition' ? ++defPos : undefined,
      line: b.line,
      statementRefs: refsIn(b.inner),
      uses: idList(a.uses),
      notation: b.tag === 'Notation' ? notationList(a.symbol) : notationList(a.notation),
      lean: typeof a.lean === 'string' ? a.lean.split(/[\s,]+/).filter(Boolean) : [],
      sources: parseResultSource(a.source),
      proofs: [],
      start: b.start,
      openEnd: b.openEnd,
      attrSrc: b.attrSrc,
    };
    results.push(r);
    if (b.tag !== 'Notation') prev = { kind: 'result', result: r, end: b.end };
  }
  // Attach proofs to their results (by id, or by object for results without an id yet).
  // `attached` is true once the proof has a home; `attachedTo` is that result's id (if it has one).
  for (const p of proofs) {
    if (p.of) {
      p.target = results.find((r) => r.id === p.of);
      p.attached = true; // possibly on another page: buildIndex checks that the id exists
      p.attachedTo = p.of;
    } else if (p.target) {
      p.attached = true;
      p.attachedTo = p.target.id;
    } else p.attached = false;
    if (p.target) p.target.proofs.push(p);
  }
  return { results, proofs };
}

/**
 * Build the index for a set of pages: [{ id, body }].
 * Returns { byId: Map(resultId -> result), pages: Map(pageId -> {results, proofs}), all: [...] }.
 * Proofs with `of` pointing at a result on another page are attached there.
 */
export function buildIndex(pages) {
  const byId = new Map();
  const pageMap = new Map();
  const all = [];
  for (const { id, body } of pages) {
    const ex = extractPage(id, body);
    pageMap.set(id, ex);
    for (const r of ex.results) {
      all.push(r);
      if (r.id && !byId.has(r.id)) byId.set(r.id, r);
    }
  }
  for (const [pageId, ex] of pageMap) {
    for (const p of ex.proofs) {
      if (p.of && !ex.results.some((r) => r.id === p.of) && byId.has(p.of)) byId.get(p.of).proofs.push({ ...p, page: pageId });
    }
  }
  // usedBy: result -> results whose statement or proofs use it.
  const usesOf = (r) => [...new Set([...r.statementRefs, ...r.uses, ...r.proofs.flatMap((p) => [...p.refs, ...p.uses])])].filter((x) => x !== r.id);
  const usedBy = new Map();
  for (const r of all) {
    r.allUses = usesOf(r);
    for (const u of r.allUses) if (byId.has(u)) (usedBy.get(u) ?? usedBy.set(u, []).get(u)).push(r.id ?? null);
  }
  for (const [u, list] of usedBy) byId.get(u).usedBy = [...new Set(list.filter(Boolean))];
  // An exercise that a theorem, definition or proof relies on is load-bearing: its solution is
  // part of the book's argument and must be a complete proof.
  for (const r of all) {
    if (r.tag === 'Exercise') r.loadBearing = (r.usedBy ?? []).some((u) => byId.get(u)?.tag !== 'Exercise');
  }
  return { byId, pages: pageMap, all };
}

/** Plain-text name of a result for lists: its name, or its kind. */
export function displayName(r) {
  return r.name ?? r.kind;
}

/** Find a cycle among results (edges = uses). Returns [a, ..., a] or null. */
export function findResultCycle(byId) {
  const asNodes = new Map([...byId].map(([id, r]) => [id, { requires: (r.allUses ?? []).filter((u) => byId.has(u)) }]));
  const WHITE = 0, GREY = 1, BLACK = 2;
  const color = new Map([...asNodes.keys()].map((k) => [k, WHITE]));
  const parent = new Map();
  for (const start of [...asNodes.keys()].sort()) {
    if (color.get(start) !== WHITE) continue;
    const stack = [[start, 0]];
    color.set(start, GREY);
    while (stack.length) {
      const frame = stack[stack.length - 1];
      const [u, i] = frame;
      const reqs = asNodes.get(u).requires;
      if (i < reqs.length) {
        frame[1]++;
        const v = reqs[i];
        if (color.get(v) === WHITE) {
          color.set(v, GREY);
          parent.set(v, u);
          stack.push([v, 0]);
        } else if (color.get(v) === GREY) {
          const cycle = [v];
          let w = u;
          while (w !== v) {
            cycle.push(w);
            w = parent.get(w);
          }
          cycle.push(v);
          return cycle.reverse();
        }
      } else {
        color.set(u, BLACK);
        stack.pop();
      }
    }
  }
  return null;
}
