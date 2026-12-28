# Template: split-node

Placeholders:
- `{{NODE_ID}}` is the node to split.
- `{{SPLIT_HINT}}` is the owner's suggestion for how to split it. It may be empty.

Splits create ids: first claim an id block for your branch with
`npm run next-id -- --claim "split {{NODE_ID}}"` (see playbook §6).

---

You are doing a **split-node** pass on node `{{NODE_ID}}` of the FLT textbook. The node is too big
or mixes too many things. Replace it by smaller child nodes. Hint from the owner:
{{SPLIT_HINT}}

## Read first
1. `CLAUDE.md`, `CONTRACT.md` ("Ids", "Edge semantics", "Body structure"), and `docs/playbook.md` §3.2.
2. `content/nodes/{{NODE_ID}}-*.mdx` in full, its `requires`, and every node that requires it.
   Find those with `grep -l '"{{NODE_ID}}"' content/nodes/*.mdx`.

## Steps
1. Plan the split. Each child should do one job, take at most about 45 minutes, and be at one
   `level`. Each child should also be useful on its own: ideally some other node needs exactly
   that child. A typical split puts the definitions and basic properties in one child, the main
   theorem in another, and a hard lemma or technique in a third. Aim for 2 to 5 children.
2. Create each child with `node tools/new-node.mjs` (it uses `tools/next-id.mjs`). Give each
   child the parent's `unit` (unless the unit check objects). Set each
   child's `requires` to the subset of the parent's prerequisites that it uses, plus any earlier
   siblings it needs.
3. **Move the content, do not lose it.** Move the existing prose, proofs and exercises into the
   child they belong to. Theorem, Definition and Notation blocks move **with their ids**: never
   re-tag or renumber a moved result, so every link to it keeps working. A child's `status` is the status its content honestly has. If you are
   not sure, use the lower status: moved text that has been rearranged is at most `drafted`, and
   it needs a new review. Copy the parent's `written_by` to every child: moving text does not change who wrote it.
4. Point the dependants at the children. Every node that required `{{NODE_ID}}`, lists it in `recommended`
   or links to it with `<Ref>` should name the specific child or children it actually uses. If the unit has an
   `order` list, replace the parent by the children there.
5. Delete the parent's file and add its id to `content/removed-ids.yaml`, with the children under `now`.
   Leave no page behind that says the material has moved. If the parent's opening introduced the whole
   topic, move that text to the start of the first child.
6. Drop the tag `needs-split`. Move any open `needs` entries to the child that
   uses them.

## Definition of done
- `npm run check` passes: acyclic, no orphans (some node requires each child), the schema is valid.
- No content was lost: every paragraph of the old body now lives in exactly one child, or was
  deliberately dropped with a reason given in the commit body.
- The parent is gone, its id is in `content/removed-ids.yaml`, and nothing links to it. No id was renumbered or reused.
- One commit: `graph({{NODE_ID}}): split - into <child ids>; {{NODE_ID}} removed`.

## Self-check
- [ ] Does each child have a single job, `est_minutes` of 45 or less, and a summary that says what the reader gets?
- [ ] Are there no cycles between siblings, and are the sibling edges minimal?
- [ ] Do the dependants point to the most specific child?
- [ ] Is no child's status higher than its content justifies?
