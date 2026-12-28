// Shared helpers for the graph tools: loading node files, validating them, and graph algorithms.
// Plain ESM, no build step. Depends only on gray-matter, ajv and yaml.

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, resolve, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import matter from 'gray-matter';
import Ajv2020 from 'ajv/dist/2020.js';
import { parse as parseYaml } from 'yaml';
import { loadBlocks, loadRemoved, BLOCK_RE, nextInBlock, currentBranch } from './ids.mjs';
import { needsByKey, similarityReport, NEED_MARKER_RE } from './needs.mjs';
import { layoutUnits } from './order.mjs';
import { checkoutContent } from './git.mjs';
import { buildIndex, extractPage, findResultCycle } from './results.mjs';
import { proseWords } from './prose.mjs';
import { loadReferences, parseSource, citesIn } from './references.mjs';
import { loadLeanNames } from './lean.mjs';

export { proseWords };

export const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const DEFAULT_NODES_DIR = join(REPO_ROOT, 'content', 'nodes');
export const SCHEMA_PATH = join(REPO_ROOT, 'schema', 'node.schema.json');
export const UNITS_PATH = join(REPO_ROOT, 'content', 'units.yaml');
export const UNITS_SCHEMA_PATH = join(REPO_ROOT, 'schema', 'units.schema.json');
export const BLOCKS_PATH = join(REPO_ROOT, 'content', 'id-blocks.yaml');
export const REMOVED_PATH = join(REPO_ROOT, 'content', 'removed-ids.yaml');
export const REFERENCES_PATH = join(REPO_ROOT, 'content', 'references.yaml');
export const LEAN_NAMES_PATH = join(REPO_ROOT, 'content', 'lean-names.yaml');
export const ROOT_ID = '0000';
export const MAX_COMFORTABLE_MINUTES = 60;
/** Prose words (maths, code and components left out): warn above the first, error above the second. */
export const WORDS_FLAG = 3000;
/** Units have no size limit; the checker warns above this many pages. */
export const UNIT_PAGES_WARN = 50;
const STATUS_RANK = { stub: 0, outlined: 1, drafted: 2, reviewed: 3, polished: 4 };

export const ID_RE = /^[0-9A-Z]{4}$/;
export const FILENAME_RE = /^([0-9A-Z]{4})-([a-z0-9]+(?:-[a-z0-9]+)*)\.mdx$/;
/** <Ref unit="rings" />: a link to a whole unit. */
const UNIT_REF_RE = /<Ref\s+[^>]*?unit\s*=\s*["']([^"']*)["']/g;
const REF_RE = /<Ref\s+[^>]*?id\s*=\s*["']([^"']*)["']/g;

export function loadSchema() {
  return JSON.parse(readFileSync(SCHEMA_PATH, 'utf8'));
}

/** Parse a CLI flag value: `--name value` or `--name=value`. */
export function flag(argv, name) {
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === `--${name}`) return argv[i + 1];
    if (a.startsWith(`--${name}=`)) return a.slice(name.length + 3);
  }
  return undefined;
}

/** Strip YAML-native values gray-matter may have produced (e.g. Date) down to JSON. */
function toJson(value) {
  return JSON.parse(JSON.stringify(value ?? {}));
}

/**
 * Load every *.mdx file in a directory.
 * Returns [{ file, path, data, body, parseError? }]
 */
export function loadNodeFiles(dir = DEFAULT_NODES_DIR) {
  if (!existsSync(dir)) return [];
  const files = readdirSync(dir).filter((f) => f.endsWith('.mdx')).sort();
  return files.map((file) => {
    const path = join(dir, file);
    const raw = readFileSync(path, 'utf8');
    try {
      // Fresh options object so gray-matter's internal cache never returns stale data.
      const parsed = matter(raw, {});
      return { file, path, data: toJson(parsed.data), body: parsed.content };
    } catch (err) {
      return { file, path, data: {}, body: '', parseError: String(err.message || err) };
    }
  });
}

/** Ids in filenames, front matter and results, and removed ids; used by next-id even when files are invalid. */
export function allKnownIds(dir = DEFAULT_NODES_DIR) {
  const ids = new Set(resolve(dir) === DEFAULT_NODES_DIR ? loadRemoved(REMOVED_PATH).ids : []);
  for (const n of loadNodeFiles(dir)) {
    const m = /^([0-9A-Z]{4})-/.exec(n.file);
    if (m) ids.add(m[1]);
    if (typeof n.data.id === 'string' && ID_RE.test(n.data.id)) ids.add(n.data.id);
    // Results (theorems, definitions, notation) share the id space with pages.
    for (const r of extractPage(n.data.id, n.body).results) if (r.id && ID_RE.test(r.id)) ids.add(r.id);
  }
  return ids;
}

export function nextId(ids) {
  let max = -1;
  for (const id of ids) max = Math.max(max, parseInt(id, 36));
  const next = max + 1;
  if (next >= 36 ** 4) throw new Error('Id space exhausted (ZZZZ reached).');
  return next.toString(36).toUpperCase().padStart(4, '0');
}

/**
 * Pick the id for a new page. With an id-blocks ledger, the id comes from `block`, or else from
 * the newest block claimed by the current git branch; without a ledger (test fixtures), it is
 * the highest id + 1. Returns { id } or { error }.
 */
