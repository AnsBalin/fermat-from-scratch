# House style

This guide sets the quality bar for every node. `CONTRACT.md` fixes the *format* (front matter,
section order, components); this file fixes the *writing*. When they disagree, the contract wins.
The exemplar at `docs/examples/sample-node-frey-curve.mdx` shows the bar in practice: read it
before writing your first node.

## 1. Who we are writing for

A motivated reader who has done some university mathematics and is willing to work, but who has
not met this topic before. They are reading on a screen, perhaps on a phone, often in short
sessions. They will skip to the node they need, so every node must make sense on its own once its
`requires` are understood.

## 2. Voice

- **Warm and precise.** Write as a good lecturer talks in office hours: unhurried, exact, kind.
  Precision is not coldness; warmth is not vagueness.
- **"We" by default.** "We now show that ..." brings the reader along. Use "you" sparingly, for
  direct invitations: "Before reading on, try the case $p = 3$ yourself."
- **Motivation before formalism.** Never open a section with a definition. First say what problem
  the idea solves, or what goes wrong without it.
- **Examples before generality.** Show $y^2 = x^3 - x$ before "let $E$ be an elliptic curve".
  The general statement should feel like a summary of something already seen.
- **Honest about difficulty.** If a step is hard, say so, and say why. If a node uses a result
  proved much later, say exactly which one and link it with `<Ref />`.
- **No hype, no apology.** Avoid "beautiful", "amazing", "deep" as unsupported adjectives; let the
  mathematics earn them. Avoid "it is easy to see", "obviously", "clearly", "trivially".
- **British or American spelling**: either, but consistent within a node. Default to British.
- **Reader language, not factory language.** The reader is reading a book, not our repository.
  Never use the project's internal words in text a reader sees: node, hub, stub, id, requires,
  status names (outlined, drafted), depth, "the graph". Say "this page", "this chapter", "here",
  "earlier", "later in the book", or name the page with `<Ref />`. The same goes for site
  chrome: labels, buttons and notices speak to readers.
- **Plain words.** "Use" not "utilise", "show" not "demonstrate", "so" not "thus" where it reads
  naturally. Short sentences. One idea per sentence when the idea is new.

## 2a. No squeeze

The goal is not information density. Text should read naturally, the way a careful person
writes when they want to be understood: full sentences, terms named outright, the small
computation done on the page. Writing it out costs words; pay them. If a page then runs past the
word limit, let the checker flag it rather than squeeze it or cut a proof.

1. **Write for the reader at this point on the page.** No term before its definition. If a word
   has not been defined yet, define it there or do not use it yet. This applies most of all to
   openings, which are tempted to preview the whole page.
2. **Plain statement before clever phrasing.** Say what is true in ordinary words first. Vivid
   shorthand ("kills", "hits", "sees", "remembers") is allowed only as a second phrasing of
   something already said plainly.
3. **Setup before punchline.** Name the objects, do the small computation, then make the
   observation. A remark such as "and $1 + 3 = 4$ is no accident" lands only after the reader
   has seen where $1$, $3$ and $4$ came from.
4. **One idea per sentence, and say why it matters.** A sentence that carries a fact and a
   consequence and an aside is three sentences. After a new fact, say what it is for.
5. **Openings invite rather than summarise.** Promise less, and make what you promise land. An
   opening that lists everything the page will do gives the reader nothing to hold.
6. **Read-aloud test.** If a good lecturer would not say it that way to a room of students,
   rewrite it.

> Squeezed: "Differentiation kills the constants and hits everything of degree at most 2, and
> $1 + 3 = 4$ is no accident."
>
> Written out: "Let $V$ be the space of real polynomials of degree at most $3$, which has
> dimension $4$, and let $D \colon V \to V$ be differentiation. The kernel of $D$ is the constant
> polynomials, of dimension $1$. The image is the polynomials of degree at most $2$, of dimension
> $3$. So $1 + 3 = 4$: this is the rank-nullity theorem at work."

## 3. Shape of a node

Each part of a page from the contract has a job.

