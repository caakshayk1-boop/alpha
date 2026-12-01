import { day } from '../lib/load.ts';
/** Every company at the last close, one point each (same shape as the old /field.json, which Rulebook and the company pages read). */
export async function GET() { return new Response(JSON.stringify((await day()).field), { headers: { 'content-type': 'application/json' } }); }
