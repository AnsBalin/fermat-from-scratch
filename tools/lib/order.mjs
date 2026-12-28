// Reading order of units and of the pages inside each unit, and the computed page references
// (e.g. "ALG 101.7"). Pure functions on plain data, shared by the tools and the site
// (site/src/lib/graph.ts imports this file), so both always agree on the references.

/**
 * Order items so that each comes after everything it depends on. Among the items that are ready,
 * prefer (when `followChains`) one that directly uses the most recently placed item, so a chain is
 * read through before jumping elsewhere; then the lowest `rank`.
 * @template T
 * @param {T[]} items
 * @param {(x: T) => T[]} deps
 * @param {(x: T) => number} rank
 * @param {boolean} [followChains]
 * @returns {T[]}
 */
export function readingOrder(items, deps, rank, followChains = true) {
  const set = new Set(items);
  const need = new Map(items.map((x) => [x, deps(x).filter((d) => set.has(d) && d !== x)]));
  const users = new Map(items.map((x) => [x, []]));
  for (const [x, ds] of need) for (const d of ds) users.get(d).push(x);
  const placed = [];
  const done = new Set();
  const ready = (x) => !done.has(x) && need.get(x).every((d) => done.has(d));
  const byRank = (a, b) => rank(a) - rank(b);
  while (placed.length < items.length) {
    let next;
    for (let i = followChains ? placed.length - 1 : -1; i >= 0 && !next; i--) {
      next = users.get(placed[i]).filter(ready).sort(byRank)[0];
    }
    next ??= items.filter(ready).sort(byRank)[0];
    if (next === undefined) {
      // A cycle (the checker reports it): place the rest in rank order.
      placed.push(...items.filter((x) => !done.has(x)).sort(byRank));
      break;
    }
    placed.push(next);
    done.add(next);
  }
  return placed;
}

/**
 * Lay out the units.
 * @param {{id: string, unit?: string, requires: string[], redirect?: boolean}[]} nodes
 * @param {{id: string, code?: string, overview?: string, order?: string[]}[]} units  in file order
 * @returns {{
 *   units: {id: string, code?: string, overview?: string, pages: string[], hidden: string[], needs: string[]}[],
 *   refs: Map<string, string>
 * }}
 *   `units` in reading order; `pages` in reading order without the overview and without redirect
 *   hubs (those are listed in `hidden`); `needs` = units this one requires directly or not.
 */
export function layoutUnits(nodes, units) {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const fileOrder = new Map(units.map((u, i) => [u.id, i]));
  const pagesOf = new Map(units.map((u) => [u.id, []]));
  for (const n of nodes) pagesOf.get(n.unit)?.push(n.id);

  const needs = new Map(units.map((u) => [u.id, new Set()]));
  for (const n of nodes) {
    for (const r of n.requires) {
      const ru = byId.get(r)?.unit;
      if (ru && ru !== n.unit) needs.get(n.unit)?.add(ru);
    }
  }
  const unitIds = readingOrder(
    units.map((u) => u.id),
    (u) => [...(needs.get(u) ?? [])],
    (u) => fileOrder.get(u) ?? Infinity,
    false,
  );

  const refs = new Map();
  const out = unitIds.map((id) => {
    const u = units[fileOrder.get(id)];
    const preferred = new Map((u.order ?? []).map((p, i) => [p, i]));
    const idRank = (p) => parseInt(p, 36);
    // With an `order` list, follow it wherever `requires` allows; pages it leaves out come after,
    // by id. Without one, read chains through, then by id.
    const rank = preferred.size
      ? (p) => (preferred.has(p) ? preferred.get(p) : preferred.size + idRank(p) / 36 ** 4)
      : idRank;
    const ordered = readingOrder(
      pagesOf.get(id),
      (p) => (byId.get(p)?.requires ?? []).filter((r) => byId.has(r)),
      rank,
      preferred.size === 0,
    );
    const pages = ordered.filter((p) => p !== u.overview && !byId.get(p).redirect);
    const hidden = ordered.filter((p) => p !== u.overview && byId.get(p).redirect);
    if (u.code) {
      if (u.overview && byId.has(u.overview)) refs.set(u.overview, `${u.code}.0`);
      pages.forEach((p, i) => refs.set(p, `${u.code}.${i + 1}`));
    }
    return { id, code: u.code, overview: u.overview, pages, hidden, needs: [...needs.get(id)] };
  });
  return { units: out, refs };
}
