#!/usr/bin/env node
// Ids for new pages come from claimed blocks of 36 (see content/id-blocks.yaml).
//
//   node tools/next-id.mjs                       next free id in the block this branch claimed
//   node tools/next-id.mjs --block 00B           next free id in block 00B
//   node tools/next-id.mjs --claim "purpose"     claim the next free block for this branch
//                                                (appends to the ledger) and print its first id
//   [--by name]  who claims (default: the current git branch)
//   [--dir path/to/nodes] [--blocks path/to/id-blocks.yaml]
//
// Without a ledger (e.g. a test fixture directory) it prints the highest id + 1.

import { resolve } from 'node:path';
import { allKnownIds, allocateId, flag, DEFAULT_NODES_DIR, BLOCKS_PATH } from './lib/graph.mjs';
import { loadBlocks, nextFreeBlock, appendClaim, currentBranch } from './lib/ids.mjs';

const argv = process.argv.slice(2);
const dir = flag(argv, 'dir') ? resolve(flag(argv, 'dir')) : DEFAULT_NODES_DIR;
const blocksPath = flag(argv, 'blocks') ? resolve(flag(argv, 'blocks')) : dir === DEFAULT_NODES_DIR ? BLOCKS_PATH : undefined;
const purpose = flag(argv, 'claim');

if (purpose !== undefined) {
  if (!blocksPath) {
    console.error('error: --claim needs an id-blocks ledger (--blocks path)');
    process.exit(1);
  }
  const by = flag(argv, 'by') ?? currentBranch(resolve(blocksPath, '..'));
  if (!by || by === 'HEAD' || by === 'main') {
    console.error('error: claim from your own branch (or pass --by <name>), not from main');
    process.exit(1);
  }
  const { blocks, error } = loadBlocks(blocksPath);
  if (error) {
    console.error(`error: ${error}`);
    process.exit(1);
  }
  const block = nextFreeBlock(blocks ?? [], allKnownIds(dir));
  appendClaim(blocksPath, { block, by, purpose: purpose || 'new pages' });
  console.error(`Claimed block ${block} (${block}0-${block}Z) for ${by}. Commit the ledger with your pages.`);
  console.log(`${block}0`);
  process.exit(0);
}

const got = allocateId({ dir, blocksPath, block: flag(argv, 'block'), branch: flag(argv, 'by') });
if (got.error) {
  console.error(`error: ${got.error}`);
  process.exit(1);
}
console.log(got.id);
