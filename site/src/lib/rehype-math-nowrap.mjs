// Keep inline maths and the punctuation around it together when a line wraps.
//
// The browser treats each inline KaTeX formula as a box it may break before or after, so on a
// narrow screen a full stop after `$n \ge 3$` can start the next line, and `$2p$-th` can split as
// "2p-" / "th". KaTeX also allows breaks after relations and operators inside a formula, which
// splits short formulas such as `$a^2 + b^2 = c^2$` across lines.
//
// This rehype pass runs after rehype-katex. For each inline `.katex` element (not display maths):
//   - the word characters and punctuation stuck to it with no space ("(", ".", ",", ")", "-th",
//     "'s") are moved, with the formula, into a `<span class="math-glue">` (white-space: nowrap);
//   - a formula whose TeX source has at most SHORT_TEX characters gets `math-nw`, which also
//     forbids KaTeX's own break points inside it. Longer formulas may still break inside.
//
// The same rule is applied to metadata strings by renderInlineTex (tex.ts) via glueInlineHtml.

/** Inline formulas with TeX source up to this many characters never break across lines. */
export const SHORT_TEX = 30;
/** The longest run of attached characters we glue; longer runs are left free to wrap. */
const MAX_GLUE = 16;

// Characters attached to the formula: everything up to the next space, but never across a dash
// used as a range or a parenthetical (en/em dash) or a slash, where a break is natural.
const TRAIL = /^[^\s\u2013\u2014/]+/u;
const LEAD = /[^\s\u2013\u2014/]+$/u;
// Fallback when the attached run is too long: closing punctuation only / opening only.
const TRAIL_PUNCT = /^[.,;:!?)\]}\u2019\u201d"']+/u;
const LEAD_PUNCT = /[(\[{\u2018\u201c"']+$/u;

/** Split `text` into [glued prefix of `text`, rest]. */
export function splitTrailing(text) {
  let m = TRAIL.exec(text);
  if (m && m[0].length > MAX_GLUE) m = TRAIL_PUNCT.exec(text);
  const n = m ? m[0].length : 0;
  return [text.slice(0, n), text.slice(n)];
}

/** Split `text` into [rest, glued suffix of `text`]. */
export function splitLeading(text) {
  let m = LEAD.exec(text);
  if (m && m[0].length > MAX_GLUE) m = LEAD_PUNCT.exec(text);
  const n = m ? m[0].length : 0;
  return [text.slice(0, text.length - n), text.slice(text.length - n)];
}

const classesOf = (node) => {
  const c = node.properties?.className;
  return Array.isArray(c) ? c : typeof c === 'string' ? c.split(/\s+/) : [];
};
const hasClass = (node, name) => node.type === 'element' && classesOf(node).includes(name);

/** The TeX source of a KaTeX element, read from its MathML annotation ('' if absent). */
function texOf(node) {
  let out = '';
  const visit = (n) => {
    if (out) return;
    if (n.type === 'element' && n.tagName === 'annotation') {
      out = (n.children || []).map((c) => (c.type === 'text' ? c.value : '')).join('');
      return;
    }
    for (const c of n.children || []) visit(c);
  };
  visit(node);
  return out.trim();
}

function transformChildren(parent) {
  const kids = parent.children;
  if (!kids) return;
  if (hasClass(parent, 'katex-display') || hasClass(parent, 'katex')) return;
  for (let i = 0; i < kids.length; i++) {
    const node = kids[i];
    if (!hasClass(node, 'katex')) {
      transformChildren(node);
      continue;
    }
    const short = texOf(node).length <= SHORT_TEX;
    const prev = kids[i - 1];
    const next = kids[i + 1];
    const [before, lead] = prev && prev.type === 'text' ? splitLeading(prev.value) : ['', ''];
    const [trail, after] = next && next.type === 'text' ? splitTrailing(next.value) : ['', ''];
    if (!short && !lead && !trail) continue;

    const inner = [];
    if (lead) inner.push({ type: 'text', value: lead });
    inner.push(node);
    if (trail) inner.push({ type: 'text', value: trail });
    const wrap = {
      type: 'element',
      tagName: 'span',
      properties: { className: short ? ['math-glue', 'math-nw'] : ['math-glue'] },
      children: inner,
    };

    let start = i;
    let count = 1;
    if (lead) {
      if (before) prev.value = before;
      else {
        start = i - 1;
        count++;
      }
    }
    if (trail) {
      if (after) next.value = after;
      else count++;
    }
    kids.splice(start, count, wrap);
    i = start; // the wrapper now sits at `start`; continue after it
  }
}

/** rehype plugin; put it after rehype-katex. */
export function rehypeMathNowrap() {
  return (tree) => transformChildren(tree);
}

/**
 * The same rule for strings of HTML built from pieces (renderInlineTex): `pieces` alternate
 * between escaped text and rendered KaTeX; returns the joined HTML.
 * @param {{ html: string, math?: boolean, tex?: string, text?: string }[]} pieces
 */
export function glueInlineHtml(pieces, escape) {
  // Work on raw text so that we split before escaping.
  const items = pieces.map((p) => ({ ...p }));
  let out = '';
  for (let i = 0; i < items.length; i++) {
    const p = items[i];
    if (!p.math) {
      out += escape(p.text);
      continue;
    }
    const short = p.tex.trim().length <= SHORT_TEX;
    // The leading part was already emitted with the previous text piece unless we take it back.
    let lead = '';
    const prev = items[i - 1];
    if (prev && !prev.math) {
      const [before, l] = splitLeading(prev.text);
      if (l) {
        out = out.slice(0, out.length - escape(prev.text).length) + escape(before);
        lead = l;
      }
    }
    let trail = '';
    const next = items[i + 1];
    if (next && !next.math) {
      const [t, after] = splitTrailing(next.text);
      trail = t;
      next.text = after;
    }
    if (!short && !lead && !trail) out += p.html;
    else out += `<span class="math-glue${short ? ' math-nw' : ''}">${escape(lead)}${p.html}${escape(trail)}</span>`;
  }
  return out;
}
