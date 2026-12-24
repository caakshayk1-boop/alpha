/* /data/pnl.json (24 Dec 2026): the smart P&L's compact form (pnl-brief/1) for Alpha's and Radar's summary cards. The same view the
   Book and Record pages render (lib/pnl-smart.ts), so the cards and the site cannot disagree. Nothing is recounted here. */
import type { APIRoute } from 'astro';
import { tripwireSmart } from '../../lib/pnl-smart.ts';

export const GET: APIRoute = () => new Response(JSON.stringify(tripwireSmart().brief), { headers: { 'content-type': 'application/json' } });
