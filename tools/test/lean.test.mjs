// Finding Lean declarations in source text, and linking them. Run by `npm test`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leanDeclarations, leanUrl } from '../lib/lean.mjs';

const at = (text) => Object.fromEntries(leanDeclarations(text).map((d) => [d.name, d.line]));

test('namespaces, sections and dotted ends', () => {
  const d = at(`namespace A
namespace B.C
section
theorem one : True := trivial
end
end C
theorem two : True := trivial
end A.B
theorem A.three : True := trivial
def _root_.four := 4
`);
  assert.deepEqual(d, { 'A.B.C.one': 4, 'A.B.two': 7, 'A.three': 9, four: 10 });
});

test('comments and strings declare nothing', () => {
  assert.deepEqual(at('/- theorem a : x\n/- nested -/ theorem b : x -/\n-- theorem c : x\ndef s := "\ntheorem d : x"\nlemma e : x\n'), { s: 4, e: 6 });
});

test('attributes, to_additive, unnamed instances, fields and constructors', () => {
  const d = at(`namespace G
@[to_additive (attr := simp) add_x
  /-- about x -/]
theorem mul_x : p := q
@[to_additive Sum.y]
protected theorem Prod.y : p := q
instance : AddCommGroup W where
end G
structure S (n : ℕ) : Prop where
  /-- a field -/
  left : n = 0
  a b : ℕ
inductive T | r : T | s : T
class Late
    (n : ℕ) where
  deep : n = n
noncomputable irreducible_def f : ℕ := 0
alias ⟨u, _⟩ := v
`);
  for (const [name, line] of Object.entries({ 'G.mul_x': 4, 'G.add_x': 4, 'G.Prod.y': 6, 'G.Sum.y': 6, 'G.instAddCommGroup': 7, 'S.left': 11, 'S.a': 12, 'S.b': 12, 'T.r': 13, 'T.s': 13, 'Late.deep': 16, f: 17, u: 18 })) {
    assert.equal(d[name], line, name);
  }
});

test('links are pinned to a commit and encoded', () => {
  assert.equal(leanUrl({ repo: 'o/r', commit: 'abc' }, { path: 'M/A b.lean', line: 3 }), 'https://github.com/o/r/blob/abc/M/A%20b.lean#L3');
});
