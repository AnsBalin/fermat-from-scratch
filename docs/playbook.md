# Playbook: the software factory

This book is built from many small Claude Code sessions. Each one makes one well-defined pass over
one node, or one skeleton change to a small cluster of nodes. This file explains which passes
exist, when a node is ready for each pass, how to pick work, how to run sessions in parallel and
how review works. `CONTRACT.md` wins over this file if they ever disagree.

## 1. Pass types at a glance

| pass | prompt | entry status | exit status | graph changes? |
| --- | --- | --- | --- | --- |
| route-trace (§3.0) | `prompts/route-trace.md` | any | unchanged | `needs` only |
| triage-needs (§3.0) | `prompts/triage-needs.md` | any | unchanged | `needs` only |
| resolve-needs (§3.0) | `prompts/resolve-needs.md` | any | unchanged (new node is `stub`) | yes: one new stub, edges |
| skeleton-expand (old) | `prompts/skeleton-expand.md` | any | unchanged (new nodes are `stub`) | yes: new stubs, edges |
| split-node | `prompts/split-node.md` | any | parent is removed; children become `stub` or keep the content's status | yes |
| merge (playbook §3.3) | inline below | any | loser is removed | yes |
| edge-audit (§3.4) | `prompts/skeleton-expand.md`, mode `audit` | any | unchanged | edges only |
| outline | `prompts/outline.md` | `stub` | `outlined` | own `requires`/`recommended`/`needs` only, existing ids only |
| draft | `prompts/draft.md` | `outlined` | `drafted` | own `requires`/`recommended`/`needs` only, existing ids only |
| exercises | `prompts/exercises.md` | `drafted` or later | unchanged | no |
| review-correctness | `prompts/review-correctness.md` | `drafted` | `drafted`, plus the tag `review:correctness-ok` | no |
| review-teaching | `prompts/review-teaching.md` | `drafted` | `drafted`, plus the tag `review:teaching-ok` | no |
| interactive | `prompts/interactive.md` | `reviewed` | unchanged | no |
| polish | `prompts/polish.md` | `reviewed` | `polished` | no |

The two reviews can run in either order. **Whichever review finishes second** promotes the node
to `reviewed` (if both tags are present and no `todo:*` tag remains), then removes both
`review:*-ok` tags.

## 2. Status transitions: entry and exit criteria

### stub → outlined (outline pass)
- **Entry:** the front matter is complete and valid, and the node is not oversized. A node is
  oversized (a split candidate) if it has `est_minutes > 60` (the style guide's hard limit is 90
  minutes or about 3000 words), more than about 3 major results, or more than about 8 `requires`.
- **Exit:** every contract section that applies has a bullet outline. The outline names the
  definitions and the precise theorem statements, the proof strategy step by step (citing
  `requires` nodes), 2 to 3 planned examples and 3 to 6 planned exercises with difficulties.
  `requires` has been checked against the outline: every prerequisite used is listed, and
  nothing listed goes unused. `est_minutes` has been re-estimated.

### outlined → drafted (draft pass)
- **Entry:** every node in `requires` is at least `drafted`, so the notation and exact statements
  can be quoted. Hubs are exempt.
- **Exit:** full prose. Every proof is complete for `depth: full`, or clearly labelled with the
  gaps listed for `depth: sketch`. There are at least 3 exercises with solutions. Every `<Ref>`
  resolves. `npm run check` and `npm run build` pass. Any uncertainty is marked with
  `<Aside kind="warning">TODO(verify): …</Aside>` plus the tag `todo:verify`.

### drafted → reviewed (two reviews)
- **Entry:** the node is `drafted` and has no `todo:verify` tag. A node that still has an open
  `todo:verify` gets a draft pass in fix mode first. Reviews may run with open `needs`, but the
  node is only promoted to `reviewed` once it has none (the checker enforces this).
- **Exit:** `review:correctness-ok` and `review:teaching-ok` were both given by sessions that did
  not draft or last revise the body, and `depth` is `full`. A node with `depth: sketch` can never
  reach `reviewed`.
- If a reviewer finds problems, they may fix small, local things themselves: typos, a missing
  hypothesis, a wrong index. For anything bigger they add the tag `review:changes-requested`,
  leave `{/* REVIEW(<kind>): … */}` comments at the exact spots, and the node returns to a
  draft pass in fix mode. **Any edit to the body removes both `-ok` tags.**

