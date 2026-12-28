// Small, hand-edited site settings.

export const siteConfig = {
  /** The site's public address, for the full links in the plain text copies (src/lib/page-text.ts). */
  url: 'https://fermatfromscratch.org',
  /** Where "Start here" on the front page goes: the site's introduction (content/introduction.mdx). */
  start: '/introduction/',
  /** The node the map opens centred on, at a zoom where labels are readable. */
  mapCentre: '0000',
} as const;
