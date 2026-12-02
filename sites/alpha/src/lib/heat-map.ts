/** The map carries source dates, not just percentages. Close and current session are never mixed. */
import { priceDay, type ScreenRow } from '@askakshay/data';
import type { LiveState } from '../islands/live.ts';

export type HeatRow = [sym: string, name: string, sector: string, size: string, cap: number, closeMove: number | null];
export type Movement = { row: HeatRow; move: number; t: number | null };
export const HEAT_BANDS = [
  ['d3','−3% or less'], ['d2','Over −3% to −1%'], ['d1','Over −1% to below 0%'], ['z','Unchanged'],
  ['u1','Above 0% to below +1%'], ['u2','+1% to below +3%'], ['u3','+3% or more'],
] as const;
export type HeatBand = typeof HEAT_BANDS[number][0];
export type HeatView = 'compact'|'tiles'|'list';
export type Filters = { q:string; sector:string; size:string; direction:string; floor:string; order:string; bands:HeatBand[] };
export type Source = 'auto' | 'live' | 'close';
export const DEFAULT_FILTERS: Filters = {q:'',sector:'',size:'',direction:'',floor:'0',order:'cap',bands:[]};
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
    const move = asOf && priceDay(r.last_date) === asOf && r.stale !== true && finite(r.r1d) ? r.r1d : null;
    out.push([r.sym,r.name?.trim() || r.sym,r.sector,(['large','mid','small','micro'].includes(r.tier ?? '') ? r.tier! : 'unknown'),r.mcap_cr,move]);
  }
  return out;
}

export function heatMoves(rows: readonly HeatRow[], asOf: string | null, state: LiveState | null, now: number, source: Source) {
  const close: Movement[] = [], live: Movement[] = [];
  for (const row of rows) {
    if (finite(row[5])) close.push({row,move:row[5],t:null});
    const q = state?.quotes.get(row[0]);
    if (!state || state.phase === 'closed' || (asOf && state.session <= asOf)
      || !q || !finite(q.pct) || !finite(q.px) || q.px <= 0 || !finite(q.prev) || q.prev <= 0
      || !finite(q.t) || q.t <= 0 || q.t * 1000 > now || now/1000 - q.t > AGE_LIMIT) continue;
    const quoteDate = new Date(q.t * 1000 + IST).toISOString().slice(0,10);
    if (quoteDate !== state.session) continue;
    live.push({row,move:q.pct,t:q.t});
  }
  const view = source === 'live' || (source === 'auto' && live.length) ? 'live' : 'close';
  return {view, rows:view === 'live' ? live : close, eligible:rows.length,
    liveCount:live.length, closeCount:close.length,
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