### reviewed → polished (interactive, then polish)
- **Entry:** the node is `reviewed`, and every node in `requires` is at least `reviewed`.
- **Exit:** every section has been put to the figure test (style guide §7.1) and any figures it
  called for are present (`<Diagram>` from `content/diagrams/`). An interactive was added if
  the node has `todo:interactive`, or the polish pass dropped that tag with a reason. Typography,
  cross-links, `summary`, `est_minutes` and the "Where this leads" section all match the current
  graph. Polish does not change any mathematical content. If it has to, the node goes back to
  `drafted`, both review tags are cleared, and the change is explained in the commit body.

### Demotion
Any session that changes the mathematical content of a `reviewed` or `polished` node sets the node
back to `drafted` and clears the review tags. Statuses always describe the current text.

## 3. Skeleton passes (shape of the graph)

Graph passes create ids or edit other nodes' edges. Content passes may only edit their own node's
edges, only to point at existing ids, and record anything missing as a `needs` entry (§3.0) without
stopping. Graph passes that create ids first claim an id block (§6), so several can run in
parallel; each starts from a fresh `main` and rebases before it merges.

### 3.0 How the book grows: needs, route-trace, triage, resolve

Nothing about the map is fixed. Pages and units split, merge and multiply as the book finds out
what it needs. Ids keep everything stable through this (CONTRACT.md, "Ids"); references such as
`ALG 101.7` are recomputed and may move. Growth runs as a pipeline of small passes:

1. **Record.** A content pass that uses something no page teaches adds a `needs` entry to its own
   page and a `{/* NEEDS: <key> */}` marker, and carries on (CONTRACT.md, "Needs"). This is the pull.
2. **Route-trace** (the push). Pull alone fails silently, because the pages that will need
   something are often still stubs, so nothing ever asks. A route-trace pass reads one source
   section ahead of drafting (a section of DDT, a step of PROOF-PATH.md, a chapter of a standard
   course text for an elementary unit), lists everything it uses, and records each gap as a need on
   the page that consumes it.
3. **Triage.** `npm run needs` groups keys that look alike ("Sylow existence" and "Sylow conjugacy")
   and names existing pages that may already cover a key. A triage pass takes one group and
   decides the cut once: an existing page covers it (`target`), an existing page grows or is split,
   one new page, or several. It rewrites the keys to match. No stub is ever made straight from one
   need.
4. **Resolve.** A resolve-needs pass takes one triaged key, places the new page with
   `npm run place` (which lists the units it can legally join, best first, or says a new unit is
   needed), creates the stub from its block, and turns the needs into `requires` edges. The stub may
   record needs of its own; those wait for their own triage, so growth stays one level at a time.

Nobody has to close dependencies transitively before drafting: a page can be drafted with open
needs, and only `reviewed` needs them resolved (pointing at a stub is enough).

### 3.1 Add missing prerequisites (skeleton-expand)
For one target node, list everything a reader must already know. Compare that list with
`requires`, with the sources, and with the Lean cite graph (the "cites" of the matching
declarations; see §3.4). For each missing concept, either point to an existing node (search
titles, tags and `lean` fields first), or create a new stub with `node tools/new-node.mjs`.

### 3.2 Split an oversized node (split-node)
A node should be split if `est_minutes > 60`, it proves several independent results, it mixes
levels, or one part of it is a prerequisite elsewhere. Create the children and
delete the parent. Every node that required the parent, or links to it, is pointed at the specific child it
really uses. The parent's id goes into `content/removed-ids.yaml`, with the children under `now`. Do not leave
a page behind that says the material has moved.
Children take the parent's `unit` unless the unit check (`unit-reentry`) says otherwise.
Results (theorems, definitions) move with their ids; links to them need no change.

### 3.3 Merge duplicates
When two nodes teach the same thing, keep the better or more connected one (the survivor). Move
any good content into the survivor; a result that moves keeps its id. Point every node that required the
other one, or links to it, at the survivor. Then delete the other node and list its id in
`content/removed-ids.yaml`, with the survivor under `now`.
Commit: `graph(<loser>): merge - into <survivor>`.

