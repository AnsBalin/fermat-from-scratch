// Page bodies become HTML strings and component calls. Run by `npm test`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderBody } from './page-body.mjs';

const render = (body) => renderBody(body, 'page.mdx');

test('plain text becomes one string of HTML', () => {
  const [html, ...rest] = render('## The case $p = 3$\n\nLet "x" be *small*.\n\n| a | b |\n| - | - |\n| 1 | 2 |\n');
  assert.equal(rest.length, 0);
  assert.match(html, /^<h2 id="the-case-[^"]+">/);
  assert.match(html, /<p>Let “x” be <em>small<\/em>\.<\/p>/);
  assert.match(html, /<table><thead><tr><th>a<\/th>/);
});

test('components keep their place, their props and their children', () => {
  const parts = render('See <Ref id="0001" number /> and <Ref id="0002">*this*</Ref>.\n\n<Theorem id="0003" n={-2} goals={[[1, 2]]}>\n  Then $x$.\n\n  <Aside>Yes.</Aside>\n</Theorem>\n');
  const strip = (ps) => ps.map((p) => (typeof p === 'string' ? p.replace(/<span class="math-glue.*<\/span>/s, 'MATHS').trim() : { ...p, children: strip(p.children) }));
  assert.deepEqual(strip(parts), [
    '<p>See',
    { name: 'Ref', props: { id: '0001', number: true }, children: [] },
    'and',
    { name: 'Ref', props: { id: '0002' }, children: ['<em>this</em>'] },
    '.</p>',
    {
      name: 'Theorem',
      props: { id: '0003', n: -2, goals: [[1, 2]] },
      children: ['<p>Then MATHS</p>', { name: 'Aside', props: {}, children: ['Yes.'] }],
    },
  ]);
});

test('a line that is only a component gets no paragraph, and comments vanish', () => {
  const parts = render('<Ref id="0001" /> {/* NEEDS: x */}\n').filter((p) => p !== '\n');
  assert.deepEqual(parts, [{ name: 'Ref', props: { id: '0001' }, children: [] }]);
});

test('anything that would need running is refused, with its line', () => {
  assert.throws(() => render('One.\n\n{1 + 1}\n'), /page\.mdx:3.*only literal values/s);
  assert.throws(() => render('import X from "./x"\n'), /page\.mdx:1.*import and export/s);
  assert.throws(() => render('<Ref {...x} />\n'), /spread/);
  assert.throws(() => render('One.\n\n<Theorem>\n'), /page\.mdx.*<Theorem>.*3:1/s);
});
