# CLAUDE.md: rules for AI sessions in this repo

## What this project is

A web textbook that teaches every piece of mathematics needed for the full proof of Fermat's Last
Theorem, from first principles. Content is a DAG of small nodes in `content/nodes/`, and every node
lies on a path to the root `0000` (FLT), except in units marked `optional` in `content/units.yaml`. The route is Frey, Serre, Ribet, Wiles, Taylor-Wiles as in
Darmon-Diamond-Taylor (DDT), cross-checked against the complete Lean 4 proof
(github.com/anthropics/fermats-last-theorem, PROOF-PATH.md). **Full proofs everywhere.** That includes
Mazur, Langlands-Tunnell, Taylor-Wiles patching and Ribet. `depth: sketch` is only an interim state.

The book is written by many small sessions. You are one of them. Do one small task well.

## Read these first

- `CONTRACT.md` is binding: layout, ids, front matter, statuses, body sections, components, licence.
  If anything (including this file) disagrees with it, the contract wins.
- `schema/node.schema.json` is the front matter schema.
- `docs/playbook.md` covers the factory process: pass types, status transitions, task choice, parallel work, review.
- `docs/prompts/` has one prompt template per pass. Your task prompt probably came from there.
- `docs/style-guide.md` covers writing, typography and exercise conventions.
- `docs/glossary-of-notation.md` lists the notation you must use. Add to it rather than invent clashing symbols.
- `docs/examples/` has exemplar nodes. Match their shape.

## One session, one task

- Each session does **one pass on one node** (or one skeleton operation on a small cluster:
  a split, a merge, or adding the missing prerequisites of one node).
- Do not wander. If you notice other problems, do not fix them. Record each one as a `TODO` in the
  final report, or add a `todo:*` tag to the affected node (see the playbook). The exception is a
  one-line fix to front matter that `npm run check` requires.
- If your page uses something no page teaches yet, do not stop and do not create a page: record a
  `needs` entry on your page and a `{/* NEEDS: <key> */}` marker (CONTRACT.md, "Needs"), reusing a
  key from `npm run needs` when one fits. Separate passes triage and resolve needs.
- If the task turns out to be wrong or too big (for example the node needs splitting first),
  stop, say so, and suggest the right task. Half-finished work is worse than none.

## Picking a task (if none was given)

Use the frontier rule in `docs/playbook.md`. Only work on a node whose `requires` are all at or
above the status your pass needs. Prefer nodes on the critical path to `0000` and nodes that unlock
the most others. Check that no branch `pass/<ID>-*` (or `graph/<scope>-*`) exists already, because
that means someone else has claimed the work; claim yours by pushing the branch at once.

## Ids and graph rules (never break these)

- Ids are 4 characters in base 36 and are **permanent**. Never renumber or reuse one, and
  never change the `id` of a merged node. Slugs may change.
- New ids come only from a claimed id block: `npm run next-id -- --claim "<purpose>"` once per
  branch, then `node tools/new-node.mjs` takes ids from it. Never hand-pick an id.
- To split a node, move its content into the children, delete the old page, and point every link and
  `requires` that named it at the right child. To merge duplicates, delete the loser and point its links
  at the survivor. List the deleted id in `content/removed-ids.yaml`. Never leave a "this has moved" page.
- Edges point to prerequisites. Keep `requires` minimal and honest: list a node only if a reader
  truly cannot follow without it. Put soft links in `recommended`.
- The graph must stay acyclic, and every node must reach `0000`
  (optional units excepted). Link with `<Ref id="XXXX" />`,
  never with URLs.
- Theorems, lemmas, definitions and notation are **results** with their own permanent ids
  (CONTRACT.md, "Results"). Give new blocks ids with `npm run tag-results -- --page <ID>`; never
  change or reuse one. Link the exact result you use (`npm run results -- "<words>"` finds it)
  rather than its page, and keep each proof right after its statement or give it `of="<id>"`.

## Before you finish (every session)

1. Run `npm run check`. It must pass with no errors. Fix any new warnings you caused.
2. For body changes, run `npm run build` if you changed MDX structure or components, or use
   `npm run dev` and look at the page.
3. Set `status` only to what the pass earned (see the playbook exit criteria). Never skip a status.
4. Commit on your branch using the message format below. Do not push or open PRs unless the
   owner asked you to.
5. End with a short report: what you did, the new status, any TODOs, and the suggested next task.

