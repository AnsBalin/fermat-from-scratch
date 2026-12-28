// Turn the MDX body of a page into HTML strings and component calls, without compiling it to JavaScript.
//
// Astro normally compiles every .mdx file to a JavaScript module and has Vite bundle all of them
// together. For this book that was most of the build's time and nearly all of its memory: every
// page was held at once, in several forms, and both grew with each page added. Our bodies never use
// JavaScript (CONTRACT.md allows a fixed list of components and nothing else), so we parse each one
// only when its page is written, and drop it afterwards.
//
// The result is a flat list. A string is finished HTML, possibly with a tag that a later string
// closes; anything else is a component call `{ name, props, children }`, with `children` again such
// a list. src/components/PageBody.astro prints it.
//
// What a body may not contain fails the build with the file and line: `import`, `export`, and
// expressions that compute something. Comments and literal values such as `{2}` or `{[1, 2]}` are fine.
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkMdx from 'remark-mdx';
import remarkGfm from 'remark-gfm';
import remarkSmartypants from 'remark-smartypants';
import remarkMath from 'remark-math';
import remarkRehype from 'remark-rehype';
import rehypeKatex from 'rehype-katex';
import { rehypeHeadingIds } from '@astrojs/markdown-remark';
import { toHtml } from 'hast-util-to-html';
import { VFile } from 'vfile';
import { existsSync, readFileSync } from 'node:fs';
import { normaliseDisplayMath } from './display-math.mjs';
import { rehypeKatexCached } from './rehype-katex-cached.mjs';
import { rehypeMathNowrap } from './rehype-math-nowrap.mjs';

/** @typedef {string | { name: string, props: Record<string, unknown>, children: Part[] }} Part */

const MDX_NODES = ['mdxFlowExpression', 'mdxJsxFlowElement', 'mdxJsxTextElement', 'mdxTextExpression', 'mdxjsEsm'];
const katexOptions = { strict: 'warn', output: 'htmlAndMathml' };

const blank = (node) => node.type === 'text' && /^[\t\r\n ]*$/.test(node.value);

/**
 * As in MDX: a paragraph that holds nothing but components and `{...}`, such as a component written
 * on one line, is no paragraph. Its contents take its place.
 */
function unwrapComponents() {
  const walk = (parent) => {
    parent.children = parent.children.flatMap((node) => {
      if (!node.children) return [node];
      walk(node);
      const kids = node.children;
      const bare = node.type === 'paragraph' && kids.every((c) => blank(c) || isJsx(c) || isExpression(c)) && !kids.every(blank);
      return bare ? kids.filter((c) => !blank(c)) : [node];
    });
  };
  return walk;
}

const processor = unified()
  .use(remarkParse)
  .use(remarkMdx)
  .use(unwrapComponents)
  .use(remarkGfm)
  .use(remarkSmartypants)
  .use(remarkMath)
  .use(remarkRehype, { passThrough: MDX_NODES })
  // rehypeKatexCached renders formulas fast; rehype-katex handles the few it leaves, errors included.
  // rehypeMathNowrap must run after both: it reads KaTeX's output.
  .use(rehypeKatexCached, katexOptions)
  .use(rehypeKatex, katexOptions)
  .use(rehypeMathNowrap)
  .use(rehypeHeadingIds)
  .freeze();

/**
 * @param {string} body MDX source without its front matter
 * @param {string} path the file it came from, relative to the working directory, for error messages
 * @returns {Part[]}
 */
export function renderBody(body, path) {
  try {
    return render(body, path);
  } catch (err) {
    // Fail again with the front matter's lines counted, so that the error points into the file.
    const source = existsSync(path) ? readFileSync(path, 'utf8') : '';
    const above = source.slice(0, Math.max(0, source.lastIndexOf(body))).split('\n').length - 1;
    if (above) render('\n'.repeat(above) + body, path);
    throw err;
  }
}

