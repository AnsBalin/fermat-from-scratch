// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import react from '@astrojs/react';
import { readFileSync } from 'node:fs';
import { parse as parseYaml } from 'yaml';

// Old unit ids (`formerly` in content/units.yaml) keep working: their URLs redirect.
const units = parseYaml(readFileSync(new URL('../content/units.yaml', import.meta.url), 'utf8')) ?? [];
const redirects = Object.fromEntries(
  units.flatMap((u) => (u.formerly ?? []).map((old) => [`/contents/${old}`, `/contents/${u.id}/`])),
);

// The Introduction page was folded into the Contents page.
redirects['/introduction'] = '/contents/';

// Set SITE_URL / SITE_BASE when deploying under a sub-path (e.g. GitHub Pages project sites).
export default defineConfig({
  site: process.env.SITE_URL || 'https://example.org',
  base: process.env.SITE_BASE || '/',
  trailingSlash: 'ignore',
  redirects,
  // mdx() only reads the front matter of the pages here. src/lib/page-body.mjs renders their text, with
  // its own remark and rehype plugins, so Vite never compiles or bundles it.
  integrations: [mdx(), react()],
  vite: {
    // The /map page bundles Cytoscape + ELK (~1.5 MB); it is loaded only on that page.
    build: { chunkSizeWarningLimit: 2000 },
    server: {
      fs: { allow: ['..'] },
    },
  },
});
