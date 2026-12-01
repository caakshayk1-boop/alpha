import { day } from '../lib/load.ts';
/** Every company's symbol, sector and name, for search and the live breadth (same file, same shape as the old Alpha's /universe.json). */
export async function GET() { return new Response(JSON.stringify((await day()).universe), { headers: { 'content-type': 'application/json' } }); }
