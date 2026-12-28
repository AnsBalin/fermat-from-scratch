// Which pages a set of changed files can alter, so that a pull request builds those and no others.

/** Files that never reach the built site. */
const NOT_BUILT = /^(docs|prototypes|schema|report-worker|tools\/test)\/|^[^/]+\.md$|\.test\.(mjs|ts)$/;
/**
 * Data that alters numbering, unit pages and the bibliography. The pages listing it are in every
 * build, and `npm run check` validates it, so it does not call for a full one.
 */
const DATA = /^content\/[^/]+\.yaml$/;
/** Rewritten pages waiting for a decision: they alter only /compare/, which is in every build. */
const REWRITES = /^content\/rewrites\//;

/**
 * @param {string[]} files changed paths, relative to the repository root
 * @param {{ id: string, body: string }[]} pages the pages as they are now
 * @returns {string[] | 'all'} sorted page ids; 'all' when a change may affect any page
 */
export function changedPages(files, pages) {
  const existing = new Set(pages.map((p) => p.id));
  const ids = new Set();
  for (const file of files) {
    if (NOT_BUILT.test(file) || DATA.test(file) || REWRITES.test(file)) continue;
    const page = /^content\/nodes\/([0-9A-Z]{4})-[^/]*\.mdx$/.exec(file);
    const diagram = /^(?:content\/diagrams|site\/src\/diagrams)\/([^/]+)\.(?:tikz|svg)$/.exec(file);
    if (page) {
      if (existing.has(page[1])) ids.add(page[1]); // else the page was removed
    } else if (diagram) {
      for (const p of pages) if (p.body.includes(`"${diagram[1]}"`)) ids.add(p.id);
    } else return 'all'; // the site's code, its dependencies, the workflow, anything unforeseen
  }
  return [...ids].sort();
}
