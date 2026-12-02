import { priceDay } from '@askakshay/data';
import { screen } from '../../lib/load.ts';
/** The screen's columns the Screen page shows, one array per company: [sym, name, sector, tier, price, r1d, r1m, pe, roce_med, comp, mcap_cr]. */
const fin = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
export async function GET() {
  const s = await screen();
  const rows = s.rows.filter((r) => /^[A-Za-z0-9&-]{1,20}$/.test(r.sym)).map((r) => [r.sym, String(r.name ?? r.sym).replace(/\s+(Ltd\.?|Limited)$/i, ''), r.sector ?? null, r.tier ?? null, fin(r.price), fin(r.r1d), fin(r.r1m), fin(r.pe), fin(r.roce_med), fin(r.comp), fin(r.mcap_cr), priceDay(r.last_date)]);
  return new Response(JSON.stringify({ as_of: s.breadth?.as_of ?? null, built_on: s.built_on, cols: ['sym', 'name', 'sector', 'tier', 'price', 'r1d', 'r1m', 'pe', 'roce', 'comp', 'mcap', 'price_as_of'], rows }), { headers: { 'content-type': 'application/json' } });
}
