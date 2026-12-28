# Rewritten pages, for comparison (temporary)

Each `.mdx` file here is a new version of the page with the same id in `content/nodes/`. The site shows the
two side by side at `/compare/`, which nothing links to and which asks search engines to stay away. The
units, map, search, counts and `graph.json` do not see this folder, and all links from the book go to the originals.

The owner compares the two and says which to keep. Then, for each page:

- `npm run rewrites -- --accept <ID>` moves the rewrite over the original. Page and result ids stay the same.
- `npm run rewrites -- --drop <ID>` deletes the rewrite, and its diagrams if nothing else uses them.

If an original is edited while its rewrite waits here, `--accept` refuses. Make the same change in the rewrite
and run `npm run rewrites -- --synced <ID>`. `npm run rewrites -- --check` checks the course as if every
rewrite had been accepted.

When the last comparison is over, remove the feature: this folder, `tools/rewrites.mjs`, `site/src/lib/rewrites.ts`,
`site/src/lib/compare-scroll*`, `site/src/pages/compare/`, the `rewrites` collection, `Astro.locals.rewrites`, and the last section of `global.css`.
