#!/usr/bin/env node
// Find where the Lean names on our pages are declared, and record it in content/lean-names.yaml,
// from which the site links each name. Run it after adding or changing a `lean` name.
//
//   node tools/lean-names.mjs             look up the names not yet in the file, drop those no page uses
//   node tools/lean-names.mjs --all       look up every name again (after changing a commit in the file)
//   node tools/lean-names.mjs --find X    declarations whose name contains X (Lean core, Mathlib, flt-regular)
//
// The first run downloads the pinned sources (about 110 MB) into .cache/lean/. A name that is not
// found is reported and stays without a link: correct it, never guess.

import { execFileSync, execFile } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { promisify } from 'node:util';
import { loadNodeFiles, flag, DEFAULT_NODES_DIR, LEAN_NAMES_PATH, REPO_ROOT } from './lib/graph.mjs';
import { extractPage } from './lib/results.mjs';
import { loadLeanNames, leanDeclarations } from './lib/lean.mjs';

const run = promisify(execFile);
const argv = process.argv.slice(2);
const CACHE = join(REPO_ROOT, '.cache', 'lean');
const { sources, names: known, problems } = loadLeanNames(LEAN_NAMES_PATH);
for (const p of problems) console.error(`${p.code}: ${p.message}`);
if (!sources.size) process.exit(1);

/** Names Lean makes from another declaration, with nothing in the text to show it. */
const MADE_FROM = { HasSum: 'HasProd', 'Function.Exact': 'Function.MulExact' }; // by to_additive

/** Folder holding a source's files, downloaded once per commit. */
function download(key) {
  const { repo, commit, folder } = sources.get(key);
  const dir = join(CACHE, `${key}-${commit}`);
  if (!existsSync(dir)) {
    console.error(`Downloading ${repo} ...`);
    const tmp = `${dir}.part`;
    mkdirSync(tmp, { recursive: true });
    const tgz = join(tmp, 'source.tar.gz');
    execFileSync('curl', ['-sSfL', '-o', tgz, `https://codeload.github.com/${repo}/tar.gz/${commit}`], { stdio: 'inherit' });
    execFileSync('tar', ['xzf', tgz, '-C', tmp, '--strip-components=1', '--wildcards', `*/${folder}/*`], { stdio: 'inherit' });
    renameSync(tmp, dir);
  }
  return dir;
}

/** name -> { source, path, line }, for every declaration of the sources that have a `folder`. */
function index() {
  const all = new Map();
  for (const [key, s] of sources) {
    if (!s.folder) continue;
    const dir = download(key);
    for (const f of readdirSync(join(dir, s.folder), { recursive: true, withFileTypes: true })) {
      if (!f.isFile() || !f.name.endsWith('.lean')) continue;
      const file = join(f.parentPath, f.name);
      for (const d of leanDeclarations(readFileSync(file, 'utf8'))) {
        if (!all.has(d.name)) all.set(d.name, { source: key, path: relative(dir, file), line: d.line });
      }
    }
  }
  return all;
}

/**
 * The proof repository holds 30,000 files, so it is not downloaded. Each theorem has a file named
 * after it, and html/data lists the declarations of the definition modules.
 */
function proofRepository() {
  const { repo, commit } = sources.get('flt');
  const raw = async (path) => (await run('curl', ['-sSfL', '--retry', '3', `https://raw.githubusercontent.com/${repo}/${commit}/${path}`], { maxBuffer: 1 << 26 })).stdout;
  let definitions;
  const list = async () => {
    const data = async (file) => JSON.parse(/^\s*window\.\w+\s*=\s*([\s\S]*?);?\s*$/.exec(await raw(`html/data/${file}.js`))[1]);
    const [{ ddecl }, { defs }] = await Promise.all([data('ddecl'), data('meta')]);
    return new Map(ddecl.map(([name, module, line]) => [name, { path: `Definitions/Def_${defs[module]}.lean`, line }]));
  };
  return async (name) => {
    const path = `Theorems/Thm_${name.replaceAll('.', '_')}.lean`;
    const text = await raw(path).catch(() => null);
    const hit = text && leanDeclarations(text).find((d) => d.name === name);
    if (hit) return { source: 'flt', path, line: hit.line };
    const def = (await (definitions ??= list())).get(name);
    if (!def) return null;
    // The module list is generated text: trust the source for the line.
    const own = leanDeclarations(await raw(def.path)).find((d) => d.name === name);
    return { source: 'flt', path: def.path, line: own?.line ?? def.line };
  };
}

const find = flag(argv, 'find');
if (find) {
  for (const [name, d] of index()) if (name.toLowerCase().includes(find.toLowerCase())) console.log(`${name}  ${d.source} ${d.path}:${d.line}`);
  process.exit(0);
}

const pagesOf = new Map();
for (const f of loadNodeFiles(DEFAULT_NODES_DIR)) {
  if (typeof f.data.id !== 'string') continue;
  const names = [...(f.data.lean ?? []), ...extractPage(f.data.id, f.body).results.flatMap((r) => r.lean ?? [])];
  for (const n of new Set(names)) (pagesOf.get(n) ?? pagesOf.set(n, []).get(n)).push(f.data.id);
}

const found = new Map();
const wanted = [];
for (const name of pagesOf.keys()) {
  if (known.has(name) && !argv.includes('--all')) found.set(name, known.get(name));
  else wanted.push(name);
}
const missing = [];
if (wanted.length) {
  const all = index();
  const rest = [];
  for (const name of wanted) {
    const hit = all.get(name) ?? all.get(MADE_FROM[name]);
    if (hit) found.set(name, hit);
    if (!hit || hit.source === 'flt-regular') rest.push(name); // the proof repository has a few of these too
  }
  const lookUp = proofRepository();
  await Promise.all(Array.from({ length: 12 }, async () => {
    for (let name; (name = rest.pop()); ) {
      const hit = await lookUp(name);
      if (hit) found.set(name, hit);
      else if (!found.has(name)) missing.push(name);
    }
  }));
}

const head = readFileSync(LEAN_NAMES_PATH, 'utf8').split(/^names:/m)[0];
const rows = [...found].sort(([a], [b]) => (a < b ? -1 : 1)).map(([n, d]) => `  ${JSON.stringify(n)}: [${d.source}, ${JSON.stringify(d.path)}, ${d.line}]\n`);
writeFileSync(LEAN_NAMES_PATH, `${head}names:\n${rows.join('')}`);
console.log(`${found.size} names in content/lean-names.yaml, ${wanted.length - missing.length} looked up now.`);
for (const n of missing.sort()) console.log(`not found: ${n}  (${pagesOf.get(n).join(' ')})`);
process.exitCode = missing.length ? 1 : 0;
