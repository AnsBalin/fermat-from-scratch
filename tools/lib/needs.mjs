// Needs: gaps recorded in a page's front matter (`needs:`), and the similarity report that groups
// needs which probably ask for the same page. Plain word overlap, so the result is deterministic.

export const NEED_MARKER_RE = /\{\/\*\s*NEEDS:\s*([a-z0-9]+(?:-[a-z0-9]+)*)\s*\*\/\}/g;

const STOP = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'into', 'over', 'under', 'their', 'them', 'its',
  'of', 'on', 'in', 'to', 'a', 'an', 'is', 'are', 'be', 'by', 'as', 'at', 'or', 'via', 'when', 'whose',
  'theorem', 'theorems', 'lemma', 'lemmas', 'basic', 'basics', 'properties', 'property', 'definition',
  'definitions', 'existence', 'proof', 'statement', 'general', 'first', 'some', 'using', 'used',
  // Words too generic in this book to say that two needs ask for the same page.
  'group', 'ring', 'field', 'module', 'space', 'map', 'element', 'order', 'finite', 'theory',
  'structure', 'number', 'set', 'function', 'over', 'action', 'representation', 'curve', 'form',
]);

/** Lowercase content words, crude singulars, no stop words. */
export function tokens(text) {
  const out = new Set();
  for (let w of String(text ?? '').toLowerCase().replace(/\$[^$]*\$/g, ' ').split(/[^a-z0-9]+/)) {
    if (w.length < 3 || STOP.has(w)) continue;
    if (w.length > 4 && w.endsWith('s') && !w.endsWith('ss')) w = w.slice(0, -1);
    if (STOP.has(w)) continue;
    out.add(w);
  }
  return out;
}

function overlap(a, b) {
  if (!a.size || !b.size) return 0;
  let common = 0;
  for (const x of a) if (b.has(x)) common++;
  // Overlap coefficient: a short key fully inside a longer one counts as a match.
  return common / Math.min(a.size, b.size);
}

/**
 * Collect every need. `nodes` are checker nodes ({id, title, needs?}).
 * Returns Map(key -> { key, entries: [{page, concept, for, where, target}] }), sorted by key.
 */
export function needsByKey(nodes) {
  const byKey = new Map();
  for (const n of nodes) {
    for (const need of Array.isArray(n.needs) ? n.needs : []) {
      if (!need || typeof need.key !== 'string') continue;
      if (!byKey.has(need.key)) byKey.set(need.key, { key: need.key, entries: [] });
      byKey.get(need.key).entries.push({ page: n.id, concept: need.concept, for: need.for, where: need.where, target: need.target, triaged: need.triaged === true });
    }
  }
  return new Map([...byKey].sort((a, b) => a[0].localeCompare(b[0])));
}

/**
 * Groups of keys that look alike (to be triaged together), and existing pages that may already
 * cover a key. Returns { clusters: [[key, ...]], pageMatches: [{key, pages: [id]}] }.
 */
export function similarityReport(byKey, nodes, threshold = 0.5) {
  const keys = [...byKey.keys()];
  // A key's words: the key itself (weighted by being always present) plus its concept lines.
  const words = new Map(keys.map((k) => {
    const t = tokens(k.replace(/-/g, ' '));
    for (const e of byKey.get(k).entries) for (const w of tokens(e.concept)) t.add(w);
    return [k, t];
  }));
  const keyWords = new Map(keys.map((k) => [k, tokens(k.replace(/-/g, ' '))]));
  // A word shared by many keys (beyond the stop list) says little: drop it from the comparison.
  const df = new Map();
  for (const t of words.values()) for (const w of t) df.set(w, (df.get(w) ?? 0) + 1);
  const common = (w) => keys.length >= 5 && df.get(w) > Math.max(2, keys.length / 5);
  for (const m of [words, keyWords]) for (const [k, t] of m) m.set(k, new Set([...t].filter((w) => !common(w))));
  // Keys whose entries are all marked `triaged: true` were judged distinct; they are only
  // grouped again with a key that still has an untriaged entry.
  const open = (k) => byKey.get(k).entries.some((e) => !e.triaged);

  // Union-find over keys whose own words overlap, or whose key words sit inside the other's text.
  const parent = new Map(keys.map((k) => [k, k]));
  const find = (k) => (parent.get(k) === k ? k : (parent.set(k, find(parent.get(k))), parent.get(k)));
  for (let i = 0; i < keys.length; i++) {
    for (let j = i + 1; j < keys.length; j++) {
      const a = keys[i], b = keys[j];
      if (!open(a) && !open(b)) continue;
      if (overlap(keyWords.get(a), keyWords.get(b)) >= threshold
        || overlap(keyWords.get(a), words.get(b)) >= 1
        || overlap(keyWords.get(b), words.get(a)) >= 1) {
        parent.set(find(a), find(b));
      }
    }
  }
  const groups = new Map();
  for (const k of keys) (groups.get(find(k)) ?? groups.set(find(k), []).get(find(k))).push(k);
  const clusters = [...groups.values()].filter((g) => g.length > 1).map((g) => g.sort());

  const pageMatches = [];
  for (const k of keys) {
    const kw = keyWords.get(k);
    const pages = nodes
      .filter((n) => !n.redirect && overlap(kw, tokens(`${n.title} ${(n.tags ?? []).join(' ')}`)) >= 1)
      .map((n) => n.id);
    if (pages.length) pageMatches.push({ key: k, pages });
  }
  return { clusters, pageMatches };
}