### 3.3a Units
Units (see CONTRACT.md, "Units") are a layer over the graph. A new node joins the unit whose
pages it mainly serves; the error message of `new-node.mjs` lists the units of its prerequisites
as a hint. When `npm run check` reports `unit-reentry`, move the nodes on the printed chain so
the chain stays inside one unit or leaves it for good. Units have no
size limit; the checker warns above 50 pages, and the owner decides then. Split a unit when it
mixes two subjects, or when `npm run place` finds no legal unit for a needed page: add the new unit
to `content/units.yaml`, move the `unit` fields, and commit as
`graph(units): split - <old> into <a>, <b>`. A renamed unit lists its old id under `formerly`, so
old links redirect. When the computed reading order inside a unit reads badly (new pages tend to
land late, because ties break by id), give the unit an `order` list; it is followed wherever
`requires` allows.

### 3.4 Edge audit
For a cluster of up to about 10 nodes, re-check each `requires` edge in both directions.
- Is the edge used visibly in the body or outline? If not, remove it or move it to `recommended`.
- Is something used without being required? Add the edge.
- Do the sources (`sources`) and the Lean cite graph agree? Find the declarations in `lean`,
  look up what they cite (in the FLT repo, or on the theorem browser
  tianyipeng.github.io/fermats-last-theorem, which lists cites and cited-by), and map them to
  nodes. Differences are not automatically errors, because Lean proofs often take detours. Record
  any difference you keep in the commit body.
- Fix the redundant-edge warnings from `npm run check`.

## 4. Choosing the next task: the frontier rule

A node is on the **frontier for pass P** when it meets the entry criteria for P. In particular, its
`requires` must be at least at the prerequisite status that P needs:

| pass | the node's status | every node in `requires` must be at least |
| --- | --- | --- |
| outline | `stub` | `stub` (no constraint; `outlined` preferred) |
| draft | `outlined` | `drafted` |
| reviews | `drafted` | `drafted` |
| polish | `reviewed` | `reviewed` |
| route-trace, triage, resolve-needs | any | n/a |
| skeleton-expand | any | n/a |

**Priority among frontier nodes**, highest first:
1. Graph health: the check fails, there are orphans, there are oversized nodes (`needs-split`),
   or there are `todo:verify` or `review:changes-requested` tags.
2. The **critical path** to `0000`. These are the nodes on the longest chain of not-yet-drafted
   prerequisites below `0000`. Advancing them shortens the time to a complete book.
3. **Unlock count**: the number of nodes that would join some frontier if this node advanced.
4. Lower `level` first (`undergrad` < `grad` < `research`), so foundations settle early.
5. Lowest id, to break ties.

Phases: early on, run mostly skeleton and outline passes until the graph is stable. That means no
new prerequisites are discovered for a week of outlines. Drafting then proceeds bottom-up, from
the leaves to `0000`.

## 5. The task queue

The queue lives in **`docs/queue.md`**. A dispatcher session, or the owner, regenerates it from
`node tools/check-graph.mjs --json`, which gives each node's `status`, `requires`, `tags`,
warnings and the derived frontier. Worker sessions do **not** edit `docs/queue.md`, so it never
causes merge conflicts. A worker claims a task by creating its branch.

Format: one task per line, in priority order.

```markdown
# Queue (generated 2026-12-20 from main@3f2c1ab)

<!-- pass | id | target status | why -->
- [ ] draft      | 00B2 | drafted  | critical path; unlocks 4
- [ ] outline    | 01A3 | outlined | child of split 0110
- [ ] review-correctness | 0041 | drafted+ok | drafted by session s-1219-07
- [ ] split-node | 0300 | -        | est_minutes 85, three theorems
```

Claiming a task:
- Content passes claim `pass/<ID>-<pass>`. Graph passes claim `graph/<scope>-<op>`, e.g.
  `graph/sylow-theorems-resolve` or `graph/groups-route-trace`.
- A task is free if no local or remote branch with that name exists. Run
  `git fetch && git branch -a --list "*pass/<ID>-*"` (or `"*graph/<scope>-*"`) to check.
- To claim it, create the branch from a fresh `main` and **push it at once**, before any work, so
  sessions on other machines see the claim: `git switch -c pass/<ID>-<pass> origin/main && git push -u origin HEAD`.
- A claim branch with no new commit for 3 days is stale and may be taken over (delete it first).
- A dispatcher session may tick lines off when their branches merge. The queue also lists open
  needs and groups of similar needs waiting for triage (from `npm run needs -- --json`).

## 6. Running many sessions in parallel safely

