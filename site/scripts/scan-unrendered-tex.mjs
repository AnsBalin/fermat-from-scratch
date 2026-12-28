#!/usr/bin/env node
// Scan the built site (site/dist) for maths that was not rendered by KaTeX.
// Looks at visible text outside .katex elements, and at <title>, meta descriptions and
// title/aria-label attributes. Reports `$...$` pairs, TeX macros (\foo) and katex-error spans.
// Usage: node site/scripts/scan-unrendered-tex.mjs [distDir] [--list]
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'parse5';

const here = dirname(fileURLToPath(import.meta.url));
const dist = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? join(here, '..', 'dist');
const list = process.argv.includes('--list');

const files = [];
(function walk(d) {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (p.endsWith('.html')) files.push(p);
  }
})(dist);

const DOLLAR = /\$[^$\n]+\$/g;
const MACRO = /\\[a-zA-Z]+/g;
const ATTRS = new Set(['title', 'aria-label', 'alt', 'content']);
const totals = { dollar: 0, macro: 0, attrDollar: 0, attrMacro: 0, katexError: 0 };
const hits = [];

function cls(node) {
  return (node.attrs ?? []).find((a) => a.name === 'class')?.value.split(/\s+/) ?? [];
}

for (const file of files) {
  const doc = parse(readFileSync(file, 'utf8'));
  const rel = relative(dist, file);
  const note = (kind, text) => {
    totals[kind]++;
    hits.push(`${rel}  [${kind}]  ${text.slice(0, 120)}`);
  };
  (function visit(node) {
    const c = cls(node);
    if (c.includes('katex-error')) note('katexError', node.attrs.find((a) => a.name === 'title')?.value ?? '');
    for (const a of node.attrs ?? []) {
      if (!ATTRS.has(a.name)) continue;
      if (a.name === 'content' && !(node.attrs.some((x) => x.name === 'name' && /description/.test(x.value)) || node.attrs.some((x) => x.name === 'property'))) continue;
      for (const m of a.value.match(DOLLAR) ?? []) note('attrDollar', `${a.name}: ${m}`);
      for (const m of a.value.match(MACRO) ?? []) note('attrMacro', `${a.name}: ${m} in ${a.value}`);
    }
    if (c.includes('katex') || c.includes('katex-display')) return;
    if (['script', 'style', 'code', 'pre', 'annotation'].includes(node.nodeName)) return;
    if (node.nodeName === '#text') {
      const t = node.value;
      for (const m of t.match(DOLLAR) ?? []) note('dollar', m);
      for (const m of t.replace(DOLLAR, '').match(MACRO) ?? []) note('macro', `${m} in ${t.trim()}`);
    }
    for (const ch of node.childNodes ?? []) visit(ch);
    if (node.content) visit(node.content);
  })(doc);
}

if (list) console.log(hits.join('\n'));
console.log(`Scanned ${files.length} pages.`);
console.log(`Unrendered $...$ in text: ${totals.dollar}; TeX macros in text: ${totals.macro}`);
console.log(`In attributes/title/meta: $...$ ${totals.attrDollar}, macros ${totals.attrMacro}`);
console.log(`katex-error elements: ${totals.katexError}`);
process.exitCode = Object.values(totals).some((x) => x > 0) ? 1 : 0;