## Commit messages

`<scope>(<ID>): <pass> - <short what>`, lowercase, imperative, one line, plus an optional body.

- `node(0110): draft - full proof of semistability of the Frey curve`
- `node(0110): review-correctness - fix sign in discriminant, approve`
- `graph(0110): split - into 01A3, 01A4, 01A5; 0110 removed`
- `graph(00B2): skeleton - add prerequisites 01A6, 01A7`
- `docs: glossary - add notation for Selmer groups`
- `tools: check-graph - warn on est_minutes > 60`

A commit touches one node, or one skeleton cluster. Use the scope `graph` when edges or ids change.

## Mathematical standards

- **No hand-waving in a full proof.** Every step either follows from earlier lines, or cites a
  node in `requires` with `<Ref>` and the exact statement used. "It is easy to see", "clearly"
  and "standard arguments show" are banned unless the next sentence actually shows it.
- **State hypotheses exactly.** This covers the base ring or field, characteristic, finiteness,
  irreducibility, the level, the weight, "$p$ odd", "$p \ge 5$", "semistable", and so on. Theorem
  statements must be true as written. Check the boundary cases ($p = 2$, $p = 3$, $N = 1$).
- Use the conventions in the glossary. These include arithmetic Frobenius, the normalisation of
  the Frey curve and the definition of $\Delta$. If a source uses another convention, convert it
  and say so in an `<Aside kind="note">`.
- A `depth: sketch` node must label its proof "Sketch" and say exactly what is missing. It cannot
  reach `reviewed`.
- **Never bluff.** If you are not sure that a statement, step, hypothesis or reference is right,
  do not smooth it over. Mark it at that spot:
  ```mdx
  <Aside kind="warning">TODO(verify): the descent step needs $\ell \nmid N$; check DDT Lemma 4.11.</Aside>
  ```
  Then add the tag `todo:verify` to the front matter and mention it in your report. An honest gap
  can be fixed. A confident error poisons every node downstream.
- Cross-check against at least one source listed in `sources`, and against the Lean declaration in
  `lean` when there is one.
- Examples and numbers (conductors, $a_\ell$, $q$-expansions) must be computed or checked, not
  remembered. If you did not verify a number, mark it `TODO(verify)`.

## Licence rules

- Content is CC BY-SA 4.0 (`LICENSE-CONTENT.md`), code is MIT (`LICENSE`), and
  contributions come in under `CONTRIBUTING.md`. Record any third-party material in `NOTICE`.
- All node text is original writing. Cite books and papers in `sources` by their key in
  `content/references.yaml` (`npm run refs`), e.g. `"ddt Ch. 2"`; add a missing work there first. Never paste them, and
  never closely paraphrase them, including following a proof's wording line by line.
- **Never copy** text from other open books either, whether CC BY-SA (e.g. the Infinite Napkin) or
  GFDL (e.g. the Stacks Project). Linking to them is fine.
- Apache 2.0 Lean code (the FLT proof repo, Mathlib) may be quoted in short excerpts with attribution.
- Do not copy figures. Redraw them.

## Writing voice (details in docs/style-guide.md)

- Write as a patient, precise teacher for a motivated reader who has read the prerequisites and
  nothing else.
- Give an example before the abstraction. Motivate before you define. Say why each hypothesis is needed.
- Use British spelling, the first person plural ("we"), short paragraphs, no filler and no hype.
- Each node does one job. Aim for at most about 60 minutes per node. A page is a textbook chapter:
  past about 3000 words of prose the checker flags it. Never trim to fit, and do not split on your
  own initiative; report the flag and the owner decides.
- Use the body sections from the contract, in contract order, with only the components the contract lists.

## Pointers

| need | file |
| --- | --- |
| contract | `CONTRACT.md` |
| process, statuses, task choice | `docs/playbook.md` |
| prompt for your pass | `docs/prompts/<pass>.md` (index: `docs/prompts/README.md`) |
| style, typography, exercises | `docs/style-guide.md` |
| notation | `docs/glossary-of-notation.md` |
| results (theorems, definitions) | `npm run results`, `npm run tag-results`, CONTRACT.md "Results" |
| tools | `tools/check-graph.mjs`, `tools/next-id.mjs`, `tools/new-node.mjs`, `tools/needs.mjs`, `tools/place.mjs`, `tools/export-graph.mjs` |
