# Template: triage-needs (decide the page cut for a group of related needs)

Placeholders:
- `{{KEYS}}` is one group of keys from `npm run needs` ("Keys that look alike"), or a single key
  with several askers.

Triage edits only `needs` entries, so it is safe in parallel with content passes. Run at most one
triage per group of keys.

---

You are doing a **triage** pass on the needs `{{KEYS}}` of the FLT textbook. Sessions that never
met describe the same gap in different words. Your job is to decide, once, which pages should
answer all of these requests together, before anyone creates a stub.

## Read first
1. `CONTRACT.md` ("Needs"), `docs/playbook.md` §3.
2. `npm run needs`: every entry under `{{KEYS}}`, the pages that ask, and the existing pages it
   suggests may already cover them. Read those pages' statements.
3. The asking pages, around their `{/* NEEDS: … */}` markers, to see what is really used.

## Steps
1. Decide the cut. Options, in order of preference:
   - **An existing page already covers it.** Set `target: <id>` on each entry.
   - **An existing page should grow** a section (small addition, same job) or **be split** so the
     piece can be cited alone. Set `target: <id>` and say which in the report; the follow-up is a
     draft (fix) or split-node pass on that page.
   - **One new page** covers every request (e.g. "Sylow theorems": existence, conjugacy, counting).
     Pick one key for it and rewrite every entry's `key` to it.
   - **Several new pages**, when the requests are really different jobs or levels. One key each.
   Pages should do one job, take at most about 45 minutes, and sit at one level.
2. Rewrite the entries' `key` (and markers) to the chosen keys, and keep each `concept` line,
   since it tells the resolver what the page must state. Mark every entry you triaged with
   `triaged: true`: keys you judged distinct then stop being grouped (until a new, untriaged
   need looks like one of them).
3. Do not create pages here.

## Definition of done
- Every entry of `{{KEYS}}` now has the agreed key, `triaged: true`, and a `target` where an existing page covers it.
- `npm run check` passes; `npm run needs` no longer lists `{{KEYS}}` as a group to triage.
- One commit: `graph(needs): triage - <keys> into <decision>`, with the reasoning in the body.
