import { screen } from '../../lib/load.ts';
/** The day's full screen, as the old Alpha served it at /data/screen.json (checkpoints and other tools read it). */
export async function GET() { return new Response(JSON.stringify(await screen()), { headers: { 'content-type': 'application/json' } }); }
