// A reader's bookmarks. They live in the reader's own browser (localStorage) and nowhere else, and
// nothing is written until the reader saves one. "Copy link" packs the list into a link that another
// browser can unpack.
//
// Only relative imports with full file extensions, so `node` can run its unit test (bookmarks.test.ts).
import type { SearchRecord } from './search.ts';

export interface Bookmark {
  /** Id of the page it is on. */
  page: string;
  /** Anchor on that page: "r-0190" for a theorem or definition, a heading's own anchor for a section. None for the page itself. */
  spot?: string;
  /** The words of a heading. Everything else gets its name from the search index. */
  text?: string;
  /** When it was saved, in seconds. */
  at: number;
}

/** Also read by the script in the head of layouts/Base.astro, which shows the link in the menu. */
export const STORAGE_KEY = 'bookmarks';
const MOST = 2000;

export const now = () => Math.floor(Date.now() / 1000);

/** The id of a theorem or definition whose anchor this is. Results keep their id when they change page. */
export const resultId = (spot?: string) => /^r-([0-9A-Z]{4})$/.exec(spot ?? '')?.[1];

/** Two bookmarks of the same place have the same key. */
export const keyOf = (b: Pick<Bookmark, 'page' | 'spot'>) => (resultId(b.spot) ? b.spot! : `${b.page}#${b.spot ?? ''}`);

/** A bookmark out of data that may be old, damaged or made up by somebody else; undefined if it is none. */
function clean(x: any): Bookmark | undefined {
  if (!x || typeof x !== 'object' || typeof x.page !== 'string' || !/^[0-9A-Z]{4}$/.test(x.page)) return;
  const b: Bookmark = { page: x.page, at: Number.isFinite(x.at) ? Math.max(0, Math.min(Math.floor(x.at), now())) : 0 };
  if (x.spot !== undefined) {
    if (typeof x.spot !== 'string' || !x.spot || x.spot.length > 300 || /\s/.test(x.spot)) return;
    b.spot = x.spot;
    if (typeof x.text === 'string' && x.text.trim()) b.text = x.text.trim().slice(0, 300);
  }
  return b;
}

/** `added` joined to `list`. A place already in the list stays as it was. */
export function merge(list: Bookmark[], added: Bookmark[]): Bookmark[] {
  const out = new Map(list.map((b) => [keyOf(b), b]));
  for (const b of added) if (!out.has(keyOf(b))) out.set(keyOf(b), b);
  return [...out.values()].slice(0, MOST);
}

const cleanList = (x: unknown) => merge([], Array.isArray(x) ? x.flatMap((b) => clean(b) ?? []) : []);

export function parse(json: string | null): Bookmark[] {
  try {
    return cleanList(JSON.parse(json ?? '[]'));
  } catch {
    return [];
  }
}

/** The list as letters, digits, "-" and "_", which every app keeps intact inside a link. */
export function pack(list: Bookmark[]): string {
  // The fourth place held a number in the first links, which must stay readable.
  const rows = list.map((b) => [b.page, b.at, ...(b.spot ? [b.spot, null, ...(b.text ? [b.text] : [])] : [])]);
  let bytes = '';
  for (const byte of new TextEncoder().encode(JSON.stringify(rows))) bytes += String.fromCharCode(byte);
  return btoa(bytes).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

export function unpack(s: string): Bookmark[] {
  try {
    const bytes = Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));
    const rows = JSON.parse(new TextDecoder().decode(bytes));
    return cleanList(rows.map((r: any) => Array.isArray(r) && { page: r[0], at: r[1], spot: r[2], text: r[4] }));
  } catch {
    return [];
  }
}

export interface Row {
  bookmark: Bookmark;
  url: string;
  /** "Page ALG 101.7", "Lemma ALG 101.7.2", "Section". */
  label: string;
  name: string;
  /** The title of the page that a section or result is on. */
  place?: string;
}

/** The list as shown, newest first. `pageUrl` is the address of a page. */
export function toRows(list: Bookmark[], records: SearchRecord[], pageUrl: (id: string) => string): Row[] {
  const pages = new Map<string, SearchRecord>();
  const results = new Map<string, SearchRecord>();
  const pageAtUrl = new Map<string, SearchRecord>();
  for (const r of records) {
    if (r.type === 'page') {
      pages.set(r.id, r);
      pageAtUrl.set(r.url, r);
    } else if (r.type !== 'unit') results.set(r.id, r);
  }
  // Of two saved in the same second, the later in the list is the newer: reverse, then a stable sort.
  return [...list]
    .reverse()
    .sort((a, b) => b.at - a.at)
    .map((bookmark) => {
      const { spot } = bookmark;
      const result = results.get(resultId(spot) ?? '');
      const page = (result && pageAtUrl.get(result.url.split('#')[0])) ?? pages.get(bookmark.page);
      const kind = result?.kind ?? (!spot ? 'Page' : resultId(spot) ? 'Result' : 'Section');
      const code = (spot ? result : page)?.code;
      return {
        bookmark,
        url: result?.url ?? pageUrl(bookmark.page) + (spot ? `#${encodeURIComponent(spot)}` : ''),
        label: code ? `${kind} ${code}` : kind,
        name: result?.name ?? bookmark.text ?? page?.name ?? (records.length ? 'A page that has moved' : 'Name not loaded'),
        place: spot ? page?.name : undefined,
      };
    });
}
