import type { APIRoute } from 'astro';
import { searchStatements } from '../lib/search-index';

export const GET: APIRoute = async () => Response.json(await searchStatements());
