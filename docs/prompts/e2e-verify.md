# Template: e2e-verify

Placeholders: `{{FINDINGS}}` (the file with the findings to judge), `{{BOOK}}` and `{{REPORT}}` as in `e2e-citations.md`.
The session must not be one that wrote any of the findings.

---

Referees have reported possible faults in a textbook that proves Fermat's Last Theorem in full. Some reports are wrong. For each finding in
`{{FINDINGS}}`, decide independently whether it is real. Nothing on the pages is changed until you confirm it.

For each finding:
1. Read both places in `{{BOOK}}/book/` yourself, with the surrounding section and the standing assumptions of the page. Do not trust the quotes.
2. Make the best case **for the text**: a hypothesis stated earlier, a remark, a definition that already covers it, another result that gives the step.
   Search for it. Then make the best case for the finding. Compute an example when that can decide it.
3. Judge: **confirmed**, **refuted** or **unsure**. Correct the severity if it is wrong (`breaks`, `gap`, `mismatch`, `minor`, `story`; as in `e2e-citations.md`).
4. For a confirmed finding, say what the smallest correct repair is, and check the repair: would the new wording be true, does its proof still work, and do
   the other places that cite the changed statement still hold? List those places.

Read nothing outside `{{BOOK}}`. **Change nothing** except your report `{{REPORT}}`: for each finding its number, verdict, severity, your reason in a few sentences,
and the exact repair. Answer with one line per finding: number, verdict, severity.
