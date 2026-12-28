// Unit tests for the TeX helpers. Run by `npm test` (Node strips the types).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { texToPlain, renderInlineTex, splitTex } from './tex.ts';
import { splitTrailing, splitLeading } from './rehype-math-nowrap.mjs';
import { normaliseDisplayMath } from './display-math.mjs';

test('texToPlain: common macros become Unicode', () => {
  assert.equal(texToPlain('Over $\\mathbb{Q}$ and $\\mathbb{F}_p$'), 'Over ℚ and 𝔽ₚ');
  assert.equal(texToPlain('$\\Gamma_0(N)$'), 'Γ₀(N)');
  assert.equal(texToPlain('$a^n+b^n=c^n$'), 'aⁿ+bⁿ=cⁿ');
  assert.equal(texToPlain('$n \\ge 3$'), 'n ≥ 3');
  assert.equal(texToPlain('$p\\ge5$'), 'p ≥ 5');
  assert.equal(texToPlain('$\\bar\\rho_{E,p}$'), 'ρ̄_(E,p)');
  assert.equal(texToPlain('$\\bar{\\rho}$'), 'ρ̄');
  assert.equal(texToPlain('$G_\\mathbb{Q}$'), 'G_ℚ');
  assert.equal(texToPlain('$(\\mathbb{Z}/n)^\\times$'), '(ℤ/n)ˣ');
  assert.equal(texToPlain('$\\mathfrak{p}$, $\\mathcal{O}$'), '𝔭, 𝒪');
  assert.equal(texToPlain('$a \\equiv 3 \\pmod 4$'), 'a ≡ 3 (mod 4)');
  assert.equal(texToPlain('$S_2(\\Gamma_0(2)) = 0$'), 'S₂(Γ₀(2)) = 0');
  assert.equal(texToPlain('$\\mathrm{GL}_2$'), 'GL₂');
  assert.equal(texToPlain('$\\frac{1+\\sqrt5}{2}$'), '(1+√5)/2');
  assert.equal(texToPlain('$\\ell \\nmid N$'), 'ℓ ∤ N');
});

test('texToPlain: text outside maths is kept, escaped dollars too', () => {
  assert.equal(texToPlain('Costs \\$5, not $x$'), 'Costs $5, not x');
  assert.equal(texToPlain('No maths here'), 'No maths here');
  assert.equal(texToPlain('A lone $ sign'), 'A lone $ sign');
  assert.equal(texToPlain(undefined), '');
});

test('renderInlineTex escapes text and renders maths', () => {
  const html = renderInlineTex('a <b> & $x^2$');
  assert.match(html, /^a &lt;b&gt; &amp; <span class="math-glue math-nw"><span class="katex">/);
  assert.doesNotMatch(html, /katex-error/);
  assert.deepEqual(
    splitTex('$a$ and $$b$$').map((p) => p.math),
    [true, false, true],
  );
});

test('normaliseDisplayMath fixes $$ that is not on its own lines', () => {
  assert.equal(normaliseDisplayMath('$$x^2$$\n'), '$$\nx^2\n$$\n');
  assert.equal(normaliseDisplayMath('$$\na = b $$\nnext'), '$$\na = b\n$$\nnext');
  assert.equal(normaliseDisplayMath('  $$ y $$.\n'), '  $$\n  y.\n  $$\n');
  // canonical form, inline $$ and table rows are untouched
  for (const s of ['$$\nx\n$$\n', 'mid $$x$$ line\n', '| $$x$$ | y |\n', '<Theorem name="$$x$$">\n']) {
    assert.equal(normaliseDisplayMath(s), s);
  }
  // code is ignored
  const code = '```\n$$x$$\n```\n';
  assert.equal(normaliseDisplayMath(code), code);
});

test('inline maths is glued to the punctuation and suffixes stuck to it', () => {
  const html = renderInlineTex('If ($n \\ge 3$). The $2p$-th power, $x$\u2019s.');
  assert.match(html, /<span class="math-glue math-nw">\(<span class="katex">/);
  assert.match(html, /<\/span>\)\.<\/span> The /);
  assert.match(html, /<\/span>-th<\/span> power/);
  // a long formula with nothing attached is not wrapped, so it may break inside
  const long = renderInlineTex('see $\\rho\\colon G_{\\mathbb Q} \\to \\mathrm{GL}_2(\\mathbb F_p)$ here');
  assert.doesNotMatch(long, /math-glue/);
});

test('splitTrailing and splitLeading take only attached characters', () => {
  assert.deepEqual(splitTrailing('. Then'), ['.', ' Then']);
  assert.deepEqual(splitTrailing('-th power'), ['-th', ' power']);
  assert.deepEqual(splitTrailing(' and'), ['', ' and']);
  assert.deepEqual(splitTrailing('\u2013$b$'), ['', '\u2013$b$']);
  assert.deepEqual(splitLeading('for all ('), ['for all ', '(']);
  assert.deepEqual(splitLeading('for all '), ['for all ', '']);
});
