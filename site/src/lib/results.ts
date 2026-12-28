// The results index for the site: theorems, lemmas, definitions, notation and exercises, extracted from the
// page bodies by the same code the checker uses (tools/lib/results.mjs). Results are numbered
// within their page (theorems, lemmas, propositions and corollaries share one counter;
// definitions have their own), and get a reference such as "ALG 101.7.4": the page's reference
// plus that number. References renumber when pages or results move; links use the permanent id.
import { buildIndex } from '../../../tools/lib/results.mjs';
import { getGraph, getUnits } from './graph';
import { getRewrites, pageUrl } from './rewrites';

export interface Result {
  id: string;
  page: string;
  /** Address of that page. */
  pageUrl: string;
  tag: 'Theorem' | 'Definition' | 'Notation' | 'Exercise';
  /** Theorem, Lemma, Proposition, Corollary, Definition, ... */
  kind: string;
  name?: string;
  long?: string;
  pos?: number;
  /** e.g. "ALG 101.7.4", or just "4" on a page with no reference. */
  number?: string;
  /** The MDX between the tags. */
  statement: string;
  /** Results whose statement or proof uses this one. */
  usedBy: string[];
}

const statementOf = (body: string, r: { tag: string; openEnd: number }) =>
  r.tag === 'Notation' ? '' : body.slice(r.openEnd, body.indexOf(`</${r.tag}>`, r.openEnd));

const cached = new Map<boolean, Promise<Map<string, Result>>>();

/** With `rewrites`, the results as they stand on the rewritten pages (src/lib/rewrites.ts). */
export function getResults(rewrites = false): Promise<Map<string, Result>> {
  if (!cached.has(rewrites)) cached.set(rewrites, collect(rewrites));
  return cached.get(rewrites)!;
}

async function collect(rewrites: boolean): Promise<Map<string, Result>> {
  const g = await getGraph();
  const units = await getUnits();
  const replaced = rewrites ? await getRewrites() : undefined;
  const bodies = new Map(g.nodes.map((n) => [n.id, (replaced?.get(n.id) ?? n).body ?? '']));
  const index = buildIndex([...bodies].map(([id, body]) => ({ id, body })));
  const out = new Map<string, Result>();
  for (const [id, r] of index.byId as Map<string, any>) {
    const ref = units.refs.get(r.page);
    const handNumbered = /\d$/.test(r.kind);
    const number = r.pos === undefined || handNumbered ? undefined : ref && ref.includes('.') ? `${ref}.${r.pos}` : String(r.pos);
    out.set(id, { id, page: r.page, pageUrl: await pageUrl(r.page, rewrites), tag: r.tag, kind: r.kind, name: r.name, long: r.long, pos: r.pos, number, statement: statementOf(bodies.get(r.page)!, r), usedBy: r.usedBy ?? [] });
  }
  return out;
}

export const resultAnchor = (id: string) => `r-${id}`;
export const resultUrl = (r: Result) => `${r.pageUrl}#${resultAnchor(r.id)}`;

/** "Lemma ALG 101.7.2", or "Lemma 1" for a hand-numbered label, or just the kind. */
export function resultLabel(r: Result): string {
  return r.number ? `${r.kind} ${r.number}` : r.kind;
}
