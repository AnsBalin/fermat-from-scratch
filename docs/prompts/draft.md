# Template: draft (outlined → drafted), or fix after review

Placeholders:
- `{{NODE_ID}}` is the node to draft.
- `{{MODE}}` is `draft` (a first draft from the outline) or `fix` (address the `REVIEW(...)`
  comments, `TODO(verify)` asides or `review:changes-requested`).

---

You are doing a **{{MODE}}** pass on node `{{NODE_ID}}` of the FLT textbook. Write it as a careful
teacher with full proofs.

## Read first
1. `CLAUDE.md` (especially "Mathematical standards"), `CONTRACT.md`, `docs/style-guide.md`,
   `docs/glossary-of-notation.md`, and one exemplar from `docs/examples/`.
2. `content/nodes/{{NODE_ID}}-*.mdx`: the outline, or for fix mode the current text with its
   `REVIEW(...)` comments and its `TODO(verify)` asides.
3. **The full statements** of every node in `requires`. You may use exactly what they state, no
   more. Read their proofs too if your proof depends on how something was constructed.
4. The `sources` (keys into `content/references.yaml`; `npm run refs -- --key <key>` shows the
   work) and the `lean` declarations, to check the argument and the hypotheses. Write
   your own words. Never paste the sources, and never closely paraphrase them.

## Steps
1. Check the entry criteria. In draft mode the status must be `outlined` and every node in
   `requires` must be at least `drafted` (hubs are exempt). If that is not true, stop and report
   which prerequisites block this node. Open `needs` do not block a draft.
2. Write the full prose for every section, following the outline. If you depart from the
   outline, say why in the commit body. If the text uses something no page teaches, do not stop
   and do not create a page: state exactly what you use, record a `needs` entry (CONTRACT.md,
   "Needs"; reuse a key from `npm run needs` if one fits) and put a `{/* NEEDS: <key> */}` marker
   at that spot. A page with open needs can be `drafted`, but not `reviewed`.
3. Teaching moves (style guide §11), used with judgement: an unheaded opening that leads the
   reader in (generous early in the book, lighter later); examples before abstraction where they
   help; the idea in words before a proof whose strategy is not evident; optional
   `<Exercise kind="check">` questions. Tone: a careful teacher, never chummy.
   Write it out rather than squeeze it (style guide §2a): no term before its definition, plain
   statement before shorthand, setup before punchline, one idea per sentence, an opening that
   invites rather than summarises.
   Proofs (`<Proof>`): justify every step. Each use of another node is a `<Ref id="…" />` plus
   the exact fact being used: link the exact result (find its id with `npm run results --
   "<words>"`), not just its page. State the hypotheses in `<Theorem>` and `<Definition>` exactly. Keep
   commentary out of `<Definition>` blocks (style guide §11.2).
   Lay the mathematics out under topic headings (CONTRACT.md, "Body structure"): replace the
   outline's `## Definitions` / `## Statement` / `## Proof` with headings that name the
   mathematics, and put each proof directly after its statement, with any lemma it needs
   before the theorem. A proof that cannot sit there gets `of="<id>"` (CONTRACT.md, "Results").
   Do not number statements by hand; the site numbers them.
   Treat the small or special cases explicitly, or exclude them in the statement.
4. Examples: compute them, then check them. Use a calculation in a scratch script, or work it by
   hand twice. Do not quote numbers from memory.
5. Exercises: write at least 3 `<Exercise difficulty="…">` blocks, each with a full `<Solution>`
   and any hints as `<Hint>` blocks, following the exercise conventions in the style guide. Run
   `npm run tag-results -- --page <ID>` afterwards: it gives exercises their ids with the results.
6. Wherever you are not certain, write
   `<Aside kind="warning">TODO(verify): what exactly is uncertain and where to check it</Aside>`
   and add the tag `todo:verify`. Never bluff.
7. Put every section to the figure test (style guide §7.1): can this be shown as a picture that
   adds something the mathematics alone does not give, a structure, a shape, many cases at once, a
   process? Only a strictly additive picture qualifies, never decoration or a slider with nothing to
   teach. If a static diagram passes, draw it now in TikZ (§7.3: `content/diagrams/`,
   `npm run diagrams`, `<Diagram>`), checking every label against the text. If only an
   interactive would do (§7.2), add the tag `todo:interactive` and an MDX comment
   `{/* INTERACTIVE: the question it answers, and what the reader should see */}`. If a diagram is
   needed but beyond you here, add `todo:figure` and `{/* FIGURE: … */}`.
8. If you need new notation, add a row to `docs/glossary-of-notation.md` (append only).
9. Fix mode: resolve every `REVIEW(...)` comment, deleting it once it is addressed, or reply in
   the commit body if you disagree. Remove `review:changes-requested` and every `review:*-ok` tag.
10. Set `status: drafted` (in fix mode it stays `drafted`). In draft mode also set `written_by` to your own
    model id, e.g. `claude-opus-5-6` (CONTRACT.md, "Front matter fields"); fix mode leaves it alone
    unless you replaced most of the text.
11. Give every new `<Theorem>`, `<Definition>` and `<Notation>` its id:
    `npm run tag-results -- --page <ID>` (claim a block first if the branch has none:
    `npm run next-id -- --claim "<purpose>"`). Run `npm run check` and `npm run build`. Look at the page with `npm run dev` if you can.

## Definition of done
- Every applicable section is in full prose. For `depth: full`, every proof is complete. For
  `depth: sketch`, the proof is labelled "Sketch" and the gaps are listed.
- At least 3 exercises with solutions.
- Every `<Ref>` resolves, and `requires` matches what the text uses (existing ids only).
- The check and the build pass.
- One commit: `node({{NODE_ID}}): draft - <what>` or `node({{NODE_ID}}): fix - <what>`, whose
  body ends with `Session: <id>`.

## Self-check
- [ ] Is every theorem true exactly as stated? Did I check $p=2$, $p=3$, small level and degenerate cases?
- [ ] Is there no "clearly", "it is easy to see" or "standard" without the argument right after it?
- [ ] Is every cited fact actually proved in the node I `<Ref>`, under hypotheses we satisfy here?
- [ ] Are the conventions the glossary's (arithmetic Frobenius, Frey curve normalisation, $\Delta$, $a_\ell$)?
- [ ] Is it original wording, with nothing from CC BY-SA or GFDL texts?
- [ ] Read aloud, does every sentence pass the no-squeeze test (§2a)? Is every term defined before use?
- [ ] Is every uncertainty marked `TODO(verify)` and tagged?
- [ ] Is `est_minutes` realistic, including the exercises?
