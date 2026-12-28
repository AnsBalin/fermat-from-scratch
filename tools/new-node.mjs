#!/usr/bin/env node
// Create a stub node with valid front matter and every body section heading from CONTRACT.md.
//
//   node tools/new-node.mjs "The Frey curve" --area elliptic-curves --kind construction --level grad \
//        --unit elliptic-curves --requires 00A7,00B2 [--recommended X,Y] [--summary "..."] [--minutes 30] [--depth full]
//        [--id 01AB] [--block 01A] [--dir path/to/nodes] [--blocks path/to/id-blocks.yaml] [--dry-run]
//
// The id comes from the id block this branch claimed (see content/id-blocks.yaml), or --block.
// Remember: a new node is an orphan until some node on the way to 0000 lists it in `requires`.
// --unit is required for the real content directory: it names a unit from content/units.yaml.

import { existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve, relative } from 'node:path';
import Ajv2020 from 'ajv/dist/2020.js';
import { allKnownIds, allocateId, flag, loadSchema, loadNodeFiles, loadUnits, DEFAULT_NODES_DIR, ID_RE } from './lib/graph.mjs';

const argv = process.argv.slice(2);
const usage = `usage: node tools/new-node.mjs "Title" --area <area> --kind <kind> --level <level> --unit <unit> [--requires A,B] [--recommended C] [--summary "..."] [--minutes 30] [--depth full|sketch] [--id XXXX | --block XXX] [--dry-run]`;

const flagsWithValues = new Set(['area', 'kind', 'level', 'unit', 'requires', 'recommended', 'summary', 'minutes', 'depth', 'id', 'dir', 'block', 'blocks']);
const positional = [];
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a.startsWith('--')) {
    const name = a.slice(2).split('=')[0];
    if (flagsWithValues.has(name) && !a.includes('=')) i++;
    continue;
  }
  positional.push(a);
}
const title = positional[0];
if (!title || argv.includes('--help')) {
  console.error(usage);
  process.exit(title ? 0 : 2);
}

const schema = loadSchema();
const dir = flag(argv, 'dir') ? resolve(flag(argv, 'dir')) : DEFAULT_NODES_DIR;
const list = (v) => (v ? v.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean) : []);
const known = allKnownIds(dir);

let id = flag(argv, 'id');
if (!id) {
  const got = allocateId({ dir, blocksPath: flag(argv, 'blocks') ? resolve(flag(argv, 'blocks')) : undefined, block: flag(argv, 'block') });
  if (got.error) {
    console.error(`error: ${got.error}`);
    process.exit(1);
  }
  id = got.id;
}
const kind = flag(argv, 'kind');
const data = {
  id,
  title,
  summary: flag(argv, 'summary') ?? `TODO: one sentence saying what the reader gets from ${title}.`,
  kind,
  area: flag(argv, 'area'),
  level: flag(argv, 'level'),
  ...(flag(argv, 'unit') ? { unit: flag(argv, 'unit') } : {}),
  requires: list(flag(argv, 'requires')),
  recommended: list(flag(argv, 'recommended')),
  depth: flag(argv, 'depth') ?? 'full',
  status: 'stub',
  est_minutes: Number(flag(argv, 'minutes') ?? 30),
  sources: [],
  lean: [],
  tags: [],
};

const problems = [];
const ajv = new Ajv2020({ allErrors: true, strict: false });
const validate = ajv.compile(schema);
if (!validate(data)) {
  for (const e of validate.errors) {
    const allowed = e.keyword === 'enum' ? ` (one of: ${e.params.allowedValues.join(', ')})` : '';
    problems.push(`${e.instancePath || 'front matter'} ${e.message}${allowed}`);
  }
}
if (ID_RE.test(id) && known.has(id)) problems.push(`id ${id} already exists`);
for (const r of [...data.requires, ...data.recommended]) {
  if (!known.has(r)) problems.push(`unknown prerequisite id ${r}`);
}
if (dir === DEFAULT_NODES_DIR) {
  const units = loadUnits().units.map((u) => u.id);
  const pages = new Map(loadNodeFiles(dir).map((f) => [f.data.id, f.data]));
  const nearby = [...new Set(data.requires.map((r) => pages.get(r)?.unit).filter(Boolean))];
  const hint = nearby.length ? ` (its prerequisites are in: ${nearby.join(', ')})` : '';
  if (!data.unit) problems.push(`--unit is required: one of the units in content/units.yaml${hint}`);
  else if (!units.includes(data.unit)) problems.push(`unknown unit "${data.unit}": add it to content/units.yaml first${hint}`);
}
if (problems.length) {
  console.error(problems.map((p) => `error: ${p}`).join('\n'));
  console.error(usage);
  process.exit(1);
}

const slug = title
  .normalize('NFKD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/['’]/g, '')
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-+|-+$/g, '')
  .slice(0, 60)
  .replace(/-+$/g, '') || 'node';

const y = (v) => JSON.stringify(v); // JSON strings and arrays are valid YAML flow scalars
const frontMatter = [
  `id: ${y(data.id)}`,
  `title: ${y(data.title)}`,
  `summary: ${y(data.summary)}`,
  `kind: ${data.kind}`,
  `area: ${data.area}`,
  `level: ${data.level}`,
  ...(data.unit ? [`unit: ${data.unit}`] : []),
  `requires: ${y(data.requires)}`,
  `recommended: ${y(data.recommended)}`,
  `depth: ${data.depth}`,
  `status: ${data.status}`,
  `est_minutes: ${data.est_minutes}`,
  `sources: []`,
  `lean: []`,
  `tags: []`,
].join('\n');

const isTheorem = ['theorem', 'milestone'].includes(kind);
const hasProof = ['theorem', 'construction', 'milestone'].includes(kind);
const sections = [
  [isTheorem ? 'Statement' : 'Definitions', [isTheorem ? '- TODO: precise statement (use `<Theorem>`).' : '- TODO: precise definitions (use `<Definition>`).']],
  ...(hasProof ? [['Proof', [`- TODO: ${data.depth === 'sketch' ? 'clearly marked sketch' : 'full proof'} (use \`<Proof>\`).`]]] : []),
  ['Examples', ['- TODO: worked examples.']],
  ['Exercises', [
    '- TODO: two or three exercises, each with a solution.',
    '',
    '<Exercise difficulty="1">',
    'TODO: exercise statement.',
    '',
    '<Solution>',
    'TODO: solution.',
    '</Solution>',
    '</Exercise>',
  ]],
  ['Where this leads', ['- TODO: which later nodes use this one and how.']],
];
const body = sections.map(([h, lines]) => `## ${h}\n\n${lines.join('\n')}\n`).join('\n');
const opening = '{/* Stub notes: write all maths in $...$. A bare {, } or < breaks the MDX build. */}\n\n- TODO: opening prose (no heading): lead the reader in with motivation and a guiding example.\n';
const contents = `---\n${frontMatter}\n---\n\n${opening}\n${body}`;

const path = join(dir, `${id}-${slug}.mdx`);
if (argv.includes('--dry-run')) {
  process.stdout.write(contents);
  process.exit(0);
}
if (existsSync(path)) {
  console.error(`error: ${path} already exists`);
  process.exit(1);
}
mkdirSync(dir, { recursive: true });
writeFileSync(path, contents);
console.log(`Created ${relative(process.cwd(), path) || path}`);
console.log(`Next: add "${id}" to the requires list of a node that uses it, or the graph check will report it as an orphan.`);
