// Word counts and reading times, shared by the graph tools and the site.

/**
 * Words of prose in an MDX body: display and inline maths, code, MDX comments, imports and
 * component tags are left out (the text inside components, such as exercises, still counts).
 */
export function proseWords(body) {
  const text = String(body ?? '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\$\$[\s\S]*?\$\$/g, ' ')
    .replace(/\$[^$\n]*\$/g, ' x ')
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, ' ')
    .replace(/^import .*$/gm, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/`[^`]*`/g, ' x ');
  return (text.match(/[A-Za-z\u00C0-\u024F][A-Za-z\u00C0-\u024F'\u2019-]*/g) ?? []).length;
}

/** Reading speed for mathematical prose; formulas are not counted, so their time is in it too. */
export const WORDS_PER_MINUTE = 75;

/**
 * Minutes to read an MDX body, to the nearest 5 and at least 5. The words of exercises and
 * solutions count; the time spent solving them does not, because nobody can estimate it.
 */
export function readingMinutes(body) {
  return Math.max(5, Math.round(proseWords(body) / WORDS_PER_MINUTE / 5) * 5);
}
