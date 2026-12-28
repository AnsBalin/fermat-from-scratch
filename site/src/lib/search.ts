// Search over units, pages, theorems and definitions. It runs in the reader's browser, on the index
// that src/lib/search-index.ts writes at build time. The search dialog and the map share it.
//
// Only relative imports with full file extensions, so `node` can run its unit test (search.test.ts).

export type RecordType = 'unit' | 'page' | 'definition' | 'result';

export interface SearchRecord {
  id: string;
  type: RecordType;
  /** As shown: Unit, Page, Theorem, Lemma, Definition, ... */
  kind: string;
  /** Plain text, with maths as Unicode. */
  name: string;
  /** The course code or reference on show, e.g. "ALG 101.4.2". */
  code: string;
  url: string;
  /** Where it is: the page of a result, the unit of a page. */
  place: string;
  /** Other names to search by. */
  also?: string[];
  /** The summary of a page or unit, or the start of a statement. */
  text: string;
  /** How many other results use this one. */
  uses: number;
}

const GREEK: Record<string, string> = {
  α: 'alpha', β: 'beta', γ: 'gamma', δ: 'delta', ε: 'epsilon', ζ: 'zeta', η: 'eta', θ: 'theta', ι: 'iota',
  κ: 'kappa', λ: 'lambda', μ: 'mu', ν: 'nu', ξ: 'xi', π: 'pi', ρ: 'rho', σ: 'sigma', ς: 'sigma', τ: 'tau',
  υ: 'upsilon', φ: 'phi', χ: 'chi', ψ: 'psi', ω: 'omega',
};
const LETTERS: Record<string, string> = { ø: 'o', ł: 'l', đ: 'd', ß: 'ss', æ: 'ae', œ: 'oe', ı: 'i', ȷ: 'j' };

/**
 * Reduce text to lower-case words of plain letters and digits, so that what a reader can type meets
 * what the page prints: "Čerednik–Drinfeld" -> "cerednik drinfeld", "Γ₀(N)", "Gamma_0(N)" and
 * "\Gamma_0(N)" -> "gamma0 n", "ℓ-adic" -> "l adic".
 */
