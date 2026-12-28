// The bibliography for the site, read from content/references.yaml by the same code the checker
// uses (tools/lib/references.mjs).
import { resolve } from 'node:path';
import { loadReferences, formatReference, shortLabel, parseSource, parseResultSource } from '../../../tools/lib/references.mjs';
import { withBase } from './graph';

export interface Reference {
  key: string;
  short?: string;
  url?: string;
  doi?: string;
  verified?: boolean;
  [field: string]: unknown;
}

let cached: { list: Reference[]; byKey: Map<string, Reference> } | undefined;

export function getReferences() {
  cached ??= (() => {
    const r = loadReferences(resolve(process.cwd(), '../content/references.yaml'));
    return { list: r.list as Reference[], byKey: r.byKey as Map<string, Reference> };
  })();
  return cached;
}

export const refAnchor = (key: string) => `ref-${key}`;
export const refUrl = (key: string) => withBase(`/bibliography/#${refAnchor(key)}`);
export const fullReference = (r: Reference) => formatReference(r, getReferences().byKey);
export const citeLabel = (r: Reference) => shortLabel(r) as string;
export { parseSource, parseResultSource };