function render(body, path) {
  const file = new VFile({ value: normaliseDisplayMath(body), path });
  try {
    const tree = processor.runSync(processor.parse(file), file);
    const out = [];
    for (const node of tree.children) write(node, out, file);
    return out;
  } catch (err) {
    throw new Error(`${path}${err.line ? `:${err.line}` : ''}: ${err.reason ?? err.message}`, { cause: err });
  }
}

const isJsx = (node) => node.type === 'mdxJsxFlowElement' || node.type === 'mdxJsxTextElement';
const isExpression = (node) => node.type === 'mdxFlowExpression' || node.type === 'mdxTextExpression';

/** Append `html` to `out`, joining it to a string already at the end. */
function push(out, html) {
  if (!html) return;
  if (typeof out.at(-1) === 'string') out[out.length - 1] += html;
  else out.push(html);
}

function write(node, out, file) {
  if (node.type === 'text') push(out, toHtml(node));
  else if (node.type === 'element') {
    if (node.data?.html !== undefined) return push(out, node.data.html); // from rehype-katex-cached.mjs
    writeTag(node, out, file);
  } else if (isJsx(node)) {
    if (node.name && /^[a-z]/.test(node.name)) {
      const properties = attributes(node, file);
      return writeTag({ type: 'element', tagName: node.name, properties, children: node.children }, out, file);
    }
    const children = [];
    for (const child of node.children) write(child, children, file);
    if (!node.name) for (const part of children) typeof part === 'string' ? push(out, part) : out.push(part);
    else out.push({ name: node.name, props: attributes(node, file), children });
  } else if (isExpression(node)) {
    const statements = node.data?.estree?.body ?? [];
    if (!statements.length) return; // a comment
    const value = literal(statements[0].expression, node, file);
    push(out, toHtml({ type: 'text', value: String(value) }));
  } else if (node.type === 'mdxjsEsm') file.fail('import and export are not available in page bodies', node);
  else if (node.type !== 'comment') file.fail(`cannot render a "${node.type}" node`, node);
}

/** An element: its opening tag, its contents, its closing tag. */
function writeTag(node, out, file) {
  const shell = toHtml({ ...node, children: [] });
  const close = `</${node.tagName}>`;
  if (!shell.endsWith(close)) return push(out, shell); // <br>, <img>, ...
  push(out, shell.slice(0, -close.length));
  // Between the parts of a table there is only layout; browsers would ignore it.
  const kids = /^(table|thead|tbody|tfoot|tr)$/.test(node.tagName) ? node.children.filter((c) => !blank(c)) : node.children;
  for (const child of kids) write(child, out, file);
  push(out, close);
}

function attributes(node, file) {
  const props = {};
  for (const a of node.attributes) {
    if (a.type !== 'mdxJsxAttribute') file.fail('{...spread} attributes are not available in page bodies', node);
    if (a.value === null || a.value === undefined) props[a.name] = true;
    else if (typeof a.value === 'string') props[a.name] = a.value;
    else props[a.name] = literal(a.value.data?.estree?.body[0]?.expression, node, file);
  }
  return props;
}

/** The value of a literal expression; anything that would need running is an error. */
function literal(e, node, file) {
  if (e?.type === 'Literal' && !e.regex) return e.value;
  if (e?.type === 'TemplateLiteral' && !e.expressions.length) return e.quasis[0].value.cooked;
  if (e?.type === 'UnaryExpression' && e.operator === '-') return -literal(e.argument, node, file);
  if (e?.type === 'ArrayExpression') return e.elements.map((x) => literal(x, node, file));
  if (e?.type === 'ObjectExpression' && e.properties.every((p) => p.type === 'Property' && !p.computed))
    return Object.fromEntries(e.properties.map((p) => [p.key.name ?? p.key.value, literal(p.value, node, file)]));
  return file.fail('only literal values are available between { } in page bodies', node);
}
