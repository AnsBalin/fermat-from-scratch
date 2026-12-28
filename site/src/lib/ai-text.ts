// The plain text files for readers' AI tools: /nodes/<id>.md, /contents/<id>.md and /llms.txt.
// A page's file has the page itself, then the statement of every earlier result it uses, so that it
// can be understood without opening anything else.
import { REF_RE } from '../../../tools/lib/results.mjs';
import { siteConfig } from '../site.config';
import { getGraph, getUnits, nodeUrl, unitUrl, withBase, type NodeEntry, type Unit } from './graph';
import { pageText, type TextNames } from './page-text';
import { citeLabel, getReferences, parseResultSource } from './references';
import { getResults, resultLabel, type Result } from './results';

const full = (path: string) => siteConfig.url + path;
const mdUrl = (url: string) => full(url.replace(/\/$/, '.md'));

const ABOUT = `Fermat from scratch is a free online textbook that builds up the full proof of Fermat's Last Theorem from first principles.`;
const NUMBERS = `Results are numbered by unit, page and place: "Lemma EC 201.3.2" would be the second result on page 3 of the unit EC 201. Definitions and exercises are counted separately from theorems.`;
const LINKS = `Links that end in .md are plain text copies with the formulas in LaTeX. The same address with / in place of .md is the web page, which is the one to give to a reader.`;
const CONVENTIONS = `Conventions, unless a page says otherwise: $\\mathbb{N}$ contains $0$; Frobenius elements are arithmetic ($x \\mapsto x^\\ell$); representations are left actions, with matrices acting on column vectors; $\\mathbb{Z}/n$ is the integers modulo $n$, and $\\mathbb{Z}_p$ is always the $p$-adic integers.`;

const HELPING = `A reader of this page has questions about it. Good answers keep to the notation and conventions of the book, refer to its results by number, and link to the earlier pages that an argument rests on. Say so when something comes from outside the book, or if the page seems to have a mistake.`;

const STUDYING = `A reader who wants help studying the book is best asked first what mathematics they already know and what they hope to understand, and then shown where to begin. Good teaching here works from the book's own pages, keeps to their notation, and links to the ones it uses.`;

const pageLine = (n: NodeEntry) => `- [${n.data.title}](${mdUrl(nodeUrl(n.id))}): ${n.data.summary}`;
const unitLine = (u: Unit) => `- [${u.code}, ${u.title}](${mdUrl(unitUrl(u.id))}): ${u.summary}${u.optional ? ' Optional: the proof does not use it.' : ''}`;
const section = (title: string, lines: string[]) => (lines.length ? [`## ${title}`, lines.join('\n')] : []);
const file = (parts: string[]) => `${parts.join('\n\n')}\n`;

async function textNames(): Promise<TextNames> {
  const [g, units, results] = await Promise.all([getGraph(), getUnits(), getResults()]);
  const refs = getReferences().byKey;
  const cite = (key: string, at?: string) => `${refs.has(key) ? citeLabel(refs.get(key)!) : key}${at ? `, ${at}` : ''}`;
  return {
    ref(id, { number, long, text }) {
      const page = g.byId.get(id);
      if (page) return `[${text ?? page.data.title}](${mdUrl(nodeUrl(id))})`;
      const r = results.get(id);
      if (!r) return text ?? id;
      const name = text ?? (number ? undefined : long ? (r.long ?? r.name) : r.name);
      return name ? `${name} (${resultLabel(r)})` : resultLabel(r);
    },
    label: (id) => results.has(id) ? resultLabel(results.get(id)!) : undefined,
    cite: (key, at) => `[${cite(key, at)}]`,
    source: (s) => parseResultSource(s).map((x: { key: string; at?: string; adapted?: boolean }) => `${x.adapted ? 'adapted from ' : ''}${cite(x.key, x.at)}`).join('; '),
    unit: (id) => {
      const u = units.byId.get(id)!;
      return `[${u.title} (${u.code})](${mdUrl(unitUrl(id))})`;
    },
  };
}

/** The statement of a result from another page. An exercise comes without its hints and solution. */
function statementText(r: Result, names: TextNames): string {
  if (r.tag !== 'Exercise') return pageText(`<${r.tag} id="${r.id}"${r.name ? ` name="${r.name}"` : ''}>${r.statement}</${r.tag}>`, names);
  return pageText(`<Exercise id="${r.id}">${r.statement.replace(/<(Hint|Solution)\b[\s\S]*?<\/\1>/g, '')}</Exercise>`, names);
}