export function allocateId({ dir = DEFAULT_NODES_DIR, blocksPath, block, branch } = {}) {
  if (blocksPath === undefined && resolve(dir) === DEFAULT_NODES_DIR) blocksPath = BLOCKS_PATH;
  const known = allKnownIds(dir);
  const { blocks, error } = loadBlocks(blocksPath);
  if (error) return { error: `cannot parse ${blocksPath}: ${error}` };
  if (!blocks) return { id: nextId(known) };
  const claimed = blocks.filter((b) => b && BLOCK_RE.test(b.block ?? ''));
  if (block) {
    block = block.toUpperCase();
    if (!claimed.some((b) => b.block === block)) return { error: `block ${block} is not claimed in ${basename(blocksPath)}` };
    const id = nextInBlock(block, known);
    return id ? { id, block } : { error: `block ${block} is full: claim another` };
  }
  branch ??= currentBranch(dirname(blocksPath));
  const mine = claimed.filter((b) => branch && b.by === branch).reverse();
  for (const b of mine) {
    const id = nextInBlock(b.block, known);
    if (id) return { id, block: b.block };
  }
  return {
    error: mine.length
      ? `every block claimed by ${branch} is full: claim another with \`npm run next-id -- --claim "<purpose>"\``
      : `no id block is claimed by this branch${branch ? ` (${branch})` : ''}: claim one with \`npm run next-id -- --claim "<purpose>"\`, or pass --block`,
  };
}

/**
 * Characters that break MDX outside maths and code: a bare `{` or `}` (MDX reads an expression)
 * and `<` not opening a component (MDX reads an HTML tag). Returns up to 3 short snippets.
 * A cheap stand-in for compiling the MDX, which only `npm run build` does.
 */
