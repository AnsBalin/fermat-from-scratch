# FLT from scratch: shared contract

This file is the single source of truth that every part of the seed bundle follows.
If a tool, doc or node disagrees with this file, this file wins.

## Project in one paragraph

A web textbook that teaches every piece of university mathematics needed to understand the full
proof of Fermat's Last Theorem (FLT), from first principles. Content is a directed acyclic graph (DAG)
of small nodes; every node lies on some path to the root node `0000` (FLT itself). Pedagogical,
beautiful typography, interactive visualisations, exercises. Built over hundreds or thousands of
small AI-assisted sessions, each touching one or a few nodes.

**Depth policy: full proofs everywhere.** That includes the
hardest inputs (Mazur's Eisenstein-ideal argument, Langlands-Tunnell, Taylor-Wiles patching,
Ribet's level lowering). There are no permanent black boxes. `depth: sketch` is only an interim state.

Proof route followed: Frey, Serre, Ribet, Wiles, Taylor-Wiles, as in Darmon-Diamond-Taylor (DDT),
cross-checked against the complete Lean 4 proof at github.com/anthropics/fermats-last-theorem
(see its PROOF-PATH.md; Apache 2.0).

## Repository layout

```
/README.md                     overview, quick start
/CONTRACT.md                   this file
/CLAUDE.md                     rules for AI sessions working in the repo
/schema/node.schema.json       JSON Schema for node front matter (source of truth)
/schema/units.schema.json      JSON Schema for content/units.yaml
/content/units.yaml            the units (courses) that group the nodes
/content/id-blocks.yaml        ledger of claimed id blocks
/content/removed-ids.yaml      ids of removed pages, never used again
/content/nodes/<ID>-<slug>.mdx one file per node
/docs/playbook.md              the session workflow ("software factory")
/docs/queue.md                 generated task queue (see playbook)
/docs/style-guide.md           writing, notation and typography rules
/docs/prompts/*.md             prompt templates, one per kind of pass
/docs/examples/                exemplar nodes (not part of the graph)
/tools/                        Node.js scripts: check-graph, next-id, new-node, graph export
/site/                         Astro app that renders /content/nodes
/prototypes/*.html             standalone interactive prototypes
/.github/workflows/            CI: graph check and site build
```

Toolchain: Node.js 22+, npm. Tools are plain ESM `.mjs` (no build step), depending only on
`gray-matter`, `ajv`, `yaml` (and `ajv-formats` if needed). The site is Astro with MDX and KaTeX.

## Node files

Path: `content/nodes/<ID>-<slug>.mdx`, e.g. `content/nodes/0000-fermats-last-theorem.mdx`.
The ID in the filename must equal the `id` in front matter. Slugs are lowercase-kebab and may
change; ids never change.

### Ids

- Exactly 4 characters from `0-9A-Z` (base 36), e.g. `0000`, `00A7`, `01ZK`.
- `0000` is the root: "Fermat's Last Theorem".
- New ids come from **claimed blocks**. A block is the 36 ids sharing their first three
  characters (block `00B` is `00B0` to `00BZ`). `content/id-blocks.yaml` lists every claimed block
  with the branch that claimed it. A session that will create nodes first runs
  `npm run next-id -- --claim "<purpose>"`, which appends the next free block for the current
  branch; `new-node.mjs` then takes ids from that block (or `--block XYZ`). Two branches that
  claim the same block conflict on the same line of the ledger, so sessions that create nodes can
  run in parallel. Unused ids are simply skipped. Every id must lie in a claimed block
  (`id-unclaimed`), and a ledger line on `main` is never removed.
- Ids are permanent. Never reuse or renumber an id. When a node is split or merged away, or dropped,
  its page is deleted, every link and `requires` that named it is pointed at the page that now holds
  the material, and its id goes into `content/removed-ids.yaml` with the pages that took over. No page
  is left behind to say that something has moved. On a pull request
  the checker compares with the base branch and fails with `id-removed` for a missing id that is not
  listed there, and `removed-reused` guards against giving a listed id again.
- A hub (`kind: hub`) introduces a group of pages that a reader takes in order. The overview of a unit
  may set `redirect: true`: it is then left out of the unit's numbering and the map. No other page may
  (`redirect-not-overview`).
- Reference another node in prose with the MDX component `<Ref id="00A7" />` (renders as a link
  with the target's title). Do not hard-code URLs between nodes. `<Ref unit="rings" />` links to a whole
  unit in the same way; use it only when no single page or result is meant.
- Results (theorems, lemmas, definitions, notation) take ids from the same space and the same
  claimed blocks: see "Results" below. A page id and a result id never coincide.

### Front matter fields

```yaml
id: "0110"                 # required, string, /^[0-9A-Z]{4}$/
title: "The Frey curve"    # required
summary: "A list of the concepts on the page, or its one main theorem."  # required, <= 280 chars with TeX, about 200 as read; no "x, so y"
kind: construction         # required: definition | theorem | construction | technique |
                           #   example | survey | milestone | hub
area: elliptic-curves      # required, one of the areas listed below
level: grad                # required: undergrad | grad | research (for the tools; readers see the unit's difficulty)
unit: frey-curve           # required: id of a unit in content/units.yaml (see "Units")
requires: ["00A7", "00B2"] # required (may be []): hard prerequisites, ids
recommended: []            # optional: soft prerequisites, ids
depth: full                # required: full | sketch   (target is always full)
status: stub               # required: stub | outlined | drafted | reviewed | polished
written_by: claude-opus-5-6 # required from drafted on: model that wrote the text, see below
est_minutes: 30            # required, integer 5..90: size estimate for planning, see below
sources:                   # optional: where the maths is taken from, "<key> <locator>" (see "Sources")
  - "ddt §1.1"
  - "silverman-tate III.6"
lean:                      # optional: Lean declaration names, see "Lean names"
  - "FreyPackage.freyCurve"
tags: []                   # optional free-form strings
needs: []                  # optional: open gaps, see "Needs" below
scope: course              # optional: kept for course completeness, not used by a later page
redirect: true             # optional, unit overviews only: left out of the numbering and the map
```

`written_by` is the id of the model that wrote most of the page's current text, in the form
`claude-opus-5-6` (or `human`). The checker requires it on a page that is `drafted` or later
(`written-by-missing`); a stub has none. A draft or rewrite pass sets it to the model that
did the writing, which may be a subagent's model rather than the session's. Reviews, fixes and polish leave it
alone unless they replace most of the text. When a page is split, each child keeps the parent's value.
Readers see it only as a badge under the page's title: "Human" for `human`, "AI" for any model, never
which model. `content/about.md` carries the field too.

`est_minutes` is a hand-set estimate that the checker uses to flag pages to split. Readers never see
it: the reading times on the site come from each page's word count (`tools/lib/prose.mjs`). The words
of exercises count towards them, but the time spent solving exercises does not.

`status`, `depth`, `tags`, `est_minutes`, `needs`, `scope` and `redirect` are bookkeeping for the factory. The site never shows them to readers:
to a reader every page is finished, so no page, list, map or data file says how far a page has got.

Areas (`area`): `foundations`, `linear-algebra`, `group-theory`, `ring-theory`, `field-theory`,
`galois-theory`, `commutative-algebra`, `analysis`, `complex-analysis`, `topology`,
`algebraic-number-theory`, `class-field-theory`, `algebraic-geometry`, `elliptic-curves`,
`modular-forms`, `modular-curves`, `representation-theory`, `galois-representations`,
`automorphic-forms`, `deformation-theory`, `hecke-algebras`, `homological-algebra`,
`group-cohomology`, `flt-proof`.

### Edge semantics

- `requires: [X]` means: a reader cannot follow this node without having understood X.
  Edges point from a node to its prerequisites. The graph must be acyclic.
- Prefer the minimal set: if A requires B and B requires C, A should not also list C
  unless A uses C directly and visibly (the checker warns about such redundant edges).
- `recommended` edges are ignored by cycle and reachability checks.
- Reachability: every node must reach `0000` by following *reverse* edges, i.e. some chain
  of nodes that require it leads up to `0000`. Nodes that nothing requires (other than `0000`)
  are orphans and fail the check. The one exception is a unit marked `optional: true` (see "Units").

### Needs

A **need** records a gap: something a node uses that no node teaches yet. Any pass may add one to
the node it is working on; it allocates no id and touches no other file.

```yaml
needs:
  - key: sylow-theorems          # lowercase-kebab topic key, shared by every node needing the same thing
    concept: "Sylow p-subgroups exist and are conjugate"   # exactly what is needed
    for: "subgroups of GL2(F_p) of order prime to p"       # optional: what this node uses it for
    where: "Proof, step 3"       # optional
    target: "0072"               # optional, set by triage: an existing node that covers it
    triaged: true                # optional, set by triage: the key was checked against similar ones
```

- The body marks the spot with `{/* NEEDS: sylow-theorems */}`; the checker warns about a marker
  whose key is not in `needs`.
- Keys name a topic, not a single result. Reuse an existing key (`npm run needs`) when it fits.
- A node may be `outlined` or `drafted` with open needs; it cannot be `reviewed` or `polished`
  (`open-needs-reviewed`). Resolving a need means: the node now `requires` a node that covers it
  (a stub is enough), and the entry is deleted.
- `npm run needs` lists open needs by key, groups keys that look alike (to be triaged together)
  and names existing nodes that may already cover a key. Keys whose entries are all `triaged`
  are not grouped with each other again.

### Results: theorems, definitions and notation

Every `<Theorem>` (whatever its `label`), `<Definition>` and `<Notation>` block in a body is a
**result** with its own permanent id. Results stay inline in the page, so a page still reads as a
chapter; the tools extract them (`tools/lib/results.mjs`) into an index that the checker and the
site share. Nothing about results is stored outside the page bodies.

```mdx
<Definition id="018X" name="Quotient group" notation="$G/N$">...</Definition>

<Theorem id="0190" name="First isomorphism theorem" long="First isomorphism theorem for groups">
...
</Theorem>

<Proof>... uses <Ref id="018Z" /> ...</Proof>
```

| attribute | on | meaning |
| --- | --- | --- |
| `id` | Theorem, Definition, Notation | permanent id from a claimed block; required on pages that are `drafted` or later (`result-id-missing`). Add them with `npm run tag-results -- --page <ID>`, never by hand. |
| `name` | Theorem, Definition | short name, used as link text and in indexes; required on a Definition |
| `label` | Theorem | Lemma, Proposition, Corollary, Principle (default Theorem) |
| `long` | Theorem, Definition | optional longer name, shown by `<Ref id long />` |
| `uses` | Theorem, Definition, Proof | ids used without a `<Ref>` in the block, space-separated: `uses="0190 018Z"` |
| `notation` | Theorem, Definition | symbols the block introduces, each in its own `$...$` |
| `lean` | Theorem, Definition | Lean declaration name(s), see "Lean names" |
| `source` | Theorem, Definition | the research paper the result comes from: `source="ribet1990 Theorem 1.1"`, see below |
| `of` | Proof | id of the result proved, when the proof is not right after it |
| `part` | Proof | a further proof or a continuation, e.g. `part="second proof"`, `part="continued"` |

- **Ids are permanent**, like page ids: never change, reuse or delete one (`id-removed` covers
  results). A result moves between pages by moving its block, id and all. A duplicate result is
  not deleted: its block shrinks to a one-line statement that refers to the survivor
  (`This is <Ref id="..." />.`), so links to its id keep working. The one exception: when the owner
  drops a whole page that nothing uses, the ids of its results go into `results` of its entry in
  `content/removed-ids.yaml`. They are never given again (`removed-reused`).
- **A definition is only a definition.** A `<Definition>` block states exactly what is defined and
  its notation. Motivation, examples, consequences and reasons why the object is well defined go in
  the prose around it (`docs/style-guide.md` §11.2).
- **Proofs attach to results.** A `<Proof>` without `of` proves the Theorem or Definition right
  above it, provided no `##` heading stands between (prose may). A further `<Proof part="...">`
  right after attaches to the same result. Anywhere else a proof says `of="<id>"`. An unattached
  proof is an error on a drafted or later page, and a warning on a stub or outline
  (`proof-unattached`).
- **Sources.** `source` cites the paper a result comes from, and the site shows it beside the name:
  "Theorem 1 (Ribet's theorem) [Ribet 1990, Theorem 1.1]". Give it to results taken from the research
  literature, where the paper is still the place to look; textbook results need none. The value is a
  key from `content/references.yaml` and a locator, several separated by `;`. Write
  `adapted from <key> <locator>` when our statement is narrower than the paper's, or differs from it.
  Check the number against the paper itself; if you could not, give the key alone, without a locator.
- **Uses.** A result uses every id it links with `<Ref>` inside its statement or its proofs, plus
  its `uses`. When a result uses a result on another page, that page must be among the page's
  prerequisites, directly or through a chain (`missing-require`, a warning). Results may not use
  each other in a loop (`result-cycle`).
- **Links.** `<Ref id="0190" />` works for results as for pages and lands on the result. Prefer
  linking the exact result to linking its page. Find ids with `npm run results -- "<words>"`.
- **Numbering** is computed, never written: theorems, lemmas, propositions and corollaries share
  one counter per page, definitions have their own, and a result's reference is its page's
  reference plus that number (e.g. `ALG 101.8.3`). Do not number statements by hand in names or
  labels; a label that already ends in a number ("Lemma 1") is shown as written.
- `<Notation>` records notation that the prose introduces without a definition. It renders nothing.
  Notation is indexed for the tools only and is not shown to readers.
- Remarks and examples stay ordinary prose.

### Exercises

Exercises are indexed with the results and share their id space and tools, but they are not
results: no proof attaches to one, and they are numbered separately.

```mdx
<Exercise id="02M4" difficulty="2" about="0190">
Show that every subgroup of index 2 is normal.

<Hint>

Compare left and right cosets.

</Hint>

<Solution>

...

</Solution>
</Exercise>
```

| attribute | meaning |
| --- | --- |
| `id` | permanent id, given by `npm run tag-results` with the result ids; required on drafted pages (`result-id-missing`). Quick checks get ids too. |
| `difficulty` | `1`, `2` or `3` (see the style guide); required on an exercise (`exercise-difficulty`) |
| `kind` | `check` for an in-text quick check, unnumbered and allowed in any section |
| `about` | optional: ids of the theorems or definitions the exercise practises (`exercise-about-unknown`) |
| `uses` | results needed but not linked with `<Ref>`; Refs anywhere in the exercise count automatically |
| `name` | optional short title, for indexes |

- Every exercise (not quick check) on a drafted page has a `<Solution>` (`exercise-solution-missing`).
- `<Hint>` blocks go inside the exercise, before the solution, one per hint, in the order a reader
  should open them (`hint-outside-exercise`).
- Unlike a result, an exercise may be dropped (`exercise-removed`, a warning). Its id is retired,
  never given again, and links to it fail as `dangling-ref`.
- Exercises are numbered per page with their own counter: "Exercise ALG 101.8.3". `<Ref id>` links
  an exercise like a result.
- A proof or statement may rely on an exercise by linking it. The exercise is then **load-bearing**
  (`npm run results -- --load-bearing`): its solution is part of the book's argument and must be a
  complete proof. A link from an exercise to a later page that builds on this one ("we use this in
  ...") is a pointer, not a use.

### Sources and citations

Every cited work has one entry in `content/references.yaml`, under a short readable key
(`ddt`, `silverman-aec`, `wiles1995`). Keys are permanent once on main (`reference-removed`):
fix an entry's details, never rename or delete it. Find keys with `npm run refs -- "<words>"`; to
cite a work that is not there yet, add an entry first, with only details you have checked
(`verified: false` until someone checks them against the work; never fill them in from memory).

- Front matter `sources` entries are the key, then a free-text locator: `"ddt Ch. 2"`,
  `"silverman-aec III.6 (Prop. 6.2)"`, or the key alone (`source-unknown` if the key is not in the file).
- In the body, `<Cite key="ddt" at="Lemma 4.11" />` renders "[DDT, Lemma 4.11]" and links to the
  bibliography page (`cite-unknown`). Use it where the text relies on a precise statement in a
  source, for example in a `TODO(verify)` aside or a remark on a convention.
- `npm run refs -- --key <key>` shows an entry and the pages citing it; `--unverified`, `--unused`
  and `--bibtex` list and export.

### Lean names

`lean` lists full declaration names from Mathlib, from Lean itself, from the flt-regular project or from the
FLT proof repository. The foot of the page links each one to its line on GitHub, at a pinned commit.

- `content/lean-names.yaml` records where every name is declared. After adding or changing a name run
  `npm run lean`, which looks it up in the pinned sources and reports names that do not exist. The checker
  warns `lean-unknown` for a name that is not in the file.
- `npm run lean -- --find <word>` searches for a declaration. Read its statement before listing it: a
  name that exists can still say something else. Use the name as it is in the pinned version.

### Why a node exists

A node earns its place through the chain of nodes that use it up to `0000`; this is computed from
`requires`, never written down. Reaching `0000` only through unit overview hubs does not count:
the checker warns `unanchored`. Nodes that are there for course completeness (material a full
course at that level teaches and later units may lean on, without a current consumer) set
`scope: course`, and are then allowed not to reach `0000` at all.

### Units

Units group the nodes into courses that a reader can take in order. Early units follow standard
undergraduate and graduate courses; later ones follow the papers of the proof. Units are listed in
`content/units.yaml` (schema: `schema/units.schema.json`), each with an `id` (lowercase-kebab),
a course `code`, `title`, `difficulty` (`undergraduate | graduate | advanced`), one-sentence `summary` and an
optional `overview` node that introduces it (no unit has one at present: the unit's own page lists its
pages, so link to the unit with `<Ref unit>`). Every node names exactly one unit
in its `unit` field.

- **Optional units.** `optional: true` marks a unit that the proof does not use and that is kept for its own
  interest. Its pages need not reach `0000`, and no page on the way to `0000` may require one of them
  (`optional-required`). The site labels the unit and its pages "Optional". Only the owner decides that a unit is optional.
- **No re-entry.** No chain of `requires` may leave a unit and come back into it. This is what
  lets each unit be read front to back. `npm run check` fails with `unit-reentry` and prints the
  chain; fix it by moving nodes between units (or splitting a unit), not by bending edges.
- **The unit map is derived, never written.** Unit A comes before unit B when some node of B
  requires a node of A. It must have no loops (`unit-cycle`).
- **Readers see one level.** Every page shows its unit's `difficulty`. A node keeps its own `level`,
  which may differ, but only the tools use it (`npm run place`, task choice); the site never shows it.
- New nodes choose a unit (`new-node.mjs --unit`); children of a split usually inherit the
  parent's unit. Adding, renaming, splitting or merging units is a skeleton operation: edit
  `content/units.yaml` and the `unit` fields together, in one `graph(units)` commit. Unit ids are
  not permanent like node ids, but rename them only for a reason, since URLs use them.
- **Course codes and references.** A unit's `code` is `<SUBJECT> <NNN>`, e.g. `EC 201`: 2 to 4
  capital letters for the subject, then three digits whose first digit is the difficulty
  (1 undergraduate, 2 graduate, 3 advanced). Codes are unique; the checker enforces both rules.
  A node's reference, e.g. `EC 201.7`, is its unit's code plus its place in the unit's reading
  order (an overview node is number 0, e.g. `NT 101.0`). References are computed by the site and change
  when nodes are added or moved, like section numbers in a book: never store or link by them.
- The order of `content/units.yaml` is only a tie-break: the site numbers units in an order that
  respects the unit map.
- **Reading order inside a unit** is computed from `requires`. A unit may give an `order` list of
  node ids: the site follows it wherever `requires` allows. The checker errors if the list
  contradicts an edge (`order-conflict`) or names a node of another unit, and warns about nodes it
  leaves out (they come after the listed ones).
- **Size.** Units have no size limit. The checker warns above 50 nodes (`large-unit`).
- **Renaming.** A renamed or merged unit lists its old ids under `formerly`; the site redirects
  the old URLs. On a pull request, a unit id that disappears without being listed under some
  unit's `formerly` fails the check (`unit-removed`).
- On a pull request, CI lists the references the change renumbers on the job page.

### Status meanings

| status | meaning |
| --- | --- |
| stub | front matter complete, body has only the section headings and a few bullet notes |
| outlined | every section has a bullet outline of what it will say |
| drafted | full prose, proofs and exercises written |
| reviewed | a separate teaching-quality pass checked correctness and clarity |
| polished | interactives, figures and final typography done |

A node can only be `reviewed` or `polished` with `depth: full`, and with no open `needs`.
Size: consider splitting above 60 minutes (the checker warns); 90 minutes is the hard limit set by
the schema. Prose (maths, code and components left out) over 3000 words is flagged with a warning
(`long-page`), never an error: a page is a textbook chapter. Do not trim a page to fit and do not
split it on your own initiative; the owner decides on splits.
Bodies never mention a reference code such as `ALG 101.7` (`ref-code-literal`): references
renumber, so link with `<Ref>`.

Workflow tags (in `tags`): `coarse`, `split-me`, `todo:verify`, `needs-split`,
`duplicate-of:XXXX`, `review:correctness-ok`, `review:teaching-ok`. See docs/playbook.md.

### Body structure

Every node body has an unheaded opening, then the mathematics under headings of its own, then
three fixed sections in this order, omitting ones that do not apply:

0. *Opening* (no heading) – the node starts with plain prose that leads the reader in:
   motivation, a guiding example, the informal picture, as much or as little as the node needs.
   It may be several paragraphs in an early node and one short paragraph in a late one.
1. *The mathematics*, under free `##` topic headings – definitions, theorems and proofs in the
   order a reader needs them. Each `<Proof>` comes directly after the statement it proves, with
   at most some prose between them (the idea of the proof, a remark on a hypothesis). A lemma
   that a proof needs comes before the theorem, with its own proof, so that the theorem and its
   proof stay together. Headings name the mathematics ("Cosets", "Lagrange's theorem",
   "Recognising a semidirect product"), never a block type: no `## Definitions`, `## Statement`
   or `## Proof`. A short node may need only one heading. For `depth: sketch`, the proof is a
   clearly marked sketch.
2. `## Examples`
3. `## Exercises` – using the `<Exercise>` component, each with a `<Solution>` child and any hints
   as `<Hint>` children (see "Exercises")
4. `## Where this leads` – which later nodes use this one and how

Stubs and outlines may plan the mathematics under the old headings `## Definitions`,
`## Statement` and `## Proof`, with a bullet or two of notes under each and a bullet or two for
the opening. The draft pass replaces them with topic headings. Drafted pages that still have the
old headings are converted unit by unit: `node tools/interleave.mjs --unit <unit>` moves each
proof that has `of` to just after its statement, and the headings and linking prose are then
rewritten by hand.

Older nodes still have `## Why this matters` and `## Intuition` headings. These are deprecated:
fold them into the unheaded opening whenever the node is next revised.

Maths: `$...$` inline, `$$...$$` display with each `$$` on its own line (inline `$$...$$`
renders as inline maths), KaTeX-compatible LaTeX only. Diagrams (commutative diagrams, lattices,
pictures): TikZ source in `content/diagrams/<ID>-<slug>.tikz`, rendered by `npm run diagrams` to
`site/src/diagrams/<ID>-<slug>.svg` (commit both; `npm run check` fails if they disagree), embedded
with `<Diagram name="<ID>-<slug>" alt="...">caption</Diagram>`. See style guide §7 for when a page
gets a figure at all (the figure test) and for the colours a diagram may use.

### MDX components available to node bodies

Bodies hold text, maths and the components below, and no JavaScript: `import`, `export` and
computed `{...}` values fail the build. Comments `{/* ... */}` and literal values such as
`goals={[[7, 24, 25]]}` are fine.

- `<Ref id="XXXX" />` – link to another node or to a result; `<Ref id long />` uses a result's long name;
  `<Ref id number />` shows only a result's reference ("Theorem ALG 101.4.2"), for text that already names it
- `<Exercise id difficulty="1|2|3" about uses name> ... <Hint> ... </Hint> <Solution> ... </Solution></Exercise>`
- `<Exercise id kind="check"> ... <Solution> ... </Solution></Exercise>` – a short in-text check
  question, allowed in any body section; not counted among the `## Exercises`
- `<Cite key at />` – a citation of a work in `content/references.yaml` (see "Sources and citations")
- `<Diagram name alt> caption </Diagram>` – a static TikZ diagram (above), numbered as a figure
- `<Figure src caption />` – an image file in `site/public/diagrams/`, for a picture that is not TikZ
- `<Interactive name="group-law" question="..." caption="..." />` – mounts a registered interactive
  widget (React island) as a numbered figure: `question` says what to try, `caption` what to notice
- `<Aside kind="note|warning|history"> ... </Aside>`
- `<Theorem id name label long uses notation lean source> ... </Theorem>`,
  `<Definition id name long uses notation lean source> ... </Definition>`,
  `<Proof of part uses sketch> ... </Proof>`, `<Notation id symbol name />` (see "Results")

A new component also needs a line in `site/src/lib/page-text.ts`, which writes the plain text copy of each
page (`/nodes/<id>.md`, for AI tools); the build fails on one it does not know.

## Licensing rules for content

- **Licences.** Content (`content/`, `docs/examples/`,
  `site/public/diagrams/`, and the SVGs rendered from `content/diagrams/` into `site/src/diagrams/`)
  is CC BY-SA 4.0 (`LICENSE-CONTENT.md`). Code is MIT
  (`LICENSE`). Contributions come in under the contributor licence agreement in `CONTRIBUTING.md`.
  Third-party material is listed in `NOTICE`; add an entry there when you bring any in.
- All node text is original writing. Copyrighted books and papers are cited in `sources` (by key, see
  "Sources and citations"), never
  pasted or closely paraphrased.
- CC BY-SA text (e.g. the Infinite Napkin) and GFDL text (e.g. the Stacks Project) must not be
  copied in. The GFDL is not compatible with our licence. CC BY-SA is, but our text is original
  writing, and copied text would carry its author's terms with it. Linking is fine.
- Apache 2.0 Lean code may be quoted in short excerpts with attribution.