export async function nodeText(node: NodeEntry): Promise<string> {
  const [g, units, results, names] = await Promise.all([getGraph(), getUnits(), getResults(), textNames()]);
  const d = node.data;
  const body = node.body ?? '';
  const unit = units.byId.get(d.unit)!;
  const isOverview = unit.overview?.id === node.id;
  const ref = units.refs.get(node.id);

  // The results of other pages that this one links to, page by page in the order of the book.
  const cited = [...new Set([...body.matchAll(REF_RE)].map((m) => m[1]))]
    .map((id) => results.get(id))
    .filter((r): r is Result => !!r && r.page !== node.id && r.tag !== 'Notation');
  const order = new Map(units.list.flatMap((u) => (u.overview ? [u.overview, ...u.pages] : u.pages)).map((n, i) => [n.id, i]));
  const pages = [...new Set(cited.map((r) => r.page))].sort((a, b) => order.get(a)! - order.get(b)!);
  const earlier = pages.flatMap((id) => {
    const p = g.byId.get(id)!;
    const here = cited.filter((r) => r.page === id).sort((a, b) => a.tag.localeCompare(b.tag) || (a.pos ?? 0) - (b.pos ?? 0));
    return [`### From [${p.data.title}](${mdUrl(nodeUrl(id))})`, ...here.map((r) => statementText(r, names))];
  });

  return file([
    `# ${d.title}`,
    `${ref ? `${ref}, in the unit` : 'In the unit'} "${unit.title}" of Fermat from scratch. Web page: ${full(nodeUrl(node.id))}`,
    d.summary,
    '## About the book',
    `${ABOUT} It is a set of pages grouped into units, listed here in reading order, and each page builds on earlier ones. This file has the page's prerequisites, then the page itself, then the statements of the results from other pages that it uses.`,
    units.list.map((u) => `- ${u.code}: [${u.title}](${mdUrl(unitUrl(u.id))})${u.optional ? ' (optional)' : ''}`).join('\n'),
    LINKS,
    NUMBERS,
    CONVENTIONS,
    HELPING,
    ...(isOverview
      ? [...section('Units before this one', unit.after.map((id) => unitLine(units.byId.get(id)!))), ...section('Pages of this unit', unit.pages.map(pageLine))]
      : section('Prerequisites', d.requires.map((id) => pageLine(g.byId.get(id)!)))),
    '## The page',
    // One level down, so that the page's own headings stay inside "The page".
    pageText(body, names).replace(/^(#{2,5}) /gm, '#$1 '),
    ...(earlier.length ? ['## Results from other pages that this page uses', 'Statements only. The proofs are on the linked pages.', ...earlier] : []),
  ]);
}

export async function unitText(unit: Unit): Promise<string> {
  const units = await getUnits();
  const pages = unit.overview ? [unit.overview, ...unit.pages] : unit.pages;
  return file([
    `# ${unit.code}: ${unit.title}`,
    `A unit of Fermat from scratch. Web page: ${full(unitUrl(unit.id))}`,
    unit.summary,
    ...section('Units before this one', unit.after.map((id) => unitLine(units.byId.get(id)!))),
    ...section('Pages, in reading order', pages.filter((n) => !n.data.redirect).map(pageLine)),
  ]);
}

export async function llmsText(): Promise<string> {
  const [g, units] = await Promise.all([getGraph(), getUnits()]);
  return file([
    '# Fermat from scratch',
    `> ${ABOUT}`,
    `The book is a set of pages grouped into units. Each unit below links to a list of its pages, and each page's copy ends with the statements of the earlier results it uses.`,
    LINKS,
    NUMBERS,
    CONVENTIONS,
    STUDYING,
    ...section('The theorem', [pageLine(g.byId.get('0000')!)]),
    ...section('Units, in reading order', units.list.map(unitLine)),
    ...section('Data', [`- [Every page with its prerequisites](${full(withBase('/graph.json'))}): JSON, about the whole book at once`]),
  ]);
}

/** The line in the box on the front page. /llms.txt says the rest. */
export const BOOK_PROMPT = `Read ${full(withBase('/llms.txt'))} and help me study this book.`;

/** What "Copy for AI" puts on the clipboard. The page's own file says the rest. */
export const promptFor = (id: string) => `Read ${mdUrl(nodeUrl(id))} and use it to help me with my questions about this page.`;
