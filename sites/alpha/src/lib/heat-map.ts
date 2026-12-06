/** The map carries source dates, not just percentages. Close and current session are never mixed. */
import { priceDay, type ScreenRow } from '@askakshay/data';
import type { LiveState } from '../islands/live.ts';

export type HeatRow = [sym: string, name: string, sector: string, size: string, cap: number, closeMove: number | null, weekMove?: number | null, closePrice?: number | null, fromHigh?: number | null, rsi?: number | null,
  sma200Dist?: number | null, sma200?: number | null, score?: number | null, q?: number | null, g?: number | null, tech?: number | null, v?: number | null, monthMove?: number | null];
export type MarketScope = 'all'|'top50'|'mid';
export const HEAT_SCOPES = [['all','All companies'],['top50','Top 50 by market value'],['mid','Mid-sized']] as const;
export type Movement = { row: HeatRow; move: number; t: number | null };
export const HEAT_BANDS = [
  ['d3','−3% or less'], ['d2','Over −3% to −1%'], ['d1','Over −1% to below 0%'], ['z','Unchanged'],
  ['u1','Above 0% to below +1%'], ['u2','+1% to below +3%'], ['u3','+3% or more'],
] as const;
export type HeatBand = typeof HEAT_BANDS[number][0];
export type HeatView = 'compact'|'tiles'|'list';
export type Filters = { q:string; sector:string; size:string; direction:string; floor:string; order:string; bands:HeatBand[]; scope:MarketScope };
export type Source = 'auto' | 'live' | 'close' | 'week';
export const DEFAULT_FILTERS: Filters = {q:'',sector:'',size:'',direction:'',floor:'0',order:'cap',bands:[],scope:'all'};
export const AGE_LIMIT = 30 * 60;
export const PER_PAGE = 48;
const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
const IST = 5.5 * 3_600_000;

export function heatRows(input: readonly ScreenRow[], asOf: string | null): HeatRow[] {
  const taken = new Set<string>(), out: HeatRow[] = [];
  for (const r of input) {
    if (!/^[A-Z0-9&-]{1,20}$/.test(r.sym) || taken.has(r.sym) || !r.sector?.trim() ||
        !finite(r.mcap_cr) || !(r.mcap_cr > 0)) continue;
    taken.add(r.sym);
    const dated = !!asOf && priceDay(r.last_date) === asOf && r.stale !== true;
    /* The smarter map's extra evidence rides the same dated gate: the price against its published
       200-day average (a distance derived from the two published figures, never a new figure),
       and the screen's published score with its four parts. A stale or older-dated row borrows
       none of them. */
    const price = dated && finite(r.price) && r.price > 0 ? r.price : null;
    const sma200 = dated && finite(r.sma200) && r.sma200 > 0 ? r.sma200 : null;
    out.push([r.sym,r.name?.trim() || r.sym,r.sector,(['large','mid','small','micro'].includes(r.tier ?? '') ? r.tier! : 'unknown'),r.mcap_cr,
      dated && finite(r.r1d) ? r.r1d : null, dated && finite(r.r1w) ? r.r1w : null, price,
      dated && finite(r.from_high) ? r.from_high : null, dated && finite(r.rsi) ? r.rsi : null,
      price != null && sma200 != null ? Math.round(((price / sma200 - 1) * 100 + Number.EPSILON) * 100) / 100 : null, sma200,
      dated && finite(r.comp) ? r.comp : null, dated && finite(r.q) ? r.q : null,
      dated && finite(r.g) ? r.g : null, dated && finite(r.tech) ? r.tech : null,
      dated && finite(r.v) ? r.v : null, dated && finite(r.r1m) ? r.r1m : null]);
  }
  return out;
}

export function scopeHeatRows(rows: readonly HeatRow[], scope: MarketScope): readonly HeatRow[] {
  if(scope==='top50') return [...rows].sort((a,b)=>b[4]-a[4] || a[0].localeCompare(b[0])).slice(0,50);
  if(scope==='mid') return rows.filter(r=>r[3]==='mid');
  return rows;
}

export function usableMapQuote(row: HeatRow, asOf: string | null, state: LiveState | null, now: number) {
  const q=state?.quotes.get(row[0]);
  if (!state || state.phase === 'closed' || (asOf && state.session <= asOf) ||
      !q || !finite(q.px) || q.px <= 0 || !finite(q.t) || q.t <= 0 || q.t * 1000 > now || now/1000 - q.t > AGE_LIMIT) return null;
  return new Date(q.t * 1000 + IST).toISOString().slice(0,10) === state.session ? q : null;
}

export function heatMoves(rows: readonly HeatRow[], asOf: string | null, state: LiveState | null, now: number, source: Source) {
  const close: Movement[] = [], live: Movement[] = [], week: Movement[] = [];
  for (const row of rows) {
    if (finite(row[5])) close.push({row,move:row[5],t:null});
    if (finite(row[6])) week.push({row,move:row[6],t:null});
    if (source === 'week' || source === 'close') continue;
    const q = usableMapQuote(row, asOf, state, now);
    if (q && finite(q.pct) && finite(q.prev) && q.prev > 0) live.push({row,move:q.pct,t:q.t});
  }
  const view = source === 'week' ? 'week' : source === 'live' || (source === 'auto' && live.length) ? 'live' : 'close';
  return {view, rows:view === 'week' ? week : view === 'live' ? live : close, eligible:rows.length,
    liveCount:live.length, closeCount:close.length, weekCount:week.length,
    at:live.reduce((t,x)=>Math.max(t,x.t ?? 0),0)||null};
}

