# Template: skeleton-expand (add missing prerequisites, or audit edges)

Placeholders:
- `{{NODE_ID}}` is the target node.
- `{{MODE}}` is `expand` or `audit`.
- `{{CLUSTER_IDS}}` (audit only) is a list of up to 10 ids to audit, such as all the nodes that `{{NODE_ID}}` requires.

Mode `expand` is the old one-node way of adding prerequisites. Prefer the growth passes:
`route-trace.md` (record gaps as `needs`), `triage-needs.md` (decide the page cut) and
`resolve-needs.md` (create the page). Use `expand` only when the owner asks for it. Either mode
claims an id block first if it may create pages: `npm run next-id -- --claim "<purpose>"`.

---

You are doing a **skeleton-{{MODE}}** pass on node `{{NODE_ID}}` of the FLT textbook. This pass
shapes the graph. You do not write any prose beyond stub notes.

## Read first
1. `CLAUDE.md`, `CONTRACT.md` (especially "Edge semantics" and "Ids"), and `docs/playbook.md` §3.
2. The target node `content/nodes/{{NODE_ID}}-*.mdx` and every node in its `requires`.
3. The sources in its `sources`. For `flt-proof` and research-level nodes, also read the Lean
   declarations in `lean`: look up what they cite in the FLT repo
   (github.com/anthropics/fermats-last-theorem, PROOF-PATH.md) or on the theorem browser at
   tianyipeng.github.io/fermats-last-theorem.
4. An index of the existing nodes: `ls content/nodes/`, plus
   `grep -h "^title:\|^tags:\|^lean:" content/nodes/*.mdx`, or `node tools/export-graph.mjs`.

## Steps (mode `expand`)
1. List every concept, definition and result that a reader of `{{NODE_ID}}` must already know
   in order to follow its full proof. Be concrete: write "Hensel's lemma for complete DVRs", not
   "p-adic stuff".
2. For each item, find an existing node that covers it. Search titles, tags and `lean` fields,
   and check for synonyms. If one exists, add it to `requires`. That is minimal: skip anything
   already implied through another prerequisite unless it is used directly.
3. For each item that has no node, create a stub with `node tools/new-node.mjs`. That tool takes
   its id from `tools/next-id.mjs`. Fill in all required front matter: an honest `summary`, the
   `kind`, `area`, `level`, `unit` (see CONTRACT.md, "Units"), a first guess at `requires` (only existing ids), `depth: full`,
   `status: stub`, `est_minutes`, `sources` and `lean` where known. Give the body every contract
   heading with 1 to 2 bullets of notes.
4. Make each new stub reachable. The target `{{NODE_ID}}` must require it.
5. Do not recurse more than **one level** down. If the new stubs need their own missing
   prerequisites, record them as `needs` entries instead of creating those prerequisites now.
6. Keep the batch small: at most about 8 new nodes. If more are needed, stop and report which
   cluster should be expanded next.

## Steps (mode `audit`)
For each node in `{{CLUSTER_IDS}}`, check each `requires` edge:
1. **Used?** Is it visibly used in the body or outline? If not, remove it or move it to `recommended`.
2. **Missing?** Is something used without being required? If a node exists for it, add the edge.
   If no node exists, record a `needs` entry on the node and list it in your report.
3. **Sources and Lean agree?** Compare with what the sources and the Lean cite graph use.
   Differences are allowed, because Lean takes detours. Record every difference you keep in the
   commit body.
4. Fix the redundant-edge warnings from `npm run check` that fall inside the cluster.

## Definition of done
- `npm run check` passes: no cycles, no orphans, the schema is valid, every id is unique, and no new
  redundant-edge warnings appear.
- Every new node is a valid stub that `{{NODE_ID}}` requires, directly or through others.
- No existing id was renumbered or deleted, and no existing body prose was changed.
- One commit: `graph({{NODE_ID}}): skeleton - add prerequisites <new ids>`, or
  `graph({{NODE_ID}}): edge-audit - <summary>`.

## Self-check before committing
- [ ] Did I search for existing nodes before creating new ones, so there are no duplicates?
- [ ] Is every new summary a list of the concepts, or the one main theorem, in about 200 characters as read?
- [ ] Is each `area` and `level` right, and is `est_minutes` at most 60? (Larger means the node needs splitting.)
- [ ] Is every edge a real dependency rather than a "nice to know"? Soft links go in `recommended`.
- [ ] Did I avoid copying text from the sources?
- [ ] Does the report list the new ids, the removed or added edges, and what to expand next?
