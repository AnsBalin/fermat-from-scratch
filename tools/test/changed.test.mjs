// Which pages a pull request builds. Run by `npm test`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { changedPages } from '../lib/changed.mjs';

const pages = [
  { id: '0001', body: '<Diagram name="0001-one" alt="x" />' },
  { id: '0002', body: '<Diagram name="0001-one" alt="x" /> <Ref id="0001" />' },
  { id: '0003', body: 'nothing' },
];

test('an edited page is built, a removed one is not', () => {
  assert.deepEqual(changedPages(['content/nodes/0003-c.mdx', 'content/nodes/0009-gone.mdx'], pages), ['0003']);
});

test('a diagram brings every page that shows it', () => {
  assert.deepEqual(changedPages(['content/diagrams/0001-one.tikz'], pages), ['0001', '0002']);
  assert.deepEqual(changedPages(['site/src/diagrams/0001-one.svg'], pages), ['0001', '0002']);
});

test('documents and course data need no page of their own', () => {
  assert.deepEqual(changedPages(['docs/playbook.md', 'README.md', 'content/units.yaml', 'content/id-blocks.yaml', 'content/rewrites/0001-one.mdx', 'tools/test/run.mjs'], pages), []);
});

test('anything else builds every page', () => {
  for (const f of ['site/src/styles/global.css', 'site/public/diagrams/a.svg', 'tools/lib/results.mjs', 'package-lock.json', '.github/workflows/check.yml', 'content/nodes/odd.txt'])
    assert.equal(changedPages(['content/nodes/0003-c.mdx', f], pages), 'all', f);
});
