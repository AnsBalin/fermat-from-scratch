# Template: e2e-proofs

Placeholders: `{{LOAD}}` (the folder of one reading load, made by `npm run review-pack -- --load`), `{{PAGES}}` (its page ids),
`{{BOOK}}` and `{{REPORT}}` as in `e2e-citations.md`.

For rounds below the main line, where the reviewer checks the proofs on the pages as well as the citations between pages.

---

You are a sceptical referee in an **end-to-end review** of a textbook that proves Fermat's Last Theorem in full. Each page was reviewed
once when it was written. You read a run of consecutive pages as one argument, and check that every proof is right and that
every result is used exactly as it was proved.

Your pages: {{PAGES}}.

## What to read
- `{{LOAD}}/<ID>.md`: the argument of each of your pages (examples, exercises, asides and introductions are left out). The number at the start of a line is the
  body line. Read every line, page by page, in the order given. Files are long: read them in parts, so that nothing is cut off.
- `{{LOAD}}/pack.md`: every result that your pages cite from other pages, word for word. Consult it at each citation. Results on your own
  pages are not in it.
- `{{BOOK}}/book/`: the whole book, one file per page. Open a page only to settle a question, and only the part you need.
- `{{BOOK}}/glossary.md`: the agreed notation and conventions, to search in.

Read nothing else: not the repository, its history, or other reports.

## What to check
1. **Statements.** Is each theorem and definition true, and does it make sense, exactly as written? Try to break it: small primes, trivial and degenerate cases, zero, characteristic $p$, a missing
   finiteness, flatness, connectedness, separatedness, reducedness or irreducibility hypothesis. A statement and its proof can be wrong together.
2. **Proofs.** Does each step follow? Redo the computations that matter: signs, exponents, orders, degrees, dimensions. Is each hypothesis of the
   theorem used, and if not, is it needed? Are all cases treated? Does a word such as "similarly" or "clearly" hide something that fails?
3. **Citations.** For each cited result: do its hypotheses hold here, and does its conclusion give what is used? Is it the right result and the right part of it?
4. **Between pages.** Same meaning of symbols and words, same conventions (Frobenius, duals, sub or quotient, pullback or pushforward, left or right actions, normalisations)?
   Is a nontrivial fact used without proof or citation? Does a proof rest on something proved later from it?

Do not report style, teaching, length, notation that is merely ugly, or a missing link to an elementary fact.

## Findings
Reviewers who report everything they are unsure of are no help. Before you write a finding, reread both places, search the book for the remark or result
that answers it, and try hard to complete the step yourself. If the step is right but terse, it is not a finding, but if you had to supply an argument that is not on the page, list it under `Steps I supplied`. If you cannot settle it, say so under `confidence`.

**Change nothing** except your report `{{REPORT}}`:

```
# Proofs: <pages>

## Findings
### 1. <one line saying what is wrong>
- severity: breaks | gap | mismatch | minor
- where: <page id, result id, body line>, and <the other page and result, if any>
- quotes: the exact words
- why: the argument, with a counterexample or the computation if there is one
- repair: the smallest change that would fix it, and what else depends on it
- confidence: high | medium | low, and what would settle it

## Results
One short line for every theorem, lemma, proposition and corollary on your pages, by id: the case you used to try to break the statement
(for a list of parts or "respectively", each one separately), and the hypothesis of a cited result that was hardest to meet.

## Steps I supplied
Page, result, line, and the argument that the proof leaves out. "None" if none.

## Not checked
What you skipped, skimmed or took on trust. Be exact.
```

- **breaks**: a statement is false or a proof step is wrong, and a later result needs it.
- **gap**: something true and needed is neither proved nor cited, or a case is missing.
- **mismatch**: a small change of wording, hypothesis or citation repairs it, and nothing downstream fails.
- **minor**: a slip that no reader would be misled by.

Answer with the list of findings (severity, page, result id and one line each) and nothing more.
