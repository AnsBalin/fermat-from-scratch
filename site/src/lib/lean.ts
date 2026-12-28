// Links from the Lean names at the foot of a page to their declarations, from content/lean-names.yaml.
import { resolve } from 'node:path';
import { loadLeanNames, leanUrl } from '../../../tools/lib/lean.mjs';

let cached: ReturnType<typeof loadLeanNames> | undefined;

/** Where a Lean name is declared, or undefined if the file does not list it. */
export function leanLink(name: string): { url: string; source: string } | undefined {
  cached ??= loadLeanNames(resolve(process.cwd(), '../content/lean-names.yaml'));
  const at = cached.names.get(name);
  if (!at) return undefined;
  const source = cached.sources.get(at.source) as { title: string; repo: string; commit: string };
  return { url: leanUrl(source, at), source: source.title };
}
