import { day } from '../../lib/load.ts';
/** The day's breadth, 200-day share and sector medians, computed once at build (the Worker answers the old /api/summary from this file). */
export async function GET() { return new Response(JSON.stringify((await day()).summary), { headers: { 'content-type': 'application/json' } }); }
