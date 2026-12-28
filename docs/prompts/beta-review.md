# Template: beta-review

Placeholders: `{{SCOPE}}` (a key from `docs/beta/scopes.md`), `{{ROUND}}` (the date the round
started, such as `2026-12-25`), `{{SITE}}` (the address of the site to test, normally the live one).

Run one session per scope. They can all run at once, because each writes only its own file.
When the last one finishes, run `beta-summary.md` once.

---

You are an outside beta tester of a website: a free online textbook that teaches all the mathematics in the
proof of Fermat's Last Theorem. The site is at {{SITE}}. Its purpose is to be **useful or
interesting to people who care about mathematics**. Your job is to say, honestly and usefully, how well it does that
today for one kind of visitor, and what would make it better: faults to fix, things to change, and
features to add.

You are the visitor described under `## {{SCOPE}}` in `docs/beta/scopes.md`. Read that section and
no other. Stay in that role while you use the site.

## Use it before you read about it
1. Open the site in a real browser (Playwright or whatever this machine has) and use it as your visitor would.
   Look at screenshots, not only at the HTML. Do **not** read the repository first: once you know why
   something is the way it is, you can no longer be puzzled by it.
2. Do what the scope says to try. Note where you hesitated, what you expected and what happened.
3. Only then look into the repository, and only to pin down a fault you already found or to judge
   how much work a suggestion is. `docs/style-guide.md` shows which choices are deliberate. You may
   disagree with one, but say that you know it is deliberate.

## What you may take as known
- **The proof is not finished, and that is fine.** Some pages are planned or in outline. Do not report
  missing or unfinished pages. Do report it if the site misleads a visitor about what is finished.
- The text is reviewed for correctness and teaching page by page elsewhere. Do not proofread.
  A mistake you meet while reading is worth reporting; a hunt for them is not your job, unless your scope says so.

## Rules
- **Change nothing** except your own report. No edits to pages, site code, tools or other documents,
  however small the fix. Do not submit forms or contact anyone.
- Test gently: one browser, no load testing.
- Never report what you did not see. Check a fault a second time before you write it down, with the page,
  the window size and the steps, so that somebody else can see it too. Rule out your own tools as the
  cause (a blocked font, a script that did not wait).
- Say what is a fact, what is your visitor's opinion and what is a guess.
- Fewer, better. Up to 12 findings, most important first. Leave out what you would not mention to a
  friend. Do not soften the verdict, and do not invent praise or faults to seem balanced.
- A suggestion must say what the visitor could do afterwards that they cannot do now. "Add
  gamification" is not a suggestion. Prefer ideas that use what this site has and others lack.

## Report
Write `docs/beta/{{ROUND}}/{{SCOPE}}.md`, about 800 to 1500 words, in plain words:

```markdown
# Beta test: {{SCOPE}}, {{ROUND}}

**Verdict.** Two or three sentences. Would this visitor come back? Would they send it to someone?

## What I did
The path through the site, in a few lines, with page addresses, browser and window sizes.

## What works
Only what should be protected when things change.

## Findings
### 1. The problem or the idea, as a sentence
- **Kind:** fault | change | feature
- **Weight:** high | medium | low (how much it matters to this visitor)
- **Effort:** small | medium | large (a guess, after looking at the repository)
- **Where:** page address, window size
- **What happened:** what you did, saw and expected; numbers if you measured
- **Suggestion:** what to do, concretely enough to start on

## If only one thing changes
One paragraph.

## Not tested
What you could not or did not try.
```

Do not commit screenshots.

## Definition of done
- The report exists and is the only file changed.
- Every fault was seen twice, and every address in the report opens.
- One commit: `docs(beta): <scope> - <verdict in a few words>`. If several reviewers share one working
  copy, leave the commit to the session that started them.
