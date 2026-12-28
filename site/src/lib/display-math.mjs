// Normalise `$$ ... $$` display maths in MDX source before MDX parses it.
//
// remark-math only treats `$$` as display maths when the opening and closing `$$` each sit on a
// line of their own. Authors also write
//
//     $$x^2 + y^2 = z^2$$            (one line)
//     $$ a = b                       (maths on the opening line: remark-math drops it silently)
//     $$
//     a = b $$                       (closing fence after maths: the rest of the page becomes maths)
//     where $$ ... (several lines) ... $$ and so on
//
// This pass rewrites each such pair into the canonical fenced form, keeping the indentation of the
// opening line (so it still works inside <Theorem> and list items). A pair on a single line with
// other text on that line stays inline maths, as CONTRACT.md specifies. Pairs inside code fences,
// inline code, table rows, headings and JSX attributes are left alone.

/** @param {string} src MDX source (with or without front matter) */
export function normaliseDisplayMath(src) {
  let body = src;
  let head = '';
  const fm = /^---\r?\n[\s\S]*?\r?\n---\r?\n/.exec(src);
  if (fm) {
    head = fm[0];
    body = src.slice(head.length);
  }

  // Mask code fences and inline code so `$$` inside them is ignored.
  const masked = maskCode(body);
  const positions = [];
  for (let i = 0; i < masked.length; i++) {
    if (masked[i] === '\\') {
      i++;
      continue;
    }
    if (masked[i] === '$' && masked[i + 1] === '$') {
      positions.push(i);
      i++;
    }
  }
  if (positions.length < 2 || positions.length % 2 !== 0) return src;

  let out = '';
  let last = 0;
  for (let k = 0; k < positions.length; k += 2) {
    const a = positions[k];
    const b = positions[k + 1];
    const lineStart = body.lastIndexOf('\n', a - 1) + 1;
    let lineEnd = body.indexOf('\n', b);
    if (lineEnd < 0) lineEnd = body.length;
    const prefix = body.slice(lineStart, a);
    const suffix = body.slice(b + 2, lineEnd);
    const inner = body.slice(a + 2, b);
    const multiLine = inner.includes('\n');
    const indent = /^[ \t]*/.exec(prefix)[0];
    const lead = prefix.trimStart();

    const canonical = multiLine && prefix.trim() === '' && suffix.trim() === '' && /^[ \t]*\r?\n/.test(inner) && /\n[ \t]*$/.test(inner);
    const protectedLine = /^(\||#{1,6}\s|>)/.test(lead) || /<[A-Za-z][^>]*$/.test(prefix) || (!multiLine && lead.startsWith('|'));
    if (canonical || protectedLine) continue;
    if (!multiLine && (prefix.trim() !== '' || !/^[\s.,;:]*$/.test(suffix))) continue; // inline $$...$$

    // Trailing punctuation right after the closing $$ moves inside the display.
    const punct = /^[\s]*[.,;:]+/.test(suffix) ? suffix.trim().match(/^[.,;:]+/)[0] : '';
    const rest = punct ? suffix.replace(/^\s*[.,;:]+/, '') : suffix;
    const mathLines = (inner.trim() + punct)
      .split('\n')
      .map((l) => (l.trim() ? indent + l.trimStart() : ''))
      .filter((l, idx, arr) => !(l === '' && (idx === 0 || idx === arr.length - 1)));

    let block = '';
    if (lead !== '') block += `${prefix.trimEnd()}\n\n`;
    block += `${indent}$$\n${mathLines.join('\n')}\n${indent}$$`;
    if (rest.trim() !== '') block += `\n\n${indent}${rest.trimStart()}`;

    out += body.slice(last, lineStart) + block;
    last = lineEnd;
  }
  out += body.slice(last);
  return head + out;
}

function maskCode(s) {
  const chars = s.split('');
  const fill = (from, to) => {
    for (let i = from; i < to; i++) if (chars[i] !== '\n') chars[i] = ' ';
  };
  // fenced code blocks
  const fence = /^([ \t]*)(`{3,}|~{3,})[^\n]*\n[\s\S]*?^\1?[ \t]*\2[ \t]*$/gm;
  for (let m; (m = fence.exec(s)); ) fill(m.index, m.index + m[0].length);
  // inline code spans
  const inline = /(`+)[^`\n][\s\S]*?\1/g;
  const masked = chars.join('');
  for (let m; (m = inline.exec(masked)); ) fill(m.index, m.index + m[0].length);
  return chars.join('');
}
