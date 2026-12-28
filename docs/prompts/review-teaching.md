# Template: review-teaching

Placeholder: `{{NODE_ID}}`.

**This session must not be the one that drafted or last revised this node.** Check with
`git log -- content/nodes/{{NODE_ID}}-*.mdx` and the `Session:` trailers.

---

You are doing a **teaching-quality review** of node `{{NODE_ID}}` of the FLT textbook. Read it as
the target reader would: someone who has mastered exactly the nodes in `requires`, and nothing
more. Judge whether that reader would understand it, be motivated by it, and come away able to
use it.

## Read first
1. `CLAUDE.md` ("Writing voice"), `docs/style-guide.md`, `docs/playbook.md` §7, and one exemplar in `docs/examples/`.
2. The summaries and statements of the nodes in `requires`. This is what the reader knows.
3. `content/nodes/{{NODE_ID}}-*.mdx`. Read it once straight through as a learner, then a second time as an editor.

## Steps
1. The status must be `drafted`, and there must be no `todo:verify` tag.
2. Go through the checklist (the style guide's §10 "Teaching" lines and §11). These are
   judgement calls: decide how much informal teaching this node needs given where it sits in
   the book, and favour longer or shorter stretches of it as you see fit.
   - **Opening.** The unheaded opening leads the reader in, in terms they already have, and flows
     into the formal part. A node still using `## Why this matters` / `## Intuition` headings
     should have them folded into the opening.
   - **No squeeze** (style guide §2a). Check specifically, sentence by sentence: is any term
     used before it is defined on this page or in `requires`? Does any punchline or remark come
     before the objects and the small computation it refers to? Is shorthand used without a
     plain statement first? Would a good lecturer say each sentence that way out loud? Fix these
     by writing them out, even though it adds words. If the page then passes 3000 words, the
     checker flags it; report that rather than cut proofs or trim.
   - **Examples before abstraction**, where that helps.
   - **No forward references.** Nothing is used before it is introduced or required.
     `recommended` nodes are not assumed.
   - **Hypotheses explained.** For each hypothesis, the reader learns why it is there (ideally
     from a non-example).
   - **Proof readability.** A proof whose idea is not evident says it in words first. Long proofs are broken
     into named steps or lemmas, and the reader always knows where they are.
   - **Reader language.** No internal vocabulary (node, hub, stub, id, requires, drafted, the graph) in reader-visible text.
   - **Tone.** A careful teacher: no chumminess, forced questions or filler. Formal parts read formally.
   - **Figures.** Apply the figure test (style guide §7.1) to each section. Every figure present is
     strictly additive, correct, and captioned with what to notice; flag decorative ones for removal.
     Name any section where a static diagram would clearly add insight (add `todo:figure` with a
     `{/* FIGURE: … */}` comment). Interactives ask a question and show a reason, not only a result.
   - **Quick checks**, if any, test something worth testing.
   - **Exercises.** There are 3 to 6, with a spread of difficulty, and they test the main idea.
     The solutions teach.
   - **Size and pacing.** `est_minutes` is realistic, and the node does one job. A node with two
     jobs gets the tag `needs-split`; length alone is only reported (the owner decides splits).
   - **Style guide.** Voice, typography, notation from the glossary, and the components used correctly.
   - **Where this leads.** It names real consumers, and says what each one uses.
3. Make small fixes directly: wording, a missing sentence of motivation, a confusing sentence
   reordered. **Do not change the mathematics.** If the maths looks wrong, leave a
   `REVIEW(correctness)` comment for the correctness reviewer. For larger problems, leave
   `{/* REVIEW(teaching): … */}` at the spot.
4. Verdict:
   - **approve:** add `review:teaching-ok`. If `review:correctness-ok` is also present and you
     made no changes beyond trivial wording, set `status: reviewed` and remove both tags. Do this
     only if `depth: full` and no `todo:*` or `REVIEW(` remains. If you changed sentences
     inside a proof, remove `review:correctness-ok` instead.
   - **changes requested:** add `review:changes-requested`, and keep `status: drafted`.

## Definition of done
- Both readings are done, and the verdict is recorded in the tags and the commit.
- `npm run check` passes.
- One commit: `node({{NODE_ID}}): review-teaching - <approve | approve with fixes | changes requested>`,
  whose body lists the issues and ends with `Session: <id>`.

## Self-check
- [ ] Did I read it as the target reader, without using knowledge from outside `requires`?
- [ ] Could that reader do the difficulty 2 exercises after reading?
- [ ] Could that reader say in a sentence why each main proof works?
- [ ] Did I check every term against where it is first defined, and every punchline for its setup?
- [ ] Did I leave the mathematical content unchanged?
- [ ] Am I a different session from the drafter?