- **One node per branch, one branch per session.** Use a git worktree for each session so the
  sessions never share a working copy:
  `git worktree add ../wt-00B2-draft -b pass/00B2-draft main`.
- **Content passes** (outline, draft, exercises, review, interactive, polish) touch only
  `content/nodes/<ID>-*.mdx`, its own diagrams `content/diagrams/<ID>-*.tikz` with their rendered
  `site/src/diagrams/<ID>-*.svg`, and (for
  interactives) its own widget files. These passes can run in parallel without limit.
- **Graph passes** (resolve-needs, split, merge, edge audit, unit changes) create ids and edit
  other nodes' `requires`. They may run in parallel: each claims its own id block with
  `npm run next-id -- --claim "<purpose>"` (appending one line to `content/id-blocks.yaml`), so no
  two sessions hand out the same id. Two claims of the same block conflict on that line; the
  later branch re-claims after rebasing. Route-trace and triage touch only `needs` and need no block.
  A single session running several graph passes in a row on one branch can use one block for all
  of them.
- What parallel graph passes can still clash on is meaning: two branches each add a harmless edge
  that together make a cycle or a unit re-entry. So every branch **rebases on the latest `main`
  and runs `npm run check` again just before merging**, and branch protection on `main` should
  require branches to be up to date before merging. An id becomes permanent once it reaches `main`.
- Glossary additions (`docs/glossary-of-notation.md`) are append-only. Rebase and resolve the
  conflicts by keeping both rows.
- **Small PRs.** One branch is merged as one PR or merge, with a diff that fits on a screen or
  two. CI (`.github/workflows/`) runs `npm run check` and `npm run build`, and nothing merges red.
  Rebase on `main` before merging, then run `npm run check` again.
- Record which session did what. The commit body ends with `Session: <session id or date-slot>`,
  so the review rule (§7) can be checked with `git log`.

## 7. Review rules

- The reviewer must be a **different session** from the drafter of the current text. That means
  a fresh context that has not seen the drafting conversation. Two reviews (correctness and
  teaching) are needed, and they may come from the same reviewer session only if it did them as
  two separate passes. One session per review is better.
- CI on a pull request compares with the base branch: it fails if an id disappeared or a unit
  vanished without `formerly`, and lists on the job page the references the change renumbers and
  the open needs. Reviewers of graph changes should glance at that list.
- The reviewer reads the node cold, as a reader would: first the prerequisites' statements, then
  the node.
- **Correctness checklist:** every statement is true with exactly the stated hypotheses. Every
  proof step is justified. Every `<Ref>` cites a node whose statement really gives what is used.
  Boundary cases ($p = 2, 3$, small $N$, the trivial character) are handled or excluded. The
  conventions match the glossary. Numbers in examples have been recomputed. Exercise solutions
  are correct. Nothing is copied from the sources. `depth: full` is honest.
- **Teaching checklist:** the motivation reaches the reader before the formalism. Examples come
  before or right after the definitions. No concept is used before it is introduced or required.
  Every hypothesis is explained. Exercises have a spread of difficulty (1 to 3) and test the main
  idea. `est_minutes` is realistic. "Where this leads" points to real consumers. The style guide
  is followed.
- The verdict goes in the commit message: `approve`, `approve with fixes`, or `changes requested`.

## 7a. Beta tests of the whole site

The reviews in §7 ask whether a page is right and teaches well. A beta test asks whether the **site** is
useful or interesting to the people it is for, and proposes features as well as changes.

- A round is several reviewers at once, each playing one visitor from `docs/beta/scopes.md` with the
  prompt `prompts/beta-review.md`. One more session then merges the reports (`prompts/beta-summary.md`).
- They write only in `docs/beta/<round>/` and never touch pages, code or statuses, so a round can run beside any other work.
- The owner reads `summary.md` and picks. A finding is not a task until the owner says so.
- Run a round after a visible change to the site or a large batch of new pages, not on a schedule.
  Pick the scopes that the change affects; not every round needs all of them.

## 7b. End-to-end review of the proof

The reviews in §7 take one page at a time. An end-to-end review looks for faults **between** pages: a result used with hypotheses its user
does not have, a case lost between two theorems, a circle, two conventions for one symbol. Nobody can read five million words at once, so
reviewers read their own pages in full and only the **statements** of what those pages cite.

