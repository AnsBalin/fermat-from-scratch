# Template: outline (stub → outlined)

Placeholder: `{{NODE_ID}}`.

---

You are doing an **outline** pass on node `{{NODE_ID}}` of the FLT textbook. Turn its stub into a
complete bullet outline that a drafting session can write up without having to think about the
structure.

## Read first
1. `CLAUDE.md`, `CONTRACT.md` ("Body structure", "Status meanings"), `docs/style-guide.md`, and
   `docs/glossary-of-notation.md`.
2. `content/nodes/{{NODE_ID}}-*.mdx`.
3. The `<Definition>` and `<Theorem>` statements of every node in its `requires`, and the
   titles of the nodes that require it, which are its consumers.
4. Its `sources` and its `lean` declarations. Use them for the structure and the exact hypotheses.
   Do not copy their wording.

## Steps
1. Check the entry criteria. The status must be `stub`. If the node clearly needs more than 60
   minutes or proves several independent results, stop. Add the tag `needs-split`, commit only
   that change, and report it.
2. Under each contract heading that applies, write bullets:
   - **Opening** (no heading, above the first `##`): where the node sits on the road to `0000`,
     naming the consumers by `<Ref>`, and the guiding example or picture. Note how much informal
     lead-in the node needs (more early in the book, less later).
   - **Definitions / Statement** (planning headings; the draft pass turns them into topic
     headings): the exact definitions and the precise statements, with every
     hypothesis, in glossary notation. Write these in full sentences and LaTeX now, because they
     are the contract with the other nodes.
   - **Proof:** a numbered step-by-step plan. Each step names the `<Ref>` it uses and the key
     idea. Mark any step you are unsure about with `TODO(verify)`.
   - **Examples:** 2 or 3 planned examples, including a non-example or a case showing a hypothesis is needed.
   - **Exercises:** 3 to 6 planned exercises, each one line with its difficulty (1 to 3).
   - **Where this leads:** the consumers, and what each one uses from this node.
3. Reconcile the edges. Every node used in the outline must be in `requires`, and every node in
   `requires` must be used. You may add or remove edges to **existing** nodes only. If a concept
   has no node, record it as a `needs` entry (see CONTRACT.md, "Needs": reuse a key from
   `npm run needs` if one fits) and put a `{/* NEEDS: <key> */}` marker in the outline bullet that
   uses it. Do not stop: the outline goes ahead with the concept named in words.
4. Re-estimate `est_minutes`. Sharpen the `summary` if needed.
5. Set `status: outlined`.

## Definition of done
- Every applicable section has substantive bullets. The statements are exact and in glossary notation.
- The proof plan has no step marked "standard", unless it is a `<Ref>` to a node.
- `npm run check` passes.
- One commit: `node({{NODE_ID}}): outline - <short what>`.

## Self-check
- [ ] Would a drafter who knows only the prerequisites be able to write the proof from my plan?
- [ ] Is every hypothesis in the statement needed, and is it used in the proof plan?
- [ ] Did I avoid conflicting with glossary notation (including the Frobenius convention and the normalisations)?
- [ ] Do the exercises cover the main idea, with at least one at difficulty 1 and one at 3?
- [ ] Are the `requires` edges minimal and complete?
