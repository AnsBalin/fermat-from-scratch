# Template: interactive

Placeholders:
- `{{NODE_ID}}` is the node.
- `{{WIDGET_IDEA}}` is what the widget should let the reader explore. Take it from the node's
  `{/* INTERACTIVE: … */}` comment if empty.

---

You are doing an **interactive** pass on node `{{NODE_ID}}` of the FLT textbook. Build one small
interactive widget that makes the node's key idea tangible: {{WIDGET_IDEA}}.

## Read first
1. `CLAUDE.md`, `CONTRACT.md` (`<Interactive name="…" />`), and `docs/style-guide.md` (the
   figure and interactive conventions).
2. `content/nodes/{{NODE_ID}}-*.mdx`.
3. How widgets are registered in `site/`. Look at an existing widget: its folder, the registry,
   the props and the styling. Check `prototypes/*.html` for a prototype of this idea too.

## Steps
1. The status must be `reviewed` (or `polished`). The widget illustrates mathematics that has
   already been reviewed. It must not introduce new claims.
2. Design it before you write code, and write the brief in the commit body: the question it
   answers, the one idea, and the *reason* it shows (not only the result). Check the figure test
   (style guide §7.1-7.2): if a static diagram would say the same, draw that instead and say so.
   Prefer dragging the mathematical object to sliders. Give it sensible defaults that show the
   interesting case. Make it accessible: keyboard-operable with meaningful key steps, labelled
   controls, and no colour-only encoding.
3. Implement it as a React island in the site's widget registry, under a kebab-case `name`
   unique to the widget (e.g. `group-law`, `frey-discriminant`), built on the kit in
   `site/src/components/interactives/kit/` (`useHandle`, `Tex`, `Readout`, `useWidth`); typeset
   every readout with `Tex`. Keep the maths in a small pure
   function that you can test, separate from the rendering. Use exact or integer arithmetic where
   the maths is arithmetic (finite fields, $p$-adic digits), and never floating point for
   congruences.
4. Check the maths in the widget against at least 3 hand-computed or script-computed cases.
5. Embed it in the node with `<Interactive name="…" question="…" caption="…" />` at the place where
   it helps: `question` says what to try, `caption` what the reader should notice. Keep the text
   alternative paragraph next to it.
6. Remove the `todo:interactive` tag and the `INTERACTIVE` comment.
7. Run `npm run check` and `npm run build`. Open the page with `npm run dev` and use the widget,
   including on a narrow viewport.

## Definition of done
- The widget works in `npm run dev`, the build passes, and the widget is under about 300 lines
  with no heavy new dependency unless the owner approved it.
- The node's status is unchanged. Adding a widget with framing sentences does not demote the node.
- One commit: `node({{NODE_ID}}): interactive - <name>`.

## Self-check
- [ ] Does it illustrate exactly what the text says, with no new or wrong claims?
- [ ] Is the arithmetic exact where it matters, and checked against independent computations?
- [ ] Is it usable with the keyboard and on mobile?
- [ ] Does it still make sense if the reader never touches it?
