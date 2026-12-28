# Prompt templates

Each file is a prompt that can be pasted straight into a fresh Claude Code session at the repo
root, on its own branch or worktree. See `docs/playbook.md` §6 and §10. Replace every `{{…}}`
placeholder before pasting. The prompt text starts below the `---` line in each file.

| pass | file | node status before → after | placeholders |
| --- | --- | --- | --- |
| Find gaps from a source | `route-trace.md` | unchanged; adds `needs` | `{{SOURCE}}`, `{{PAGES}}` |
| Decide the page cut for similar needs | `triage-needs.md` | unchanged; rewrites `needs` | `{{KEYS}}` |
| Turn a need into a page | `resolve-needs.md` | new page is `stub`; needs become `requires` | `{{KEY}}` |
| Edge audit (or old-style expand) | `skeleton-expand.md` | unchanged; new nodes are `stub` | `{{NODE_ID}}`, `{{MODE}}` (`audit` or `expand`), `{{CLUSTER_IDS}}` (audit only) |
| Split an oversized node | `split-node.md` | parent → children | `{{NODE_ID}}`, `{{SPLIT_HINT}}` (optional) |
| Outline | `outline.md` | stub → outlined | `{{NODE_ID}}` |
| Draft (or fix after review) | `draft.md` | outlined → drafted | `{{NODE_ID}}`, `{{MODE}}` (`draft` or `fix`) |
| Exercises | `exercises.md` | unchanged (drafted+) | `{{NODE_ID}}` |
| Correctness review | `review-correctness.md` | drafted (+tag) → maybe reviewed | `{{NODE_ID}}` |
| Teaching review | `review-teaching.md` | drafted (+tag) → maybe reviewed | `{{NODE_ID}}` |
| Interactive widget | `interactive.md` | unchanged (reviewed) | `{{NODE_ID}}`, `{{WIDGET_IDEA}}` |
| Polish | `polish.md` | reviewed → polished | `{{NODE_ID}}` |
| Beta test the site as an outside visitor | `beta-review.md` | none; writes a report in `docs/beta/` | `{{SCOPE}}`, `{{ROUND}}`, `{{SITE}}` |
| Merge a round of beta reports | `beta-summary.md` | none; writes a report in `docs/beta/` | `{{ROUND}}`, `{{SITE}}` |
| End-to-end review: citations between pages | `e2e-citations.md` | none; writes a report | `{{PAGES}}`, `{{BOOK}}`, `{{REPORT}}` |
| End-to-end review: proofs and citations below the main line | `e2e-proofs.md` | none; writes a report | `{{LOAD}}`, `{{PAGES}}`, `{{BOOK}}`, `{{REPORT}}` |
| End-to-end review: the main argument | `e2e-spine.md` | none; writes a report | `{{ROOT}}`, `{{CORE}}`, `{{BOOK}}`, `{{REPORT}}` |
| End-to-end review: conventions across units | `e2e-conventions.md` | none; writes a report | `{{NOTIONS}}`, `{{PAGES}}`, `{{BOOK}}`, `{{REPORT}}` |
| End-to-end review: judge the findings | `e2e-verify.md` | none; writes a report | `{{FINDINGS}}`, `{{BOOK}}`, `{{REPORT}}` |

Merging duplicate nodes has no template. It is rare, so follow `docs/playbook.md` §3.3 directly.

The two beta templates look at the whole site and not at one page. They have their own rules, which differ on
purpose from the list below: a beta reviewer uses the site before reading anything in the repository.

The five `e2e` templates read a snapshot of the book and only report (playbook §7b). The shared rules below do not apply to them either.

Rules shared by every other template (they are repeated in each one, so each prompt stands alone):
- Read `CLAUDE.md`, `CONTRACT.md`, `docs/style-guide.md` and `docs/glossary-of-notation.md` first.
- Touch only the files the pass allows.
- Run `npm run check` before you finish, and commit with `<scope>(<ID>): <pass> - <what>`.
- End with a report covering: what you did, the status change, TODOs, and the suggested next task.
- Do not push or open PRs unless told to.
