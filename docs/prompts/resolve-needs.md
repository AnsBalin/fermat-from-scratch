# Template: resolve-needs (turn one triaged need into a page and edges)

Placeholders:
- `{{KEY}}` is one key from `npm run needs` that has been triaged.

Resolve-needs creates ids, so your branch needs a claimed id block:
`npm run next-id -- --claim "{{KEY}}"`. One session running several passes in a row on one branch
can reuse its block; separate blocks only matter for sessions running at the same time.

---

You are doing a **resolve-needs** pass on the need `{{KEY}}` of the FLT textbook. You write no
prose beyond stub notes.

## Read first
1. `CLAUDE.md`, `CONTRACT.md` ("Ids", "Needs", "Units", "Edge semantics"), `docs/playbook.md` §3.
2. `npm run needs`: every entry under `{{KEY}}` (the concept lines say what the page must state).
3. The asking pages, and their `requires`.

## Steps
1. If the entries carry a `target`, that page covers the need: go to step 4 with it.
2. Choose the new page's prerequisites (existing pages only) and find its unit:
   `npm run place -- --requires A,B --used-by <askers>`. Take the first unit listed unless there is a
   reason not to. If none is legal, stop and report: a new unit is needed (a units change,
   see `docs/playbook.md` §3.3a).
3. Create the stub: `node tools/new-node.mjs "<title>" --area … --kind … --level … --unit … --requires …`
   (it takes its id from your block). Fill in an honest `summary`, `est_minutes`, `sources` and
   `lean`. Body: every contract heading with 1 or 2 bullets, built from the concept lines. Put
   any maths in the notes inside `$...$`: a bare `{`, `}` or `<` breaks the MDX build, and
   `npm run check` reports it as `mdx-syntax`. Pass `--level` and `--area` to `npm run place`
   for a better ranking.
   If the new page itself needs things no page teaches, record them as its own `needs` entries;
   do not resolve them now.
4. In each asking page: add the page to `requires` (skip this when the asker already reaches it
   through another prerequisite; `npm run check` reports such an edge as `redundant-edge`),
   delete the `needs` entry, and replace the
   `{/* NEEDS: {{KEY}} */}` marker with a `<Ref id="…" />` where the text uses it (or delete the
   marker in a stub). If the unit has an `order` list, add the new page where it should be read.

## Definition of done
- `npm run check` passes, with no new unit errors, and `{{KEY}}` is gone from `npm run needs`.
- No existing id was renumbered or deleted, and no existing body prose was changed beyond the markers.
- One commit containing the id-blocks ledger line and the pages:
  `graph(<new id>): resolve-needs - {{KEY}} for <asking ids>`.
