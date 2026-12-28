# Template: polish (reviewed → polished)

Placeholder: `{{NODE_ID}}`.

---

You are doing a **polish** pass on node `{{NODE_ID}}` of the FLT textbook. Bring a reviewed node to
its final, published quality. **Do not change the mathematics.**

## Read first
1. `CLAUDE.md`, `CONTRACT.md`, `docs/style-guide.md` (typography, figures), and `docs/glossary-of-notation.md`.
2. `content/nodes/{{NODE_ID}}-*.mdx`, its prerequisites' titles and summaries, and the nodes that require it.

## Steps
1. Check the entry criteria. The status must be `reviewed`, and every node in `requires` must be
   at least `reviewed`. If `todo:interactive` is present, either an interactive pass must be done
   first, or you decide the widget is not worth it, remove the tag, and say why in the commit body.
2. Figures: for every `todo:figure` or `{/* FIGURE: … */}`, draw the diagram in TikZ as
   `content/diagrams/{{NODE_ID}}-<slug>.tikz`, render it with `npm run diagrams`, and place it with
   `<Diagram name="…" alt="…">caption</Diagram>` (style guide §7.3). The caption must say what to
   see. Redraw figures; never copy them from the sources.
3. Typography and style: apply the style guide. Check display versus inline maths, punctuation
   after displays, consistent theorem names, `\operatorname` for named operators, and glossary
   notation everywhere.
4. Prose: read it aloud against the no-squeeze principles (style guide §2a). Write out any
   term used before its definition, any punchline without its setup, and any shorthand with no
   plain statement before it. This changes wording only, never the mathematics.
5. Cross-links: the first mention of every concept from another node gets a `<Ref>`. Make sure
   "Where this leads" lists the **current** consumers (`grep -l '"{{NODE_ID}}"' content/nodes/*.mdx`)
   and what each one uses.
6. Front matter: tighten the `summary` (about 200 characters as read: a list of the concepts, or the one main theorem, with no "x, so y").
   Make `est_minutes` realistic. Make sure each `sources` entry is a reference key with a precise
   locator (chapter, section, theorem number),
   and `lean` names are filled where known.
7. Read the rendered page in `npm run dev`. Fix rendering problems such as overflowing displays,
   broken KaTeX or ugly line breaks.
8. Set `status: polished`.
9. If you find a mathematical error, **do not fix it here**. Set `status: drafted`, leave a
   `REVIEW(correctness)` comment, add `review:changes-requested`, and stop.

## Definition of done
- The page renders cleanly, figures are present, and links and front matter are up to date.
- The mathematical content is unchanged (compare with `git diff`).
- `npm run check` and `npm run build` pass.
- One commit: `node({{NODE_ID}}): polish - <what>`.

## Self-check
- [ ] Does `git diff` show no change to statements, proofs or solutions beyond typography?
- [ ] Is every figure original, captioned and readable in dark mode, if the site supports it?
- [ ] Does "Where this leads" match the current graph?
- [ ] Is the summary something a reader browsing the graph would understand?
