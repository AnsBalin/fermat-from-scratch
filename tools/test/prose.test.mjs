import assert from 'node:assert/strict';
import test from 'node:test';
import { WORDS_PER_MINUTE, proseWords, readingMinutes } from '../lib/prose.mjs';

const words = (n) => 'word '.repeat(n);

test('reading time follows the word count, to the nearest 5 minutes', () => {
  assert.equal(readingMinutes(words(20 * WORDS_PER_MINUTE)), 20);
  assert.equal(readingMinutes(words(22 * WORDS_PER_MINUTE)), 20);
  assert.equal(readingMinutes(words(100 * WORDS_PER_MINUTE)), 100);
});

test('no page takes less than 5 minutes, even an empty one', () => {
  assert.equal(readingMinutes(undefined), 5);
  assert.equal(readingMinutes('two words'), 5);
});

test('the words of an exercise count and its tags do not', () => {
  assert.equal(proseWords('<Exercise id="02M4">\nShow this.\n<Solution>Done.</Solution></Exercise>'), 3);
});
