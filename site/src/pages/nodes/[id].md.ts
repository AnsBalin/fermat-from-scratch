// A plain text copy of each page (src/lib/ai-text.ts).
import type { APIRoute } from 'astro';
import { nodeText } from '../../lib/ai-text';
import { getGraph } from '../../lib/graph';

export async function getStaticPaths() {
  const { nodes } = await getGraph();
  // FLT_PAGES as in [id].astro.
  const only = process.env.FLT_PAGES && process.env.FLT_PAGES !== 'all' ? new Set(process.env.FLT_PAGES.split(',')) : undefined;
  return nodes.filter((n) => !only || only.has(n.id)).map((node) => ({ params: { id: node.id }, props: { node } }));
}

export const GET: APIRoute = async ({ props }) => new Response(await nodeText(props.node), { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
