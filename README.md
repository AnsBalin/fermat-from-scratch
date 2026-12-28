# Fermat's Last Theorem, from scratch

A web textbook that teaches every piece of university mathematics needed to understand the full
proof of Fermat's Last Theorem, from first principles. The book is a directed acyclic graph of
small nodes. Each node says which earlier nodes it needs, and every node lies on some path to the
root node `0000`, Fermat's Last Theorem itself. Proofs are complete everywhere, including the
hardest inputs (Mazur, Langlands-Tunnell, Taylor-Wiles, Ribet).

The book is written in many small AI-assisted sessions, each touching one or a few nodes. The rules
those sessions follow are in these files:

- [CONTRACT.md](CONTRACT.md): the shared contract (node format, ids, edges, body structure, components). If anything disagrees with it, the contract wins.
- [CLAUDE.md](CLAUDE.md): rules for AI sessions working in this repo.
- [docs/playbook.md](docs/playbook.md): the session workflow.
- [docs/style-guide.md](docs/style-guide.md): writing, notation and typography.

## Layout

```
CONTRACT.md                    the shared contract
CLAUDE.md                      rules for AI sessions
schema/node.schema.json        JSON Schema for node front matter (source of truth)
content/nodes/<ID>-<slug>.mdx  one file per node
content/introduction.mdx       the text of the Introduction page, where "Introduction" on the front page goes
content/about.md               the text of the About page (plain Markdown)
content/history.mdx            the text of the history page; its pictures are in site/public/history/
content/units.yaml             the units (courses) that group the nodes
content/id-blocks.yaml         ledger of claimed id blocks
docs/                          playbook, style guide, prompt templates, exemplar nodes
tools/                         graph tools (plain ESM, no build step)
  check-graph.mjs              validate the graph and print a summary
  next-id.mjs                  claim an id block, print the next free id
  new-node.mjs                 create a stub node with all section headings
  needs.mjs                    list open needs, grouped, with similar keys to triage
  place.mjs                    list the units a page can legally join
  export-graph.mjs             write site/public/graph.json
  lib/graph.mjs                shared loading, validation and graph algorithms
  lib/order.mjs                reading order and page references (shared with the site)
  test/                        fixtures and tests for the tools
site/                          Astro site that renders content/nodes
  src/content.config.ts        content collection (zod schema mirrors the JSON Schema)
  src/components/mdx/          components usable in node bodies
  src/lib/search.ts            the search: matching and ranking, in the reader's browser
  src/lib/bookmarks.ts         bookmarks, kept in the reader's browser (bookmark-store.ts reads and writes them)
  src/lib/ai-text.ts           plain text copies for AI tools: /llms.txt, /nodes/<id>.md, /contents/<id>.md (page-text.ts turns components into text)
  src/components/interactives/ React widgets for <Interactive name="..." />, see registry.ts
  src/pages/                   / (contents), /nodes/[id], /map
  public/diagrams/             SVG diagrams for <Figure>
report-worker/                 the program that emails "Report a problem" reports (Cloudflare Worker)
prototypes/                    standalone interactive prototypes
.github/workflows/check.yml    CI: tool tests, graph check, site build
```

## Quick start

Requires Node.js 22 or later.

```sh
npm install        # installs the tools and the site (npm workspaces)
npm run check      # validate the graph; exits 1 on errors
npm run dev        # site at http://localhost:4321
```

Other commands:

| command | what it does |
| --- | --- |
| `npm test` | run the tool tests in `tools/test/` |
| `npm run check -- --json` | graph report as JSON (`--strict` also fails on warnings) |
| `npm run next-id -- --claim "purpose"` | claim an id block for this branch; `npm run next-id` then prints its next free id |
| `npm run needs` | open needs by key, keys that look alike, existing pages that may cover them |
| `npm run place -- --requires A,B --used-by C` | units a new page could join without breaking the unit rules |
| `npm run check -- --base origin/main` | also compare with `main`: removed ids, removed units, renumbered references |
| `npm run new-node -- "Title" --area x --kind y --level z --unit u --requires A,B` | create a stub node |
| `npm run export-graph` | write `site/public/graph.json` (also runs before `dev` and `build`) |
| `npm run build` | build the static site into `site/dist/` |
| `FLT_PAGES=000G,0110 npm run build` | build only those pages, plus the home, map, unit and bibliography pages; `node tools/changed-pages.mjs` prints the list for a branch, as CI does for a pull request |

## What the graph check enforces

Errors (exit code 1): front matter that fails `schema/node.schema.json`; a filename id that differs
from the front matter id, or a filename that is not `<ID>-<lowercase-kebab-slug>.mdx`; duplicate ids;
`requires`, `recommended` or `<Ref id>` pointing to an unknown id; a node listing itself; cycles in
`requires` (the cycle is printed); a missing root `0000`; orphans, i.e. nodes from which no chain of
dependants leads up to `0000` (unit overviews with `redirect: true` excepted); the unit rules (see CONTRACT.md); ids outside a claimed block;
open needs on a reviewed page; a drafted or later page without `written_by`; prose over 2500 words from `drafted` on (unless tagged
`needs-split`); reference codes written into a body; a bare `{`, `}` or `<` outside maths, code and
components (it breaks the MDX build); a unit `order` that contradicts `requires`.
With `--base`: ids that disappeared without an entry in `content/removed-ids.yaml`, and units that disappeared.

Warnings: redundant `requires` edges (already implied through another requirement; hubs may list a whole chain), `est_minutes`
above 60, prose over 2500 words, units over 50 pages, pages reached only through unit overview
pages (`unanchored`), and `kind: hub` nodes without `requires`.

The summary lists node counts by status, level, kind and area, the total estimated reading time,
and the longest prerequisite chain ending at `0000`.

## Adding an interactive widget

First read `docs/style-guide.md` §7: a static `<Diagram>` (TikZ) is the default, and an interactive
must answer a question that a static picture cannot. Then write a React component in
`site/src/components/interactives/` on the small kit in `kit/` (keep its maths in `math/`, with
tests), register it in `registry.ts` with a title, a hint and a lazy loader, and mount it with
`<Interactive name="your-name" question="..." caption="..." />`. Widgets load only on pages that use
them. `residue-spiral` is a short example.

## Deploying

`npm run build` produces a static site in `site/dist/`. To serve it under a sub-path (for example a
GitHub Pages project site), set `SITE_URL` and `SITE_BASE` when building.

## Licence

- **Content** (text, exercises, solutions, figures, diagrams): CC BY-SA 4.0, see
  [LICENSE-CONTENT.md](LICENSE-CONTENT.md). Free to read, share and adapt with credit,
  including commercially; adaptations must be shared under the same licence.
- **Code** (site, tools, interactives): MIT License, see [LICENSE](LICENSE).
- **Contributions** are accepted under the contributor licence agreement in
  [CONTRIBUTING.md](CONTRIBUTING.md). Third-party material is listed in [NOTICE](NOTICE).

All page text is original writing; see the licensing rules in [CONTRACT.md](CONTRACT.md).
