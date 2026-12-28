# Template: route-trace (find the gaps a source implies, before drafting reaches them)

Placeholders:
- `{{SOURCE}}` is one section of one source, e.g. "DDT §4.1", "PROOF-PATH step 5",
  "Pinter chapter 13 (Sylow)".
- `{{PAGES}}` are the pages that should cover it (the unit, or the pages of the proof step).

Route-trace edits only `needs` in front matter, so it can run in parallel with anything.

---

You are doing a **route-trace** pass on `{{SOURCE}}` for the FLT textbook. Pulling in
prerequisites only when a finished page asks for them fails silently, because the pages that will
need something are often still stubs. This pass pushes from the other end: read the source ahead
of drafting and write down every gap it implies.

## Read first
1. `CLAUDE.md`, `CONTRACT.md` ("Needs", "Units"), `docs/playbook.md` §3.
2. `{{SOURCE}}` (or its statements, from the citation in the pages' `sources`). For the proof
   itself, also the Lean declarations it uses (PROOF-PATH.md, the theorem browser at
   tianyipeng.github.io/fermats-last-theorem).
3. `{{PAGES}}` and their `requires`, and the current open needs: `npm run needs`.
4. An index of existing pages: `node tools/export-graph.mjs`, or
   `grep -h "^title:\|^tags:\|^lean:" content/nodes/*.mdx`.

## Steps
1. List every definition, result and technique `{{SOURCE}}` uses, as concretely as the source
   allows ("Sylow p-subgroups of a finite group are conjugate", not "Sylow stuff"). For course
   material, include what a standard course at that level teaches that later units depend on.
2. For each item, find the page that teaches it (search titles, tags, `lean` fields, synonyms).
   - Found, and the consuming page should list it: add the edge only if the consumer is in
     `{{PAGES}}` and the edge is honest; otherwise note it in the report.
   - Not found: add a `needs` entry to the page of `{{PAGES}}` that will use it.
3. Writing a need: reuse an existing key from `npm run needs` if one fits; keys name a topic
   (`sylow-theorems`), not one result. Give `concept` (exactly what is needed), `for` (what the
   page uses it for) and, if the page has text already, `where`, plus a
   `{/* NEEDS: <key> */}` marker at that spot.
4. Do not create pages. Do not resolve needs. That is triage and resolve-needs.

## Definition of done
- `npm run check` passes. `npm run needs` shows the new needs, grouped.
- One commit: `graph(<scope>): route-trace - <source>, <n> needs`, with the full item list in the body
  (found pages and new needs).

## Self-check
- [ ] Did I search for existing pages under other names before recording a need?
- [ ] Did I reuse keys that already exist for the same topic?
- [ ] Is each need attached to the page that will actually use it?