export function fold(s: string): string {
  return s
    .replace(/\\(?:math(?:bb|cal|frak|rm|bf|sf|scr)|operatorname|text|bar|overline|hat|widehat|tilde|left|right)(?![a-zA-Z])/g, '')
    .replace(/\\ell(?![a-zA-Z])/g, 'l')
    .normalize('NFKD')
    .toLowerCase()
    .replace(/(?<=\p{L})['’]s(?!\p{L})/gu, '') // "Euclid's lemma" is also "Euclid lemma"
    .replace(/[\p{M}\\{}$_^'’‘′]/gu, '')
    .replace(/[α-ω]/g, (c) => GREEK[c] ?? c)
    .replace(/[øłđßæœıȷ]/g, (c) => LETTERS[c])
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

const words = (folded: string) => (folded ? folded.split(' ') : []);
const squash = (s: string) => s.toLowerCase().replace(/\s+/g, '');

interface Prepared {
  record: SearchRecord;
  names: { phrase: string; words: string[] }[];
  kind: string;
  place: string[];
  text: string[];
  code: string;
}
export interface SearchIndex {
  entries: Prepared[];
  vocabulary: Set<string>;
}

export function prepare(records: SearchRecord[]): SearchIndex {
  const vocabulary = new Set<string>();
  // Many results share a page, so its title is folded once.
  const places = new Map<string, string[]>();
  const placeWords = (s: string) => places.get(s) ?? places.set(s, words(fold(s))).get(s)!;
  const entries = records.map((record) => {
    const names = [record.name, ...(record.also ?? [])].map((n) => ({ phrase: fold(n), words: words(fold(n)) }));
    const place = placeWords(record.place);
    const text = words(fold(record.text));
    for (const list of [...names.map((n) => n.words), place, text]) for (const w of list) vocabulary.add(w);
    return { record, names, kind: fold(record.kind), place, text, code: squash(record.code) };
  });
  return { entries, vocabulary };
}

/** Add statements (result id -> text) that arrived after the names. */
export function addStatements(index: SearchIndex, statements: Record<string, string>) {
  for (const e of index.entries) {
    const text = statements[e.record.id];
    if (!text || e.record.text) continue;
    e.record.text = text;
    e.text = words(fold(text));
    for (const w of e.text) index.vocabulary.add(w);
  }
}

/** Words too common to insist on. They still count towards a match of the whole phrase. */
const COMMON = new Set(['a', 'an', 'and', 'at', 'by', 'for', 'in', 'is', 'of', 'on', 'the', 'to', 'with']);

/** Words that say what a result is rather than what it is about. */
const GENERIC = new Set(['theorem', 'lemma', 'proposition', 'corollary', 'principle', 'definition']);

/** A word and its likely singulars. */
function forms(word: string): string[] {
  const out = [word];
  if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss')) {
    if (word.endsWith('ies')) out.push(`${word.slice(0, -3)}y`);
    else if (/(?:s|x|z|ch|sh)es$/.test(word)) out.push(word.slice(0, -2));
    out.push(word.slice(0, -1));
  }
  return out;
}

/** One word of the query, with the closeness of every word met so far (the same few thousand recur). */
interface Wanted {
  forms: string[];
  /** A lone letter begins no word: it is a symbol. */
  prefix: boolean;
  seen: Map<string, number>;
}

/** 1 for the word itself, less for a word it begins, 0 for neither. */
function closeness(q: Wanted, w: string): number {
  let best = q.seen.get(w);
  if (best !== undefined) return best;
  best = 0;
  if (w === q.forms[0]) best = 1;
  else
    for (const f of q.forms) {
      if (w === f) best = Math.max(best, 0.95);
      else if (q.prefix && w.startsWith(f)) best = Math.max(best, 0.6 + (0.2 * f.length) / w.length);
    }
  q.seen.set(w, best);
  return best;
}

function matchWord(q: Wanted, list: string[]): number {
  let best = 0;
  for (const w of list) {
    const c = closeness(q, w);
    if (c > best) best = c;
  }
  return best;
}

const PRIOR: Record<RecordType, number> = { unit: 5, page: 6, definition: 4, result: 1 };

/** Score one entry; `missed` counts the words of the query that it does not contain. */
function score(e: Prepared, phrase: string, wanted: Wanted[]): { score: number; missed: number } {
  let total = 0;
  let missed = 0;
  let named = 0;
  for (const q of wanted) {
    const inName = Math.max(...e.names.map((n) => matchWord(q, n.words)));
    if (inName) named++;
    const s = Math.max(12 * inName, 4 * matchWord(q, e.place), q.forms[0] === e.kind ? 4 : 0, 3 * matchWord(q, e.text));
    if (!s) missed++;
    total += s;
  }
  total /= wanted.length;
  let bonus = 0;
  const run = phrase.replaceAll(' ', '');
  for (const n of e.names) {
    let b = 0;
    if (n.phrase === phrase || n.phrase === `the ${phrase}`) b = 40;
    else if (n.phrase.startsWith(`${phrase} `) && GENERIC.has(n.phrase.slice(phrase.length + 1))) b = 32;
    else if (`${n.phrase} `.startsWith(`${phrase} `) || `${n.phrase} `.startsWith(`the ${phrase} `)) b = 18;
    else if (` ${n.phrase} `.includes(` ${phrase} `)) b = 12;
    else if (` ${n.phrase}`.includes(` ${phrase}`)) b = 8;
    // "semistable" also finds "semi-stable", and "nonsplit" "non-split".
    else if (run.length > 3 && n.phrase.replaceAll(' ', '').includes(run)) {
      b = 8;
      missed = 0;
    }
    // Short names that the query covers come before long ones that merely contain it.
    const content = n.words.filter((w) => !COMMON.has(w) && !GENERIC.has(w)).length || 1;
    bonus = Math.max(bonus, b + 8 * Math.min(1, named / content));
  }
  return { score: total + bonus + PRIOR[e.record.type] + Math.min(5, Math.log2(1 + e.record.uses)), missed };
}

/** Edit distance (insert, delete, replace, swap neighbours), or Infinity past `max`. */
export function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return Infinity;
  let before: number[] = [];
  let last = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
    }
    if (Math.min(...row) > max) return Infinity;
    before = last;
    last = row;
  }
  return last[b.length] <= max ? last[b.length] : Infinity;
}

/** The nearest word that the book uses, if `word` looks like a slip of the finger. */
function respell(word: string, vocabulary: Set<string>): string {
  if (word.length < 5 || /\d/.test(word)) return word;
  const max = word.length < 8 ? 1 : 2;
  let best = word;
  let least = Infinity;
  for (const v of vocabulary) {
    if (v.length < 4 || v[0] !== word[0]) continue; // the first letter is rarely the wrong one
    const d = distance(word, v, Math.min(max, least));
    if (d < least) [best, least] = [v, d];
  }
  return best;
}

export interface SearchHits {
  records: SearchRecord[];
  /** The folded words that were looked for, for highlighting. */
  words: string[];
  /** Set when the spelling was changed to find anything. */
  respelt?: string;
  /** True when nothing holds every word, and these hold all but one. */
  partial: boolean;
}

export function search(index: SearchIndex, query: string): SearchHits {
  const none: SearchHits = { records: [], words: [], partial: false };
  const raw = query.trim();
  if (!raw) return none;

  // A reference ("ALG 101.4.2", "Lemma alg101.4") or a permanent id: that entry first, then those below it.
  const code = squash(raw.replace(/^(?:theorem|lemma|proposition|corollary|principle|definition|unit|page)\s+(?=\S*\s*\d)/i, '')).replace(/\.$/, '');
  if (/^[a-z]{2,4}\d{1,3}(?:\.\d+)*$/.test(code)) {
    const exact = index.entries.filter((e) => e.code === code);
    const below = index.entries.filter((e) => e.code.startsWith(/\.|\d{3}$/.test(code) ? `${code}.` : code));
    const found = [...new Set([...exact, ...below])].map((e) => e.record);
    if (found.length) return { records: found, words: [], partial: false };
  }
  const byId = index.entries.filter((e) => e.record.type !== 'unit' && e.record.id === raw.toUpperCase()).map((e) => e.record);

  const run = (list: string[]) => {
    const content = list.filter((w) => !COMMON.has(w));
    const wanted = (content.length ? content : list).map((w): Wanted => ({ forms: forms(w), prefix: list.length === 1 || w.length > 1, seen: new Map() }));
    const phrase = list.join(' ');
    const all = index.entries.map((e) => ({ e, ...score(e, phrase, wanted) }));
    const ranked = (missed: number) =>
      all
        .filter((x) => x.missed === missed)
        .sort((a, b) => b.score - a.score || a.e.record.name.length - b.e.record.name.length)
        .map((x) => x.e.record);
    return { full: ranked(0), nearly: () => (wanted.length > 1 ? ranked(1) : []), words: wanted.flatMap((q) => q.forms) };
  };

  const list = words(fold(raw));
  if (!list.length) return none;
  const first = run(list);
  const full = [...new Set([...byId, ...first.full])];
  if (full.length) return { records: full, words: first.words, partial: false };

  const known = [...index.vocabulary];
  const spelt = list.map((w) => (known.some((v) => v.startsWith(w)) ? w : respell(w, index.vocabulary)));
  const changed = spelt.join(' ') !== list.join(' ') ? spelt.join(' ') : undefined;
  const second = changed ? run(spelt) : first;
  if (second.full.length) return { records: second.full, words: second.words, respelt: changed, partial: false };
  return { records: second.nearly(), words: second.words, respelt: changed, partial: true };
}

/** Cut `s` into pieces, marking the words that the query matched. */
export function highlight(s: string, wanted: string[]): { text: string; hit: boolean }[] {
  const out: { text: string; hit: boolean }[] = [];
  for (const text of s.split(/([\s\-–—(),;:/]+)/)) {
    const w = fold(text);
    const hit = !!w && wanted.some((q) => (q.length > 1 ? w.startsWith(q) : w === q));
    const last = out.at(-1);
    if (last && last.hit === hit) last.text += text;
    else if (text) out.push({ text, hit });
  }
  return out;
}
