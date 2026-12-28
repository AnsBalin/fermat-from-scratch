import type { APIRoute } from 'astro';
import { searchRecords } from '../lib/search-index';

export const GET: APIRoute = async () => Response.json(await searchRecords());
