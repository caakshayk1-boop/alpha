import { priceDay, summarise, movers } from '@askakshay/data';
import { editionDayMove } from '../../lib/screener-price.ts';
import { screen } from '../../lib/load.ts';
/** The sky's one feed: every screened company as a star — symbol, name, constellation (sector), the score that sets
 *  its brightness, and the three heats (RSI, the dated day move, the score's change since the previous screen).
 *  One array per star: [sym, name, sector index, score, rsi, day move, score change, price, market cap ₹ cr,
 *  price date, price flagged stale]. A figure the screen does not carry stays null; the day move counts only when
 *  it is dated to the published close, exactly as the Companies screen rules it. */
const fin = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
export async function GET() {
  const s = await screen();
  const asOf = priceDay(s.breadth?.as_of);
  const sum = summarise(s);
  const sectors = [...new Set(s.rows.map((r) => (typeof r.sector === 'string' && r.sector.trim() ? r.sector.trim() : null)).filter((x): x is string => !!x))].sort();
  const rows = s.rows.filter((r) => /^[A-Za-z0-9&-]{1,20}$/.test(r.sym)).map((r) => {
    const delta = (r as { delta?: { comp?: unknown } }).delta;
    return [
      r.sym,
      String(r.name ?? r.sym).replace(/\s+(Ltd\.?|Limited)$/i, ''),
      typeof r.sector === 'string' && r.sector.trim() ? sectors.indexOf(r.sector.trim()) : -1,
      fin(r.comp), fin(r.rsi),
      editionDayMove(r.r1d, priceDay(r.last_date), asOf, r.stale === true),
      fin(delta?.comp),
      fin(r.price), fin(r.mcap_cr),
      priceDay(r.last_date), r.stale === true,
    ];
  });
  const body = {
    as_of: asOf, built_on: s.built_on, count: rows.length, sectors,
    day: sum.day, above200: sum.above200, movers: movers(s), rows,
    cols: ['sym', 'name', 'sector', 'comp', 'rsi', 'r1d', 'dComp', 'price', 'mcap', 'price_as_of', 'price_flagged_stale'],
  };
  return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });
}
