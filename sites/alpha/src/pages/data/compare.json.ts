import { priceDay } from '@askakshay/data';
import { screen } from '../../lib/load.ts';
/** The measures Compare lines up, one array per company in the order of `cols`. */
const fin = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
export const COLS = ['sym', 'name', 'sector', 'price', 'r1m', 'r1y', 'mcap_cr', 'pe', 'pb', 'roce_med', 'roe', 'de', 'net_margin', 'rev_cagr', 'piotroski', 'comp', 'q', 'g', 'v', 'tech', 'price_as_of'] as const;
export async function GET() {
  const s = await screen();
  const rows = s.rows.filter((r) => /^[A-Za-z0-9&-]{1,20}$/.test(r.sym)).map((r) => COLS.map((k) => (k === 'sym' ? r.sym : k === 'name' ? String(r.name ?? r.sym).replace(/\s+(Ltd\.?|Limited)$/i, '') : k === 'sector' ? r.sector ?? null : k === 'price_as_of' ? priceDay(r.last_date) : fin((r as Record<string, unknown>)[k]))));
  return new Response(JSON.stringify({ as_of: s.breadth?.as_of ?? null, cols: COLS, rows }), { headers: { 'content-type': 'application/json' } });
}
