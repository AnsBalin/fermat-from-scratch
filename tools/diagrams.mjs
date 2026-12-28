#!/usr/bin/env node
// Render static diagrams: content/diagrams/<name>.tikz -> site/src/diagrams/<name>.svg
//
//   npm run diagrams            render the sources whose SVG is missing or stale
//   npm run diagrams -- --all   render every source
//   npm run diagrams -- <name>  render one source (e.g. 00AC-subgroups-dih4)
//
// A source holds one tikzpicture environment and nothing else (no \documentclass, no
// \begin{document}). Optional first-line comments:
//   % libraries: arrows.meta, calc
//   % packages: tikz-cd
// Use only the named colours ink, muted, rule, accent, accentsoft, derived, derivedsoft, paper
// (tools/lib/diagrams.mjs): they become the site's CSS colours, so dark mode works.
// Also copies the Computer Modern fonts the SVGs use into site/public/fonts/cm/.

import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { FONT_DIR, OUT_DIR, PREAMBLE, fontsOf, hashOf, librariesOf, listSources, packagesOf, stampOf, themeSvg } from './lib/diagrams.mjs';

const argv = process.argv.slice(2);
const all = argv.includes('--all');
const only = argv.filter((a) => !a.startsWith('--'));

const require = createRequire(import.meta.url);
let tikz;
try {
  tikz = require('node-tikzjax');
} catch {
  console.error('node-tikzjax is not installed: run npm ci at the repo root.');
  process.exit(1);
}
const tex2svg = tikz.default || tikz;
const fontSrc = join(dirname(require.resolve('node-tikzjax/package.json')), 'css', 'bakoma');

mkdirSync(OUT_DIR, { recursive: true });
mkdirSync(FONT_DIR, { recursive: true });

let rendered = 0, failed = 0;
for (const s of listSources()) {
  if (only.length && !only.includes(s.name)) continue;
  const out = join(OUT_DIR, `${s.name}.svg`);
  const hash = hashOf(s.text);
  if (!all && !only.length && existsSync(out) && stampOf(readFileSync(out, 'utf8')) === hash) continue;
  const body = s.text.replace(/^%.*$/gm, '').trim();
  const source = `\\begin{document}\n${body}\n\\end{document}\n`;
  try {
    // node-tikzjax must not run two renders at once, so render one at a time.
    const svg = await tex2svg(source, { texPackages: packagesOf(s.text), tikzLibraries: librariesOf(s.text), addToPreamble: PREAMBLE });
    if (!/<svg[\s>]/.test(svg) || /<svg[^>]*\/>\s*$/.test(svg)) throw new Error('TeX produced an empty picture (check the source with % packages / % libraries)');
    writeFileSync(out, themeSvg(svg, hash));
    for (const font of fontsOf(svg)) {
      const from = join(fontSrc, 'ttf', `${font}.ttf`);
      if (existsSync(from)) copyFileSync(from, join(FONT_DIR, `${font}.ttf`));
      else console.warn(`warning ${s.name}: font ${font} not found in node-tikzjax`);
    }
    console.log(`rendered ${s.name}`);
    rendered++;
  } catch (e) {
    console.error(`FAILED ${s.name}: ${e.message}`);
    failed++;
  }
}
copyFileSync(join(fontSrc, 'LICENCE'), join(FONT_DIR, 'LICENCE'));
console.log(`${rendered} rendered, ${failed} failed`);
process.exit(failed ? 1 : 0);
