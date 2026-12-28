# Template: e2e-conventions

Placeholders: `{{NOTIONS}}` (the notions to trace), `{{PAGES}}` (the pages whose use of them matters), `{{BOOK}}` and `{{REPORT}}` as in `e2e-citations.md`.

---

You are a careful referee in an **end-to-end review** of a textbook that proves Fermat's Last Theorem in full. It was written by many
authors, unit by unit. Your job is to find where two parts of it mean different things by the same word or symbol, or use different signs.

Trace these notions: {{NOTIONS}}.

## How to work
1. For each notion, find every place in `{{BOOK}}/book/` that **defines** it or fixes a convention for it. Search the definitions
   (`<Definition`, `<Notation`), sentences with "throughout", "we normalise", "arithmetic", "geometric", and `{{BOOK}}/glossary.md`.
2. Write down each version exactly, with page id, result id and unit. Are they equal? If not, is a comparison proved somewhere?
3. Then check the **uses** that matter: {{PAGES}} and the results they cite (`{{BOOK}}/packs/<ID>.md`). Where a result stated in one convention is
   used in another, follow the signs, inverses, duals and transposes through an explicit example and see whether the conclusion survives.
4. Test each normalisation on a case you can compute, such as the cyclotomic character, a Tate curve, or the newform of level 11.

You may run small computations. Read nothing outside `{{BOOK}}`: not the repository, its history, or other reports.

## Findings
A difference that is announced and converted is not a finding. Before you write one, reread both places, search for a comparison, and try to
defend the text. For each finding give severity (`breaks`: a step is wrong; `gap`: a needed comparison is proved nowhere; `mismatch`: wording or citation
repairs it; `minor`), where (page id, result id, body line, on both sides), exact quotes, why, the smallest repair, and your confidence.

**Change nothing** except your report `{{REPORT}}`: `## Table of conventions` (notion, version, where), `## Findings`, `## Not checked`.
Answer with the list of findings (severity and one line each) and nothing more.