| Section | Job | Typical length |
| --- | --- | --- |
| Opening (no heading) | Lead the reader in: the question, a guiding example, the picture a working mathematician carries, where it sits on the road to FLT. Plain prose that flows into the formal part. | Several paragraphs early in the book; one or two later on |
| Topic sections (free `##` headings) | The mathematics in reading order. Each `<Definition>` / `<Theorem>` is exact and self-contained; each `<Proof>` follows its statement directly and is complete and signposted (§5). Headings name the mathematics, never a block type. | statements as short as correctness allows; proofs see §5 |
| Examples | 2-4 worked examples, at least one that shows a hypothesis is needed | varies |
| Exercises | At least 3, with full solutions | see §6 |
| Where this leads | Which nodes use this and how, with `<Ref />` | 1-2 paragraphs or a short list |

Size: a node is read in 5 to 90 minutes (`est_minutes`). A page is a textbook chapter, so do not
be aggressive about length. Past about 3000 words of prose the checker flags the page; leave it
whole, do not trim it to fit, and report it. The owner decides whether to split.

Paragraphs: 2-6 sentences. A paragraph that runs past about 120 words almost always contains two
ideas; split it. Display any formula the reader must look at twice.

## 4. Mathematics on the page

- **Notation** follows `docs/glossary-of-notation.md`. If you need a symbol it does not list, add
  it there in the same session, then use it. Never let two nodes use one symbol for different
  things without a sentence warning the reader.
