import { priceDay } from '@askakshay/data';
import { editionDayMove } from '../../lib/screener-price.ts';
import { screen } from '../../lib/load.ts';
/** The screen's columns the Screen page shows, one array per company: [sym, name, sector, tier, price, r1d, r1m, pe, roce_med, comp, mcap_cr]. */
const fin = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
export async function GET() {
  const s = await screen();
  const asOf=priceDay(s.breadth?.as_of);
  const rows = s.rows.filter((r) => /^[A-Za-z0-9&-]{1,20}$/.test(r.sym)).map((r) => [r.sym, String(r.name ?? r.sym).replace(/\s+(Ltd\.?|Limited)$/i, ''), r.sector ?? null, r.tier ?? null, fin(r.price), editionDayMove(r.r1d,priceDay(r.last_date),asOf,r.stale===true), fin(r.r1m), fin(r.pe), fin(r.roce_med), fin(r.comp), fin(r.mcap_cr), priceDay(r.last_date),r.stale===true]);
  return new Response(JSON.stringify({ as_of: asOf, built_on: s.built_on, cols: ['sym', 'name', 'sector', 'tier', 'price', 'r1d', 'r1m', 'pe', 'roce', 'comp', 'mcap', 'price_as_of', 'price_flagged_stale'], rows }), { headers: { 'content-type': 'application/json' } });
}
