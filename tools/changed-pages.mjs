#!/usr/bin/env node
// Print the pages that this branch can alter, for a quick build of those alone:
//
//   FLT_PAGES="$(node tools/changed-pages.mjs --base origin/main)" npm run build
//
// The output is `all`, or page ids separated by commas (`none` if there are none). Committed and
// uncommitted changes both count. The home page, map, unit pages and bibliography are always built.
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { changedPages } from './lib/changed.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const at = process.argv.indexOf('--base');
const base = at > 0 ? process.argv[at + 1] : 'origin/main';
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 }).split('\0').filter(Boolean);

const fork = execFileSync('git', ['merge-base', base, 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
// --no-renames: a renamed file counts under its old name and its new one.
const files = [
  ...git('diff', '--name-only', '--no-renames', '-z', fork),
  ...git('ls-files', '--others', '--exclude-standard', '-z'),
];
const dir = join(root, 'content', 'nodes');
const pages = readdirSync(dir)
  .filter((f) => f.endsWith('.mdx'))
  .map((f) => ({ id: f.slice(0, 4), body: readFileSync(join(dir, f), 'utf8') }));
const result = changedPages(files, pages);
console.log(result === 'all' ? 'all' : result.join(',') || 'none');
