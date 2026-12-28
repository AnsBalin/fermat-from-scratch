// Content collection for the course nodes. The zod schema mirrors /schema/node.schema.json,
// which stays the source of truth (tools/check-graph.mjs validates against it directly).
import { defineCollection } from 'astro:content';
import { glob, file, type Loader } from 'astro/loaders';
import { z } from 'astro/zod';

export const KINDS = ['definition', 'theorem', 'construction', 'technique', 'example', 'survey', 'milestone', 'hub'] as const;
export const AREAS = [
  'foundations', 'linear-algebra', 'group-theory', 'ring-theory', 'field-theory', 'galois-theory',
  'commutative-algebra', 'analysis', 'complex-analysis', 'topology', 'algebraic-number-theory',
  'class-field-theory', 'algebraic-geometry', 'elliptic-curves', 'modular-forms', 'modular-curves',
  'representation-theory', 'galois-representations', 'automorphic-forms', 'deformation-theory',
  'hecke-algebras', 'homological-algebra', 'group-cohomology', 'flt-proof',
] as const;
export const LEVELS = ['undergrad', 'grad', 'research'] as const;
export const DEPTHS = ['full', 'sketch'] as const;
export const STATUSES = ['stub', 'outlined', 'drafted', 'reviewed', 'polished'] as const;
export const DIFFICULTIES = ['undergraduate', 'graduate', 'advanced'] as const;

const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

const nodeId = z.string().regex(/^[0-9A-Z]{4}$/);
const uniqueIds = z.array(nodeId).refine((xs) => new Set(xs).size === xs.length, { message: 'ids must be unique' });

export const nodeSchema = z.strictObject({
  id: nodeId,
  title: z.string().min(1),
  summary: z.string().min(1).max(280),
  kind: z.enum(KINDS),
  area: z.enum(AREAS),
  level: z.enum(LEVELS),
  unit: slug,
  requires: uniqueIds,
  recommended: uniqueIds.default([]),
  depth: z.enum(DEPTHS),
  status: z.enum(STATUSES),
  est_minutes: z.number().int().min(5).max(90),
  sources: z.array(z.string()).default([]),
  lean: z.array(z.string()).default([]),
  tags: z.array(z.string()).default([]),
  // Growth metadata (see docs/playbook.md); never shown to readers.
  // written_by is shown only as an AI or Human badge.
  written_by: slug.optional(),
  needs: z
    .array(
      z.strictObject({
        key: slug,
        concept: z.string().min(1),
        for: z.string().optional(),
        where: z.string().optional(),
        target: nodeId.optional(),
        triaged: z.boolean().optional(),
      }),
    )
    .default([]),
  scope: z.enum(['course']).optional(),
  redirect: z.boolean().default(false),
});

/**
 * The glob loader, without the step that hands every .mdx file to Vite to compile and bundle. Page
 * bodies stay text here; src/lib/page-body.mjs renders each one when its page is written.
 */
function textOnly(inner: Loader): Loader {
  return {
    name: 'flt-pages',
    load: (context) => {
      const mdx = context.entryTypes.get('.mdx')!;
      return inner.load({ ...context, entryTypes: new Map([['.mdx', { extensions: mdx.extensions, getEntryInfo: mdx.getEntryInfo }]]) });
    },
  };
}

// Entry ids are the 4-character node ids (the filename prefix), so URLs survive slug changes.
const pagesIn = (base: string) =>
  textOnly(glob({ pattern: '*.mdx', base, generateId: ({ entry }) => entry.replace(/^.*\//, '').slice(0, 4) }));

const nodes = defineCollection({ loader: pagesIn('../content/nodes'), schema: nodeSchema });
// Rewritten versions of some pages, shown only under /compare/ (src/lib/rewrites.ts).
const rewrites = defineCollection({ loader: pagesIn('../content/rewrites'), schema: nodeSchema });

// Units group the pages into courses; schema mirrors /schema/units.schema.json.
export const unitSchema = z.strictObject({
  id: slug,
  code: z.string().regex(/^[A-Z]{2,4} [1-3][0-9]{2}$/),
  title: z.string().min(1),
  difficulty: z.enum(DIFFICULTIES),
  summary: z.string().min(1).max(200),
  optional: z.boolean().default(false),
  overview: nodeId.optional(),
  order: uniqueIds.optional(),
  formerly: z.array(slug).optional(),
});

const units = defineCollection({
  loader: file('../content/units.yaml'),
  schema: unitSchema,
});

export const collections = { nodes, rewrites, units };
