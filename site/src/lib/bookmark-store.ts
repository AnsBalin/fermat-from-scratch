// Reading and writing the bookmarks in the reader's browser (src/lib/bookmarks.ts has the rest).
import { STORAGE_KEY, keyOf, now, parse, type Bookmark } from './bookmarks';

export function readBookmarks(): Bookmark[] {
  try {
    return parse(localStorage.getItem(STORAGE_KEY));
  } catch {
    return [];
  }
}

/** The menu has a link to the bookmarks only while there are some. */
export const showInMenu = () => document.documentElement.toggleAttribute('data-bookmarks', readBookmarks().length > 0);

/** False when the browser refuses to store anything. An empty list leaves nothing behind. */
export function writeBookmarks(list: Bookmark[]): boolean {
  try {
    if (list.length) localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    return false;
  }
  showInMenu();
  window.dispatchEvent(new Event('bookmarkschange'));
  return true;
}

/** Add the bookmark, or remove the one at its place. */
export function toggleBookmark(b: Omit<Bookmark, 'at'>): boolean {
  const list = readBookmarks();
  const rest = list.filter((x) => keyOf(x) !== keyOf(b));
  return writeBookmarks(rest.length < list.length ? rest : [...list, { ...b, at: now() }]);
}

/** Run `f` when the bookmarks change: on this page, in another tab, or before the reader came back to this page. */
export function onChange(f: () => void) {
  window.addEventListener('bookmarkschange', f);
  const outside = () => {
    showInMenu();
    f();
  };
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY || e.key === null) outside();
  });
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) outside();
  });
}

const svg = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M4 2h8v12l-4-3.2L4 14z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>';

/** A bookmark button: an icon, filled in while the place is saved. `what` completes "Bookmark ...". */
export function bookmarkButton(what: string): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'bookmark';
  button.innerHTML = svg;
  button.setAttribute('aria-label', `Bookmark ${what}`);
  return button;
}

export function mark(button: HTMLButtonElement, saved: boolean) {
  button.setAttribute('aria-pressed', String(saved));
  button.title = saved ? 'Remove bookmark' : 'Bookmark';
}

/** Tell the reader why nothing was saved. */
export function refused() {
  document.querySelector('.bookmark-refused')?.remove();
  const note = document.createElement('p');
  note.className = 'bookmark-refused';
  note.setAttribute('role', 'alert');
  note.textContent = 'Your browser is blocking bookmarks. This can happen in a private window.';
  document.body.append(note);
  setTimeout(() => note.remove(), 6000);
}
