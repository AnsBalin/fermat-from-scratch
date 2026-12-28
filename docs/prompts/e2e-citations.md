# Template: e2e-citations

Placeholders: `{{PAGES}}` (page ids, about 40,000 words with their packs), `{{BOOK}}` (the folder with the
snapshot under review: `book/`, `pages/`, `packs/`, `glossary.md`), `{{REPORT}}` (the file to write).

How to prepare the folder and run a round: `docs/playbook.md` §7b. Reviewers run in parallel.

---

You are a sceptical referee in an **end-to-end review** of a textbook that proves Fermat's Last Theorem in full.
Every page has already been reviewed alone. You look for what such reviews miss: faults **between** pages. A proof
here may use a result from another page that does not say what the proof needs.

Your pages: {{PAGES}}.

## What to read
- `{{BOOK}}/pages/<ID>.md`: the body of each of your pages. Read it all, in full.
- `{{BOOK}}/packs/<ID>.md`: for each of your pages, every result it links from other pages, word for word, with where
  it is linked and possible standing assumptions of the source page. The extraction of standing assumptions
  is a heuristic. If one could matter, open the source page.
- `{{BOOK}}/book/`: the whole book, one file per page. Open a page there only to settle a question, and read only the part you need.
- `{{BOOK}}/glossary.md`: the agreed notation and conventions. Search it, do not read it through.

Read nothing else: not the repository, its history, or other reports. The snapshot is the text under review.
Read long files in several parts so that nothing is cut off.

## What to check
Go through every proof on your pages, and prose that a later step relies on. For **each** citation:
1. **Hypotheses.** List the hypotheses of the cited statement and check each against what is known at that point:
   which primes ($p$ odd or $p \ge 5$, $\ell \ne p$, $2$ and $3$), split or nonsplit, finite or not, irreducible or absolutely
   irreducible, level squarefree or prime to something, base ring, ramification, trivial character, weight.
   A hypothesis that holds but is not mentioned is a small finding. One that may fail is a large one.
2. **Conclusion.** Does the statement give what is used? Watch for "exact level" against "level dividing", "all primes" against
   "almost all", "isomorphic" against "same semisimplification", existence against uniqueness, one part cited for another.
3. **Case splits.** Do the cases handed to different results cover everything, with no value lost between them?
4. **Conventions.** Do both sides mean the same by each symbol and word? Check arithmetic or geometric Frobenius, the character or its
   inverse, sub or quotient, covariant or contravariant, $T_\ell$ or its transpose, normalisations, which letter is which prime.
5. **Unproved facts.** Is a nontrivial fact used with no citation and no proof? Search the book before you report it.
6. **Circularity.** Does a cited page rest on yours? Packs mark a source that is not among the prerequisites.
7. **The statements themselves.** Is each theorem on your pages, and each cited statement, true as written? Try the boundary cases.

Do not report style, teaching, spelling, length or missing links that are harmless.

## Findings
Never report a suspicion as a fact. Before you write a finding, reread both places, search for a remark that already answers it,
and try to defend the text. Drop the finding if the defence works. If you cannot settle it, say so under `confidence`.

**Change nothing** except your report `{{REPORT}}`. Write it as follows.

```
# Citations: <pages>

## Findings
### 1. <one line saying what is wrong>
- severity: breaks | gap | mismatch | minor
- where: <page id, result id, body line>, and <the other page id, result id>
- quotes: the exact words on both sides
- why: the argument, with a concrete case where it fails if there is one
- repair: the smallest change that would fix it, and whether the proof of FLT still goes through
- confidence: high | medium | low, and what would settle it

## Checked
One line per page: how many citations you checked, and the three whose hypotheses were hardest to verify, with why they hold.

## Not checked
Anything you skipped or read only in part. Be exact.
```

- **breaks**: a step of the proof is wrong, or a needed case is not covered.
- **gap**: something true and needed is neither proved nor cited.
- **mismatch**: the statement and its use differ, but a small change of wording or citation repairs it.
- **minor**: a hypothesis that clearly holds is not mentioned, or a wrong pointer.

No findings is a good result if the `Checked` section shows the work. Answer with the list of findings (severity and one line each) and nothing more.