export function mdxProblems(body) {
  const blank = (s) => s.replace(/[^\n]/g, ' ');
  const text = String(body ?? '')
    .replace(/```[\s\S]*?```/g, blank)
    .replace(/\$\$[\s\S]*?\$\$/g, blank)
    // Inline maths may run over a line break, but not over a blank line.
    .replace(/\$(?:[^$\n]|\n(?![ \t]*\n))+\$/g, blank)
    .replace(/`[^`\n]*`/g, blank)
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, blank)
    .replace(/^import .*$/gm, blank)
    // Component tags, attribute values included (e.g. <Ref id="0001" />, <Figure caption={...} />).
    .replace(/<\/?[A-Z][A-Za-z0-9]*(?:\s+[A-Za-z-]+(?:=(?:"[^"]*"|'[^']*'|\{[^}]*\}))?)*\s*\/?>/g, blank)
    .replace(/<!--[\s\S]*?-->/g, blank);
  const out = [];
  // Backslash-escaped braces are fine; so is `<` before a space (as in "a < b").
  for (const m of text.matchAll(/(?<!\\)[{}]|<(?![A-Z/!\s])/g)) {
    const line = text.slice(0, m.index).split('\n').length;
    const raw = String(body).split('\n')[line - 1] ?? '';
    const where = `body line ${line}: "${raw.trim().slice(0, 60)}"`;
    if (!out.includes(where)) out.push(where);
    if (out.length >= 3) break;
  }
  return out;
}

/** Find a cycle in the requires graph. Returns an array of ids [a, b, ..., a] or null. */
export function findCycle(byId) {
  const WHITE = 0, GREY = 1, BLACK = 2;
  const color = new Map([...byId.keys()].map((k) => [k, WHITE]));
  const parent = new Map();
  for (const start of [...byId.keys()].sort()) {
    if (color.get(start) !== WHITE) continue;
    // Iterative DFS to survive long chains.
    const stack = [[start, 0]];
    color.set(start, GREY);
    while (stack.length) {
      const frame = stack[stack.length - 1];
      const [u, i] = frame;
      const reqs = (byId.get(u)?.requires ?? []).filter((v) => byId.has(v));
      if (i < reqs.length) {
        frame[1]++;
        const v = reqs[i];
        if (color.get(v) === WHITE) {
          color.set(v, GREY);
          parent.set(v, u);
          stack.push([v, 0]);
        } else if (color.get(v) === GREY) {
          const cycle = [v];
          let w = u;
          while (w !== v) {
            cycle.push(w);
            w = parent.get(w);
          }
          cycle.push(v);
          return cycle.reverse();
        }
      } else {
        color.set(u, BLACK);
        stack.pop();
      }
    }
  }
  return null;
}

/** Set of ids reachable from `from` by following requires edges (not including `from`). */
export function descendants(byId, from) {
  const seen = new Set();
  const stack = [...(byId.get(from)?.requires ?? [])];
  while (stack.length) {
    const v = stack.pop();
    if (seen.has(v) || !byId.has(v)) continue;
    seen.add(v);
    stack.push(...(byId.get(v).requires ?? []));
  }
  return seen;
}

/** Redundant edges: A requires B although B is already implied through another requirement of A. */
export function redundantEdges(byId) {
  const memo = new Map();
  const closure = (id) => {
    if (!memo.has(id)) memo.set(id, descendants(byId, id));
    return memo.get(id);
  };
  const out = [];
  for (const [a, node] of byId) {
    const reqs = (node.requires ?? []).filter((r) => byId.has(r));
    for (const b of reqs) {
      const via = reqs.find((c) => c !== b && closure(c).has(b));
      if (via) out.push({ from: a, to: b, via });
    }
  }
  return out;
}

/** Longest requires-chain starting at `root` (DAG only). Returns ids, root first. */
export function longestChainFrom(byId, root) {
  const memo = new Map();
  const best = (u) => {
    if (memo.has(u)) return memo.get(u);
    let chain = [u];
    for (const v of byId.get(u)?.requires ?? []) {
      if (!byId.has(v)) continue;
      const c = best(v);
      if (c.length + 1 > chain.length) chain = [u, ...c];
    }
    memo.set(u, chain);
    return chain;
  };
  return byId.has(root) ? best(root) : [];
}

/** Read content/units.yaml. Returns { units: [...], error? }. */
export function loadUnits(path = UNITS_PATH) {
  try {
    const units = parseYaml(readFileSync(path, 'utf8'));
    return { units: Array.isArray(units) ? units : [], raw: units };
  } catch (err) {
    return { units: [], error: String(err.message || err) };
  }
}

/**
 * The unit map: unit A comes before unit B when a page of B requires a page of A.
 * Returns Map(unitId -> Set of unit ids it requires).
 */
export function unitEdges(byId) {
  const edges = new Map();
  for (const n of byId.values()) {
    if (!n.unit) continue;
    if (!edges.has(n.unit)) edges.set(n.unit, new Set());
    for (const r of n.requires) {
      const u = byId.get(r)?.unit;
      if (u && u !== n.unit) edges.get(n.unit).add(u);
    }
  }
  return edges;
}

/**
 * Chains of prerequisites that leave a unit and come back into it. For each unit, returns at most
 * one witness: [start, ...path..., end] where start and end are in the unit and the middle is not.
 */
export function unitReentries(byId) {
  const out = [];
  const units = new Map();
  for (const [id, n] of byId) if (n.unit) (units.get(n.unit) ?? units.set(n.unit, []).get(n.unit)).push(id);
  for (const [unit, ids] of units) {
    const parent = new Map();
    const queue = [];
    for (const id of ids.sort()) {
      for (const r of byId.get(id).requires) {
        if (!byId.has(r) || byId.get(r).unit === unit || parent.has(r)) continue;
        parent.set(r, id);
        queue.push(r);
      }
    }
    let witness = null;
    while (queue.length && !witness) {
      const x = queue.shift();
      for (const r of byId.get(x).requires) {
        if (!byId.has(r) || parent.has(r)) continue;
        parent.set(r, x);
        if (byId.get(r).unit === unit) {
          witness = [r];
          let w = x;
          while (byId.get(w).unit !== unit) {
            witness.push(w);
            w = parent.get(w);
          }
          witness.push(w);
          witness.reverse();
          break;
        }
        queue.push(r);
      }
    }
    if (witness) out.push({ unit, path: witness });
  }
  return out;
}

/** Find a cycle in the unit map. Returns [a, b, ..., a] or null. */
export function findUnitCycle(edges) {
  const asNodes = new Map([...edges].map(([u, vs]) => [u, { requires: [...vs] }]));
  for (const vs of edges.values()) for (const v of vs) if (!asNodes.has(v)) asNodes.set(v, { requires: [] });
  return findCycle(asNodes);
}

function countBy(nodes, key) {
  const out = {};
  for (const n of nodes) {
    const k = n[key] ?? '(missing)';
    out[k] = (out[k] ?? 0) + 1;
  }
  return Object.fromEntries(Object.entries(out).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])));
}

/**
 * Run every check. Returns { ok, errors: [{code, file?, id?, message}], warnings: [...], summary }.
 */
export function checkGraph(dir = DEFAULT_NODES_DIR, { unitsPath, blocksPath, removedPath, refsPath, leanPath, base, repoRoot = REPO_ROOT } = {}) {
  // Units and id blocks are checked when their file is given, or for the real content directory.
  const isDefault = resolve(dir) === DEFAULT_NODES_DIR;
  if (unitsPath === undefined && isDefault && existsSync(UNITS_PATH)) unitsPath = UNITS_PATH;
  if (blocksPath === undefined && isDefault && existsSync(BLOCKS_PATH)) blocksPath = BLOCKS_PATH;
  if (removedPath === undefined && isDefault) removedPath = REMOVED_PATH;
  if (refsPath === undefined && isDefault && existsSync(REFERENCES_PATH)) refsPath = REFERENCES_PATH;
  if (leanPath === undefined && isDefault && existsSync(LEAN_NAMES_PATH)) leanPath = LEAN_NAMES_PATH;
  const errors = [];
  const warnings = [];
  const err = (code, message, extra = {}) => errors.push({ code, message, ...extra });
  const warn = (code, message, extra = {}) => warnings.push({ code, message, ...extra });

  const ajv = new Ajv2020({ allErrors: true, strict: false });
  const validate = ajv.compile(loadSchema());

  const files = loadNodeFiles(dir);
  if (files.length === 0) err('no-nodes', `No .mdx node files found in ${dir}`);

  const byId = new Map();
  for (const f of files) {
    if (f.parseError) {
      err('parse', `cannot parse front matter: ${f.parseError}`, { file: f.file });
      continue;
    }
    const d = f.data;
    if (!validate(d)) {
      for (const e of validate.errors) {
        const where = e.instancePath || '(front matter)';
        let msg = `${where} ${e.message}`;
        if (e.keyword === 'enum') msg += `: ${e.params.allowedValues.join(', ')}`;
        if (e.keyword === 'additionalProperties') msg += `: "${e.params.additionalProperty}"`;
        if (e.instancePath === '/id' && typeof d.id !== 'string') msg += ' (quote the id in YAML, e.g. id: "0000")';
        err('schema', msg, { file: f.file, id: typeof d.id === 'string' ? d.id : undefined });
      }
    }
    const m = FILENAME_RE.exec(f.file);
    if (!m) {
      err('filename', `filename must be <ID>-<lowercase-kebab-slug>.mdx`, { file: f.file });
    } else if (typeof d.id === 'string' && m[1] !== d.id) {
      err('id-mismatch', `filename id "${m[1]}" differs from front matter id "${d.id}"`, { file: f.file, id: d.id });
    }
    if (typeof d.id !== 'string') continue;
    if (byId.has(d.id)) {
      err('duplicate-id', `id ${d.id} is used by both ${byId.get(d.id).file} and ${f.file}`, { file: f.file, id: d.id });
      continue;
    }
    byId.set(d.id, {
      ...d,
      requires: Array.isArray(d.requires) ? d.requires : [],
      recommended: Array.isArray(d.recommended) ? d.recommended : [],
      file: f.file,
      body: f.body,
    });
  }

  // References: requires, recommended, and <Ref id="..."/> in bodies.
  for (const [id, n] of byId) {
    for (const field of ['requires', 'recommended']) {
      for (const r of n[field]) {
        if (r === id) err('self-edge', `${field} lists the node itself`, { file: n.file, id });
        else if (!byId.has(r)) err('dangling', `${field} points to unknown id ${r}`, { file: n.file, id });
      }
    }
    for (const r of n.requires) {
      if (n.recommended.includes(r)) warn('both-edges', `${r} is listed in both requires and recommended`, { file: n.file, id });
    }
    if (n.est_minutes > MAX_COMFORTABLE_MINUTES) {
      warn('long-node', `est_minutes ${n.est_minutes} > ${MAX_COMFORTABLE_MINUTES}: consider splitting`, { file: n.file, id });
    }
    if (n.kind === 'hub' && n.requires.length === 0) {
      warn('empty-hub', `hub node has no requires`, { file: n.file, id });
    }
    const mdx = mdxProblems(n.body);
    if (mdx.length) {
      err('mdx-syntax', `MDX would read a bare {, } or < as code (put it in $...$ or backticks): ${mdx.join('; ')}`, { file: n.file, id });
    }
    if (n.redirect && n.kind !== 'hub') err('redirect-not-hub', `only a hub can be a redirect (redirect: true needs kind: hub)`, { file: n.file, id });

    // Length of the prose. A page is a textbook chapter, so length is never an error: pages over
    // the limit are flagged so the owner can decide whether to split them. Do not trim to fit.
    const words = proseWords(n.body);
    n.words = words;
    if (words > WORDS_FLAG) {
      warn('long-page', `${words} words of prose > ${WORDS_FLAG}: flagged for the owner to decide on a split (do not trim to fit)`, { file: n.file, id });
    }

    // Needs: open gaps. A page may be drafted with open needs, but not reviewed.
    const needs = Array.isArray(n.needs) ? n.needs : [];
    const keys = new Set(needs.map((x) => x?.key));
    for (const need of needs) {
      if (need?.target !== undefined && !byId.has(need.target)) {
        err('dangling', `needs "${need.key}" targets unknown id ${need.target}`, { file: n.file, id });
      }
    }
    if (needs.length && (STATUS_RANK[n.status] ?? 0) >= STATUS_RANK.reviewed) {
      err('open-needs-reviewed', `a ${n.status} page still has open needs (${[...keys].join(', ')}): resolve them into requires first`, { file: n.file, id });
    }
    if (n.written_by === undefined && (STATUS_RANK[n.status] ?? 0) >= STATUS_RANK.drafted) {
      err('written-by-missing', `a ${n.status} page must name the model that wrote it: add e.g. \`written_by: claude-opus-5-6\``, { file: n.file, id });
    }
    for (const m of n.body.matchAll(NEED_MARKER_RE)) {
      if (!keys.has(m[1])) warn('needs-marker', `body marks NEEDS: ${m[1]} but front matter has no need with that key`, { file: n.file, id });
    }
  }

  // Results: theorems, definitions, notation and exercises inside bodies, with ids from the page id space.
  const index = buildIndex([...byId.values()].map((n) => ({ id: n.id, body: n.body })));
  {
    const owner = new Map(); // result id -> page id
    for (const [pageId, ex] of index.pages) {
      const n = byId.get(pageId);
      const at = (line) => ({ file: n.file, id: pageId, line });
      const drafted = (STATUS_RANK[n.status] ?? 0) >= STATUS_RANK.drafted;
      for (const r of ex.results) {
        const what = `${r.kind}${r.name ? ` "${r.name}"` : ''} (body line ${r.line})`;
        if (r.id === undefined) {
          if (drafted) err('result-id-missing', `${what} has no id: run \`npm run tag-results -- --page ${pageId}\``, at(r.line));
          continue;
        }
        if (!ID_RE.test(r.id)) {
          err('result-id-format', `${what}: id "${r.id}" must be 4 characters from 0-9A-Z`, at(r.line));
          continue;
        }
        if (byId.has(r.id)) err('duplicate-id', `${what}: id ${r.id} is also the id of page ${byId.get(r.id).file}`, at(r.line));
        else if (owner.has(r.id)) err('duplicate-id', `${what}: id ${r.id} is also used by a result on page ${owner.get(r.id)}`, at(r.line));
        else owner.set(r.id, pageId);
        if (r.tag === 'Definition' && !r.name) warn('result-name-missing', `${what} has no name: give it name="..."`, at(r.line));
      }
      // Exercises: a solution on every exercise of a drafted page, a difficulty, known `about` ids.
      for (const r of ex.results) {
        if (r.tag !== 'Exercise') continue;
        const what = `${r.kind}${r.id ? ` ${r.id}` : ''} (body line ${r.line})`;
        if (!r.check && !r.hasSolution && drafted) err('exercise-solution-missing', `${what} has no <Solution>`, at(r.line));
        if (!r.check && !['1', '2', '3'].includes(r.difficulty)) warn('exercise-difficulty', `${what} needs difficulty="1", "2" or "3"`, at(r.line));
        for (const x of r.about) {
          if (!index.byId.has(x) || index.byId.get(x).tag === 'Exercise') err('exercise-about-unknown', `${what}: about="${x}" names no theorem or definition`, at(r.line));
        }
      }
      {
        const spans = ex.results.filter((r) => r.tag === 'Exercise').map((r) => [r.start, r.start + n.body.slice(r.start).indexOf('</Exercise>')]);
        for (const m of n.body.matchAll(/<Hint[\s>]/g)) {
          if (!spans.some(([s, e]) => m.index > s && m.index < e)) err('hint-outside-exercise', `<Hint> at body line ${n.body.slice(0, m.index).split('\n').length} is not inside an <Exercise>`, at(n.body.slice(0, m.index).split('\n').length));
        }
      }
      for (const p of ex.proofs) {
        if (p.of !== undefined && !index.byId.has(p.of)) err('proof-of-unknown', `<Proof of="${p.of}"> (body line ${p.line}) names no known result`, at(p.line));
        else if (!p.attached) {
          // An error once the page is drafted: every proof belongs to a statement.
          (drafted ? err : warn)('proof-unattached', `<Proof> at body line ${p.line} is not attached to a result: put it right after its statement (no ## heading between), or add of="<result id>"`, at(p.line));
        }
      }
    }
    const known = (x) => byId.has(x) || index.byId.has(x);
    for (const [id, n] of byId) {
      for (const m of n.body.matchAll(REF_RE)) {
        if (!known(m[1])) err('dangling-ref', `<Ref id="${m[1]}"> points to no page or result`, { file: n.file, id });
      }
    }
    // Uses: refs inside a statement or proof, plus explicit `uses`. A result used from another page
    // should come from a page this one requires (directly or through a chain).
    const closures = new Map();
    const closure = (id) => closures.get(id) ?? closures.set(id, descendants(byId, id)).get(id);
    for (const r of index.all) {
      const n = byId.get(r.page);
      for (const u of r.uses.concat(r.proofs.flatMap((p) => p.uses))) {
        if (!known(u)) err('dangling', `${r.kind} ${r.id ?? ''} lists unknown id ${u} in uses`, { file: n.file, id: r.page, line: r.line });
      }
      const missing = new Set();
      for (const u of r.allUses) {
        const target = index.byId.get(u);
        if (!target || target.page === r.page) continue;
        // An exercise may point ahead ("we use this in ..."): a link to a page that builds on this
        // one is a pointer, not a use.
        if (r.tag === 'Exercise' && closure(target.page).has(r.page)) continue;
        if (!closure(r.page).has(target.page)) missing.add(`${u} (on ${target.page})`);
      }
      if (missing.size) {
        warn('missing-require', `${r.kind}${r.id ? ` ${r.id}` : ''} uses ${[...missing].join(', ')}, but this page does not require that page, even through a chain`, { file: n.file, id: r.page, line: r.line });
      }
    }
    const rcycle = findResultCycle(index.byId);
    if (rcycle) err('result-cycle', `results use each other in a loop: ${rcycle.map((x) => `${x} (${index.byId.get(x)?.page})`).join(' -> ')}`, { cycle: rcycle });
  }

  // Bibliography: every `sources` entry and every <Cite> names a work in content/references.yaml.
  let refs;
  if (refsPath) {
    refs = loadReferences(refsPath);
    for (const p of refs.problems) err(p.code, p.message, { file: 'content/references.yaml' });
    for (const [id, n] of byId) {
      for (const s of Array.isArray(n.sources) ? n.sources : []) {
        const { key } = parseSource(s);
        if (!refs.byKey.has(key)) err('source-unknown', `sources entry "${s}" must start with a key from content/references.yaml (add the work there first)`, { file: n.file, id });
      }
      for (const r of extractPage(id, n.body).results) {
        for (const { key } of r.sources ?? []) {
          if (!refs.byKey.has(key)) err('source-unknown', `source of ${r.kind}${r.id ? ` ${r.id}` : ''} must name a key from content/references.yaml, not "${key}" (add the work there first)`, { file: n.file, id, line: r.line });
        }
      }
      for (const c of citesIn(n.body)) {
        if (!c.key) err('cite-unknown', `<Cite> at body line ${c.line} has no key`, { file: n.file, id, line: c.line });
        else if (!refs.byKey.has(c.key)) err('cite-unknown', `<Cite key="${c.key}"> at body line ${c.line} names no work in content/references.yaml`, { file: n.file, id, line: c.line });
      }
    }
  }

  // Lean names: each one is found in the pinned sources (content/lean-names.yaml), so the site can link it.
  if (leanPath) {
    const lean = loadLeanNames(leanPath);
    for (const p of lean.problems) err(p.code, p.message, { file: 'content/lean-names.yaml' });
    for (const [id, n] of byId) {
      const names = [...(Array.isArray(n.lean) ? n.lean : []), ...extractPage(id, n.body).results.flatMap((r) => r.lean ?? [])];
      for (const name of new Set(names)) {
        if (!lean.names.has(name)) warn('lean-unknown', `Lean name "${name}" is not in content/lean-names.yaml, so it has no link: run \`npm run lean\`, and correct the name if it is not found`, { file: n.file, id });
      }
    }
  }

  // Cycles (requires only).
  const cycle = findCycle(byId);
  if (cycle) {
    const pretty = cycle.map((c) => `${c} (${byId.get(c)?.title ?? '?'})`).join(' -> ');
    err('cycle', `requires-cycle: ${pretty}`, { cycle });
  }

  // Reachability: every node must be reached from 0000 by following requires edges.
  // Pages of a unit marked `optional: true` are exempt, and so are pages marked `scope: course`.
  const unitList = unitsPath ? (loadUnits(unitsPath).units ?? []) : [];
  const optionalUnits = new Set(unitList.filter((u) => u?.optional === true).map((u) => u.id));
  if (unitsPath) {
    const unitIds = new Set(unitList.map((u) => u?.id));
    for (const [id, n] of byId) {
      for (const m of n.body.matchAll(UNIT_REF_RE)) {
        if (!unitIds.has(m[1])) err('dangling-ref', `<Ref unit="${m[1]}"> names no unit`, { file: n.file, id });
      }
    }
  }
  let reached = new Set();
  if (files.length > 0 && !byId.has(ROOT_ID)) {
    err('no-root', `root node ${ROOT_ID} (Fermat's Last Theorem) is missing`);
  } else if (byId.has(ROOT_ID)) {
    reached = descendants(byId, ROOT_ID);
    reached.add(ROOT_ID);
    for (const [id, n] of byId) {
      if (reached.has(id) && optionalUnits.has(n.unit)) {
        err('optional-required', `belongs to the optional unit "${n.unit}" but a chain of nodes requiring it reaches ${ROOT_ID}: drop \`optional\` from the unit, or the edge into it`, { file: n.file, id });
      } else if (!reached.has(id) && !n.redirect && n.scope !== 'course' && !optionalUnits.has(n.unit)) {
        err('orphan', `does not lead to ${ROOT_ID}: no chain of nodes requiring it reaches the root`, { file: n.file, id });
      }
    }
  }

  // Redundancy and longest chain only make sense on an acyclic graph.
  let chain = [];
  if (!cycle) {
    for (const r of redundantEdges(byId)) {
      // A hub lists its children for the roadmap, even when they form a chain.
      if (byId.get(r.from).kind === 'hub') continue;
      warn('redundant-edge', `requires ${r.to} is implied via ${r.via}`, { file: byId.get(r.from).file, id: r.from });
    }
    chain = longestChainFrom(byId, ROOT_ID).reverse();
  }


  // Units: every page in exactly one known unit; no chain leaves a unit and re-enters it;
  // the unit map has no loops.
  let units = [];
  if (unitsPath) {
    const loaded = loadUnits(unitsPath);
    if (loaded.error) err('units-parse', `cannot parse ${basename(unitsPath)}: ${loaded.error}`);
    const validateUnits = ajv.compile(JSON.parse(readFileSync(UNITS_SCHEMA_PATH, 'utf8')));
    if (!loaded.error && !validateUnits(loaded.raw)) {
      for (const e of validateUnits.errors) {
        let msg = `${basename(unitsPath)}${e.instancePath} ${e.message}`;
        if (e.keyword === 'enum') msg += `: ${e.params.allowedValues.join(', ')}`;
        if (e.keyword === 'additionalProperties') msg += `: "${e.params.additionalProperty}"`;
        err('units-schema', msg);
      }
    }
    const unitById = new Map();
    for (const u of loaded.units) {
      if (!u || typeof u.id !== 'string') continue;
      if (unitById.has(u.id)) err('duplicate-unit', `unit id "${u.id}" is listed twice in ${basename(unitsPath)}`);
      unitById.set(u.id, u);
    }
    units = [...unitById.values()];
    const LEVEL_DIGIT = { undergraduate: '1', graduate: '2', advanced: '3' };
    const byCode = new Map();
    for (const u of units) {
      if (typeof u.code !== 'string') continue;
      if (byCode.has(u.code)) err('duplicate-unit-code', `units "${byCode.get(u.code)}" and "${u.id}" share the code ${u.code}`);
      byCode.set(u.code, u.id);
      const digit = u.code.split(' ')[1]?.[0];
      if (LEVEL_DIGIT[u.difficulty] && digit !== LEVEL_DIGIT[u.difficulty]) {
        err('unit-code-level', `unit "${u.id}": code ${u.code} should start with ${LEVEL_DIGIT[u.difficulty]} for difficulty ${u.difficulty}`);
      }
    }
    for (const [id, n] of byId) {
      if (!n.unit) err('no-unit', `page has no unit: add \`unit: <id>\` (units are listed in ${basename(unitsPath)})`, { file: n.file, id });
      else if (!unitById.has(n.unit)) err('unknown-unit', `unit "${n.unit}" is not listed in ${basename(unitsPath)}`, { file: n.file, id });
    }
    for (const u of units) {
      const pages = [...byId.values()].filter((n) => n.unit === u.id);
      if (pages.length === 0) warn('empty-unit', `unit "${u.id}" has no pages`);
      if (u.overview !== undefined) {
        if (!byId.has(u.overview)) err('unit-overview', `unit "${u.id}": overview page ${u.overview} does not exist`);
        else if (byId.get(u.overview).unit !== u.id) err('unit-overview', `unit "${u.id}": overview page ${u.overview} belongs to unit "${byId.get(u.overview).unit}"`);
      }
    }
    // `redirect` marks an overview that only lists its unit's pages. Anywhere else it would leave a page
    // that no reading order reaches: a page that is split or merged away is removed instead.
    const overviewIds = new Set(units.map((u) => u.overview));
    for (const [id, n] of byId) {
      if (n.redirect && n.kind === 'hub' && !overviewIds.has(id)) err('redirect-not-overview', 'only the overview of a unit can have `redirect: true`: delete the page and list it in content/removed-ids.yaml', { file: n.file, id });
    }
    if (!cycle) {
      const reentries = unitReentries(byId);
      for (const r of reentries) {
        const pretty = r.path.map((id) => `${id} (${byId.get(id).unit})`).join(' -> ');
        err('unit-reentry', `a prerequisite chain leaves unit "${r.unit}" and comes back: ${pretty}. Move pages between units so each unit can be read in one go.`, { unit: r.unit, path: r.path });
      }
      // A re-entry already makes a loop in the unit map; report loops only when there is none.
      const ucycle = reentries.length ? null : findUnitCycle(unitEdges(byId));
      if (ucycle) err('unit-cycle', `the unit map has a loop: ${ucycle.join(' -> ')}`, { cycle: ucycle });
    }
  }

  // Anchoring: a page must be used by a real page, not only through unit overview pages.
  // Pages kept for course completeness say so with `scope: course`.
  const overviews = new Set(units.map((u) => u.overview).filter(Boolean));
  if (byId.has(ROOT_ID) && overviews.size && !cycle) {
    const anchored = new Set([ROOT_ID]);
    const stack = [ROOT_ID];
    while (stack.length) {
      const v = stack.pop();
      for (const r of byId.get(v).requires) {
        if (!byId.has(r) || anchored.has(r)) continue;
        anchored.add(r);
        if (!overviews.has(r)) stack.push(r);
      }
    }
    for (const [id, n] of byId) {
      if (anchored.has(id) || !reached.has(id) || n.scope === 'course' || n.redirect) continue;
      warn('unanchored', `reached only through unit overview pages: make a page that uses it require it, or mark it \`scope: course\``, { file: n.file, id });
    }
  }

  // Unit reading order (`order`) and size.
  if (unitsPath) {
    const ancestorsInUnit = (id, unit) => [...descendants(byId, id)].filter((x) => byId.get(x)?.unit === unit);
    for (const u of units) {
      const pages = [...byId.values()].filter((n) => n.unit === u.id);
      const visible = pages.filter((n) => !n.redirect && n.id !== u.overview);
      if (visible.length > UNIT_PAGES_WARN) warn('large-unit', `unit "${u.id}" has ${visible.length} pages (> ${UNIT_PAGES_WARN}): consider splitting it`);
      if (!Array.isArray(u.order)) continue;
      const pos = new Map(u.order.map((p, i) => [p, i]));
      for (const p of u.order) {
        if (!byId.has(p)) err('order-unknown', `unit "${u.id}": order lists unknown page ${p}`);
        else if (byId.get(p).unit !== u.id) err('order-unknown', `unit "${u.id}": order lists ${p}, which belongs to unit "${byId.get(p).unit}"`);
      }
      if (!cycle) {
        for (const p of u.order) {
          if (!byId.has(p)) continue;
          for (const q of ancestorsInUnit(p, u.id)) {
            if (pos.has(q) && pos.get(q) > pos.get(p)) {
              err('order-conflict', `unit "${u.id}": order puts ${p} before ${q}, but ${p} requires ${q}`);
            }
          }
        }
      }
      for (const n of visible) {
        if (!pos.has(n.id)) warn('order-missing', `unit "${u.id}": order does not list ${n.id} (${n.title}); it will come after the listed pages`, { file: n.file, id: n.id });
      }
    }
  }

  // Id blocks: every id must lie in a claimed block.
  if (blocksPath) {
    const { blocks, error } = loadBlocks(blocksPath);
    if (error) err('blocks-parse', `cannot parse ${basename(blocksPath)}: ${error}`);
    else if (blocks) {
      const seen = new Map();
      blocks.forEach((b, i) => {
        if (!b || typeof b.block !== 'string' || !BLOCK_RE.test(b.block)) {
          err('blocks-schema', `${basename(blocksPath)} entry ${i + 1}: block must be 3 characters from 0-9A-Z`);
          return;
        }
        if (seen.has(b.block)) err('duplicate-block', `block ${b.block} is claimed twice (${seen.get(b.block)} and ${b.by})`);
        seen.set(b.block, b.by);
      });
      for (const [id, n] of byId) {
        if (!seen.has(id.slice(0, 3))) err('id-unclaimed', `id ${id} is outside every claimed block: claim one with \`npm run next-id -- --claim "<purpose>"\``, { file: n.file, id });
      }
      for (const [rid, r] of index.byId) {
        if (ID_RE.test(rid) && !seen.has(rid.slice(0, 3))) err('id-unclaimed', `result id ${rid} is outside every claimed block: take ids with \`npm run tag-results\``, { file: byId.get(r.page)?.file, id: r.page, line: r.line });
      }
    }
  }

  // Removed pages: their ids, and those of the results that went with them, are never given again.
  const removed = loadRemoved(removedPath);
  if (removed.error) err('removed-parse', `cannot parse ${basename(removedPath)}: ${removed.error}`);
  for (const id of removed.ids) {
    if (!ID_RE.test(id ?? '')) err('removed-schema', `${basename(removedPath)}: "${id}" is not an id`);
    else if (byId.has(id) || index.byId.has(id)) err('removed-reused', `id ${id} is listed in ${basename(removedPath)} and must not be used again`, { id });
  }
  for (const e of removed.entries) {
    for (const now of e?.now ?? []) {
      if (!byId.has(now) && !removed.ids.has(now)) err('removed-schema', `${basename(removedPath)}: ${e.id} points to unknown page ${now}`);
    }
  }

  // Comparison with another revision (CI passes the PR's base): an id disappears only if it is
  // listed as removed, renamed units keep a redirect, and the reference changes are reported.
  let refChanges = [];
  if (base) {
    let snap;
    try {
      snap = checkoutContent(base, repoRoot);
    } catch (e) {
      err('base', String(e.message || e));
    }
    if (snap) {
      try {
        const baseFiles = loadNodeFiles(snap.nodesDir);
        for (const f of baseFiles) {
          const m = /^([0-9A-Z]{4})-/.exec(f.file);
          if (m && !byId.has(m[1]) && !removed.ids.has(m[1])) err('id-removed', `id ${m[1]} (${f.data.title ?? f.file}) exists on ${base} but not here: if the page was removed on purpose, list it in content/removed-ids.yaml`, { id: m[1] });
          for (const r of extractPage(f.data.id, f.body).results) {
            if (r.id && r.tag === 'Exercise' && !index.byId.has(r.id) && !byId.has(r.id)) {
              // An exercise may be dropped; its id stays retired (never given again), and any link to it
              // shows up as a dangling-ref.
              warn('exercise-removed', `exercise id ${r.id} (on ${f.data.id}) exists on ${base} but not here: fine if the exercise was dropped on purpose; never reuse the id`, { id: r.id });
              continue;
            }
            if (r.id && !index.byId.has(r.id) && !byId.has(r.id) && !removed.ids.has(r.id)) err('id-removed', `result id ${r.id} (${r.kind}${r.name ? ` "${r.name}"` : ''} on ${f.data.id}) exists on ${base} but not here: result ids are permanent; move the block rather than delete it`, { id: r.id });
          }
        }
        if (refs && existsSync(join(snap.dir, 'content', 'references.yaml'))) {
          for (const k of loadReferences(join(snap.dir, 'content', 'references.yaml')).byKey.keys()) {
            if (!refs.byKey.has(k)) err('reference-removed', `reference key "${k}" exists on ${base} but not here: keys are permanent; keep the entry (fix its details instead)`);
          }
        }
        const baseUnits = loadUnits(snap.unitsPath).units.filter((u) => u && typeof u.id === 'string');
        const formerly = new Set(units.flatMap((u) => (Array.isArray(u.formerly) ? u.formerly : [])));
        const now = new Set(units.map((u) => u.id));
        if (unitsPath) {
          for (const u of baseUnits) {
            if (!now.has(u.id) && !formerly.has(u.id)) err('unit-removed', `unit "${u.id}" exists on ${base} but not here: list it under \`formerly\` of the unit that replaced it, so old links redirect`);
          }
          const toLayout = (nodes) => nodes.map((n) => ({ id: n.id, unit: n.unit, requires: n.requires ?? [], redirect: n.redirect }));
          const before = layoutUnits(toLayout(baseFiles.map((f) => f.data).filter((d) => typeof d.id === 'string')), baseUnits).refs;
          const after = layoutUnits(toLayout([...byId.values()]), units).refs;
          for (const [id, ref] of after) {
            if (before.get(id) !== ref) refChanges.push({ id, title: byId.get(id).title, from: before.get(id) ?? null, to: ref });
          }
          for (const [id, ref] of before) if (!after.has(id) && byId.has(id)) refChanges.push({ id, title: byId.get(id).title, from: ref, to: null });
        }
      } finally {
        snap.cleanup();
      }
    }
  }

  // Literal reference codes in bodies (they renumber; link with <Ref> instead).
  if (unitsPath) {
    const codes = units.map((u) => u.code).filter((c) => typeof c === 'string');
    if (codes.length) {
      const esc = (c) => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(`(?<![A-Za-z])(?:${codes.map(esc).join('|')})(?:\\.\\d+)?(?![0-9])`, 'g');
      for (const [id, n] of byId) {
        const found = [...new Set([...n.body.matchAll(re)].map((m) => m[0]))];
        if (found.length) err('ref-code-literal', `body mentions ${found.join(', ')}: references renumber, so link with <Ref id="..." /> instead`, { file: n.file, id });
      }
    }
  }

  const nodes = [...byId.values()];
  const needs = needsByKey(nodes);
  const similar = similarityReport(needs, nodes);
  const totalMinutes = nodes.reduce((s, n) => s + (Number.isInteger(n.est_minutes) ? n.est_minutes : 0), 0);
  const summary = {
    nodes: nodes.length,
    files: files.length,
    edges: nodes.reduce((s, n) => s + n.requires.length, 0),
    byStatus: countBy(nodes, 'status'),
    byArea: countBy(nodes, 'area'),
    byLevel: countBy(nodes, 'level'),
    byKind: countBy(nodes, 'kind'),
    byUnit: unitsPath ? countBy(nodes, 'unit') : {},
    units: units.length,
    totalMinutes,
    totalHours: Math.round((totalMinutes / 60) * 10) / 10,
    longestChain: chain.map((id) => ({ id, title: byId.get(id).title })),
    openNeeds: [...needs.values()].reduce((s, k) => s + k.entries.length, 0),
    needKeys: needs.size,
    needClusters: similar.clusters.length,
    results: index.all.length,
    resultsWithId: index.byId.size,
    proofs: [...index.pages.values()].reduce((s, ex) => s + ex.proofs.length, 0),
    proofsUnattached: [...index.pages.values()].reduce((s, ex) => s + ex.proofs.filter((p) => !p.attached).length, 0),
  };

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    summary,
    needs: [...needs.values()],
    similarNeeds: similar,
    refChanges,
  };
}
