/* Every paper position by share (23 Dec 2026): what the Worker's /api/position answers from, here and for Alpha and Radar. */
import type { APIRoute } from 'astro';
import { allPositions } from '../../lib/positions.ts';
import { lastDay } from '../../lib/load.ts';
export const GET: APIRoute = () => new Response(JSON.stringify({ schema: 'paper-positions/1', book: 'Tripwire', asOf: lastDay()?.asOf ?? null, bySym: Object.fromEntries(allPositions()) }), { headers: { 'content-type': 'application/json' } });
