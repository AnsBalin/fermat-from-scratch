// Build-time graph helpers shared by the pages.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parse as parseYaml } from 'yaml';
import { getCollection, type CollectionEntry } from 'astro:content';
// Shared with the graph tools, so the checker's reference report and the site always agree.
import { layoutUnits } from '../../../tools/lib/order.mjs';
import { readingMinutes as minutesFor } from '../../../tools/lib/prose.mjs';
import { texToPlain } from './tex';

export type NodeEntry = CollectionEntry<'nodes'>;
export type NodeData = NodeEntry['data'];

export const ROOT_ID = '0000';

export function areaLabel(area: string): string {
  const special: Record<string, string> = { 'flt-proof': 'The proof' };
  if (special[area]) return special[area];
  const s = area.replace(/-/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export interface Graph {
  nodes: NodeEntry[];
  byId: Map<string, NodeEntry>;
  /** id -> ids of nodes that list it in `requires` */
  usedBy: Map<string, string[]>;
  /** id -> ids of nodes that list it in `recommended` */
  recommendedBy: Map<string, string[]>;
}

let cached: Promise<Graph> | undefined;

export function getGraph(): Promise<Graph> {
  cached ??= (async () => {
    const nodes = (await getCollection('nodes')).sort((a, b) => a.id.localeCompare(b.id));
    const byId = new Map(nodes.map((n) => [n.id, n]));
    const usedBy = new Map<string, string[]>(nodes.map((n) => [n.id, []]));
    const recommendedBy = new Map<string, string[]>(nodes.map((n) => [n.id, []]));
    for (const n of nodes) {
      for (const r of n.data.requires) usedBy.get(r)?.push(n.id);
      for (const r of n.data.recommended) recommendedBy.get(r)?.push(n.id);
    }
    return { nodes, byId, usedBy, recommendedBy };
  })();
  return cached;
}

/** All transitive prerequisites of `id` (following requires), excluding `id`. */
export function prerequisitesClosure(g: Graph, id: string): Set<string> {
  const seen = new Set<string>();
  const stack = [...(g.byId.get(id)?.data.requires ?? [])];
  while (stack.length) {
    const v = stack.pop()!;
    if (seen.has(v) || !g.byId.has(v)) continue;
    seen.add(v);
    stack.push(...g.byId.get(v)!.data.requires);
  }
  return seen;
}

export function nodeUrl(id: string): string {
  return withBase(`/nodes/${id}/`);
}

export function withBase(path: string): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
}

const minutesOf = new WeakMap<NodeEntry, number>();

/** Reading time from the page's word count (tools/lib/prose.mjs), not the hand-set `est_minutes`. */
export function readingMinutes(node: NodeEntry): number {
  if (!minutesOf.has(node)) minutesOf.set(node, minutesFor(node.body));
  return minutesOf.get(node)!;
}

export const READING_TIME_NOTE = 'Estimated reading time, without the exercises.';

export function minutesLabel(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

// ------------------------------------------------------------------ units

export const DIFFICULTY_LABEL: Record<string, string> = {
  undergraduate: 'Undergraduate',
  graduate: 'Graduate',
  advanced: 'Advanced',
};

export interface Unit {
  id: string;
  /** 1-based position in the reading order of units. */
  number: number;
  /** Course code, e.g. "EC 201": subject letters, then a number whose first digit is the difficulty. */
  code: string;
  title: string;
  summary: string;
  difficulty: string;
  /** The proof does not use this unit. */
  optional: boolean;
  overview?: NodeEntry;
  /** Pages in a reading order that respects prerequisites (the overview page excluded). */
  pages: NodeEntry[];
  minutes: number;
  /** Units this one builds on directly (links implied by longer chains left out). */
  after: string[];
  /** Units that build directly on this one. */
  before: string[];
}

export interface Units {
  list: Unit[];
  byId: Map<string, Unit>;
  /**
   * Page id -> reference, e.g. "EC 201.7": the unit's code and the page's place in the unit's
   * reading order. An overview page gets the bare unit code. References follow the reading order,
   * so they change when pages are added; links always use page ids.
   */
  refs: Map<string, string>;
}

let cachedUnits: Promise<Units> | undefined;

export function getUnits(): Promise<Units> {
  cachedUnits ??= (async () => {
    const g = await getGraph();
    const entries = await getCollection('units');
    // The collection does not keep the file's order, which is the tie-break for the reading order.
    const listed: { id: string }[] = parseYaml(readFileSync(resolve(process.cwd(), '../content/units.yaml'), 'utf8')) ?? [];
    const fileOrder = new Map(listed.map((u, i) => [u.id, i]));
    const unitData = entries.map((e) => e.data).sort((a, b) => (fileOrder.get(a.id) ?? Infinity) - (fileOrder.get(b.id) ?? Infinity));
    const layout = layoutUnits(
      g.nodes.map((n) => ({ id: n.id, unit: n.data.unit, requires: n.data.requires, redirect: n.data.redirect })),
      unitData,
    );
    const ids = layout.units.map((u) => u.id);
    // Keep only direct links between units: drop A -> C when A -> B -> ... -> C.
    const needs = new Map(layout.units.map((u) => [u.id, new Set(u.needs)]));
    const reach = (u: string): Set<string> => {
      const seen = new Set<string>();
      const stack = [...(needs.get(u) ?? [])];
      while (stack.length) {
        const v = stack.pop()!;
        if (seen.has(v)) continue;
        seen.add(v);
        stack.push(...(needs.get(v) ?? []));
      }
      return seen;
    };
    const direct = new Map(
      [...needs].map(([u, vs]) => [u, [...vs].filter((v) => ![...vs].some((w) => w !== v && reach(w).has(v)))]),
    );
    const list: Unit[] = layout.units.map((lu, i) => {
      const u = unitData.find((d) => d.id === lu.id)!;
      const overview = u.overview ? g.byId.get(u.overview) : undefined;
      const all = g.nodes.filter((n) => n.data.unit === lu.id);
      return {
        id: lu.id,
        number: i + 1,
        code: u.code,
        title: u.title,
        summary: u.summary,
        difficulty: u.difficulty,
        optional: u.optional,
        overview,
        pages: lu.pages.map((p) => g.byId.get(p)!),
        minutes: all.filter((n) => !n.data.redirect).reduce((s, n) => s + readingMinutes(n), 0),
        after: direct.get(lu.id)!.sort((a, b) => ids.indexOf(a) - ids.indexOf(b)),
        before: ids.filter((v) => direct.get(v)!.includes(lu.id)),
      };
    });
    const refs = layout.refs as Map<string, string>;
    return { list, byId: new Map(list.map((u) => [u.id, u])), refs };
  })();
  return cachedUnits;
}

export function unitUrl(id: string): string {
  return withBase(`/contents/${id}/`);
}

// ------------------------------------------------------------------ previous and next

/** A link to the previous or next stop in the book. */
export interface Step {
  url: string;
  title: string;
  /** The link leads into another unit, to its contents page. */
  unit?: boolean;
}

/**
 * The book in one line: each unit's contents page, its overview, then its pages, unit after unit.
 * Optional units are passed over; from inside one, the line carries on with the units around it.
 * `at` is a page id, or undefined for the contents page of `unit`.
 */
export async function readingSteps(unit: Unit, at?: string, urlOf: (id: string) => string = nodeUrl): Promise<{ prev?: Step; next?: Step }> {
  const { list } = await getUnits();
  const pagesOf = (u: Unit) => (u.overview ? [u.overview, ...u.pages] : u.pages);
  const pageStep = (n?: NodeEntry): Step | undefined => n && { url: urlOf(n.id), title: texToPlain(n.data.title) };
  const pages = pagesOf(unit);
  const i = at === undefined ? -1 : pages.findIndex((n) => n.id === at);
  // A page that only points elsewhere has no place in the line.
  if (at !== undefined && i < 0) return {};

  const required = (u: Unit) => !u.optional;
  const before = list.slice(0, unit.number - 1).filter(required).at(-1);
  const after = list.slice(unit.number).find(required);
  const contents: Step = { url: unitUrl(unit.id), title: unit.title };
  return {
    prev: i > 0 ? pageStep(pages[i - 1]) : i === 0 ? contents : before && pageStep(pagesOf(before).at(-1)),
    next: pageStep(pages[i + 1]) ?? (after && { url: unitUrl(after.id), title: after.title, unit: true }),
  };
}
