// The bibliography: one entry per cited work in content/references.yaml, under a short readable key
// that is permanent once on main. Pages cite works by key plus a locator, in front matter
// (`sources: ["ddt Ch. 2"]`) and in the body (<Cite key="ddt" at="Lemma 4.11" />). The checker, the
// command-line tool and the site all read the file through this module. Plain ESM; uses `yaml`.

import { readFileSync, existsSync } from 'node:fs';
import { parse } from 'yaml';

export const KEY_RE = /^[a-z][a-z0-9-]*[a-z0-9]$/;
export const TYPES = ['book', 'article', 'chapter', 'notes', 'thesis', 'code', 'web'];
export const CITE_RE = /<Cite\s+([^>]*?)\/?>/g;

/** Load the reference file. Returns { list, byKey, problems: [{code, message}] }. */
export function loadReferences(path) {
  const problems = [];
  if (!existsSync(path)) return { list: [], byKey: new Map(), problems: [{ code: 'references-missing', message: `${path} not found` }] };
  let raw;
  try {
    raw = parse(readFileSync(path, 'utf8'));
  } catch (e) {
    return { list: [], byKey: new Map(), problems: [{ code: 'references-parse', message: String(e.message || e) }] };
  }
  const list = Array.isArray(raw) ? raw : [];
  if (!Array.isArray(raw)) problems.push({ code: 'references-parse', message: 'the file must be a YAML list of entries' });
  const byKey = new Map();
  for (const r of list) {
    const key = r?.key;
    if (typeof key !== 'string' || !KEY_RE.test(key)) {
      problems.push({ code: 'reference-key', message: `entry ${JSON.stringify(key)}: key must be lowercase letters, digits and hyphens` });
      continue;
    }
    if (byKey.has(key)) problems.push({ code: 'reference-duplicate', message: `key "${key}" is used twice` });
    byKey.set(key, r);
    if (!TYPES.includes(r.type)) problems.push({ code: 'reference-field', message: `${key}: type must be one of ${TYPES.join(', ')}` });
    if (!r.title && !r.journal) problems.push({ code: 'reference-field', message: `${key}: needs a title` });
    if (!Array.isArray(r.authors) && !Array.isArray(r.editors)) problems.push({ code: 'reference-field', message: `${key}: needs authors or editors (a list)` });
  }
  for (const r of byKey.values()) {
    if (typeof r.in === 'string' && KEY_RE.test(r.in) && !r.in.includes(' ') && !byKey.has(r.in) && !/\d/.test(r.in)) {
      problems.push({ code: 'reference-field', message: `${r.key}: in: "${r.in}" names no entry` });
    }
  }
  return { list, byKey, problems };
}

/** "ddt Ch. 2" -> { key: 'ddt', at: 'Ch. 2' }. */
export function parseSource(s) {
  const m = /^(\S+)\s*(.*)$/.exec(String(s ?? '').trim());
  return m ? { key: m[1], at: m[2] || undefined } : { key: '', at: undefined };
}

/**
 * The `source` attribute of a result: works it comes from, separated by ";", each "<key> <locator>",
 * with "adapted from" in front when our statement differs from the one cited.
 * "ribet1990 Theorem 1.1; adapted from ddt Theorem 3.15" ->
 *   [{ key: 'ribet1990', at: 'Theorem 1.1', adapted: false }, { key: 'ddt', at: 'Theorem 3.15', adapted: true }]
 */
export function parseResultSource(value) {
  if (typeof value !== 'string') return [];
  return value.split(';').map((s) => s.trim()).filter(Boolean).map((s) => {
    const m = /^adapted from\s+(.*)$/.exec(s);
    return { ...parseSource(m ? m[1] : s), adapted: Boolean(m) };
  });
}

/** Attributes of every <Cite> in a body: [{ key, at, line }]. */
export function citesIn(body) {
  body = String(body ?? '');
  const out = [];
  for (const m of body.matchAll(CITE_RE)) {
    const attr = (n) => new RegExp(`\\b${n}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`).exec(m[1]);
    const k = attr('key');
    const a = attr('at');
    out.push({ key: k ? k[1] ?? k[2] : undefined, at: a ? a[1] ?? a[2] : undefined, line: body.slice(0, m.index).split('\n').length });
  }
  return out;
}

const names = (xs) => (xs.length <= 2 ? xs.join(' and ') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

/** Plain-text full reference, e.g. "Wiles, Modular elliptic curves and ..., Ann. of Math. 141 (1995)." */
export function formatReference(r, byKey = new Map()) {
  if (!r) return '';
  const who = r.authors?.length ? names(r.authors) : r.editors?.length ? `${names(r.editors)} (eds)` : '';
  const parts = [who, r.title].filter(Boolean);
  const host = typeof r.in === 'string' ? (byKey.get(r.in) ? formatContainer(byKey.get(r.in)) : r.in) : undefined;
  if (host) parts.push(`in ${host}`);
  if (r.journal) parts.push([r.journal, r.volume].filter(Boolean).join(' '));
  if (r.edition) parts.push(`${r.edition} ed.`);
  const tail = [r.series, r.publisher, r.year].filter(Boolean).join(', ');
  let s = parts.join(', ');
  if (tail) s += ` (${tail})`;
  if (r.pages) s += `, ${r.pages}`;
  return s;
}
function formatContainer(c) {
  const who = c.editors?.length ? `${names(c.editors)} (eds), ` : c.authors?.length ? `${names(c.authors)}, ` : '';
  return `${who}${c.title}`;
}

/** Short label for in-text citations: the entry's `short`, else its key. */
export const shortLabel = (r) => r?.short ?? r?.key ?? '?';

/** BibTeX for one entry (best effort; the YAML is the source of truth). */
export function toBibtex(r, byKey = new Map()) {
  const kind = { book: 'book', article: 'article', chapter: 'incollection', notes: 'misc', thesis: 'phdthesis', code: 'misc', web: 'misc' }[r.type] ?? 'misc';
  const f = [];
  const esc = (s) => String(s).replace(/[{}]/g, '');
  if (r.authors) f.push(['author', r.authors.join(' and ')]);
  if (r.editors) f.push(['editor', r.editors.join(' and ')]);
  if (r.title) f.push(['title', `{${esc(r.title)}}`]);
  if (r.journal) f.push(['journal', r.journal]);
  if (r.volume) f.push(['volume', r.volume]);
  if (r.pages) f.push(['pages', r.pages]);
  if (r.in) f.push(['booktitle', byKey.get(r.in)?.title ?? r.in]);
  if (r.series) f.push(['series', r.series]);
  if (r.publisher) f.push(['publisher', r.publisher]);
  if (r.edition) f.push(['edition', r.edition]);
  if (r.year) f.push(['year', r.year]);
  if (r.doi) f.push(['doi', r.doi]);
  if (r.url) f.push(['url', r.url]);
  if (r.note) f.push(['note', r.note]);
  return `@${kind}{${r.key},\n${f.map(([k, v]) => `  ${k} = {${esc(v)}}`).join(',\n')}\n}\n`;
}
