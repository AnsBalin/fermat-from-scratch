// Temporary: rewritten versions of some pages, in content/rewrites/, kept beside the originals so that
// the owner can compare the two on the site before either is dropped (tools/rewrites.mjs). They are a
// collection of their own, so the units, map, search, counts and graph.json never see them.
//
// A rewritten page sets Astro.locals.rewrites. The components then number results as they would be
// if every rewrite were accepted, and link one rewritten page to another.
import { getCollection } from 'astro:content';
import { getGraph, getUnits, nodeUrl, withBase, type NodeEntry, type Unit } from './graph';

let cached: Promise<Map<string, NodeEntry>> | undefined;

/** Page id -> its rewritten version. */
export function getRewrites(): Promise<Map<string, NodeEntry>> {
  cached ??= (async () => {
    const entries = (await getCollection('rewrites')) as unknown as NodeEntry[];
    const g = await getGraph();
    for (const e of entries) if (!g.byId.has(e.id)) throw new Error(`content/rewrites: there is no page ${e.id} to compare with`);
    return new Map(entries.map((e) => [e.id, e]));
  })();
  return cached;
}

/** The rewritten pages in reading order, unit by unit. */
export async function rewrittenUnits(): Promise<{ unit: Unit; pages: NodeEntry[] }[]> {
  const rewrites = await getRewrites();
  return (await getUnits()).list
    .map((unit) => ({ unit, pages: [...(unit.overview ? [unit.overview] : []), ...unit.pages].filter((p) => rewrites.has(p.id)) }))
    .filter((u) => u.pages.length > 0);
}

/** Where the original and the rewrite stand side by side. */
export const compareUrl = (id: string) => withBase(`/compare/${id}/`);
/** The rewritten page alone. */
export const rewriteUrl = (id: string) => withBase(`/compare/${id}/new/`);

/** The address of a page, as seen from an original page or from a rewritten one. */
export async function pageUrl(id: string, fromRewrite = false): Promise<string> {
  return fromRewrite && (await getRewrites()).has(id) ? rewriteUrl(id) : nodeUrl(id);
}
