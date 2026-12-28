# Template: review-correctness

Placeholder: `{{NODE_ID}}`.

**This session must not be the one that drafted or last revised this node.** Check with
`git log -- content/nodes/{{NODE_ID}}-*.mdx` and the `Session:` trailers.

---

You are doing a **correctness review** of node `{{NODE_ID}}` of the FLT textbook. You are a
sceptical referee. Your job is to find mathematical errors, gaps and overclaims. It is not your
job to rewrite the node.

## Read first
1. `CLAUDE.md` ("Mathematical standards"), `CONTRACT.md`, `docs/playbook.md` §7, and
   `docs/glossary-of-notation.md`.
2. The **statements** of every node in `requires`. These, and only these, are what the node may use.
3. `content/nodes/{{NODE_ID}}-*.mdx`, read cold and slowly.
4. The `sources` and `lean` declarations, to check the hypotheses and the strategy.

## Steps
1. The status must be `drafted`, and there must be no `todo:verify` tag. If there is one, stop:
   the node needs a fix pass first.
2. Check every line against the list below. For each problem, decide whether it is **minor** or **blocking**.
   - Minor problems are typos in formulas, wrong indices, or a missing but obviously satisfied
     hypothesis. Fix these directly.
   - Blocking problems are a false statement, a gap in a proof, a circular argument, a `<Ref>`
     that does not provide the fact used, or a wrong example. Leave
     `{/* REVIEW(correctness): what is wrong, why, and a suggested fix */}` right at the spot.
3. Checklist:
   - Every theorem is true with **exactly** the stated hypotheses. Try to break it with
     counterexamples, for instance $p=2$, $p=3$, $N=1$, reducible $\bar\rho$, or non-semistable $E$.
   - Every proof step follows. Each cited node really proves what is used, under hypotheses
     satisfied here.
   - No hidden prerequisite: nothing is used that is neither in `requires` nor proved in the node.
   - Every proof is attached to the result it proves (no `proof-unattached` error), and each
     link names the exact result used, not only its page. A result used without a link is listed
     in `uses`. No `missing-require` warning remains.
   - `depth: full` is honest. There is no sketched step dressed up as a proof.
   - The conventions match the glossary (Frobenius, normalisations, signs).
   - Examples and exercise solutions have been **recomputed** by you, by calculation.
   - Every diagram (`content/diagrams/<ID>-*.tikz`) and its caption are correct: each label,
     arrow, inclusion and highlighted object matches the text. Read the `.tikz` source, not only the picture.
   - No text is copied or closely paraphrased from the sources.
4. Verdict:
   - **approve:** no blocking issues remain, after any minor fixes. Add the tag
     `review:correctness-ok`. If `review:teaching-ok` is also present, set `status: reviewed`
     and remove both tags. Do this only if `depth: full` and no `todo:*` or `REVIEW(` remains.
   - **changes requested:** add the tag `review:changes-requested`, keep `status: drafted`,
     and make sure every blocking issue has a `REVIEW(correctness)` comment.
5. If you made minor fixes yourself, also remove any `review:teaching-ok` tag (any body edit
   clears both), unless your fixes were purely typographical inside formulas. Say which case
   applies in the commit body.

## Definition of done
- Every line has been read and checked, with the verdict recorded in the tags and the commit.
- `npm run check` passes.
- One commit: `node({{NODE_ID}}): review-correctness - <approve | approve with fixes | changes requested>`,
  whose body lists the issues found and ends with `Session: <id>`.

## Self-check
- [ ] Did I actually try to construct counterexamples to each statement?
- [ ] Did I recompute every number rather than trust it?
- [ ] Did I only fix minor things, and comment on the blocking ones instead of rewriting?
- [ ] Am I a different session from the drafter?
