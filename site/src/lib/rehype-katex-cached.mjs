// Render formulas with KaTeX straight to HTML strings, once per distinct formula.
//
// rehype-katex parses KaTeX's HTML back into a hast tree, and page-body.mjs would then turn that
// tree into a string again. Over the 300,000 formulas of the book, most of them repeats, that was
// more than half of the build. This pass runs before rehype-katex. It replaces each formula that
// renders without error by a small stand-in: an element with the class KaTeX would give it, its TeX
// source as an annotation (rehype-math-nowrap.mjs reads both), and the HTML itself in `data.html`,
// which page-body.mjs writes out as it is.
//
// Everything else is left for rehype-katex, which must stay in the pipeline after this pass:
//   - formulas KaTeX rejects, so that they are reported and shown to the reader as before;
//   - formulas in headings, whose ids are computed from the full tree;
//   - ```math code fences.
import katex from 'katex';

/**
 * Formulas kept. Four in five are used once in the book, so keeping them all cost about 2 GB and
 * saved under a tenth of KaTeX's work compared with this many.
 */
const CACHE_SIZE = 5000;

const hasClass = (node, name) => {
  const c = node.properties?.className;
  return Array.isArray(c) && c.includes(name);
};

/**
 * The same string in one piece. KaTeX joins its output from hundreds of small ones, and the engine
 * keeps those pieces for as long as the result: with every formula of the book in the cache, the
 * garbage collector spent more time walking them than all the rest of the page rendering took.
 */
const flat = (s) => Buffer.from(s, 'utf8').toString('utf8');

/** The element remark-math made for a formula: `<code class="math-inline">`, or `<pre>` around `math-display`. */
function formulaIn(node) {
  if (hasClass(node, 'math-inline')) return { code: node, displayMode: false };
  const only = node.tagName === 'pre' && node.children.length === 1 ? node.children[0] : undefined;
  if (only && hasClass(only, 'math-display')) return { code: only, displayMode: true };
  return undefined;
}

/**
 * rehype plugin; put it before rehype-katex and give both the same options.
 * @param {import('katex').KatexOptions} [options]
 */
export function rehypeKatexCached(options = {}) {
  /** Rendered HTML by mode and TeX source, least recently used first; `null` for formulas KaTeX rejects. */
  const cache = new Map();

  const render = (tex, displayMode) => {
    const key = (displayMode ? 'display:' : 'inline:') + tex;
    let html = cache.get(key);
    if (html === undefined) {
      try {
        html = flat(katex.renderToString(tex, { ...options, displayMode, throwOnError: true }));
      } catch {
        html = null;
      }
      if (cache.size >= CACHE_SIZE) cache.delete(cache.keys().next().value);
    } else cache.delete(key);
    cache.set(key, html);
    return html;
  };

  const walk = (parent) => {
    const kids = parent.children;
    if (!kids) return;
    for (let i = 0; i < kids.length; i++) {
      const node = kids[i];
      if (node.type === 'element' && /^h[1-6]$/.test(node.tagName)) continue;
      const formula = node.type === 'element' ? formulaIn(node) : undefined;
      if (!formula) {
        walk(node);
        continue;
      }
      const tex = formula.code.children.map((c) => (c.type === 'text' ? c.value : '')).join('');
      const html = render(tex, formula.displayMode);
      if (html === null) continue;
      kids[i] = {
        type: 'element',
        tagName: 'span',
        properties: { className: [formula.displayMode ? 'katex-display' : 'katex'] },
        children: [{ type: 'element', tagName: 'annotation', properties: {}, children: [{ type: 'text', value: tex }] }],
        data: { html },
      };
    }
  };
  return (tree) => walk(tree);
}
