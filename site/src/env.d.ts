/// <reference types="astro/client" />

declare namespace App {
  interface Locals {
    /** Set on a rewritten page (src/lib/rewrites.ts): its links and numbers follow the rewrites. */
    rewrites?: boolean;
  }
}

declare module 'cytoscape-elk' {
  import type { Ext } from 'cytoscape';
  const ext: Ext;
  export default ext;
}
