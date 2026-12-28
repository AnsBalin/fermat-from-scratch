// The fast formula pass must give the reader the same page as rehype-katex alone. Run by `npm test`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import rehypeKatex from 'rehype-katex';
import { fromHtml } from 'hast-util-from-html';
import { toHtml } from 'hast-util-to-html';
import { rehypeKatexCached } from './rehype-katex-cached.mjs';
import { rehypeMathNowrap } from './rehype-math-nowrap.mjs';
import { rehypeHeadingIds } from '@astrojs/markdown-remark';
import { VFile } from 'vfile';

const options = { strict: 'ignore', output: 'htmlAndMathml' };
const text = (value) => ({ type: 'text', value });
const el = (tagName, children, className) => ({ type: 'element', tagName, properties: className ? { className } : {}, children });
const inline = (tex) => el('code', [text(tex)], ['language-math', 'math-inline']);
const display = (tex) => el('pre', [el('code', [text(tex)], ['language-math', 'math-display'])]);

/** Put in the HTML that the fast pass left beside its stand-ins, as page-body.mjs does. */
const useHtml = (node) => (node.data?.html ? { type: 'raw', value: node.data.html } : node.children ? { ...node, children: node.children.map(useHtml) } : node);

/** Run the pipeline over `children`; returns the page as the browser parses it, and any messages. */
function run(cached, children) {
  const tree = { type: 'root', children: structuredClone(children) };
  const messages = [];
  const file = new VFile({ path: 'page.mdx' });
  file.message = (m) => messages.push(m);
  if (cached) rehypeKatexCached(options)(tree);
  const left = JSON.stringify(tree).includes('language-math');
  rehypeKatex(options)(tree, file);
  rehypeMathNowrap()(tree, file);
  rehypeHeadingIds()(tree, file);
  const html = toHtml(useHtml(tree), { allowDangerousHtml: true });
  return { html: toHtml(fromHtml(html, { fragment: true })), messages, left };
}

test('formulas come out as from rehype-katex, repeats included', () => {
  const page = [
    el('p', [text('Let ('), inline('p \\ge 5'), text('), so '), inline('p'), text('-th powers and '), inline('p'), text('.')]),
    display('a^p + b^p = c^p \\quad \\text{if } a < b \\& c'),
    el('p', [inline('\\sum_{n=1}^{\\infty} a_n q^n = q \\prod_{n \\ge 1} (1 - q^n)^2')]),
  ];
  const fast = run(true, page);
  assert.equal(fast.left, false, 'the fast pass handles all of them');
  assert.equal(fast.html, run(false, page).html);
});

test('formulas KaTeX rejects are reported and shown as before, every time', () => {
  const page = [el('p', [inline('\\frac{1'), text(' and '), inline('\\frac{1'), text(' and '), inline('x')]), display('\\nosuchmacro{x}')];
  const fast = run(true, page);
  const plain = run(false, page);
  assert.equal(fast.html, plain.html);
  assert.match(fast.html, /katex-error/);
  assert.deepEqual(fast.messages, plain.messages);
  assert.equal(fast.messages.length, 3);
});

test('headings keep the same ids', () => {
  const page = [el('h2', [text('The case '), inline('p = 3')])];
  const fast = run(true, page);
  assert.match(fast.html, /<h2 id="[^"]+">/);
  assert.equal(fast.html, run(false, page).html);
});
