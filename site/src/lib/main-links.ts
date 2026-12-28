import { nodeUrl, withBase, ROOT_ID } from './graph';

/** The four main places of the site, in the order they are listed everywhere. */
export function mainLinks(path: string) {
  return [
    { url: withBase('/contents/'), label: 'Contents' },
    { url: withBase('/map/'), label: 'Map' },
    { url: nodeUrl(ROOT_ID), label: 'The Theorem' },
    { url: withBase('/about/'), label: 'About' },
  ].map((l) => ({ ...l, current: path.startsWith(l.url.replace(/\/$/, '')) }));
}
