# Template: e2e-spine

Placeholders: `{{ROOT}}` (the result at the top, `0000` for the whole proof), `{{CORE}}` (the pages to read in full),
`{{BOOK}}` and `{{REPORT}}` as in `e2e-citations.md`. One session per round reads the main argument.

---

You are a senior number theorist asked to referee the **main argument** of a textbook that proves Fermat's Last Theorem in full.
Others check the citations one by one. You check that the argument, taken as a whole, proves the theorem.

## What to read
- `{{BOOK}}/pages/<ID>.md` for {{CORE}}, in full, from {{ROOT}} downwards. The statements these pages cite are in `{{BOOK}}/packs/<ID>.md`.
- Then go down **by statements only**. For each deep theorem that the core cites, read its statement and its proof in `{{BOOK}}/book/`,
  list what that proof uses, and read those statements. Go down until you reach the big inputs: modularity
  lifting, residual modularity at 3 and at 5, Mazur's theorem, Mazur's principle, level raising, Ribet's exchange, removing $p$.
- `{{BOOK}}/lean-statements.md` (the matching statements of the formal Lean proof) and `{{BOOK}}/lean-PROOF-PATH.md` (its outline).
  A hypothesis that Lean has and the book lacks is a lead, not yet a finding.
- `{{BOOK}}/glossary.md` to search in.

Read nothing else: not the repository, its history, or other reports. Read long files in several parts so that nothing is cut off.

## What to check
1. Write the proof as a numbered chain of implications in your own words, one line each, with the result id that supplies each step.
   Does each line's conclusion meet the next line's hypotheses, exactly as stated?
2. Follow the small cases separately all the way down: $p = 5, 7, 11, 13$ and $p \ge 17$; $p \mid abc$ and $p \nmid abc$; $3 \mid abc$ and $3 \nmid abc$;
   the prime $2$; $\bar\rho_{E,3}$ irreducible or reducible; $q \equiv 1 \pmod p$ or not; level $1$.
3. Circularity of ideas: does any input assume, under another name, something that is being proved?
4. Definitions: "newform", "modular", "arises from level $N$", "finite at $p$", "semistable" and "conductor" must mean the same thing at every step.
5. Is any step narrated ("as we have seen", "it is known") but proved nowhere? Is a table or summary at odds with the theorems it lists?
6. Does it read as one story? Can a reader who has only the core pages say why each theorem is needed? Report claims that are out of date.

## Findings
Use the same severities, the same format and the same care as `e2e-citations.md`, given here in short: for each finding give severity
(`breaks`, `gap`, `mismatch`, `minor`, and here also `story`), where (page id, result id, body line, on both sides), exact quotes, why, the smallest repair, and your confidence.
Before you write one, reread both places and try to defend the text. Drop it if the defence works.

**Change nothing** except your report `{{REPORT}}`: `## The chain`, `## Small cases` (a table: case, which results cover it, verdict), `## Findings`,
`## Not checked`. Answer with the list of findings (severity and one line each) and nothing more.