export function filterHeat(rows: readonly Movement[], f: Filters): Movement[] {
  const q=f.q.trim().toLowerCase(), floor=Math.max(0,Number(f.floor)||0);
  const filtered=rows.filter(({row:[sym,name,sector,size],move}) =>
    (!q || sym.toLowerCase().includes(q) || name.toLowerCase().includes(q)) &&
    (!f.sector || f.sector===sector) && (!f.size || f.size===size) &&
    (f.direction==='up' ? move>0 : f.direction==='down' ? move<0 : f.direction==='flat' ? move===0 : true) &&
    Math.abs(move)>=floor && (!f.bands?.length || f.bands.includes(heatTone(move))));
  return filtered.sort((a,b)=>{
    const ranked=f.order==='up' ? b.move-a.move : f.order==='down' ? a.move-b.move
      : f.order==='swing' ? Math.abs(b.move)-Math.abs(a.move) : 0;
    return ranked || b.row[4]-a.row[4] || a.row[0].localeCompare(b.row[0]);
  });
}

export const heatTone = (v:number):HeatBand => v>=3 ? 'u3' : v>=1 ? 'u2' : v>0 ? 'u1' : v<=-3 ? 'd3' : v<=-1 ? 'd2' : v<0 ? 'd1' : 'z';

/* ── colour bases (widget revival item 9, the Finviz switcher adapted) ──────────────────────
   The map's colour can show three published figures: the day change (the default, and the only
   one the delayed-quote layer can refresh), the distance from the 52-week high, or RSI 14 —
   the last two only as the screen published them at the close, on the same dated gate as the
   close move, so a stale or older-dated row never borrows them. Each basis has its own fixed
   bands onto the same tone classes the tiles already wear, so a colour keeps one meaning per
   basis and the legend beside the map states it. A company the screen did not publish the
   figure for is simply not coloured by it — it leaves the map for that basis, and the caption
   counts how many remain. */
export type ColourBasis = 'change' | 'high' | 'rsi';
export const COLOUR_BASES: { key: ColourBasis; label: string; prose: string; legend: [HeatBand, string][] }[] = [
  { key: 'change', label: 'Day change', prose: 'day change', legend: [] },
  { key: 'high', label: 'Distance from 52-week high', prose: 'distance from the 52-week high', legend: [
    ['u3', 'At the high'], ['u2', 'Within 2% below'], ['u1', '2–5% below'], ['z', '5–10% below'],
    ['d1', '10–20% below'], ['d2', '20–35% below'], ['d3', 'More than 35% below'],
  ] },
  { key: 'rsi', label: 'RSI 14', prose: 'RSI 14', legend: [
    ['u3', 'Burning hot · 70 or more'], ['u2', 'Warm · 55 to 70'], ['z', 'Near neutral · 45 to 55'],
    ['d1', 'Cool · 30 to 45'], ['d3', 'Cold · under 30'],
  ] },
];
export const basisTone = (basis: ColourBasis, v: number): HeatBand => {
  if (basis === 'high') return v >= 0 ? 'u3' : v > -2 ? 'u2' : v > -5 ? 'u1' : v > -10 ? 'z' : v > -20 ? 'd1' : v > -35 ? 'd2' : 'd3';
  if (basis === 'rsi') return v >= 70 ? 'u3' : v >= 55 ? 'u2' : v >= 45 ? 'z' : v >= 30 ? 'd1' : 'd3';
  return heatTone(v);
};
/** The figure a tile prints for a basis: a signed percent for the two change-like bases, the
 *  plain RSI number for RSI (it is not a percentage and is never dressed as one). */
export const basisFigure = (basis: ColourBasis, v: number): string =>
  basis === 'rsi' ? String(Math.round(v)) : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(basis === 'high' ? 1 : 2)}%`;
/** The one-month movements: the close snapshot's published r1m, on the same dated gate as the
 *  day and week moves (a stale or older-dated row carries null and never appears). No quote
 *  time — the figure belongs to the published close, like the week's. */
export function monthMoves(rows: readonly HeatRow[]): Movement[] {
  const out: Movement[] = [];
  for (const row of rows) { const v = row[17]; if (finite(v)) out.push({ row, move: v, t: null }); }
  return out;
}

/** The movements for a non-change basis: the close snapshot's own figure, no quote time. */
export function basisMoves(rows: readonly HeatRow[], basis: ColourBasis): Movement[] {
  if (basis === 'change') return [];
  const idx = basis === 'high' ? 8 : 9;
  const out: Movement[] = [];
  for (const row of rows) { const v = row[idx]; if (finite(v)) out.push({ row, move: v, t: null }); }
  return out;
}
