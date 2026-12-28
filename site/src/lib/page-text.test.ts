import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pageText, type TextNames } from './page-text.ts';

const names: TextNames = {
  ref: (id, o) => o.text ?? (o.number ? `Lemma ${id}` : `name of ${id}`),
  unit: (id) => `unit ${id}`,
  label: (id) => ({ '0001': 'Lemma X 1.1', '0002': 'Exercise X 1.1' })[id],
  cite: (key, at) => `[${key}${at ? `, ${at}` : ''}]`,
  source: (s) => s,
};
const text = (s: string) => pageText(s, names);

test('statements are quoted under their number, proofs end with a tombstone', () => {
  assert.equal(
    text('<Theorem id="0001" name="Name" label="Lemma" source="ddt §1">\nLet $a \\lt b$.\n$$\nx\n$$\n</Theorem>\n\n<Proof uses="0001">\nBy <Ref id="0003" number />, done.\n</Proof>'),
    '> **Lemma X 1.1 (Name).** [ddt §1]\n> Let $a \\lt b$.\n> $$\n> x\n> $$\n\n**Proof.** By Lemma 0003, done. ∎',
  );
  assert.equal(text('<Proof of="0001" part="converse">x</Proof>'), '**Proof of Lemma X 1.1 (converse).** x ∎');
});

test('exercises keep their hints and solutions', () => {
  assert.equal(
    text('<Exercise id="0002" difficulty="2" about="0001">\nShow it.\n<Hint>\nTry.\n</Hint>\n<Solution>\nSo.\n</Solution>\n</Exercise>'),
    '**Exercise X 1.1 (moderate).** Show it.\n\n**Hint.** Try.\n\n**Solution.** So.',
  );
});

test('links, citations, figures and comments become words', () => {
  assert.equal(text('See <Ref id="0003" /> or <Ref id="0003">this</Ref> <Cite key="ddt" at="Ch. 2" />.{/* NEEDS: x */}'), 'See name of 0003 or this [ddt, Ch. 2].');
  assert.equal(text('In <Ref unit="rings" />, or <Ref unit="rings">there</Ref>.'), 'In unit rings, or there.');
  assert.equal(text('<Diagram name="a" alt="A > B">\n\nCaption $x$.\n\n</Diagram>'), '[Diagram: A > B]\n\nCaption $x$.');
  assert.equal(text('<Notation id="0009" symbol="$x$" />'), '');
});

test('a component it does not know is an error', () => {
  assert.throws(() => text('<Widget name="a" />'), /<Widget>/);
});
