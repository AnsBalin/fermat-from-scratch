// Page bodies as plain Markdown with the maths left as LaTeX, for readers' AI tools: the copies at
// /nodes/<id>.md, which "Copy for AI" points to. Every component becomes text here, so a
// new component in CONTRACT.md needs a line below; an unknown one fails the build.
//
// No imports, so `node` can run the unit test directly (page-text.test.ts).

export interface TextNames {
  /** Text for <Ref id />; `text` is the link's own words, if it has any. */
  ref(id: string, opts: { number: boolean; long: boolean; text?: string }): string;
  /** "Lemma ALG 101.7.2" */
  label(id: string): string | undefined;
  /** "[DDT, Lemma 4.11]" */
  cite(key: string, at?: string): string;
  /** The value of a result's `source` attribute as text. */
  source(source: string): string;
  /** Text for <Unit id />. */
  unit(id: string): string;
}

type Attrs = Record<string, string>;

const ATTRS = String.raw`((?:\s+[A-Za-z][\w-]*(?:=(?:"[^"]*"|'[^']*'|\{[^}]*\}))?)*)\s*`;
const DIFFICULTY = ['', 'routine', 'moderate', 'challenging'];

function attrs(src: string): Attrs {
  const out: Attrs = {};
  for (const m of src.matchAll(/([A-Za-z][\w-]*)(?:=(?:"([^"]*)"|'([^']*)'|\{([^}]*)\}))?/g)) {
    out[m[1]] = (m[2] ?? m[3] ?? m[4] ?? 'true').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  }
  return out;
}

const quote = (s: string) => s.trim().split('\n').map((l) => `> ${l}`.trimEnd()).join('\n');
const block = (s: string) => `\n\n${s}\n\n`;

/** The head and statement of a theorem or definition, set off as a quotation so that its end is clear. */
function statement(kind: string, a: Attrs, inner: string, names: TextNames): string {
  const label = (a.id && names.label(a.id)) || a.label || kind;
  const head = `**${label}${a.name ? ` (${a.name})` : ''}.**${a.source ? ` [${names.source(a.source)}]` : ''}`;
  return block(quote(`${head}\n${inner.trim()}`));
}

/** `mdx` is a page body, or the inside of one result. */
export function pageText(mdx: string, names: TextNames): string {
  // <Name ...>inner</Name>, or <Name ... />. No component is nested inside another of the same name.
  const replace = (s: string, name: string, f: (a: Attrs, inner: string) => string) =>
    s.replace(new RegExp(`<${name}${ATTRS}(?:/>|>([\\s\\S]*?)</${name}>)`, 'g'), (_, a, inner) => f(attrs(a), inner ?? ''));

  let s = mdx.replace(/\{\/\*[\s\S]*?\*\/\}/g, '');
  s = replace(s, 'Notation', () => '');
  s = replace(s, 'Ref', (a, text) => names.ref(a.id, { number: 'number' in a, long: 'long' in a, text: text || undefined }));
  s = replace(s, 'Cite', (a) => names.cite(a.key, a.at));
  s = replace(s, 'Unit', (a) => names.unit(a.id));
  s = replace(s, 'Diagram', (a, inner) => block(`[Diagram: ${a.alt}]\n\n${a.caption ?? ''}${inner.trim()}`));
  s = replace(s, 'Figure', (a, inner) => block(`[Figure: ${a.alt ?? ''}]\n\n${a.caption ?? ''}${inner.trim()}`));
  s = replace(s, 'Picture', (a, inner) => block(`[Picture: ${a.alt}]\n\n${inner.trim()}`));
  s = replace(s, 'Pictures', (_, inner) => block(inner.trim()));
  s = replace(s, 'Interactive', (a) => block(`[Interactive figure. ${[a.question, a.caption].filter(Boolean).join(' ')}]`));
  s = replace(s, 'Hint', (_, inner) => block(`**Hint.** ${inner.trim()}`));
  s = replace(s, 'Solution', (a, inner) => block(`**${a.label ?? 'Solution'}.** ${inner.trim()}`));
  s = replace(s, 'Exercise', (a, inner) => {
    const level = DIFFICULTY[Number(a.difficulty)];
    const head = a.kind === 'check' ? 'Quick check' : `${(a.id && names.label(a.id)) || 'Exercise'}${level ? ` (${level})` : ''}`;
    return block(`**${head}.** ${inner.trim()}`);
  });
  s = replace(s, 'Aside', (a, inner) => block(quote(`**${a.title ?? { warning: 'Careful', history: 'History' }[a.kind] ?? 'Note'}.** ${inner.trim()}`)));
  s = replace(s, 'Theorem', (a, inner) => statement('Theorem', a, inner, names));
  s = replace(s, 'Definition', (a, inner) => statement('Definition', a, inner, names));
  s = replace(s, 'Proof', (a, inner) => {
    const of = a.of && names.label(a.of);
    const head = `${'sketch' in a ? 'Proof sketch' : 'Proof'}${of ? ` of ${of}` : ''}${a.part ? ` (${a.part})` : ''}`;
    return block(`**${head}.** ${inner.trim()} ∎`);
  });

  const left = /<\/?[A-Z][A-Za-z]*(?=[\s/>])/.exec(s);
  if (left) throw new Error(`page-text.ts cannot turn ${left[0]}> into text`);
  return s.replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim();
}
