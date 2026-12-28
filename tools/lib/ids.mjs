// Id blocks: the ledger content/id-blocks.yaml lists blocks of 36 ids, each named by its
// 3-character prefix (block "00B" holds 00B0..00BZ). A session that creates pages claims a block
// first; ids are handed out only from claimed blocks, so parallel sessions never collide.

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { parse as parseYaml } from 'yaml';

export const BLOCK_RE = /^[0-9A-Z]{3}$/;

/** Read the ledger. Returns { blocks: [{block, by, for}], error? } (no file: blocks = null). */
export function loadBlocks(path) {
  if (!path || !existsSync(path)) return { blocks: null };
  try {
    const raw = parseYaml(readFileSync(path, 'utf8'));
    return { blocks: Array.isArray(raw) ? raw : [], raw };
  } catch (err) {
    return { blocks: [], error: String(err.message || err) };
  }
}

/**
 * Read the ledger of removed pages, content/removed-ids.yaml. Returns { entries, ids, error? }, where
 * `ids` holds every id that must not be used again: the pages and the results removed with them.
 */
export function loadRemoved(path) {
  if (!path || !existsSync(path)) return { entries: [], ids: new Set() };
  try {
    const raw = parseYaml(readFileSync(path, 'utf8')) ?? [];
    if (!Array.isArray(raw)) throw new Error('expected a list');
    return { entries: raw, ids: new Set(raw.flatMap((e) => [e?.id, ...(e?.results ?? [])])) };
  } catch (err) {
    return { entries: [], ids: new Set(), error: String(err.message || err) };
  }
}

/** Ids of a block, in order. */
export function idsOfBlock(block) {
  return [...'0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map((c) => block + c);
}

/** First id of `block` not in `used`, or undefined if the block is full. */
export function nextInBlock(block, used) {
  return idsOfBlock(block).find((id) => !used.has(id));
}

/** The next block after every claimed block and every used id. */
export function nextFreeBlock(blocks, used) {
  let max = -1;
  for (const b of blocks) if (BLOCK_RE.test(b.block ?? '')) max = Math.max(max, parseInt(b.block, 36));
  for (const id of used) max = Math.max(max, parseInt(id.slice(0, 3), 36));
  const next = max + 1;
  if (next >= 36 ** 3) throw new Error('Id space exhausted.');
  return next.toString(36).toUpperCase().padStart(3, '0');
}

/** Append a claim to the ledger file. */
export function appendClaim(path, { block, by, purpose }) {
  const q = (s) => JSON.stringify(String(s));
  const line = `- { block: ${q(block)}, by: ${q(by)}, for: ${q(purpose)} }\n`;
  const text = existsSync(path) ? readFileSync(path, 'utf8') : '';
  writeFileSync(path, text + (text && !text.endsWith('\n') ? '\n' : '') + line);
}

/** Current git branch, or undefined outside a repository. */
export function currentBranch(cwd) {
  try {
    return execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return undefined;
  }
}
