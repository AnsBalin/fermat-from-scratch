// A plain text contents list of each unit (src/lib/ai-text.ts).
import type { APIRoute } from 'astro';
import { unitText } from '../../lib/ai-text';
import { getUnits } from '../../lib/graph';

export async function getStaticPaths() {
  return (await getUnits()).list.map((unit) => ({ params: { id: unit.id }, props: { unit } }));
}

export const GET: APIRoute = async ({ props }) => new Response(await unitText(props.unit), { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
