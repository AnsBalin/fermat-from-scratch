# Template: exercises

Placeholder: `{{NODE_ID}}`. Typically used on nodes tagged `todo:exercises`, or with fewer than 3 exercises.

---

You are doing an **exercises** pass on node `{{NODE_ID}}` of the FLT textbook. Improve and complete
its exercises. Do not change the rest of the body.

## Read first
1. `CLAUDE.md`, `CONTRACT.md` (the `<Exercise>`, `<Hint>` and `<Solution>` components, "Exercises"), and the exercise
   conventions in `docs/style-guide.md`.
2. `content/nodes/{{NODE_ID}}-*.mdx` in full, and the statements of the nodes in its `requires`.

## Steps
1. The status must be `drafted` or later. Read the node as a learner would, and list the 3 to 5
   ideas a reader must take away.
2. Make sure the set has:
   - 3 to 6 exercises in total;
   - at least one at difficulty 1, a direct check of the definition or statement;
   - at least one at difficulty 2, which uses the main idea in a new example;
   - at least one at difficulty 3, which shows a hypothesis is necessary, extends the result, or
     links forward to a later node;
   - concrete computations where the area allows them (small primes, explicit curves, explicit matrices).
3. Write a **complete** `<Solution>` for each exercise: a full argument, not just a hint. Check
   every computed number by calculation.
4. An exercise may use only the node itself and its `requires`. If an exercise needs more, put
   it in `recommended` and say so in the exercise text, or drop it.
5. Keep the `id` of every exercise you keep or rewrite; never reuse the id of one you drop (it stays
   retired). Give new exercises ids with `npm run tag-results -- --page {{NODE_ID}}`. Before you drop
   or weaken an exercise, check `npm run results -- --id <ID>`: a load-bearing exercise must stay.
6. Remove `todo:exercises` if it is present.
7. **Status rule:** if the node was `reviewed` or `polished`, adding or changing exercises sends
   it back to `drafted` and clears its review tags. Note this in the report.

## Definition of done
- 3 to 6 exercises with a spread of difficulty, each with a complete and correct solution.
- The rest of the body is unchanged.
- `npm run check` and `npm run build` pass.
- One commit: `node({{NODE_ID}}): exercises - <what>`.

## Self-check
- [ ] Does each exercise test something the node actually teaches?
- [ ] Is no exercise a disguised restatement of a proof already given in the text?
- [ ] Are the solutions correct, complete, and in glossary notation?
- [ ] Is nothing copied from textbook exercise sets? Inspired is fine; copied is not.