- Restate the local notation at the top of the first topic section ("Throughout, $p$ is
  an odd prime and ..."). A reader arriving from search should not have to hunt.
- KaTeX only: `$...$` inline, `$$...$$` display. No `\newcommand` in node files; shared macros live
  in the site's KaTeX config and are listed in the glossary.
- Use `\colon` for maps ($f \colon X \to Y$), `\mid` for divisibility, `\coloneqq` for definitions,
  `\operatorname{Gal}` style for named operators, `\mathbf{Q}` for the rationals (blackboard bold
  $\mathbb{Q}$ is the glossary's choice if it says so; follow the glossary).
- Do not start a sentence with a symbol. "The integer $n$ is odd", not "$n$ is odd."
- Punctuate displayed equations as part of the sentence.
- Number only displays that are referred to later, with `\tag{1}`.
- Write out quantifiers in words in prose ("for every prime $\ell$"); keep $\forall$, $\exists$
  for displayed logic.

## 5. Proofs

Full proofs everywhere (contract, depth policy). A proof is an explanation, not a certificate.

1. **Name the key idea first.** Open with one sentence: "The idea is to compare the discriminant
   with the conductor." A reader who only remembers that sentence should be able to rebuild the
   proof.
2. **Signpost.** For proofs longer than a paragraph, say the plan ("We prove (a) and (b) in turn;
   (b) is where coprimality is used") and mark steps with bold run-in heads: **Step 1.**
3. **Say where each hypothesis is used.** If a hypothesis is never used, either it is not needed
   or the proof is wrong. Both are worth knowing.
4. **No "clearly".** Replace it with the reason, however short: "since $\ell \nmid B$".
5. **Computations:** show enough intermediate lines that a reader with pencil can check each one
   in under a minute. Long routine algebra may go in a collapsible `<Aside kind="note">` but must
   still be there.
6. **Length:** each proof block should be readable in one sitting, roughly under 40 lines. Longer
   arguments are split into lemmas, each with its own `<Theorem>` and `<Proof>`. Put each proof
   right after its statement where the page allows; otherwise give it `of="<id>"`.
7. **Cited results** from later in the graph: state them precisely in the text, link the exact
   result with `<Ref id="<result id>" />` (not only its page), and list its page in `requires` (or `recommended`, if the use is not essential).
8. End with the reason the conclusion follows, not with "and we are done".

## 6. Exercises

- **At least 3 per node**, typically 4-6. Every exercise has a `<Solution>` with a complete
  solution written to the same standard as a proof in the body.
- **Difficulty** (`difficulty="1|2|3"`):
  - 1: check understanding; a direct computation or unwinding of a definition. 5 minutes.
  - 2: needs an idea, but one suggested by the node. 15-20 minutes.
  - 3: needs a new idea or combines several nodes. Up to an hour. Offer a hint if the idea is
    not standard.
- **Hints** go in `<Hint>` blocks after the statement and before the `<Solution>`, never as
  plain "*Hint.*" text. A second hint may say more than the first; each opens on its own.
- Set `about="<result id>"` when the exercise practises a particular theorem or definition.
- **Mix**: each node should have at least one computational exercise, one conceptual exercise
  ("why is the hypothesis needed?", "what goes wrong if ...") and one proof.
- Prefer exercises whose answer is *useful later*; say so in the solution ("We will use this in
  <Ref id="..." />").
- Numerical answers must be checked by computer before publication; say in the commit message
  which ones were checked. Never write "(checked by computer)" or similar in the page text: the
  reader should see the reasoning or the computation, and the commit records the verification.
- No exercise that is merely the next lemma of the body with the proof removed, unless the body
  explicitly leaves it as an exercise and the solution is complete.

## 7. Figures and interactives

### 7.1 The figure test

Every draft asks, section by section: **can this be shown as a picture that adds something the
mathematics alone does not give?** A figure earns its place only if it is strictly additive: it
gives an intuition, or shows a structure, faster or more fully than the text can. It never just
repeats the text, and it is never decoration.

Kinds of content that usually pass:

- **A shape or configuration**: a lattice and a fundamental parallelogram, the fundamental domain
  of $\mathrm{SL}_2(\mathbb{Z})$, a curve with a node or a cusp, a Newton polygon.
- **A structure seen all at once**: a subgroup or subfield lattice, the Galois correspondence as two
  mirrored lattices, a commutative diagram, primes of $\mathbb{Z}[i]$ lying over primes of $\mathbb{Z}$.
- **Many cases at once**: all the cosets of a subgroup, all residues mod $n$, all the points of a
  curve over $\mathbb{F}_p$.
- **A process**: the steps of Euclid's algorithm, a descent, a reduction.
- **A dependence the reader would otherwise have to imagine**: the curve going singular as
  $\Delta \to 0$.

What fails: a slider over a parameter whose effect teaches nothing; a picture of an object the
reader can already see from its definition; a flowchart of a proof that is clearer as prose.

Expect many figures in the early units and fewer later, but do not stop asking. Advanced material
still has strong static pictures: commutative diagrams, ramification, reduction types, the
modular curve and its cusps.

### 7.2 Static first

Prefer a **static diagram**. Use an **interactive** only when the insight comes from changing
something and watching what stays the same or what moves: a dependence, a symmetry, a search
over cases. If one well-chosen static diagram (or a row of two or three small ones) says it, draw
that instead.

### 7.3 Static diagrams

Draw them in TikZ, with `<Diagram>`:

1. Write the picture in `content/diagrams/<page id>-<slug>.tikz`: one `tikzpicture` environment and
   nothing else. Optional first lines `% libraries: arrows.meta, calc` and `% packages: tikz-cd`.
2. Use only the named colours `ink`, `muted`, `rule`, `accent`, `accentsoft`, `derived`,
   `derivedsoft`, `paper`. They become the site's colours, so the diagram works in dark mode.
   `accent` marks the thing the caption is about; `derived` marks what is built from it; `muted`
   is for context (axes, labels).
3. Run `npm run diagrams`. It renders the changed sources to `site/src/diagrams/*.svg` with TeX
   compiled to WebAssembly (no LaTeX install). Commit the `.tikz` and the `.svg` together;
   `npm run check` fails if they disagree.
4. Place it with `<Diagram name="00AC-subgroups-dih4" alt="what it shows">caption</Diagram>`.

Labels are typeset by TeX in Computer Modern, the same family as the site's maths. Use the
glossary's notation in labels, exactly as in the text. Lay a diagram out at about 12 cm wide or
less, so it stays readable on a phone. Never encode meaning by colour alone: add a frame, a dash
pattern, a shape or a label too.

### 7.4 Interactives

Build one only after a static diagram has been considered and found wanting (§7.2). Then:

- **One idea, a question, a reason.** Frame it with `question` (what to try, shown after
  "Try it.") and `caption` (what the reader should have seen). Show *why* the result holds where
  you can, not only the result: the orbit figure should sort the symmetries into equal groups,
  not just print two numbers.
- **Move the object, not a control panel.** Drag the point, the line, the integer. Use a slider
  or a preset button only for a parameter the reader cannot grab.
- **Typeset every readout** with the kit's `Tex` or `Readout`, never Unicode maths in a sans font.
- **Use the kit** (`site/src/components/interactives/kit/`): `useHandle` for drag and keyboard,
  `Tex`/`Readout` for maths, `useWidth` for sizing. Add to the kit only when a second figure needs
  the same thing.

Every interactive must also:

- **Have a text alternative**: a short paragraph in the node, next to the `<Interactive>`, saying
  what the reader would see and conclude. The node must make complete sense with JavaScript off.
- **Work by keyboard**: every control reachable by Tab, draggable points movable by arrow keys
  once focused, visible focus ring. Make key steps meaningful (the next fraction, a whole turn).
- **Be colour-blind safe**: never encode meaning by colour alone; add shape, dash pattern or a
  number.
- **Respect `prefers-reduced-motion`**: no auto-playing animation.
- **Be exact where it claims to be**: integer arithmetic uses `BigInt`; finite field arithmetic is
  exact; floating point is used only for drawing.
- **Announce changes** that matter in an `aria-live="polite"` region (`Readout` does this).
- Load fast: no framework inside the core maths; a widget under about 50 KB of its own code.

Prototype widgets live in `/prototypes/*.html` (see `prototypes/README.md`) and are ported to React
islands registered by name.

### 7.5 Captions

Figures are numbered automatically per page ("Figure 1."); never type the number. A caption says
what to notice, not what the figure is ("The chord through $P$ and $Q$ meets the curve a third
time" rather than "Figure of the group law"). `<Figure src caption />` remains for the rare
picture that is not a TikZ diagram.

## 8. Typography

- **Text font:** STIX Two Text (OFL), self-hosted as WOFF2 by the site. Fallback stack:
  `"STIX Two Text", "STIXGeneral", "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif`.
- **Mathematics:** KaTeX. KaTeX's HTML output uses its own bundled fonts (it cannot load an
  arbitrary OpenType math font), so we scale `.katex` to `1.06em` to match the STIX x-height. Its
  MathML layer, used by screen readers and native MathML rendering, gets
  `math { font-family: "STIX Two Math", math; }`. If the site later switches to a MathML-first
  renderer (for example Temml), STIX Two Math becomes the visible maths font with no content change.
- **Sans (UI chrome, interactives' controls, captions if desired):** `system-ui, sans-serif`.
- **Measure:** body text column `max-width: 68ch` (about 65-75 characters per line). Displays and
  interactives may break out to about `90ch`.
- **Sizes:** body `1.125rem` (18 px) at line-height 1.6; small text `0.9rem`; `h1` 2.2rem,
  `h2` 1.5rem, `h3` 1.2rem, all in STIX Two Text semibold, no all-caps headings.
- **Light and dark:** both are first class, chosen by `prefers-color-scheme` with a manual toggle.
  Light: ink `#1d1c1a` on paper `#fbfaf7`. Dark: ink `#e8e6e1` on `#16171a`. Never pure black on pure
  white.
- **Palette** (Okabe-Ito based, checked for deuteranopia/protanopia/tritanopia):
  blue `#0072B2` (dark: `#56B4E9`), vermilion `#D55E00` (dark: `#F0A04B`),
  bluish green `#009E73` (dark: `#3CC79A`), reddish purple `#CC79A7`, grey `#6b6b6b`
  (dark: `#9a9a9a`). Blue is the default accent; vermilion means "attention / result"; green
  means "OK / verified".
- Theorem-like boxes: a thin left rule in the accent colour, no heavy backgrounds. Proofs end with
  a right-aligned ∎.
- Contrast: all text at least WCAG AA (4.5:1) against its background in both themes.

## 9. Common mistakes

- Opening with a definition or a list of notation, before saying why anyone would care.
- Squeezed prose (§2a): a term used before it is defined, an aside packed into a clause, a
  punchline ("... is no accident") before the computation it refers to.
- "It is easy to see", "clearly", "obviously", "one can show" (then show it, or link to it).
- A proof that uses a hypothesis silently, or a hypothesis that is never used.
- Mixing conventions with a neighbouring node (sign of the discriminant, $\mathbf{Z}_p$ vs
  $\mathbf{Z}/p$, left vs right actions) without saying so.
- Exercises without solutions, or "solutions" that only give the answer.
- Formulas copied from memory and not checked. Every nontrivial identity in a node should have been
  checked by hand *and*, when it is a computation, by computer algebra.
- Closely paraphrasing a textbook. Read, close the book, then write. Cite it in `sources`.
- Interactives that only work with a mouse, or that are decoration.
- Historical claims with wrong dates or attributions. Check them, and put history in
  `<Aside kind="history">` so it does not interrupt the logic.
- Overlong nodes. If you need a second long, independent argument, it is a second node.

## 10. Review checklist

A reviewer moving a node from `drafted` to `reviewed` ticks every line.

**Contract**
- [ ] Front matter validates against `schema/node.schema.json`; id matches filename.
- [ ] Sections are the contract's, in order; no others at `##` level.
- [ ] Every `<Ref id>` points to an existing node; `requires` is minimal and complete.

**Mathematics**
- [ ] Every definition and statement is exact, with all hypotheses.
- [ ] Every `<Definition>` block holds only the definition (§11.2); commentary is in the prose around it.
- [ ] Every proof is complete (or, for `depth: sketch`, clearly marked as a sketch).
- [ ] Each hypothesis is used, and the place where it is used is visible.
- [ ] Every formula and numerical example has been checked (say how in the review note).
- [ ] Notation agrees with `docs/glossary-of-notation.md`.

**Teaching** (see §11; these are judgement calls, not boxes to tick)
- [ ] The opening leads a reader who knows only `requires` into the node, without unexplained
      jargon, and flows into the formal part without a signposted "why" heading.
- [ ] The amount of informal motivation suits the node: generous early in the book, lighter later.
- [ ] Examples come before the general definition or theorem where that helps the reader.
- [ ] A proof whose idea is not evident from its first lines says the idea in words first.
- [ ] No "clearly", "obviously", "it is easy to see".
- [ ] The tone is a careful teacher's: no chumminess, no forced questions, no filler.
- [ ] No squeeze (§2a): no term is used before its definition, and no punchline comes before
      its setup. Shorthand only follows a plain statement. Sentences read aloud naturally.
- [ ] At least 3 exercises, mixed types and difficulties, all with full solutions.

**Presentation**
- [ ] Paragraphs and proofs within the lengths above; no wall of symbols.
- [ ] Each section was put to the figure test (§7.1); each figure is strictly additive.
- [ ] Each interactive has a question, a caption, a text alternative, keyboard support,
      colour-blind-safe encoding and reduced-motion behaviour.
- [ ] Figures have captions that say what to notice.

**Licence**
- [ ] Original writing; sources cited; no CC BY-SA or GFDL text; Lean excerpts short and attributed.

## 11. Teaching moves

What separates a correct node from one a reader learns from. These are not rules to apply in every
node: they are moves a good expositor reaches for when the reader needs them. A drafter or reviewer
uses judgement about how much of each a node needs, and should favour longer or shorter stretches
of informal teaching as the material demands. They draw on writers known for clear exposition: Tao
("soft words and hard arguments"), Gowers (examples first), Halmos (write for one reader; plan the
notation), Baez (hook early; show the struggle), Thurston (many mental models of one idea), Serre and
Conrad (mechanics), Matuschak and Nielsen (questions inside the text). A good model for the overall
shape is Charles Pinter's *A Book of Abstract Algebra*: each chapter opens conversationally, then
settles into definitions and proofs written formally. Links are in the project's research doc; none
of their text is reproduced here.

### 11.1 The opening

- **Let the prose do the work, not the headings.** A node starts with unheaded prose, not a
  "Why this matters" section. The reader should feel led into the subject, the way a good chapter
  begins, rather than being told that motivation is now being supplied.
- **Start with something the reader can grasp.** A question, a puzzle, a small computation, or a
  plain statement of the problem the node solves, in terms the reader already has. Name-dropping
  what comes much later ("Galois representations are homomorphisms ...") tells a newcomer nothing;
  save it for "Where this leads", or say it in plain words.

  > Weak: "The proof of FLT is full of groups. The Frey curve's points form a group, its
  > $p$-torsion carries a Galois action, ..."
  >
  > Better: "On a twelve-hour clock, nine hours after eight o'clock it is five o'clock. A triangle
  > cut from card can be put back in its outline in six ways, and doing two of these moves in a
  > row is again one of the six. What do the two have in common?"

- **Work a concrete case before the general one** when it helps, so the definition reads as a
  summary of something already seen.
- **Taper as the book goes on.** Early nodes are read by people meeting proofs and abstraction for
  the first time and deserve a generous opening. By the time the reader reaches modular forms or
  deformation rings they have the habits, and a short paragraph of orientation followed by formal
  definitions and proofs is often the right shape. Not every definition or proof needs its own
  informal preamble.

### 11.2 Definitions and statements

- **A definition block holds only the definition.** Inside `<Definition>` go the setting, the
  conditions, the notation introduced, conventions for boundary cases, and formulas that fix the
  object. A short restatement ("that is, ...") may stay when it helps to read a condition, and so may
  a clause that says what kind of object is defined ("a subgroup of $G$"). Everything else goes in the
  prose before or after the block: motivation, warnings, examples, consequences ("so ...", "in
  particular ..."), pointers ahead ("we show below ...") and reasons why the object exists, is unique
  or does not depend on a choice. If a later proof needs such a fact, state it as a result, or prove
  it in the prose next to the definition.
- **Explain hypotheses that are not self-evident.** Where a hypothesis matters, show what goes
  wrong without it, with a counterexample when one exists.
- **A second view helps for central ideas**: a picture and a formula, or a computation and a
  structural reason. Use it where the idea is hard, not everywhere.
- **Notation earns its place.** Introduce a symbol only if it is used at least twice.
- **Recalling notation is a judgement call, made per unit, not per page.** When a unit first uses
  notation that another unit defined and that a reader may not carry with them (for example
  $\bar a$ for a residue class, met in number theory and then used in Groups), recall it once in a
  clause with a `<Ref>` to where it is defined. Later pages of the same unit need not repeat it,
  unless it has been long out of use. Do not recall what every reader at that level knows ($\mathbb{Z}$,
  $\gcd$), and advanced units need not recall undergraduate notation; cite a specific theorem when
  one is used. This is guidance, not a rule to apply mechanically: do not overcorrect.

### 11.3 Proofs: soft words, hard arguments

- **Say the idea when it is not obvious.** For a proof whose strategy is not evident from its first
  lines, one or two plain sentences first, then every step. Deal with degenerate cases
  ($a = b = 0$, $n = 1$) after the idea, or set them aside in the statement. A short routine proof
  needs no preamble.

  > Weak: "If $a = b = 0$, then $\gcd(a, b) = 0 = a \cdot 0 + b \cdot 0$ ..."
  >
  > Better: "Take the smallest positive combination $ax + by$. Dividing $a$ by it leaves a
  > remainder that is again a combination, and smaller, so the remainder must be $0$."

- **Show the struggle when it teaches.** If there is an obvious first attempt that fails, and its
  failure is where the key idea comes from, show it briefly.
- **Spend words where the difficulty is.** Routine steps can be brief. The hard step gets its own
  paragraph. Never hide it behind "a computation shows" or "one checks".
- **Construct before naming.** Do not say "the map" or "the isomorphism" before it has been built.
  Flag every identification, and say what each constant depends on.

### 11.4 Tone

- **A careful teacher, not a host.** Warm and plain, never chummy. No "let's dive in", "you might
  be wondering", "pretty cool, right?", exclamation marks or jokes. Rhetorical questions are fine
  when they are the question a reader would really ask, and sparing.
- **Formal parts read formally.** Once the opening has done its job, definitions, statements and
  proofs are written in the register of a good textbook.

### 11.5 Keeping the reader active

- **Quick checks, where they help.** After an idea that the reader should test before going on,
  a short question they can answer in under a minute, with a hidden answer:

  ```mdx
  <Exercise kind="check">
  Is $\gcd(12, 18)$ a combination $12x + 18y$? Find $x$ and $y$.
  <Solution>$6 = 12 \cdot (-1) + 18 \cdot 1$.</Solution>
  </Exercise>
  ```

  They are optional, not counted among the exercises, and carry no difficulty. Zero is fine.
- **Interactives make a claim.** Introduce each one with a question or a prediction, and say
  afterwards what the reader should have seen. A widget that is a sandbox with no question is
  decoration.

### 11.6 Endings

- "Where this leads" says briefly what the node bought us and which later node spends it.
