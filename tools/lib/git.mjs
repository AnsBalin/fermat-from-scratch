// Read the content of another git revision (e.g. origin/main) for comparisons: ids that
// disappeared, units renamed without a redirect, page references that moved.

import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * Extract `content/` of `ref` into a temporary directory.
 * Returns { dir, nodesDir, unitsPath, cleanup } or throws if git cannot read the revision.
 */
export function checkoutContent(ref, repoRoot) {
  const dir = mkdtempSync(join(tmpdir(), 'flt-base-'));
  try {
    const tar = execFileSync('git', ['archive', ref, 'content'], { cwd: repoRoot, maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] });
    execFileSync('tar', ['-x', '-C', dir], { input: tar });
  } catch (err) {
    rmSync(dir, { recursive: true, force: true });
    throw new Error(`cannot read content/ at ${ref}: ${String(err.stderr || err.message).trim()}`);
  }
  return {
    dir,
    nodesDir: join(dir, 'content', 'nodes'),
    unitsPath: join(dir, 'content', 'units.yaml'),
    cleanup: () => rmSync(dir, { recursive: true, force: true }),
  };
}
