// What the search knows: every unit, page, theorem and definition. Built from the source, never from
// the pages of this build, because a pull request builds only the pages it changes.
//
// Two files: /search-index.json holds the names and is loaded when a reader first opens the search;
// /search-statements.json, three times the size, follows it and adds the start of each statement.
import { getGraph, getUnits, nodeUrl, unitUrl } from './graph';
import { getResults, resultLabel, resultUrl } from './results';
import { statementText } from './statement-text';
import { texToPlain } from './tex';
import type { SearchRecord } from './search';

/** Names that readers know a result by and that the book does not give it. */
const KNOWN_AS: Record<string, string[]> = {
  '0150': ['FLT'],
  '1UAI': ['Modularity theorem', 'Taniyama-Shimura-Weil conjecture'],
  '1T90': ['Level lowering theorem', 'Epsilon conjecture'],
};

export async function searchRecords(): Promise<SearchRecord[]> {
  const g = await getGraph();
  const units = await getUnits();
  const results = await getResults();
  const pages = g.nodes.filter((n) => !n.data.redirect);
  const shown = new Set(pages.map((n) => n.id));
  return [
    ...units.list.map((u) => ({
      id: u.id, type: 'unit' as const, kind: 'Unit', name: texToPlain(u.title), code: u.code, url: unitUrl(u.id), place: '', text: texToPlain(u.summary), uses: 0,
    })),
    ...pages.map((n) => ({
      id: n.id, type: 'page' as const, kind: 'Page', name: texToPlain(n.data.title), code: units.refs.get(n.id) ?? '', url: nodeUrl(n.id),
      place: texToPlain(units.byId.get(n.data.unit)?.title), text: texToPlain(n.data.summary), uses: 0,
    })),
    ...[...results.values()]
      .filter((r) => (r.tag === 'Theorem' || r.tag === 'Definition') && shown.has(r.page))
      .map((r) => ({ r, also: [...(r.long ? [texToPlain(r.long)] : []), ...(KNOWN_AS[r.id] ?? [])] }))
      .map(({ r, also }) => ({
        id: r.id, type: r.tag === 'Definition' ? ('definition' as const) : ('result' as const), kind: r.kind, name: texToPlain(r.name ?? resultLabel(r)),
        code: r.number?.includes(' ') ? r.number : '', url: resultUrl(r), place: texToPlain(g.byId.get(r.page)!.data.title),
        ...(also.length ? { also } : {}), text: '', uses: r.usedBy.length,
      })),
  ];
}

/** Result id -> the start of its statement, as plain text. */
export async function searchStatements(): Promise<Record<string, string>> {
  const g = await getGraph();
  const results = await getResults();
  const nameOf = (id: string) => {
    const r = results.get(id);
    return r ? resultLabel(r) : g.byId.get(id)?.data.title ?? '';
  };
  const out: Record<string, string> = {};
  for (const r of results.values()) {
    if (r.tag !== 'Theorem' && r.tag !== 'Definition') continue;
    if (!g.byId.get(r.page)?.data.redirect) out[r.id] = statementText(r.statement, nameOf);
  }
  return out;
}