1. **Scope.** `npm run review-pack -- --main-line` lists the root's unit and what it requires. For a later round take one or two units.
   Give each citation reviewer about 40,000 words, pages and packs together (`--size`).
2. **Snapshot.** Outside the repository make a folder with `book/` (a copy of `content/nodes`), `pages/<ID>.md` (bodies without front matter),
   `packs/` (`npm run review-pack -- --dir <book> --page <ids> --out <packs>`), `glossary.md` and an empty `reports/`. For the main argument
   add `lean-statements.md` and `lean-PROOF-PATH.md` from the Lean repository. Reviewers read nothing else.
3. **Plant errors.** Change a few statements in the snapshot **before** making the packs, and keep a list. Do not tell the reviewers.
   The share they find says how far to trust a clean report. Include some where statement and proof are wrong together.
4. **Mechanical checks.** `npm run review-pack -- --scan`, read by the person running the round.
5. **Reviewers**, all in parallel: `e2e-citations.md` per group of pages, and one each of `e2e-spine.md` and `e2e-conventions.md`. They change nothing.
   To check the **proofs** of a whole unit use `e2e-proofs.md` instead: `npm run review-pack -- --load <ids> --name <R> --out <dir>` writes the
   argument of the pages (no examples, exercises or asides) and one pack of cited statements. Give one reviewer 5 to 8 consecutive pages, 45,000 to
   60,000 words with the pack. That costs about 270,000 tokens; run them in waves and compare the first wave with the planted errors before the rest.
6. **Judge.** Remove the planted errors from the findings, restore the snapshot, and give the rest to a fresh `e2e-verify.md` session.
7. **Fix** only what was confirmed: one commit per page, `node(<ID>): e2e-review - <what>`. A repair that changes a theorem needs a correctness review.
8. Write `docs/end-to-end/<date>/summary.md`: scope, what was not covered, findings, planted errors found and missed, cost.

## 8. Quality metrics (tracked by the dispatcher each week, from `check-graph --json`)

- Nodes per status, and per status on the critical path. Percentage of nodes with `depth: full`.
- Size of each frontier, and length of the critical path, both in nodes and in total `est_minutes`.
- Graph health: errors (must be 0), orphans (0), redundant-edge warnings, nodes with
  `est_minutes > 60`, nodes with more than 8 `requires`.
- Open `todo:verify`, `review:changes-requested` and `needs-split` tags.
- Open needs, keys awaiting triage, and `unanchored` pages.
- Review outcomes: the rate of `changes requested` per drafter and per area. A rising rate means
  the draft prompt or the style guide needs work.
- Demotions: reviewed or polished nodes sent back to `drafted`.
- Coverage: the share of `flt-proof` and research-level nodes with a `lean` field, and the share
  of nodes with at least one source. Exercises per node (target 3 to 6). Interactives per area.

## 9. Workflow tags (front matter `tags`)

| tag | meaning |
| --- | --- |
| `todo:verify` | a `TODO(verify)` warning aside is present in the body |
| `todo:exercises` | needs more or better exercises |
| `todo:interactive` | a widget would really help. Name it in an aside or comment. |
| `todo:figure` | a diagram passes the figure test (style guide §7.1) but is not drawn yet |
| `needs-split` | too big. Do a split-node pass before anything else. |
| `needs-prereq` | deprecated: record a `needs` entry instead (CONTRACT.md, "Needs") |
| `review:correctness-ok`, `review:teaching-ok` | review passed (removed on promotion or on any edit) |
| `review:changes-requested` | blocking review comments are in the body |
| `duplicate-of:XXXX` | merged into XXXX |

## 10. How to run a session

1. Open a terminal in a fresh worktree or branch. Start Claude Code.
2. Paste the prompt template from `docs/prompts/<pass>.md` with the placeholders filled in.
3. Let the session work. It must finish with `npm run check` passing and one commit.
4. Read its report. Merge the branch, or queue the follow-up the report suggests.

A literal example:

```text
$ git worktree add ../wt-00B2-outline -b pass/00B2-outline main
$ cd ../wt-00B2-outline && npm ci && claude

> [pasted docs/prompts/outline.md with {{NODE_ID}} = 00B2]

# The session outlines the page, runs `npm run check`, commits and reports.

$ cd ../<main checkout> && git merge --ff-only pass/00B2-outline && git worktree remove ../wt-00B2-outline
```
