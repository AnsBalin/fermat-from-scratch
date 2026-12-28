#!/usr/bin/env node
// Rewritten versions of pages, kept beside the originals in content/rewrites/ until the owner has
// compared them on the site (/compare/) and chosen. Temporary: see content/rewrites/README.md.
//
//   npm run rewrites                         list them, and say which originals changed meanwhile
//   npm run rewrites -- --check              check the course as if every rewrite were accepted
//   npm run rewrites -- --tag                give new results on the rewrites their permanent ids
//   npm run rewrites -- --synced 0080,0081   the rewrites now hold every change made to these originals
//   npm run rewrites -- --accept 0080,0081   the rewrite replaces the original (`all` for every page)
//   npm run rewrites -- --drop 0080          delete the rewrite and the diagrams only it uses
//
// content/rewrites/base.json records the original that each rewrite was last compared with. If the
// original has changed since, --accept refuses, so that accepting never undoes a later fix.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkGraph, flag, BLOCKS_PATH, DEFAULT_NODES_DIR, REPO_ROOT, UNITS_PATH } from './lib/graph.mjs';
import { OUT_DIR, SRC_DIR } from './lib/diagrams.mjs';

const DIR = join(REPO_ROOT, 'content', 'rewrites');
const BASE = join(DIR, 'base.json');
const argv = process.argv.slice(2);

const pagesIn = (dir) => new Map((existsSync(dir) ? readdirSync(dir) : []).filter((f) => f.endsWith('.mdx')).sort().map((f) => [f.slice(0, 4), f]));
const rewrites = pagesIn(DIR);
const originals = pagesIn(DEFAULT_NODES_DIR);
const base = existsSync(BASE) ? JSON.parse(readFileSync(BASE, 'utf8')) : {};
const hash = (id) => createHash('sha256').update(readFileSync(join(DEFAULT_NODES_DIR, originals.get(id)))).digest('hex').slice(0, 16);
const changed = (id) => base[id] !== hash(id);
const saveBase = () => writeFileSync(BASE, JSON.stringify(Object.fromEntries(Object.entries(base).sort()), null, 2) + '\n');

function stop(message) {
  console.error(`error: ${message}`);
  process.exit(1);
}
for (const id of rewrites.keys()) if (!originals.has(id)) stop(`content/rewrites has ${id}, but no such page exists`);

function chosen(name) {
  const value = flag(argv, name);
  if (!value || value.startsWith('--')) stop(`--${name} needs page ids, separated by commas, or \`all\``);
  const ids = value === 'all' ? [...rewrites.keys()] : value.toUpperCase().split(',');
  for (const id of ids) if (!rewrites.has(id)) stop(`no rewrite of ${id}`);
  return ids;
}

/** Run `use` on a copy of content/nodes in which the rewrites have replaced their originals. */
function withRewrites(use) {
  const dir = mkdtempSync(join(tmpdir(), 'rewrites-'));
  try {
    cpSync(DEFAULT_NODES_DIR, dir, { recursive: true });
    for (const [id, file] of rewrites) {
      rmSync(join(dir, originals.get(id)));
      cpSync(join(DIR, file), join(dir, file));
    }
    return use(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

if (argv.includes('--check')) {
  const { errors, warnings } = withRewrites((dir) => checkGraph(dir, { unitsPath: UNITS_PATH, blocksPath: BLOCKS_PATH, base: flag(argv, 'base') }));
  const about = warnings.filter((w) => rewrites.has(w.id));
  for (const e of errors) console.log(`error   ${e.id ?? ''} ${e.message} [${e.code}]`);
  for (const w of about) console.log(`warning ${w.id} ${w.message} [${w.code}]`);
  const known = new Set(readdirSync(SRC_DIR));
  const missing = [...rewrites.values()].flatMap((f) => diagramsOf(join(DIR, f)).filter((d) => !known.has(`${d}.tikz`)));
  for (const d of missing) console.log(`error   diagram ${d} has no source`);
  console.log(`${errors.length + missing.length} error(s), ${about.length} warning(s) on the rewritten pages`);
  process.exit(errors.length || missing.length ? 1 : 0);
} else if (argv.includes('--tag')) {
  withRewrites((dir) => {
    for (const [id, file] of rewrites) {
      execFileSync('node', [join(REPO_ROOT, 'tools', 'tag-results.mjs'), '--dir', dir, '--page', id, '--claim', 'results on rewritten pages'], { stdio: 'inherit' });
      cpSync(join(dir, file), join(DIR, file));
    }
  });
} else if (argv.includes('--synced')) {
  for (const id of chosen('synced')) base[id] = hash(id);
  saveBase();
} else if (argv.includes('--accept')) {
  const ids = chosen('accept');
  const stale = ids.filter(changed);
  if (stale.length) stop(`the original changed after the rewrite was last compared with it: ${stale.join(', ')}. Bring those changes into the rewrite, then run --synced.`);
  for (const id of ids) {
    rmSync(join(DEFAULT_NODES_DIR, originals.get(id)));
    cpSync(join(DIR, rewrites.get(id)), join(DEFAULT_NODES_DIR, rewrites.get(id)));
    remove(id);
  }
  saveBase();
  console.log(`Accepted ${ids.join(', ')}. Now run npm run check.`);
} else if (argv.includes('--drop')) {
  const ids = chosen('drop');
  for (const id of ids) {
    const names = diagramsOf(join(DIR, rewrites.get(id)));
    remove(id);
    const used = new Set([...rewrites.values()].map((f) => join(DIR, f)).concat([...originals.values()].map((f) => join(DEFAULT_NODES_DIR, f))).flatMap(diagramsOf));
    for (const d of names) {
      if (used.has(d)) continue;
      rmSync(join(SRC_DIR, `${d}.tikz`), { force: true });
      rmSync(join(OUT_DIR, `${d}.svg`), { force: true });
    }
  }
  saveBase();
  console.log(`Dropped the rewrites of ${ids.join(', ')}.`);
} else {
  for (const [id, file] of rewrites) console.log(`${id}  ${file.slice(5, -4)}${changed(id) ? '  (the original has changed since)' : ''}`);
  console.log(`${rewrites.size} rewritten page(s)`);
}

function diagramsOf(path) {
  return [...readFileSync(path, 'utf8').matchAll(/<Diagram\s+name="([^"]+)"/g)].map((m) => m[1]);
}

function remove(id) {
  rmSync(join(DIR, rewrites.get(id)));
  rewrites.delete(id);
  delete base[id];
}
