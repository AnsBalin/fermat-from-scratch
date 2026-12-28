# Template: beta-summary

Placeholders: `{{ROUND}}` (the folder under `docs/beta/`), `{{SITE}}`.

Run once per round, after every reviewer has finished.

---

You are turning the reports in `docs/beta/{{ROUND}}/` into one document that the owner can
decide from in five minutes. The reviewers worked separately and did not see each other's reports.

1. Read every report in full. If `docs/beta/` has an earlier round, read its `summary.md` too.
2. Group findings that have the same cause. Two reviewers who hit the same thing independently count
   for more than one who felt strongly.
3. **Check before you repeat.** Reproduce every fault you rank as high on {{SITE}} yourself. For a
   claimed mathematical error, read the page and work the argument through. Drop or correct what does not hold, and
   list it under "Did not hold up" with the reason. Do not edit the reviewers' reports.
4. Where reviewers disagree, say so and recommend one side.
5. Write `docs/beta/{{ROUND}}/summary.md`:
   - **In short**: the overall verdict in one paragraph.
   - **Do first**: at most seven items, ranked by value against effort. Each has what, why, who hit it
     (scope and finding number), effort, and the pass or kind of session that would do it.
   - **Features worth considering**: at most five, each with what a visitor could do that they cannot now.
   - **Smaller things**: a table.
   - **Keep**: what several reviewers valued.
   - **Did not hold up**, and **Since the last round**, when there is something to say.
6. Change nothing else. The owner chooses what happens next; no finding is a task until then.

One commit: `docs(beta): summary - round {{ROUND}}`.
