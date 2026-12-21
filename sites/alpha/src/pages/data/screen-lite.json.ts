import { priceDay } from '@askakshay/data';
import { editionDayMove } from '../../lib/screener-price.ts';
import { screen } from '../../lib/load.ts';
/** The screen's columns the Screen page shows, one array per company: [sym, name, sector, tier, price, r1d, r1m, pe, roce_med, comp, mcap_cr].
 *  Indices 13–19 are appended for the Desk's review snapshots (the four score parts, the risk grade, the vet's
 *  verdict, the next results date — exactly the fields lib/desk/review.ts snapshots). Indices 20–22 are appended
 *  for the Change Inbox (the published score change and RSI the feed's delta block carries, and the RSI itself —
 *  exactly the fields lib/changes.ts reads). Index 23 (21 Dec 2026) is the average true range as % of price, so the app can
 *  size a move against the stock's usual day. Appended only: the Screen page reads indices 0–12 and is unaffected. */
const fin = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const str = (v: unknown) => (typeof v === 'string' && v ? v : null);
export async function GET() {
  const s = await screen();
  const asOf=priceDay(s.breadth?.as_of);
  const rows = s.rows.filter((r) => /^[A-Za-z0-9&-]{1,20}$/.test(r.sym)).map((r) => { const ev = r as unknown as { risk?: { level?: unknown }; vet?: { s?: unknown } }; const dl = (r as { delta?: { comp?: unknown; rsi?: unknown } | null }).delta; return [r.sym, String(r.name ?? r.sym).replace(/\s+(Ltd\.?|Limited)$/i, ''), r.sector ?? null, r.tier ?? null, fin(r.price), editionDayMove(r.r1d,priceDay(r.last_date),asOf,r.stale===true), fin(r.r1m), fin(r.pe), fin(r.roce_med), fin(r.comp), fin(r.mcap_cr), priceDay(r.last_date), r.stale===true, fin(r.q), fin(r.g), fin(r.v), fin(r.tech), str(ev.risk?.level), str(ev.vet?.s), str(r.next_earnings), fin(dl?.comp), fin(r.rsi), fin(dl?.rsi), fin((r as { atr_pct?: unknown }).atr_pct)]; });
  return new Response(JSON.stringify({ as_of: asOf, built_on: s.built_on, cols: ['sym', 'name', 'sector', 'tier', 'price', 'r1d', 'r1m', 'pe', 'roce', 'comp', 'mcap', 'price_as_of', 'price_flagged_stale', 'q', 'g', 'v', 'tech', 'risk_level', 'vet_status', 'next_earnings', 'delta_comp', 'rsi', 'delta_rsi', 'atr_pct'], rows }), { headers: { 'content-type': 'application/json' } });
}
