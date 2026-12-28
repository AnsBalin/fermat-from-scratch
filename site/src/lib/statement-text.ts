// The start of a statement as one line of plain text, for the list of search results.
import { texToPlain } from './tex.ts';

const LENGTH = 150;

/** `mdx` is the inside of a <Theorem> or <Definition>; `nameOf` names the target of a bare <Ref id="..." />. */
export function statementText(mdx: string, nameOf: (id: string) => string): string {
  // Set the maths aside, so that its stars and underscores are not taken for emphasis.
  const maths: string[] = [];
  const prose = mdx
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
    .replace(/<Ref\s[^>]*?id="([^"]*)"[^>]*\/>/g, (_, id) => nameOf(id))
    .replace(/\$\$[\s\S]*?\$\$|\$(?:\\.|[^$\\])*\$/g, (m) => `\u0001${maths.push(m) - 1}\u0001`)
    .replace(/<\/?[A-Za-z][^<>]*>/g, '')
    .replace(/^\s*(?:[-*]|\d+\.)\s+/gm, '')
    .replace(/\[([^\]]*)\]\([^)\s]*\)/g, '$1')
    .replace(/\*\*|__/g, '')
    .replace(/(?<!\w)([*_])(?=\S)([^*_]*?\S)\1(?!\w)/g, '$2')
    .replace(/\u0001(\d+)\u0001/g, (_, i) => maths[i])
    .replace(/\s+/g, ' ');
  const text = texToPlain(prose).replace(/ ([.,;])(?= |$)/g, '$1');
  if (text.length <= LENGTH) return text;
  return `${text.slice(0, text.lastIndexOf(' ', LENGTH)).replace(/[\s,;:]+$/, '')} …`;
}
