/** The family's one chart (23 Dec 2026; owner: the same chart in all four apps, line by default, candles as a choice, five
 *  years and the whole life since listing). Plain DOM and SVG, no framework: Alpha, Tripwire and Rulebook mount it through
 *  components/PowerChart.tsx and Radar loads the bundled copy (scripts/build-radar-chart.mjs), so the drawing, the gestures
 *  and the words are one implementation.
 *
 *  What a reader sees. The Waterline: a dotted line at the price the period began with. Above it the chart is the gain colour,
 *  below it the loss colour, so time spent up or down is read without a number. Under the chart, the Lifeline: the whole
 *  history in one strip with the current window lit; drag it, or its edges, to go anywhere. Four plain facts close it.
 *  Drag across the chart (or use two fingers) to measure any stretch.
 *
 *  Rules kept from DESIGN.md §8.7. Clean by default: averages, RSI and volume are layers behind Options, off until chosen.
 *  Candles are only ever drawn from the feed's own open, high, low and close. Wider candles combine daily ones: first open,
 *  highest high, lowest low, last close, and the chart always says how long one candle is. Missing stays missing. */
import { smaAt, rsiAt, parseLayerPrefs, layerOn, validCandle } from './chart-series.ts';

export type Num = number | null;
export type RangeId = '1D' | '1W' | '1M' | '3M' | '6M' | '1Y' | '5Y' | 'MAX';
export type Unit = 'h1' | 'h4' | 'day' | 'week' | 'month' | 'quarter' | 'year';
export type SetId = 'day' | 'hour' | 'short' | 'full';
export interface PriceSet {
  t: number[]; c: number[]; o?: Num[] | null; h?: Num[] | null; l?: Num[] | null; v?: Num[] | null;
  /** A second series on the same axis (a curve's benchmark). */ bench?: Num[] | null;
  /** The previous close: a session chart's waterline. */ prev?: number | null;
  forming?: boolean; dropped?: number; from?: number | null;
  /** The day NSE listed the share, as days since 1970. */ listed?: number | null;
  /** The source's first day for the share, as days since 1970, when this set may be only the end of its history. */ first?: number | null;
}
export interface Level { value: number; label: string; tone: 'entry' | 'stop' | 'target' | 'ref' }
export interface Marker { date: string; label: string; tone: 'entry' | 'exit' | 'info' }
export interface ChartOptions {
  name: string;
  /** Data already in hand, by set. */ data?: Partial<Record<SetId, PriceSet>>;
  /** Fetch a set. Null or a throw is shown as "could not load" with a retry. */ load?: (set: SetId, signal: AbortSignal) => Promise<PriceSet | null>;
  ranges?: RangeId[]; range?: RangeId;
  /** 'value' draws a curve (a return, a running total): differences, not percentages, and a waterline at zero. */ unit?: 'price' | 'value';
  format?: (v: number) => string; axis?: (v: number) => string;
  levels?: Level[]; levelsLabel?: string; markers?: Marker[]; markersLabel?: string; benchLabel?: string;
  defaultLayers?: string[]; layersKey?: string; styleKey?: string; hours?: boolean;
  /** The latest trade, epoch seconds. It moves today's row; it never fills a gap. */ live?: { px: number; t: number } | null;
  size?: 'sheet' | 'page' | 'wide'; source?: string; /** What the daily prices are adjusted for; '' where nothing is (an index). */ basis?: string; seriesLabel?: string;
  /** An extra reading for a point, as [label, value] (a curve's drop from its peak). */ extra?: (i: number) => [string, string] | null;
}
export interface PowerChart { update(next: Partial<ChartOptions>): void; range(id: RangeId): void; destroy(): void }

const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const esc = (s: unknown) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);
const n1 = (v: number) => String(Math.round(v * 10) / 10);
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const dayNo = (t: number) => Math.floor((t + 19800) / 86400);
const civil = (d: number) => { const x = new Date(d * 864e5); return { y: x.getUTCFullYear(), m: x.getUTCMonth(), d: x.getUTCDate() }; };
const dmy = (d: number) => { const c = civil(d); return `${c.d} ${MON[c.m]} ${c.y}`; };
const clock = (t: number) => new Date((t + 19800) * 1000).toISOString().slice(11, 16);
export const rupee = (v: number) => (v < 0 ? '−' : '') + '₹' + Math.abs(v).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const signedPct = (v: number, dp = 2) => {
  const a = Math.abs(v), t = a >= 1000 ? Math.round(a).toLocaleString('en-IN') : a.toFixed(a >= 100 ? Math.min(dp, 1) : dp);
  return `${Number(t.replace(/,/g, '')) === 0 ? '' : v > 0 ? '+' : '−'}${t}%`;
};
const shares = (v: number) => (v >= 1e7 ? `${(v / 1e7).toFixed(2)} Cr` : v >= 1e5 ? `${(v / 1e5).toFixed(2)} L` : Math.round(v).toLocaleString('en-IN'));

/** The packed history of /api/chart?span=… (worker/price-history.mjs) as a set; null when it is not one. */
export function unpackHistory(j: unknown): PriceSet | null {
  const p = j as { ok?: boolean; k?: number; d?: number[]; c?: number[]; o?: Num[]; h?: Num[]; l?: Num[]; v?: Num[]; forming?: boolean; dropped?: number; from?: number; listed?: number; first?: number };
  if (!p?.ok || !fin(p.k) || !Array.isArray(p.d) || !Array.isArray(p.c) || p.d.length !== p.c.length || p.d.length < 2) return null;
  const s = { t: [] as number[], c: [] as number[], o: [] as Num[], h: [] as Num[], l: [] as Num[], v: [] as Num[] }; let d = 0, c = 0;
  for (let i = 0; i < p.d.length; i++) {
    d += p.d[i]; c += p.c[i]; const o = p.o?.[i], h = p.h?.[i], l = p.l?.[i];
    s.t.push(d * 86400 + 36000); s.c.push(c / p.k);                               // 15:30 in India: the close of that day
    if (fin(o) && fin(h) && fin(l)) { const op = c + o; s.o.push(op / p.k); s.h.push((Math.max(op, c) + h) / p.k); s.l.push((Math.min(op, c) - l) / p.k); }
    else { s.o.push(null); s.h.push(null); s.l.push(null); }
    s.v.push(p.v?.[i] ?? null);
  }
  return { ...s, forming: !!p.forming, dropped: p.dropped ?? 0, from: p.from ?? null, listed: p.listed ?? null, first: p.first ?? null };
}
/** Fetch one packed span from the site's own Worker. */
export async function fetchHistory(sym: string, set: SetId, signal?: AbortSignal, path = '/api/chart'): Promise<PriceSet | null> {
  const r = await fetch(`${path}?s=${encodeURIComponent(sym)}&span=${set === 'full' ? 'max' : '2y'}`, { signal });
  return r.ok ? unpackHistory(await r.json()) : null;
}

/** The latest session's line with its previous close, from the site's own /api/intraday. */
export async function fetchSession(sym: string, signal?: AbortSignal): Promise<PriceSet | null> {
  const r = await fetch(`/api/intraday?s=${encodeURIComponent(sym)}`, { signal }); if (!r.ok) return null; const q = ((await r.json()) as { quotes?: Record<string, { t?: unknown[]; c?: unknown[]; prev?: unknown }> })?.quotes?.[sym];
  if (!q || !Array.isArray(q.t) || !Array.isArray(q.c)) return null; const s: PriceSet = { t: [], c: [], prev: fin(q.prev) && q.prev > 0 ? q.prev : null };
  q.t.forEach((t, i) => { const c = q.c![i]; if (fin(t) && fin(c) && c > 0) { s.t.push(t); s.c.push(c); } }); return s.t.length > 1 ? s : null;
}
/** The usual loader: one session, or a packed span of daily history. */
export const priceLoader = (sym: string) => (set: SetId, signal: AbortSignal): Promise<PriceSet | null> => (set === 'day' ? fetchSession(sym, signal) : set === 'hour' ? Promise.resolve(null) : fetchHistory(sym, set, signal));

/** A set with the latest trade in it. A session line gains a point when the trade is newer and from the same day. A daily set
 *  moves today's row (its high and low widen to hold the trade), or gains a close-only row when the trade is from a later day. */
export function withLive(s: PriceSet, set: SetId, q: { px: number; t: number } | null | undefined): PriceSet {
  const n = s.t.length - 1; if (!q || !fin(q.px) || !fin(q.t) || q.px <= 0 || n < 0) return s; const d = dayNo(q.t), last = dayNo(s.t[n]);
  if (set === 'day') return d === last && q.t > s.t[n] ? { ...s, t: [...s.t, q.t], c: [...s.c, q.px] } : s;
  if (set === 'hour' || d < last || d - last > 7) return s;
  if (d > last) { const grow = (a?: Num[] | null) => (a ? [...a, null] : a); return { ...s, t: [...s.t, d * 86400 + 36000], c: [...s.c, q.px], o: grow(s.o), h: grow(s.h), l: grow(s.l), v: grow(s.v), forming: true }; }
  if (!s.forming || s.c[n] === q.px) return s;
  const c = s.c.slice(), h = s.h?.slice() ?? null, l = s.l?.slice() ?? null; c[n] = q.px; if (h && h[n] != null) h[n] = Math.max(h[n] as number, q.px); if (l && l[n] != null) l[n] = Math.min(l[n] as number, q.px); return { ...s, c, h, l };
}

/* ── Bars ── */
export interface Bar { i0: number; i1: number; o: Num; h: Num; l: Num; c: number; v: Num }
const hasCandles = (s: PriceSet | undefined | null) => !!s?.o?.some(fin);
/** Daily rows as bars of a unit. A day without its own open, high and low adds its close to the bar and nothing else; a bar with no complete day has no candle. */
export function barsOf(s: PriceSet, unit: Unit): Bar[] {
  let day = NaN, nth = 0;
  const key = (i: number) => {
    const d = dayNo(s.t[i]); if (unit === 'h4') { nth = d === day ? nth + 1 : 0; day = d; return d * 10 + Math.floor(nth / 4); }   // four hours of one session, never across days
    if (unit === 'week') return Math.floor((d + 3) / 7); if (unit === 'day' || unit === 'h1') return i;
    const c = civil(d); return unit === 'month' ? c.y * 12 + c.m : unit === 'quarter' ? c.y * 4 + Math.floor(c.m / 3) : c.y;
  };
  const out: Bar[] = []; let k = NaN;
  for (let i = 0; i < s.c.length; i++) {
    const kk = key(i), o = s.o?.[i] ?? null, h = s.h?.[i] ?? null, l = s.l?.[i] ?? null, v = s.v?.[i] ?? null, c = s.c[i];
    if (kk !== k) { k = kk; out.push({ i0: i, i1: i, o, h, l, c, v }); continue; }
    const b = out[out.length - 1]; b.i1 = i; b.c = c; if (v != null) b.v = (b.v ?? 0) + v;
    if (o != null && h != null && l != null) { if (b.o == null) { b.o = o; b.h = h; b.l = l; } else { b.h = Math.max(b.h as number, h); b.l = Math.min(b.l as number, l); } }
    if (b.h != null) { b.h = Math.max(b.h, c); b.l = Math.min(b.l as number, c); }
  }
  return out;
}
const UNITS: Unit[] = ['day', 'week', 'month', 'quarter', 'year'];
export const UNIT_WORD: Record<Unit, string> = { h1: '1 hour', h4: '4 hours', day: '1 day', week: '1 week', month: '1 month', quarter: '3 months', year: '1 year' };
const UNIT_DAYS: Record<Unit, number> = { h1: 1, h4: 1, day: 1, week: 4.8, month: 20.7, quarter: 62, year: 247 };
/** The finest candle that still leaves each one `px` wide. */
export const autoUnit = (rows: number, width: number, px: number): Unit => UNITS.find((u) => (rows / UNIT_DAYS[u]) * px <= width) ?? 'year';

/** The day a range reaches back to: the same date in an earlier month, or that month's last day. */
function rangeFrom(end: number, id: Exclude<RangeId, 'MAX' | '1D'>): number {
  if (id === '1W') return end - 7; const c = civil(end), m = c.y * 12 + c.m - { '1M': 1, '3M': 3, '6M': 6, '1Y': 12, '5Y': 60 }[id], y = Math.floor(m / 12), mm = m % 12;
  return Math.floor(Date.UTC(y, mm, Math.min(c.d, new Date(Date.UTC(y, mm + 1, 0)).getUTCDate())) / 864e5);
}
/** Where a range starts: the last row on or before that calendar date, so "1Y" is measured from the close a year ago. */
export function rangeStart(s: PriceSet, id: RangeId): number {
  const last = s.t.length - 1; if (id === 'MAX' || id === '1D') return 0;
  const from = rangeFrom(dayNo(s.t[last]), id);
  let lo = 0, hi = last; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (dayNo(s.t[mid]) <= from) lo = mid; else hi = mid - 1; }
  return Math.min(lo, last - 1);
}
/** Largest-triangle downsampling: the rows that keep a line's shape at `n` points. The highest and lowest are always among them. */
export function pickRows(c: readonly number[], a: number, b: number, n: number): number[] {
  const len = b - a + 1; if (len <= n || n < 4) return Array.from({ length: len }, (_, i) => a + i);
  const out = [a], size = (len - 2) / (n - 2); let p = a;
  for (let k = 0; k < n - 2; k++) {
    const s = a + 1 + Math.floor(k * size), e = a + 1 + Math.floor((k + 1) * size), e2 = Math.min(b + 1, a + 1 + Math.floor((k + 2) * size)); let ax = 0, ay = 0;
    for (let i = e; i < e2; i++) { ax += i; ay += c[i]; } const m = Math.max(1, e2 - e); if (e2 > e) { ax /= m; ay /= m; } else { ax = b; ay = c[b]; }
    let best = -1, at = s; for (let i = s; i < e; i++) { const area = Math.abs((p - ax) * (c[i] - c[p]) - (p - i) * (ay - c[p])); if (area > best) { best = area; at = i; } }
    out.push(at); p = at;
  }
  out.push(b); let hi = a, lo = a; for (let i = a; i <= b; i++) { if (c[i] > c[hi]) hi = i; if (c[i] < c[lo]) lo = i; }
  return [...new Set([...out, hi, lo])].sort((x, y) => x - y);
}
export interface Facts { change: number; perYear: number | null; fall: number; belowHigh: number; typical: number | null; upDays: number | null; years: number }
/** The window's plain facts, from closes. perYear only past a year and a half; typical is the median day's move, either way. */
export function factsOf(s: PriceSet, a: number, b: number, base: number): Facts {
  let peak = s.c[a], fall = 0, rose = 0; const moves: number[] = [];
  for (let i = a; i <= b; i++) { peak = Math.max(peak, s.c[i]); fall = Math.min(fall, s.c[i] / peak - 1); if (i > a) { moves.push(Math.abs(s.c[i] / s.c[i - 1] - 1)); if (s.c[i] > s.c[i - 1]) rose++; } }
  const years = (s.t[b] - s.t[a]) / 31556952, r = s.c[b] / base; moves.sort((x, y) => x - y);
  return { change: (r - 1) * 100, perYear: years >= 1.5 && r > 0 ? (r ** (1 / years) - 1) * 100 : null, fall: fall * 100, belowHigh: (s.c[b] / peak - 1) * 100, typical: moves.length >= 5 ? moves[moves.length >> 1] * 100 : null, upDays: moves.length >= 5 ? (rose / moves.length) * 100 : null, years };
}
/** Round axis steps: 1, 2 or 5 of a power of ten; on a log scale, whole 1-2-5 marks. */
export function ticksOf(lo: number, hi: number, n: number, log: boolean): number[] {
  if (log && hi / lo >= 6) { const all: number[] = []; for (let e = Math.floor(Math.log10(lo)); e <= Math.ceil(Math.log10(hi)); e++) for (const m of [1, 2, 5]) { const v = m * 10 ** e; if (v >= lo && v <= hi) all.push(v); } if (all.length <= n + 6) return all; const tens = all.filter((v) => Math.abs(Math.log10(v) - Math.round(Math.log10(v))) < 1e-9); return tens.length >= 3 ? tens : all.filter((_, i) => i % 2 === 0); }
  const raw = (hi - lo) / n, p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map((m) => m * p).find((v) => v >= raw) ?? raw; const out: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + step * 1e-9; v += step) out.push(Math.round(v / step) * step); return out;
}
/** Calendar marks under the chart, the finest step whose labels fit. */
export function dateTicks(s: PriceSet, a: number, b: number, max: number, intraday: boolean): { i: number; text: string }[] {
  const pick = (fit: (i: number) => string | null) => { const r: { i: number; text: string }[] = []; for (let i = a + 1; i <= b; i++) { const x = fit(i); if (x) r.push({ i, text: x }); } return r; };
  if (intraday) for (const h of [1, 2, 3]) { const r = pick((i) => { const p = Math.floor((s.t[i - 1] + 19800) / 3600), q = Math.floor((s.t[i] + 19800) / 3600); return q !== p && q % h === 0 ? `${String(q % 24).padStart(2, '0')}:00` : null; }); if (r.length <= max) return r; }
  const D = (i: number) => civil(dayNo(s.t[i]));
  if (b - a < 45) for (const n of [1, 2, 3, 5, 7, 10]) { let k = 0; const r = pick((i) => { if (dayNo(s.t[i]) === dayNo(s.t[i - 1])) return null; if (k++ % n) return null; const c = D(i); return `${c.d} ${MON[c.m]}`; }); if (r.length && r.length <= max) return r; }
  for (const n of [1, 2, 3, 6]) { const r = pick((i) => { const p = D(i - 1), q = D(i); return p.m !== q.m && q.m % n === 0 ? (q.m === 0 ? String(q.y) : MON[q.m]) : null; }); if (r.length && r.length <= max) return r; }
  for (const n of [1, 2, 5, 10]) { const r = pick((i) => { const p = D(i - 1), q = D(i); return p.y !== q.y && q.y % n === 0 ? String(q.y) : null; }); if (r.length <= max) return r; }
  return [];
}

/* ── Drawing ── */
interface View { a: number; b: number; lo: number; hi: number }
interface Scene { s: PriceSet; set: SetId; w: number; h: number; gut: number; plot: number; rail: number; rsiTop: number; candles: boolean; unit: Unit; log: boolean; base: number; on: (id: string) => boolean; o: Resolved; id: string }
type Resolved = Required<Pick<ChartOptions, 'unit' | 'format' | 'axis' | 'levels' | 'markers' | 'ranges' | 'size' | 'seriesLabel'>> & ChartOptions;
const TOP = 22, FOOT = 24, RSI_H = 76, RAIL = 22;
const scaleY = (v: number, V: View, z: Scene) => { const f = z.log ? (Math.log(Math.max(v, 1e-9)) - Math.log(V.lo)) / (Math.log(V.hi) - Math.log(V.lo)) : (v - V.lo) / (V.hi - V.lo); return z.plot - f * z.plot; };
const scaleX = (i: number, V: View, z: Scene) => ((i - V.a) / (V.b - V.a || 1)) * (z.w - z.gut);
const pathOf = (rows: number[], val: (i: number) => Num, X: (i: number) => number, Y: (v: number) => number) => { let d = '', pen = false; for (const i of rows) { const v = val(i); if (v == null) { pen = false; continue; } d += `${pen ? 'L' : 'M'}${n1(X(i))},${n1(Y(v))}`; pen = true; } return d; };

/** The rows a view shows, and the value range they need: closes on a line, highs and lows on candles, and every level and layer that is on. */
function domainOf(z: Scene, a: number, b: number): { lo: number; hi: number } {
  const { s, on, o } = z; let lo = Infinity, hi = -Infinity; const eat = (v: Num | undefined) => { if (fin(v) && (!z.log || v > 0)) { if (v < lo) lo = v; if (v > hi) hi = v; } };
  for (let i = Math.max(0, Math.ceil(a)); i <= Math.min(s.c.length - 1, Math.floor(b)); i++) { eat(s.c[i]); if (z.candles) { eat(s.h?.[i]); eat(s.l?.[i]); } if (on('compare')) eat(s.bench?.[i]); }
  /* One session keeps its own scale: it stretches to a level just outside it, and names the further ones above the plot. */
  eat(z.base); const reach = z.set === 'day' ? (hi - lo) * 0.6 : Infinity, from = lo - reach, to = hi + reach; if (on('levels')) for (const l of o.levels) if (!(l.value < from || l.value > to)) eat(l.value);
  if (!(hi > -Infinity)) return { lo: 0, hi: 1 };
  if (hi === lo) { const p = Math.max(Math.abs(hi) * 0.002, 0.01); lo -= p; hi += p; }
  /* Room for a line of words above the highest price and below the lowest, whatever the height. */
  const words = o.unit === 'price' && z.set !== 'day' ? 22 / Math.max(60, z.plot - 44) : 0, head = Math.max(0.07, words), foot = Math.max(on('volume') && s.v ? 0.24 : 0.08, words); if (z.log) { const r = Math.log(hi / lo); return { lo: lo * Math.exp(-r * foot), hi: hi * Math.exp(r * head) }; }
  const r = hi - lo; return { lo: lo - r * foot, hi: hi + r * head };
}
const maCache = new WeakMap<PriceSet, Record<string, Num[]>>();
const layerValues = (s: PriceSet, id: string): Num[] => { let m = maCache.get(s); if (!m) maCache.set(s, (m = {})); return (m[id] ??= smaAt(s.c, id === 'ma20' ? 20 : 200)); };
const barCache = new WeakMap<PriceSet, Partial<Record<Unit, Bar[]>>>();
const unitBars = (s: PriceSet, u: Unit) => { let m = barCache.get(s); if (!m) barCache.set(s, (m = {})); return (m[u] ??= barsOf(s, u)); };

/** The rows a stepped line joins: where the window begins, then each week's or month's last close. Null for a daily line. */
const lineRows = (z: Scene, a: number, b: number): number[] | null => (z.candles || !isStep(z.unit) || z.unit === 'day' || z.set === 'day' || z.set === 'hour' ? null : [...new Set([a, ...unitBars(z.s, z.unit).filter((x) => x.i1 >= a && x.i0 <= b).map((x) => Math.min(x.i1, b))])]);
const barAt = (z: Scene, i: number) => unitBars(z.s, z.unit).find((x) => x.i0 <= i && x.i1 >= i);
const stepRow = (z: Scene, i: number, last: number) => Math.min(barAt(z, i)?.i1 ?? i, last);
/* RSI is worked out on the interval in view: weekly closes for a weekly chart, monthly for a monthly one or anything coarser. */
const rsiUnit = (z: Scene): Step => (isStep(z.unit) ? z.unit : 'month');
const rsiCache = new WeakMap<PriceSet, Partial<Record<Step, Num[]>>>();
export const barRsi = (s: PriceSet, u: Step): Num[] => { let m = rsiCache.get(s); if (!m) rsiCache.set(s, (m = {})); return (m[u] ??= rsiAt(unitBars(s, u).map((x) => x.c))); };
const rsiAtBar = (z: Scene, x: Bar) => (z.candles && rsiUnit(z) === z.unit ? (x.i0 + x.i1) / 2 : x.i1);
/** The reading that stands at a row: its own bar's, or the last finished one before it when the window ends inside a bar. */
const rsiOf = (z: Scene, i: number): Num => { const u = rsiUnit(z), bars = unitBars(z.s, u); let k = bars.findIndex((x) => x.i0 <= i && x.i1 >= i); if (k >= 0 && bars[k].i1 > i) k--; return k < 0 ? null : barRsi(z.s, u)[k]; };
const rsiTag = (z: Scene, y: number, v: number) => `<g class="pc-tag pc-rsiv"><rect x="${n1(z.w - z.gut + 5)}" y="${n1(y - 9.5)}" width="${n1(Math.min(34, z.gut - 6))}" height="19" rx="5"/><text x="${n1(z.w - z.gut + 10)}" y="${n1(y + 4)}">${v.toFixed(0)}</text></g>`;

/* ── Placing words ── Nothing on the chart sits on anything else (owner, 23 Dec 2026). Every word looks for free ground: clear of
 * the price, the candles, the averages, the level lines and the words already placed. One that finds none goes to the caption. */
export interface Box { l: number; t: number; r: number; b: number }
const meets = (p: Box, q: Box, gap = 1) => p.l < q.r + gap && p.r > q.l - gap && p.t < q.b + gap && p.b > q.t - gap;
/** The width of 11px chart words, a little over rather than under. */
export const wide = (t: string) => { let n = 0; for (const c of t) n += /[ .,:·|'()ijlt1↑↓]/.test(c) ? 4 : /[A-Z0-9₹%+−mw]/.test(c) ? 7.2 : 6.3; return n + 2; };
export function ground(W: number, bottom: number) {
  const solid: Box[] = [], soft: Box[] = [], curves: { lo: Float32Array; hi: Float32Array }[] = [], cell = 2, n = Math.ceil(W / cell) + 2;
  const free = (q: Box, all: boolean) => {
    if (q.l < 0 || q.r > W || q.t < -TOP || q.b > bottom || solid.some((x) => meets(q, x)) || (all && soft.some((x) => meets(q, x)))) return false;
    for (const { lo, hi } of curves) for (let k = Math.max(0, Math.floor((q.l - 1) / cell)); k <= Math.min(n - 1, Math.floor((q.r + 1) / cell)); k++) if (lo[k] < q.b + 2 && hi[k] > q.t - 2) return false;
    return true;
  };
  return {
    solid, soft,
    curve(pts: readonly (readonly [number, number] | null)[]) {
      const lo = new Float32Array(n).fill(Infinity), hi = new Float32Array(n).fill(-Infinity); let p: readonly [number, number] | null = null;
      for (const q of pts) { if (p && q) for (let k = Math.max(0, Math.floor(p[0] / cell)); k <= Math.min(n - 1, Math.floor(q[0] / cell)); k++) { const run = q[0] - p[0] || 1, y0 = p[1] + (q[1] - p[1]) * clamp((k * cell - p[0]) / run, 0, 1), y1 = p[1] + (q[1] - p[1]) * clamp(((k + 1) * cell - p[0]) / run, 0, 1); lo[k] = Math.min(lo[k], y0, y1); hi[k] = Math.max(hi[k], y0, y1); } p = q; }
      curves.push({ lo, hi });
    },
    /** The first free spot among [left, baseline] candidates, kept from then on. The dotted start line is crossed only when nothing else is free. */
    put(text: string, spots: readonly (readonly [number, number])[]): readonly [number, number] | null {
      const w = wide(text); for (const all of [true, false]) for (const at of spots) { const q = { l: at[0], t: at[1] - 9, r: at[0] + w, b: at[1] + 2.5 }; if (free(q, all)) { solid.push(q); return at; } } return null;
    },
  };
}
/** Price tags in the margin, moved apart so none hides another. The latest price keeps its place; one pushed too far is left to the caption. */
export function spread<T extends { y: number; at?: number }>(fixed: T, rest: T[], top: number, bottom: number, gap = 20, far = 34): { kept: T[]; out: T[] } {
  const kept: T[] = [{ ...fixed, at: fixed.y }], out: T[] = [];
  for (const up of [true, false]) { let edge = fixed.y; for (const t of rest.filter((q) => (up ? q.y <= fixed.y : q.y > fixed.y)).sort((p, q) => (up ? q.y - p.y : p.y - q.y))) { const at = up ? Math.min(t.y, edge - gap) : Math.max(t.y, edge + gap); if (Math.abs(at - t.y) > far || at < top || at > bottom) { out.push(t); continue; } edge = at; kept.push({ ...t, at }); } }
  return { kept, out };
}
export interface Badge { x: number; w: number; text: string; tone: Marker['tone'] | 'many' }
/** Events on their own lane: neighbours that would touch become one badge, with its letters or, past three, its count. */
export function badgesOf(events: { x: number; tone: Marker['tone'] }[], W: number): Badge[] {
  const letter = { entry: 'B', exit: 'S', info: 'T' } as const, groups = [...events].sort((p, q) => p.x - q.x).map((e) => [e]);
  const make = (g: typeof events): Badge => { const text = g.length > 3 ? `${g.length} events` : g.map((e) => letter[e.tone]).join(' '), w = g.length === 1 ? 16 : g.length > 3 ? wide(text) + 8 : g.length * 11 + 7; return { x: clamp((g[0].x + g[g.length - 1].x) / 2, w / 2, Math.max(w / 2, W - w / 2)), w, text, tone: g.length === 1 ? g[0].tone : 'many' }; };
  let list = groups.map(make); for (let i = 0; i < list.length - 1;) { if (list[i + 1].x - list[i + 1].w / 2 - (list[i].x + list[i].w / 2) < 3) { groups.splice(i, 2, [...groups[i], ...groups[i + 1]]); list = groups.map(make); i = Math.max(0, i - 1); } else i++; }
  return list;
}

/** One frame. While the window glides, the words wait (`words` false) and arrive with the last frame. */
function draw(z: Scene, V: View, words = true): string {
  const { s, o, on, id } = z, W = z.w - z.gut, X = (i: number) => scaleX(i, V, z), Y = (v: number) => scaleY(v, V, z);
  const a = clamp(Math.floor(V.a), 0, s.c.length - 1), b = clamp(Math.ceil(V.b), 0, s.c.length - 1); let g = '', gutter = '';
  const wy = clamp(Y(z.base), 0, z.plot);
  g += `<defs><clipPath id="${id}-p"><rect x="0" y="${-TOP}" width="${n1(W + 6)}" height="${n1(z.plot + TOP)}"/></clipPath><clipPath id="${id}-u"><rect x="0" y="${-TOP}" width="${n1(W + 2)}" height="${n1(wy + TOP)}"/></clipPath><clipPath id="${id}-d"><rect x="0" y="${n1(wy)}" width="${n1(W + 2)}" height="${n1(Math.max(0, z.plot - wy))}"/></clipPath>`
    + `<linearGradient id="${id}-gu" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2="${n1(Math.max(1, wy))}"><stop class="pc-gu" offset="0" stop-opacity=".34"/><stop class="pc-gu" offset="1" stop-opacity=".03"/></linearGradient><linearGradient id="${id}-gd" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${n1(wy)}" y2="${n1(z.plot)}"><stop class="pc-gd" offset="0" stop-opacity=".03"/><stop class="pc-gd" offset="1" stop-opacity=".34"/></linearGradient></defs>`;
  const last = s.c[Math.min(b, Math.floor(V.b))], ly = clamp(Y(last), 0, z.plot);
  /* Scale: hairlines and quiet figures; a figure gives way to a tag beside it. */
  type Tag = { y: number; at?: number; text: string; cls: string };
  /* Levels at the same figure are one line with both names. */
  const levels: { value: number; label: string; tone: Level['tone']; text: string }[] = []; if (words && on('levels')) for (const l of o.levels) { const text = o.axis(l.value), twin = levels.find((q) => q.text === text); if (twin) { if (!twin.label.split(', ').includes(l.label)) twin.label += `, ${l.label}`; } else levels.push({ ...l, text }); }
  const seen = levels.map((l) => ({ l, y: Y(l.value) })).filter((q) => q.y >= -2 && q.y <= z.plot + 2);
  const { kept: placed, out: crowded } = spread<Tag>({ y: ly, text: o.axis(last), cls: last >= z.base ? 'up' : 'down' }, seen.map(({ l, y }) => ({ y, text: l.text, cls: `lv-${l.tone}` })), -TOP + 10, z.plot + (z.rail ? 10 : 4));
  for (const v of ticksOf(V.lo, V.hi, z.plot > 300 ? 5 : 4, z.log)) { const y = Y(v); if (y < 2 || y > z.plot - 2) continue; g += `<line class="pc-grid" x1="0" x2="${n1(W)}" y1="${n1(y)}" y2="${n1(y)}"/>`; if (!placed.some((q) => Math.abs((q.at ?? q.y) - y) < 18)) gutter += `<text class="pc-ax" x="${n1(W + 10)}" y="${n1(y + 4)}">${esc(o.axis(v))}</text>`; }
  const volume = on('volume') && s.v?.some(fin);
  if (volume) { const u = z.candles || z.unit !== 'day' ? z.unit : autoUnit(V.b - V.a, W, 3), bars = unitBars(s, u).filter((x) => x.i1 >= a && x.i0 <= b), top = bars.reduce((m, x) => Math.max(m, x.v ?? 0), 0) || 1, cell = W / Math.max(1, (V.b - V.a) / UNIT_DAYS[u]); g += `<g clip-path="url(#${id}-p)">` + bars.map((x) => (x.v ? `<rect class="pc-vol" x="${n1((X(x.i0) + X(x.i1)) / 2 - cell * 0.32)}" width="${n1(Math.max(0.8, cell * 0.64))}" y="${n1(z.plot - (x.v / top) * z.plot * 0.17)}" height="${n1((x.v / top) * z.plot * 0.17)}"/>` : '')).join('') + '</g>'; }
  /* The Waterline. */
  g += `<line class="pc-water" x1="0" x2="${n1(W)}" y1="${n1(wy)}" y2="${n1(wy)}"/>`;
  if (on('levels')) for (const l of words ? levels : o.levels) { const y = Y(l.value); if (y >= 0 && y <= z.plot) g += `<line class="pc-level lv-${l.tone}" x1="0" x2="${n1(W)}" y1="${n1(y)}" y2="${n1(y)}"/>`; }
  const most = Math.max(60, Math.round(W / 2.8)), steps = lineRows(z, a, b), rows = steps ? pickRows(steps.map((i) => s.c[i]), 0, steps.length - 1, most).map((k) => steps[k]) : pickRows(s.c, a, b, most);
  g += `<g clip-path="url(#${id}-p)">`;
  if (on('compare') && s.bench) g += `<path class="pc-bench" d="${pathOf(rows, (i) => s.bench?.[i] ?? null, X, Y)}"/>`;
  const land = ground(W, z.plot + (z.rail ? 0 : 3)); land.solid.push({ l: 0, t: -TOP, r: W, b: -7 }); for (const { y } of seen) land.solid.push({ l: 0, t: y - 0.8, r: W, b: y + 0.8 }); land.soft.push({ l: 0, t: wy - 0.8, r: W, b: wy + 0.8 }); if (volume) land.soft.push({ l: 0, t: z.plot * 0.83, r: W, b: z.plot });
  const trace = (val: (i: number) => Num) => { if (words) land.curve(rows.map((i) => { const v = val(i); return v == null ? null : [X(i), Y(v)] as const; })); };
  if (on('compare') && s.bench) trace((i) => s.bench?.[i] ?? null);
  let hiAt = a, loAt = a, hv = -Infinity, lv = Infinity;
  const ia = clamp(Math.ceil(V.a - 1e-6), 0, s.c.length - 1), ib = clamp(Math.floor(V.b + 1e-6), 0, s.c.length - 1);
  if (z.candles) {
    const bars = unitBars(s, z.unit).filter((x) => x.i1 >= ia && x.i0 <= ib);
    for (const x of bars) {
      const x0 = X(x.i0 - 0.5), x1 = X(x.i1 + 0.5), cell = x1 - x0, full = (UNIT_DAYS[z.unit] / Math.max(1, V.b - V.a)) * W, cx = (x0 + x1) / 2, bw = clamp(Math.min(cell, full) * 0.68, 1, 16);
      if (x.o == null || x.h == null || x.l == null) { g += `<line class="pc-only" x1="${n1(cx - bw / 2)}" x2="${n1(cx + bw / 2)}" y1="${n1(Y(x.c))}" y2="${n1(Y(x.c))}"/>`; land.solid.push({ l: cx - bw / 2, t: Y(x.c) - 1, r: cx + bw / 2, b: Y(x.c) + 1 }); continue; }
      land.solid.push({ l: cx - bw / 2, t: Y(x.h), r: cx + bw / 2, b: Y(x.l) }); const up = x.c >= x.o, y0 = Y(Math.max(x.o, x.c)), y1 = Y(Math.min(x.o, x.c)), hh = Math.max(1.4, y1 - y0);
      g += `<g class="pc-cd ${up ? 'up' : 'down'}${bw >= 4 ? ' open' : ''}"><path d="M${n1(cx)},${n1(Y(x.h))}V${n1(y0)}M${n1(cx)},${n1(y0 + hh)}V${n1(Y(x.l))}"/><rect x="${n1(cx - bw / 2)}" y="${n1(y0)}" width="${n1(bw)}" height="${n1(hh)}" rx="${bw >= 6 ? 1.6 : 0}"/></g>`;
    }
    for (const x of bars) { const m = clamp((x.i0 + x.i1) / 2, V.a, V.b); if ((x.h ?? x.c) > hv) { hv = x.h ?? x.c; hiAt = m; } if ((x.l ?? x.c) < lv) { lv = x.l ?? x.c; loAt = m; } }
  } else {
    trace((i) => s.c[i]); const d = pathOf(rows, (i) => s.c[i], X, Y), area = `${d}L${n1(X(rows[rows.length - 1]))},${n1(wy)}L${n1(X(rows[0]))},${n1(wy)}Z`;
    g += `<path d="${area}" fill="url(#${id}-gu)" clip-path="url(#${id}-u)"/><path d="${area}" fill="url(#${id}-gd)" clip-path="url(#${id}-d)"/><path class="pc-line up" d="${d}" clip-path="url(#${id}-u)"/><path class="pc-line down" d="${d}" clip-path="url(#${id}-d)"/>`;
    for (const i of steps ?? Array.from({ length: ib - ia + 1 }, (_, k) => ia + k)) { if (i < ia || i > ib) continue; if (s.c[i] > hv) { hv = s.c[i]; hiAt = i; } if (s.c[i] < lv) { lv = s.c[i]; loAt = i; } }
  }
  if (z.set !== 'day' && z.set !== 'hour') for (const k of ['ma20', 'ma200']) if (on(k)) { trace((i) => layerValues(s, k)[i]); g += `<path class="pc-ma ${k}" d="${pathOf(rows, (i) => layerValues(s, k)[i], X, Y)}"/>`; }
  g += '</g>'; const ex = X(Math.min(ib, V.b)), tone = last >= z.base ? 'up' : 'down', dots: [number, number][] = [];
  if (words) {
    const caption: string[] = [], extremes: string[] = [], kindOf = z.candles ? `One candle: ${UNIT_WORD[z.unit]}` : steps ? `${STEP_NAME[z.unit as Step]} closes` : '';
    if (!z.candles) { land.solid.push({ l: ex - 8, t: ly - 8, r: ex + 8, b: ly + 8 }); dots.push([ex, ly]); }
    /* Events: a dot on the price, the badge on the lane below it. */
    const events = z.rail ? o.markers.map((m) => ({ tone: m.tone, i: rowOn(s, m.date) })).filter((m) => m.i >= ia && m.i <= ib).map((m) => { const i = steps ? stepRow(z, m.i, ib) : m.i, bar = z.candles ? barAt(z, i) : null; return { tone: m.tone, i, x: X(bar ? clamp((bar.i0 + bar.i1) / 2, V.a, V.b) : i) }; }) : [];
    if (!z.candles) for (const m of events) { const y = Y(s.c[m.i]); if (dots.some(([p, q]) => Math.hypot(p - m.x, q - y) < 8)) continue; dots.push([m.x, y]); land.solid.push({ l: m.x - 4, t: y - 4, r: m.x + 4, b: y + 4 }); g += `<circle class="pc-ev ev-${m.tone}" cx="${n1(m.x)}" cy="${n1(y)}" r="3.4"/>`; }
    if (events.length) { const mid = z.plot + 3 + (RAIL - 3) / 2; g += `<rect class="pc-rail" x="0" width="${n1(W)}" y="${n1(mid - 9.5)}" height="19" rx="6"/>` + badgesOf(events, W).map((k) => `<g class="pc-mk mk-${k.tone}"><rect x="${n1(k.x - k.w / 2)}" y="${n1(mid - 7.5)}" width="${n1(k.w)}" height="15" rx="5"/><text x="${n1(k.x)}" y="${n1(mid + 3.7)}" text-anchor="middle">${k.text}</text></g>`).join(''); }
    /* The window's high and low, named beside their own points. */
    if (o.unit === 'price' && ib - ia > 6) for (const [i, v, name] of [[hiAt, hv, 'High'], [loAt, lv, 'Low']] as const) {
      if (i === ib && !z.candles) continue; const x = X(i), y = Y(v), text = `${name} ${o.axis(v)}`, w = wide(text), high = name === 'High', mid = clamp(x - w / 2, 0, W - w), lines = high ? [y - 7, y - 19] : [y + 15, y + 27], spots: [number, number][] = [];
      for (const by of lines) for (const dx of [0, 8, -8, 16, -16, 26, -26, 38, -38, 52, -52]) spots.push([clamp(mid + dx, 0, W - w), by]); spots.push([x + 8, y + 4], [x - 8 - w, y + 4]);
      const at = land.put(text, spots); if (!at) { extremes.push(text); continue; } if (!z.candles && !dots.some(([p, q]) => Math.hypot(p - x, q - y) < 6)) g += `<circle class="pc-hl" cx="${n1(x)}" cy="${n1(y)}" r="2.2"/>`; g += `<text class="pc-hlt" x="${n1(at[0] + 1)}" y="${n1(at[1])}">${esc(text)}</text>`;
    }
    /* Each level is named on its own line, at the left where that is free, further along where the price is in the way. */
    const lost = new Set(crowded.map((t) => t.text)), away = z.set === 'day' ? levels.filter((l) => l.value < V.lo || l.value > V.hi) : [], next = away.find((l) => l.tone === 'target');
    for (const { l, y } of [...seen].sort((p, q) => p.y - q.y)) {
      const text = lost.has(l.text) ? `${l.label} ${l.text}` : l.label, spots: [number, number][] = []; for (let x = 0; x <= W - wide(text); x += 12) spots.push([x, y - 4.5], [x, y + 12]);
      const at = land.put(text, spots); if (at) g += `<text class="pc-lvt lv-${l.tone}" x="${n1(at[0] + 1)}" y="${n1(at[1])}">${esc(text)}</text>`; else caption.push(`${l.label} ${l.text}`);
    }
    for (const l of away) if (l.tone !== 'target' || l === next) caption.push(`${l.label} ${l.text} ${l.value > V.hi ? '↑' : '↓'}`);
    /* The caption: what one point is, then whatever found no room below. Levels go first where it is short of room. */
    let line = ''; const rest = [...caption, ...extremes], all = [kindOf, ...rest].filter(Boolean); for (const c of wide(all.join(' · ')) <= W ? all : [...rest, kindOf].filter(Boolean)) { const more = line ? `${line} · ${c}` : c; if (wide(more) <= W) line = more; } if (line) g += `<text class="pc-lvt pc-cap" x="1" y="${-TOP + 12}">${esc(line)}</text>`;
  }
  if (!z.candles) g += `<circle class="pc-halo ${tone}" cx="${n1(ex)}" cy="${n1(ly)}" r="8"/><circle class="pc-end ${tone}" cx="${n1(ex)}" cy="${n1(ly)}" r="4"/>`;
  if (on('rsi') && z.set !== 'day' && z.set !== 'hour') {
    const T = z.rsiTop, H = RSI_H - 14, ry = (v: number) => T + H - (v / 100) * H, u = rsiUnit(z), bars = unitBars(s, u), r = barRsi(s, u), pts: [number, number][] = [], X0 = X(V.a) - 1;
    for (let k = 0; k < bars.length; k++) { const v = r[k], x = X(rsiAtBar(z, bars[k])); if (v != null && bars[k].i1 >= a && bars[k].i1 <= b && x >= X0) pts.push([x, ry(v)]); }
    const d = pts.map(([x, y], k) => `${k ? 'L' : 'M'}${n1(x)},${n1(y)}`).join(''), now = rsiOf(z, ib), end = pts[pts.length - 1];
    if (d) g += `<rect class="pc-rsib" x="0" width="${n1(W)}" y="${n1(ry(70))}" height="${n1(ry(30) - ry(70))}" rx="3"/><path class="pc-rsi" clip-path="url(#${id}-r)" d="${d}"/><clipPath id="${id}-r"><rect x="0" y="${n1(T)}" width="${n1(W + 4)}" height="${H}"/></clipPath>`;
    if (d) for (const m of [70, 30]) if (now == null || Math.abs(ry(m) - ry(now)) > 16) gutter += `<text class="pc-ax" x="${n1(W + 10)}" y="${n1(ry(m) + 4)}">${m}</text>`;
    if (now != null && end) gutter += `<circle class="pc-rsid" cx="${n1(end[0])}" cy="${n1(end[1])}" r="3"/>${rsiTag(z, ry(now), now)}`;
    if (words) g += `<text class="pc-lvt" x="1" y="${n1(d ? T - 2 : T + 9)}">${bars.length < 15 ? `RSI needs 15 ${u}s of prices; there are ${bars.length} so far` : `RSI (14), ${STEP_NAME[u].toLowerCase()}`}</text>`;
  }
  let edge = -Infinity; const fy = z.h - TOP - 6;
  for (const t of dateTicks(s, ia, ib, Math.floor(W / 58), z.set === 'day')) { const x = X(t.i), half = t.text.length * 3.2; if (x - half < edge + 10 || x + half > W + 8 || x - half < -2) continue; edge = x + half; g += `<text class="pc-ax" text-anchor="middle" x="${n1(x)}" y="${n1(fy)}">${esc(t.text)}</text>`; }
  for (const t of placed) { const y = t.at ?? t.y; gutter += `${Math.abs(y - t.y) > 3 ? `<path class="pc-lead" d="M${n1(W)},${n1(t.y)}L${n1(W + 5)},${n1(y)}"/>` : ''}<g class="pc-tag ${t.cls}"><rect x="${n1(W + 5)}" y="${n1(y - 9.5)}" width="${n1(z.gut - 6)}" height="19" rx="5"/><text x="${n1(W + 10)}" y="${n1(y + 4)}">${esc(t.text)}</text></g>`; }
  return g + gutter;
}
/** The row a dated event sits on: the first row on or after its day, so a weekend date lands on the next session. */
const rowOn = (s: PriceSet, date: string) => { const d = Math.floor(Date.parse(date + 'T00:00:00Z') / 864e5); if (!Number.isFinite(d) || d < dayNo(s.t[0])) return -1; let lo = 0, hi = s.t.length; while (lo < hi) { const m = (lo + hi) >> 1; if (dayNo(s.t[m]) < d) lo = m + 1; else hi = m; } return lo < s.t.length ? lo : -1; };

function lifeline(s: PriceSet, w: number, h: number): string {
  const n = s.c.length, lo = Math.min(...s.c), hi = Math.max(...s.c), log = lo > 0 && hi / lo > 8, f = (v: number) => (hi === lo ? 0.5 : log ? Math.log(v / lo) / Math.log(hi / lo) : (v - lo) / (hi - lo));
  const d = pathOf(pickRows(s.c, 0, n - 1, Math.round(w / 2)), (i) => s.c[i], (i) => (i / (n - 1)) * w, (v) => h - 5 - f(v) * (h - 10)); return `<path class="pc-life" d="${d}L${n1(w)},${h}L0,${h}Z"/><path class="pc-lifel" d="${d}"/>`;
}

const ICON = {
  line: '<path d="M3 16.5 8.5 11l4 3.5L21 6"/>', candles: '<path d="M7 3.5v3M7 15v4M17 5v3.5M17 16v4"/><rect x="4.5" y="6.5" width="5" height="8.5" rx="1"/><rect x="14.5" y="8.5" width="5" height="7.5" rx="1" fill="currentColor"/>',
  opts: '<path d="M4 7h9M19 7h1M4 17h3M13 17h7"/><circle cx="16" cy="7" r="2.6"/><circle cx="10" cy="17" r="2.6"/>', full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', close: '<path d="m6 6 12 12M18 6 6 18"/>',
};
const icon = (k: keyof typeof ICON) => `<svg class="pc-i" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${ICON[k]}</svg>`;
const ALL: RangeId[] = ['1D', '1W', '1M', '3M', '6M', '1Y', '5Y', 'MAX'];
/** Two years are asked for in the short set, so one that spans clearly less is the whole history. */
const isWhole = (s: PriceSet | undefined): s is PriceSet => !!s && s.t.length > 1 && dayNo(s.t[s.t.length - 1]) - dayNo(s.t[0]) < 690;
/** The periods worth a button. One that reaches back past the first price would draw the same picture as Max, so it goes; a share
 *  too young for six months gets one week and three months in their place, as far as they fit. Until the history's start is known,
 *  every period stands. */
export function offered(ranges: RangeId[], data: Partial<Record<SetId, PriceSet>> | undefined): RangeId[] {
  if (!ranges.includes('MAX')) return ranges;
  const s = data?.full ?? (isWhole(data?.short) ? data.short : undefined), part = data?.short;
  const fits = (r: RangeId) => r === '1D' || r === 'MAX' || (s ? rangeStart(s, r) > 0 : !part || !fin(part.first) || rangeFrom(dayNo(part.t[part.t.length - 1]), r) > part.first);
  const young = ranges.includes('6M') && !fits('6M'); return ALL.filter((r) => (ranges.includes(r) || (young && (r === '1W' || r === '3M'))) && fits(r));
}
/** The intervals with a button. One that would leave a share fewer than six points waits until the share is older. */
const FEWEST = 6;
export type Step = 'day' | 'week' | 'month';
const STEPS: Step[] = ['day', 'week', 'month'], STEP_NAME: Record<Step, string> = { day: 'Daily', week: 'Weekly', month: 'Monthly' };
const isStep = (u: unknown): u is Step => STEPS.includes(u as Step);
export function offeredSteps(data: Partial<Record<SetId, PriceSet>> | undefined): Step[] {
  const s = data?.full ?? (isWhole(data?.short) ? data.short : undefined); return s ? STEPS.filter((u) => u === 'day' || s.c.length / UNIT_DAYS[u] >= FEWEST) : STEPS;
}
const isYoung = (o: Resolved) => o.ranges.includes('6M') && !offered(o.ranges, o.data).includes('6M');
const RANGE_WORD: Record<RangeId, string> = { '1D': 'today', '1W': 'in 1 week', '1M': 'in 1 month', '3M': 'in 3 months', '6M': 'in 6 months', '1Y': 'in 1 year', '5Y': 'in 5 years', MAX: 'since the start' };
const RANGE_NAME: Record<RangeId, string> = { '1D': 'One day', '1W': 'One week', '1M': 'One month', '3M': 'Three months', '6M': 'Six months', '1Y': 'One year', '5Y': 'Five years', MAX: 'Since the start' };

const stepFormat = (unit: 'price' | 'value', f: (v: number) => string) => (unit === 'value' ? f : (v: number) => { const a = Math.abs(v); return a >= 1000 ? Math.round(v).toLocaleString('en-IN') : a >= 100 ? v.toLocaleString('en-IN', { maximumFractionDigits: 1 }) : v.toLocaleString('en-IN', { maximumFractionDigits: a < 1 ? 3 : 2 }); });
const resolve = (o: ChartOptions): Resolved => { const unit = o.unit ?? 'price', format = o.format ?? rupee; return { ...o, unit, format, axis: o.axis ?? stepFormat(unit, format), levels: o.levels ?? [], markers: o.markers ?? [], ranges: o.ranges ?? (unit === 'value' ? ['MAX'] : ['1D', '1M', '6M', '1Y', '5Y', 'MAX']), size: o.size ?? 'page', seriesLabel: o.seriesLabel ?? 'Close' }; };
const isCurve = (o: Resolved) => o.unit === 'value';
/** Which sets can draw a range, best first. */
const setsFor = (r: RangeId): SetId[] => (r === '1D' ? ['day'] : r === '5Y' || r === 'MAX' ? ['full'] : ['full', 'short']);

function shell(o: Resolved, inner: { read: string; plot: string; facts: string; life: string }, vb: [number, number]): string {
  const candles = !isCurve(o);
  return `<div class="pc-head"><div class="pc-read">${inner.read}</div><div class="pc-tools">${candles ? `<div class="pc-seg" role="group" aria-label="Chart style"><button type="button" data-pc-kind="line" aria-pressed="true" aria-label="Line">${icon('line')}<span>Line</span></button><button type="button" data-pc-kind="candles" aria-pressed="false" aria-label="Candles">${icon('candles')}<span>Candles</span></button></div>` : ''}<button type="button" class="pc-btn" data-pc-opts aria-expanded="false" aria-label="Options">${icon('opts')}</button><button type="button" class="pc-btn" data-pc-full aria-label="Full screen">${icon('full')}</button></div></div>`
    + '<div class="pc-opts" hidden></div>'
    + `<div class="pc-plot${o.markers.length && (o.defaultLayers ?? []).includes('markers') ? ' has-rail' : ''}"><svg viewBox="0 0 ${vb[0]} ${vb[1]}" role="img" aria-label="${esc(o.name)} chart"><g class="pc-main" transform="translate(0,${TOP})">${inner.plot}</g><g class="pc-over" transform="translate(0,${TOP})"></g></svg><input class="pc-scrub" type="range" min="0" max="1" value="1" aria-label="Read ${esc(o.name)} point by point"><div class="pc-msg" role="status" hidden></div></div>`
    + (candles ? `<div class="pc-strip" aria-hidden="true"><span class="pc-y0"></span><div class="pc-lifebox"><svg preserveAspectRatio="none">${inner.life}</svg><div class="pc-win" hidden><i></i><i></i></div></div></div>` : '')
    + '<div class="pc-bar">' + (o.ranges.length > 1 ? `<div class="pc-ranges" role="group" aria-label="Period">${ALL.filter((r) => o.ranges.includes(r) || (o.ranges.includes('6M') && (r === '1W' || r === '3M'))).map((r) => `<button type="button" data-pc-range="${r}"${offered(o.ranges, o.data).includes(r) ? '' : ' hidden'} aria-pressed="${r === o.range}" aria-label="${RANGE_NAME[r]}">${r === 'MAX' ? 'Max' : r}</button>`).join('')}</div>` : '')
    + (candles ? `<div class="pc-steps"><div class="pc-seg" role="group" aria-label="Interval">${STEPS.map((u) => `<button type="button" data-pc-step="${u}"${offeredSteps(o.data).includes(u) ? '' : ' hidden'} aria-pressed="${u === 'day' && o.range !== '1D'}">${STEP_NAME[u]}</button>`).join('')}</div><button type="button" class="pc-btn pc-rsibtn" data-pc-rsi aria-pressed="false">RSI</button></div>` : '') + '</div>'
    + `<dl class="pc-facts">${inner.facts}</dl><div class="pc-src"></div><div class="pc-sr" role="status"></div>`;
}
const fact = (k: string, v: string, cls = '') => `<div><dt>${esc(k)}</dt><dd class="${cls}">${esc(v)}</dd></div>`;
const toneOf = (v: number) => (v > 0 ? 'up' : v < 0 ? 'down' : '');

function sceneOf(o: Resolved, s: PriceSet, set: SetId, w: number, h: number, st: { candles: boolean; unit: Unit | 'auto'; log: boolean | null; on: (id: string) => boolean; id: string }, a: number, b: number): Scene {
  const rsi = st.on('rsi') && set !== 'day' && set !== 'hour', rail = st.on('markers') && set !== 'day' && set !== 'hour' && o.markers.some((m) => rowOn(s, m.date) >= 0) ? RAIL : 0, plot = Math.max(80, h - TOP - FOOT - rail - (rsi ? RSI_H : 0));
  const base = isCurve(o) ? 0 : set === 'day' && fin(s.prev) ? s.prev : s.c[clamp(Math.ceil(a - 1e-6), 0, s.c.length - 1)];
  let lo = Infinity, hi = -Infinity; for (let i = Math.max(0, Math.ceil(a)); i <= Math.min(s.c.length - 1, b); i++) { lo = Math.min(lo, s.c[i]); hi = Math.max(hi, s.c[i]); }
  const log = !isCurve(o) && lo > 0 && (st.log ?? hi / lo > 6);
  const labels = [hi, lo, base, ...(st.on('levels') ? o.levels.map((l) => l.value) : [])].filter(fin).map((v) => o.axis(v).length), gut = clamp(Math.max(3, ...labels) * 6.9 + 13, 40, 84);
  const px = w < 480 ? 4.6 : 5, rows = b - a + 1, drawsCandles = st.candles && !isCurve(o) && set !== 'day' && hasCandles(s), stepped = isStep(st.unit) && !isCurve(o) && set !== 'day' && set !== 'hour';
  /* A line keeps to the interval that was asked for while it still has six points; left alone it is daily. */
  const unit: Unit = !drawsCandles && set !== 'hour' ? (stepped && rows / UNIT_DAYS[st.unit as Step] >= FEWEST ? st.unit as Step : 'day') : set === 'hour' ? (st.unit === 'h4' ? 'h4' : 'h1') : st.unit !== 'auto' && st.unit !== 'h1' && st.unit !== 'h4' && (rows / UNIT_DAYS[st.unit]) * 1.4 <= w - gut && rows / UNIT_DAYS[st.unit] >= FEWEST ? st.unit : autoUnit(rows, w - gut, px);
  return { s, set, w, h, gut, plot, rail, rsiTop: plot + rail + 14, candles: drawsCandles, unit, log, base, on: st.on, o, id: st.id };
}
const pickData = (o: Resolved, r: RangeId): [SetId, PriceSet] | null => { for (const k of isCurve(o) ? (['full'] as SetId[]) : (r === '5Y' || r === 'MAX') && isWhole(o.data?.short) ? (['full', 'short'] as SetId[]) : setsFor(r)) { const s = o.data?.[k]; if (s && s.c.length > 1) return [k, s]; } return null; };
const viewOf = (z: Scene, a: number, b: number): View => { const pad = z.candles ? 0.6 : 0; return { a: a - pad, b: b + pad, ...domainOf(z, a, b) }; };

function readout(z: Scene | null, o: Resolved, r: RangeId | null, at: number | null, a: number, b: number): string {
  if (!z) return '<div class="pc-now"><b>—</b></div><div class="pc-sub">Loading prices…</div>';
  const { s } = z, i = at ?? b, v = s.c[i], intr = z.set === 'day', when = intr || z.set === 'hour' ? `${dmy(dayNo(s.t[i]))}, ${clock(s.t[i])}` : dmy(dayNo(s.t[i]));
  if (isCurve(o)) { const bench = z.on('compare') ? s.bench?.[i] : null, x = o.extra?.(i); return `<div class="pc-now"><b class="${toneOf(v)}">${esc(o.format(v))}</b><span class="pc-word">${esc(o.seriesLabel)}</span>${bench != null ? `<span class="pc-word">${esc(o.benchLabel ?? 'Benchmark')} ${esc(o.format(bench))}</span>` : ''}</div><div class="pc-sub">${esc(when)}${x ? ` · ${esc(x[0])} <b>${esc(x[1])}</b>` : ''}</div>`; }
  const ch = (v / z.base - 1) * 100, first = !intr && r !== 'MAX' && a === 0 && r != null && rangeShort(s, r);
  const word = at != null ? (intr ? 'from the previous close' : `since ${dmy(dayNo(s.t[a]))}`) : r === null ? `${dmy(dayNo(s.t[a]))} to ${dmy(dayNo(s.t[b]))}` : intr && !fin(s.prev) ? 'since the first price' : r === 'MAX' || first ? sinceStart(s) : RANGE_WORD[r];
  let sub: string;
  if (z.candles) { const x = unitBars(s, z.unit).find((q) => q.i0 <= i && q.i1 >= i) as Bar; const c0 = civil(dayNo(s.t[x.i0])), name = z.unit === 'week' ? `${dmy(dayNo(s.t[x.i0]))}` : z.unit === 'month' ? `${MON[c0.m]} ${c0.y}` : z.unit === 'quarter' ? `${MON[c0.m - (c0.m % 3)]} to ${MON[c0.m - (c0.m % 3) + 2]} ${c0.y}` : z.unit === 'year' ? String(c0.y) : when; const f = o.axis; sub = `${esc(name)}${x.o == null ? ' · close only' : ` <span class="pc-ohlc"><i>O</i> ${esc(f(x.o))} <i>H</i> ${esc(f(x.h as number))} <i>L</i> ${esc(f(x.l as number))} <i>C</i> ${esc(f(x.c))}</span>`}`; }
  else if (at != null) { const bar = isStep(z.unit) && z.unit !== 'day' && !intr && z.set !== 'hour' ? barAt(z, i) : undefined, prev = bar ? bar.i0 - 1 : i - 1, d = prev >= 0 ? (v / s.c[prev] - 1) * 100 : null, held = bar ? bar.v : s.v?.[i], m = nearEvents(z, a, b, i, bar); sub = `${esc(when)}${intr || d == null || m ? '' : ` · ${bar ? z.unit : 'day'} ${signedPct(d)}`}${z.on('volume') && held ? ` · ${shares(held)} shares` : ''}${m ? ` · <b>${esc(m)}</b>` : ''}`; }
  else if (o.size === 'sheet' && !intr && z.set !== 'hour') sub = `${esc(o.format(z.base))} to ${esc(o.format(v))} · ${s.forming ? 'so far on' : 'close of'} ${esc(when)}`;
  else sub = `${s.forming && !intr ? 'So far today' : intr ? (o.size === 'sheet' ? `Last price ${esc(o.format(v))}` : 'Last price') : 'Close'} · ${esc(when)}`;
  const move = `<span class="pc-chg ${toneOf(ch)}">${ch < 0 ? '▼' : ch > 0 ? '▲' : ''} ${signedPct(ch)}</span><span class="pc-word">${esc(word)}</span>`;
  /* A sheet shows the price just above, so at rest the chart leads with what the period did. A point being read shows its own price. */
  if (o.size === 'sheet' && at == null) return `<div class="pc-now lead">${move}</div><div class="pc-sub">${sub}</div>`;
  return `<div class="pc-now"><b>${esc(o.format(v))}</b>${move}</div><div class="pc-sub">${sub}</div>`;
}
/** The events at a row, or within a finger's width of it, those on another day with their date. */
function nearEvents(z: Scene, a: number, b: number, i: number, bar?: Bar): string {
  if (!z.on('markers') || z.set === 'day' || z.set === 'hour') return ''; const reach = Math.floor((8 * (b - a)) / Math.max(1, z.w - z.gut)), all = z.o.markers.map((m) => ({ m, k: rowOn(z.s, m.date) })).filter((q) => q.k >= 0), here = all.filter((q) => (bar ? q.k >= bar.i0 && q.k <= i : q.k === i));
  const near = Math.min(...all.map((q) => Math.abs(q.k - i))); return (here.length ? here : all.filter((q) => near <= reach && Math.abs(q.k - i) === near)).map(({ m, k }) => { const c = civil(dayNo(z.s.t[k])); return here.length ? m.label : `${c.d} ${MON[c.m]} ${m.label}`; }).join(', ');
}
/** Since the first price: the day while that still says something, the year alone for a long history. */
const sinceStart = (s: PriceSet) => { const d = dayNo(s.t[0]); return `since ${dayNo(s.t[s.t.length - 1]) - d < 1096 ? dmy(d) : civil(d).y}`; };
/** True when the history is younger than the range, so the words say since when instead. */
const rangeShort = (s: PriceSet, r: RangeId) => { const days = { '1D': 0, '1W': 5, '1M': 25, '3M': 85, '6M': 175, '1Y': 355, '5Y': 1810, MAX: 0 }[r]; return dayNo(s.t[s.t.length - 1]) - dayNo(s.t[0]) < days; };
function factsHtml(z: Scene | null, o: Resolved, a: number, b: number): string {
  if (isCurve(o)) return ''; if (!z) return ['Up days', 'Typical day', 'Worst fall', 'Below range high'].map((k) => fact(k, '—')).join('');
  const f = factsOf(z.s, a, b, z.base); const day = z.set === 'day' || z.set === 'hour';
  return (f.perYear != null ? fact('Per year', signedPct(f.perYear, 1), toneOf(f.perYear)) : fact('Up days', day || f.upDays == null ? '—' : `${f.upDays.toFixed(0)}%`)) + fact('Typical day', day || f.typical == null ? '—' : `±${f.typical.toFixed(1)}%`) + fact('Worst fall', signedPct(f.fall, 1)) + fact('Below range high', f.belowHigh > -0.05 ? 'At it' : signedPct(f.belowHigh, 1));
}
/** The listing date beside the first price, which are often not the same day: the source's prices can start later, and a share can trade on NSE before it is formally listed. */
export function listingWords(s: PriceSet): string {
  const l = s.listed; if (!fin(l) || !s.t.length) return ''; const gap = dayNo(s.t[0]) - l;
  return gap > 10 ? `listed on NSE ${dmy(l)}, but the source has no prices before ${dmy(dayNo(s.t[0]))}` : gap < 0 ? `formally listed on NSE ${dmy(l)}; it traded there before that` : `listed on NSE ${dmy(l)}`;
}
const sourceLine = (z: Scene | null, o: Resolved, candles = false, start = false) => { if (isCurve(o)) return o.source ?? ''; const s = z?.s; return [o.source ?? 'Yahoo Finance, delayed and unofficial', z?.set === 'day' ? (candles ? 'one day has no open, high and low for each price, so it stays a line' : '') : o.basis ?? 'adjusted for splits, dividends not included', candles && s && z?.set !== 'day' && !hasCandles(s) ? 'only closes are held here, so it stays a line' : '', z?.log ? 'equal steps are equal percentages' : '', start && s ? listingWords(s) : '', s?.from != null ? `earlier prices left out: they do not join up with ${dmy(s.from)}` : '', s?.dropped ? `${s.dropped} false price${s.dropped > 1 ? 's' : ''} in the source left out` : ''].filter(Boolean).join(' · '); };

/** The resting chart as markup: what the server prints and what stands until the script takes over. */
export function renderStatic(options: ChartOptions, w = 720, h?: number): string {
  const o = resolve(options), r = o.range ?? o.ranges[o.ranges.length - 1], got = pickData(o, r), H = h ?? (o.size === 'sheet' ? 250 : 340);
  const on = (id: string) => (o.defaultLayers ?? []).includes(id);
  if (!got) return shell(o, { read: readout(null, o, r, null, 0, 0), plot: '', facts: factsHtml(null, o, 0, 0), life: '' }, [w, H]);
  const [set, s] = got, a = isCurve(o) ? 0 : rangeStart(s, r), b = s.c.length - 1, z = sceneOf(o, s, set, w, H, { candles: false, unit: 'auto', log: null, on, id: `pcs-${o.name.replace(/[^A-Za-z0-9]/g, '')}` }, a, b);
  return shell(o, { read: readout(z, o, r, null, a, b), plot: draw(z, viewOf(z, a, b)), facts: factsHtml(z, o, a, b), life: '' }, [w, H]);
}

let serial = 0;
export function mountChart(host: HTMLElement, options: ChartOptions): PowerChart {
  let o = resolve(options); const id = `pc-${++serial}`, reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const layerIds = () => [...(isCurve(o) ? [] : ['volume', 'ma20', 'ma200']), ...(o.data?.full?.bench ? ['compare'] : []), ...(o.levels.length ? ['levels'] : []), ...(o.markers.length ? ['markers'] : [])];
  const read = (k?: string) => { try { return k ? localStorage.getItem(k) : null; } catch { return null; } };
  const keep = (k: string | undefined, v: unknown) => { if (k) try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* the choice lasts for this visit */ } };
  /* RSI is asked for each time (owner, 23 Dec 2026): it is never kept, and one kept before this is not read. */
  let prefs = parseLayerPrefs(read(o.layersKey), ['volume', 'ma20', 'ma200', 'compare', 'levels', 'markers']), rsi = false;
  let kind: 'line' | 'candles' = 'line'; try { const j = JSON.parse(read(o.styleKey) ?? 'null') as { version?: number; kind?: string }; if (j?.version === 1 && j.kind === 'candles') kind = 'candles'; } catch { /* no kept style */ }
  /* 30 Dec 2026 (owner): every chart opens on its longest period, Max, unless its page asks for another. */
  let range: RangeId | null = o.range ?? o.ranges[o.ranges.length - 1], wanted: RangeId = range, unit: Unit | 'auto' = 'auto', log: boolean | null = null;
  let win: [number, number] | null = null;            // rows [a, b] of the drawn set
  let z: Scene | null = null, shown: View | null = null, target: View | null = null, raf = 0, hover: number | null = null, gauge: [number, number] | null = null, dead = false;
  const flights = new Map<SetId, AbortController>(), failed = new Set<SetId>();
  const net = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection; const metered = !!net?.saveData || /2g/.test(net?.effectiveType ?? '');
  const on = (k: string) => (k === 'rsi' ? rsi && !isCurve(o) : layerIds().includes(k) && layerOn(prefs, o.defaultLayers ?? [], k));
  host.classList.add('pc', `pc-${o.size}`); host.classList.toggle('pc-curve', isCurve(o)); host.innerHTML = shell(o, { read: readout(null, o, range, null, 0, 0), plot: '', facts: factsHtml(null, o, 0, 0), life: '' }, [720, 340]);
  const $ = <T extends Element = HTMLElement>(q: string) => host.querySelector(q) as T;
  const plot = $('.pc-plot'), svg = $<SVGSVGElement>('.pc-plot svg'), main = $<SVGGElement>('.pc-main'), over = $<SVGGElement>('.pc-over'), scrub = $<HTMLInputElement>('.pc-scrub'), msg = $('.pc-msg'), life = $('.pc-lifebox') as HTMLElement | null, lens = $('.pc-win') as HTMLElement | null, opts = $('.pc-opts');
  const say = (text: string) => { $('.pc-sr').textContent = text; };

  /* ── Data ── */
  const need = (set: SetId, quiet = false) => {
    if (o.data?.[set] || flights.has(set) || !o.load) return; const c = new AbortController(), timer = setTimeout(() => c.abort(), 20000); flights.set(set, c); failed.delete(set);
    o.load(set, c.signal).then((s) => { if (dead) return; if (!s || s.c.length < 2) throw Error('empty'); take(set, s); }).catch(() => { if (!dead) { failed.add(set); if (!quiet || !z) paint(); if (set === 'full') drawLife(); } }).finally(() => { clearTimeout(timer); flights.delete(set); if (!dead && !z) paint(); });
  };
  /** A set arrives: keep the reader's window on the same days when the longer history replaces the shorter. */
  function take(set: SetId, s: PriceSet) {
    const before = z && win ? [z.s.t[win[0]], z.s.t[win[1]]] : null, old = z; o = { ...o, data: { ...o.data, [set]: withLive(s, set, o.live) } }; s = o.data![set] as PriceSet;
    if (range === null && win && before && old && (old.set === 'short' || old.set === 'full') && set === 'full') win = [rowAt(s, before[0]), rowAt(s, before[1])];
    paint(range !== null && wanted === range && !!old && old.set === 'short' && set === 'full' && (range === '5Y' || range === 'MAX')); drawLife();
  }
  const rowAt = (s: PriceSet, t: number) => { let lo = 0, hi = s.t.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (s.t[m] < t) lo = m + 1; else hi = m; } return lo; };
  const active = (): [SetId, PriceSet] | null => { if (unit === 'h1' || unit === 'h4') { const h = o.data?.hour; return h ? ['hour', h] : null; } if (range === null) { const s = o.data?.full ? 'full' : 'short'; return o.data?.[s] ? [s, o.data[s] as PriceSet] : null; } return pickData(o, range); };

  /* ── Painting ── */
  /** Offer only the periods the history can fill. A choice it cannot fill becomes Max, which is what it would have drawn. */
  function fitRanges() {
    if (isCurve(o)) return; const list = offered(o.ranges, o.data); host.querySelectorAll<HTMLElement>('[data-pc-range]').forEach((x) => { x.hidden = !list.includes(x.dataset.pcRange as RangeId); });
    if (range !== null && !list.includes(range)) wanted = range = 'MAX'; host.classList.toggle('pc-young', isYoung(o));
    const steps = offeredSteps(o.data); host.querySelectorAll<HTMLElement>('[data-pc-step]').forEach((x) => { x.hidden = !steps.includes(x.dataset.pcStep as Step); }); if (isStep(unit) && !steps.includes(unit)) unit = 'auto';
  }
  function paint(glide = false) {
    fitRanges();
    const got = active(), hourly = unit === 'h1' || unit === 'h4', wants: SetId = hourly ? 'hour' : isCurve(o) ? 'full' : range === null ? 'full' : setsFor(range).at(-1) as SetId;
    if (!got) {
      if (!failed.has(wants)) need(wants);
      const bad = failed.has(wants); plot.classList.toggle('busy', !bad);
      if (bad) { msg.hidden = false; msg.innerHTML = `<span>${wants === 'day' ? 'No prices for today yet.' : wants === 'hour' ? 'Hourly prices could not load.' : 'Prices could not load.'}</span><button type="button" data-pc-retry="${wants}">Try again</button>`; main.innerHTML = over.innerHTML = ''; z = null; shown = null; $('.pc-read').innerHTML = `<div class="pc-now"><b>—</b></div><div class="pc-sub">${wants === 'day' ? 'Choose a longer period' : 'Nothing is drawn without its source'}</div>`; }
      else if (z) $('.pc-sub').textContent = wants === 'full' ? 'Loading the whole history…' : 'Loading prices…';
      marks(); return;
    }
    plot.classList.remove('busy'); msg.hidden = true; const [set, s] = got, was = z;
    if (hourly) { const bars = s.c.length, days = unit === 'h1' ? 5 : 22; let a = bars - 1, d = 0, k = NaN; while (a > 0) { const q = dayNo(s.t[a]); if (q !== k) { k = q; if (++d > days) { a++; break; } } a--; } win = [Math.max(0, a), bars - 1]; }
    else if (range !== null) win = [isCurve(o) ? 0 : rangeStart(s, range), s.c.length - 1];
    const [a, b] = win as [number, number], w = Math.max(240, plot.clientWidth), h = Math.max(160, plot.clientHeight);
    host.classList.toggle('has-rsi', on('rsi') && set !== 'day' && set !== 'hour'); plot.classList.toggle('has-rail', on('markers'));
    z = sceneOf(o, s, set, w, Math.max(160, plot.clientHeight || h), { candles: kind === 'candles', unit, log, on, id }, a, b);
    svg.setAttribute('viewBox', `0 0 ${w} ${z.h}`); target = viewOf(z, a, b);
    /* The glide: the old window stretches into the new one on the same time line, so the eye keeps its place. */
    if (glide && shown && was && !reduced() && !document.hidden) { let from = shown; if (was.s !== s) { const sh = s.c.length - was.s.c.length; from = { ...from, a: from.a + sh, b: from.b + sh }; } if (z.log) from = { ...from, lo: Math.max(from.lo, target.lo * 1e-3) }; tween(from, target); }
    else { cancelAnimationFrame(raf); shown = target; main.innerHTML = draw(z, shown); }
    hover = null; gauge = null; over.innerHTML = ''; scrub.max = String(b - a); scrub.value = scrub.max; plot.classList.remove('reading');
    $('.pc-facts').innerHTML = factsHtml(z, o, a, b); $('.pc-src').textContent = sourceLine(z, o, kind === 'candles', (z.set === 'full' || (z.set === 'short' && isWhole(s))) && a <= 1); words(); marks(); placeLens();
  }
  function tween(from: View, to: View) {
    cancelAnimationFrame(raf); const t0 = performance.now(), mix = (p: number, q: number, e: number) => p + (q - p) * e, geo = (p: number, q: number, e: number) => (z?.log && p > 0 && q > 0 ? Math.exp(mix(Math.log(p), Math.log(q), e)) : mix(p, q, e));
    const step = (now: number) => { if (dead || !z) return; const k = clamp((now - t0) / 280, 0, 1), e = 1 - (1 - k) ** 3; shown = k === 1 ? to : { a: mix(from.a, to.a, e), b: mix(from.b, to.b, e), lo: geo(from.lo, to.lo, e), hi: geo(from.hi, to.hi, e) }; main.innerHTML = draw(z, shown, k === 1); if (k < 1) raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step);
  }
  /** New prices in the standing chart. The window stays put, following the last row when it was already there. */
  function refresh() { if (range === null && win && z && (z.set === 'full' || z.set === 'short')) { const s = o.data?.[z.set]; if (s && win[1] === z.s.c.length - 1) { const grown = s.c.length - z.s.c.length; win = [win[0] + grown, win[1] + grown]; } } paint(); }
  function words() { if (z && win) $('.pc-read').innerHTML = readout(z, o, unit === 'h1' || unit === 'h4' ? null : range, hover, win[0], win[1]); }
  function marks() {
    host.querySelectorAll<HTMLElement>('[data-pc-range]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.pcRange === range && unit !== 'h1' && unit !== 'h4')));
    host.querySelectorAll<HTMLElement>('[data-pc-kind]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.pcKind === kind)));
    /* The interval button that is lit is the one on the chart: where a period is too short for weeks, the chart is daily and says so. */
    const waiting = plot.classList.contains('busy'), drawn = z && !waiting ? (z.set === 'day' || z.set === 'hour' ? '' : z.unit) : isStep(unit) ? unit : range === '1D' ? '' : 'day';
    host.querySelectorAll<HTMLElement>('[data-pc-step]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.pcStep === drawn)));
    $('[data-pc-rsi]')?.setAttribute('aria-pressed', String(rsi && (waiting || !z || (z.set !== 'day' && z.set !== 'hour'))));
    svg.setAttribute('aria-label', z && win ? `${o.name}, ${z.candles ? `candles of ${UNIT_WORD[z.unit]}` : isStep(z.unit) && z.unit !== 'day' ? `${z.unit}ly line` : 'line'}, ${dmy(dayNo(z.s.t[win[0]]))} to ${dmy(dayNo(z.s.t[win[1]]))}, from ${o.format(z.s.c[win[0]])} to ${o.format(z.s.c[win[1]])}` : `${o.name} chart, loading`);
  }

  /* ── Crosshair and measuring ── */
  const rowAtX = (clientX: number) => { if (!z || !shown || !win) return 0; const r = plot.getBoundingClientRect(), W = z.w - z.gut; return clamp(Math.round(shown.a + ((clientX - r.left) / W) * (shown.b - shown.a)), win[0], win[1]); };
  const stepped = () => !!z && !z.candles && isStep(z.unit) && z.unit !== 'day' && z.set !== 'day' && z.set !== 'hour';
  /** While a point is read or a stretch is measured, printed words under its tags and its line step aside. */
  let printed: { el: SVGElement; q: Box }[] | null = null;
  function aside(boxes: Box[]) {
    if (!boxes.length && !printed) return; if (!printed?.length || !main.contains(printed[0].el)) printed = [...main.querySelectorAll<SVGTextElement>('text')].filter((el) => !el.closest('.pc-tag')).map((el) => { const r = el.getBBox(); return { el: (el.closest('.pc-mk') as SVGElement | null) ?? el, q: { l: r.x, t: r.y + 1, r: r.x + r.width, b: r.y + r.height - 1 } }; });
    for (const { el, q } of printed) el.classList.toggle('pc-off', boxes.some((x) => meets(q, x))); if (!boxes.length) printed = null;
  }
  function point(i: number | null) {
    if (!z || !shown || !win) return; hover = i; gauge = null; plot.classList.toggle('reading', i != null); if (i == null) { over.innerHTML = ''; aside([]); scrub.value = scrub.max; words(); return; }
    const W = z.w - z.gut; let at = i; if (z.candles) { const bar = unitBars(z.s, z.unit).find((q) => q.i0 <= i && q.i1 >= i); if (bar) { at = clamp((bar.i0 + bar.i1) / 2, win[0] - 0.4, win[1] + 0.4); hover = bar.i1 > win[1] ? win[1] : bar.i1; } }
    else if (stepped()) hover = at = i === win[0] ? i : stepRow(z, i, win[1]);
    const v = z.s.c[hover as number], x = scaleX(at, shown, z), y = scaleY(v, shown, z), intr = z.set === 'day', rv = rsi && !intr && z.set !== 'hour' ? rsiOf(z, hover as number) : null, ry = (q: number) => z!.rsiTop + (RSI_H - 14) * (1 - q / 100), tag = intr ? clock(z.s.t[i]) : dmy(dayNo(z.s.t[hover as number])), half = tag.length * 3.3 + 7, tx = clamp(x, half, W - half), tone = v >= z.base ? 'up' : 'down';
    over.innerHTML = `${z.candles ? '' : `<rect class="pc-veil" x="${n1(x)}" y="${-TOP}" width="${n1(Math.max(0, W - x + 9))}" height="${n1(z.plot + TOP)}"/>`}<line class="pc-hair" x1="${n1(x)}" x2="${n1(x)}" y1="${-TOP + 2}" y2="${n1(z.plot)}"/>${host.classList.contains('has-rsi') ? `<line class="pc-hair" x1="${n1(x)}" x2="${n1(x)}" y1="${n1(z.rsiTop)}" y2="${n1(z.rsiTop + RSI_H - 14)}"/>` : ''}${z.candles ? '' : `<circle class="pc-end ${tone}" cx="${n1(x)}" cy="${n1(y)}" r="5"/>`}<g class="pc-tag ink"><rect x="${n1(W + 5)}" y="${n1(clamp(y, 0, z.plot) - 9.5)}" width="${n1(z.gut - 6)}" height="19" rx="5"/><text x="${n1(W + 10)}" y="${n1(clamp(y, 0, z.plot) + 4)}">${esc(o.axis(v))}</text></g>${rv == null ? '' : `<circle class="pc-rsid" cx="${n1(x)}" cy="${n1(ry(rv))}" r="4"/>${rsiTag(z, ry(rv), rv)}`}<g class="pc-tag ink"><rect x="${n1(tx - half)}" y="${n1(z.h - TOP - 20)}" width="${n1(half * 2)}" height="19" rx="5"/><text text-anchor="middle" x="${n1(tx)}" y="${n1(z.h - TOP - 6.5)}">${esc(tag)}</text></g>`;
    const ty = clamp(y, 0, z.plot); aside([{ l: W + 4, t: ty - 10, r: z.w, b: ty + 10 }, { l: tx - half - 5, t: z.h - TOP - 20, r: tx + half + 5, b: z.h - TOP }, { l: x - 1, t: -TOP, r: x + 1, b: z.plot }, { l: x - 6, t: ty - 6, r: x + 6, b: ty + 6 }, ...(rv == null ? [] : [{ l: W + 4, t: ry(rv) - 10, r: z.w, b: ry(rv) + 10 }])]);
    scrub.value = String((hover as number) - win[0]); words(); scrub.setAttribute('aria-valuetext', `${tag}, ${o.format(v)}${rv == null ? '' : `, RSI ${rv.toFixed(0)}`}`);
  }
  function measure(i: number, j: number) {
    if (!z || !shown || !win || i === j) return; if (stepped()) { i = i === win[0] ? i : stepRow(z, i, win[1]); j = j === win[0] ? j : stepRow(z, j, win[1]); if (i === j) return; } const [p, q] = i < j ? [i, j] : [j, i]; gauge = [p, q]; hover = null; const W = z.w - z.gut, s = z.s, x0 = scaleX(p, shown, z), x1 = scaleX(q, shown, z), curve = isCurve(o), d = curve ? s.c[q] - s.c[p] : (s.c[q] / s.c[p] - 1) * 100, tone = toneOf(d);
    const days = dayNo(s.t[q]) - dayNo(s.t[p]), span = z.set === 'day' ? `${Math.round((s.t[q] - s.t[p]) / 60)} min` : days >= 730 ? `${(days / 365.25).toFixed(1)} years` : `${days} day${days === 1 ? '' : 's'}`, text = `${curve ? o.format(d) : signedPct(d)} · ${span}`, half = text.length * 3.7 + 11, tx = clamp((x0 + x1) / 2, half, W - half);
    plot.classList.add('reading'); over.innerHTML = `<rect class="pc-gauge ${tone}" x="${n1(x0)}" width="${n1(x1 - x0)}" y="${-TOP}" height="${n1(z.plot + TOP)}"/>${[[p, x0], [q, x1]].map(([k, x]) => `<line class="pc-hair" x1="${n1(x)}" x2="${n1(x)}" y1="${-TOP}" y2="${n1(z!.plot)}"/><circle class="pc-end ${tone}" cx="${n1(x)}" cy="${n1(scaleY(s.c[k], shown!, z!))}" r="4.5"/>`).join('')}<g class="pc-meas ${tone}"><rect x="${n1(tx - half)}" y="${-TOP + 1}" width="${n1(half * 2)}" height="24" rx="12"/><text text-anchor="middle" x="${n1(tx)}" y="${-TOP + 17}">${esc(text)}</text></g>`;
    aside([{ l: 0, t: -TOP, r: W, b: 4 }, ...[x0, x1].map((x) => ({ l: x - 1, t: -TOP, r: x + 1, b: z!.plot }))]);
    $('.pc-sub').textContent = `${dmy(dayNo(s.t[p]))} ${o.format(s.c[p])} to ${dmy(dayNo(s.t[q]))} ${o.format(s.c[q])}`;
  }
  const fingers = new Map<number, number>(); let anchor: number | null = null;
  const down = (e: PointerEvent) => { if (!z || (e.target as Element).closest('button') || (e.pointerType === 'mouse' && e.button !== 0)) return; fingers.set(e.pointerId, e.clientX); if (e.pointerType === 'mouse') { anchor = rowAtX(e.clientX); try { plot.setPointerCapture(e.pointerId); } catch { /* the pointer already left */ } point(anchor); } else if (fingers.size === 1) point(rowAtX(e.clientX)); };
  const move = (e: PointerEvent) => { if (!z) return; if (fingers.has(e.pointerId)) fingers.set(e.pointerId, e.clientX); if (fingers.size === 2) { const [p, q] = [...fingers.values()]; measure(rowAtX(p), rowAtX(q)); return; } if (e.pointerType === 'mouse') { const i = rowAtX(e.clientX); if (anchor != null && Math.abs(scaleX(i, shown!, z) - scaleX(anchor, shown!, z)) > 6) measure(anchor, i); else if (anchor == null && !gauge) point(i); } else if (fingers.size === 1) point(rowAtX(e.clientX)); };
  const up = (e: PointerEvent) => { fingers.delete(e.pointerId); anchor = null; if (e.pointerType !== 'mouse' && fingers.size === 0) point(null); };
  const leave = (e: PointerEvent) => { if (e.pointerType === 'mouse' && anchor == null) point(null); };
  plot.addEventListener('pointerdown', down); plot.addEventListener('pointermove', move); plot.addEventListener('pointerup', up); plot.addEventListener('pointercancel', up); plot.addEventListener('pointerleave', leave);
  /* One key press back from a week or a month is the one before it, not a day inside the same one. */
  scrub.addEventListener('input', () => { if (!z || !win) return; let i = win[0] + Number(scrub.value); if (hover != null && i === hover - 1 && (z.candles || stepped())) i = Math.max(win[0], (barAt(z, hover)?.i0 ?? hover) - 1); point(i); }); scrub.addEventListener('blur', () => point(null));
  scrub.addEventListener('keydown', (e) => { if (e.key === '+' || e.key === '=') zoom(0.7, hover); else if (e.key === '-') zoom(1.4, hover); else if (e.key === 'Escape' && (hover != null || gauge)) { e.stopPropagation(); point(null); } });

  /* ── Moving the window ── */
  const daily = () => !isCurve(o) && z && (z.set === 'full' || z.set === 'short');
  function setWindow(a: number, b: number, glide = false) { const s = o.data?.full ?? o.data?.short; if (!s) return; const n = s.c.length - 1, len = clamp(Math.round(b - a), Math.min(8, n), n), aa = clamp(Math.round(a), 0, n - len); if (win && aa === win[0] && aa + len === win[1] && range === null) return; range = null; unit = unit === 'h1' || unit === 'h4' ? 'auto' : unit; win = [aa, aa + len]; paint(glide); }
  function zoom(f: number, at: number | null) { if (!daily() || !win) return; const m = at ?? win[1], k = (m - win[0]) / Math.max(1, win[1] - win[0]), len = (win[1] - win[0]) * f; if (f > 1 && !o.data?.full) need('full'); setWindow(m - k * len, m + (1 - k) * len); }
  const wheel = (e: WheelEvent) => { if (!daily() || !win) return; if (e.ctrlKey || e.metaKey) { e.preventDefault(); zoom(Math.exp(clamp(e.deltaY, -60, 60) * 0.012), rowAtX(e.clientX)); } else if (Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.5 && win[1] - win[0] < z!.s.c.length - 1) { e.preventDefault(); const d = (e.deltaX / z!.w) * (win[1] - win[0]); setWindow(win[0] + d + Math.sign(d) * 0.5, win[1] + d + Math.sign(d) * 0.5); } };
  plot.addEventListener('wheel', wheel, { passive: false });
  /* The strip waits for the whole history, so it is drawn once. It shows the shorter one only when the whole is not coming. */
  const lifeSet = () => o.data?.full ?? (metered || failed.has('full') || !o.load ? o.data?.short : undefined);
  function drawLife() { const s = lifeSet(); if (!life || !s) return; const w = life.clientWidth || 600, h = life.clientHeight || 44, g = life.querySelector('svg') as SVGSVGElement; g.setAttribute('viewBox', `0 0 ${w} ${h}`); g.innerHTML = lifeline(s, w, h); $('.pc-y0').innerHTML = `${fin(s.listed) && Math.abs(dayNo(s.t[0]) - s.listed) <= 10 ? 'Listed' : 'Since'}<b>${civil(dayNo(s.t[0])).y}</b>`; placeLens(); }
  function placeLens() { const s = lifeSet(); if (!lens || !life || !s) { return; } lens.hidden = false; const n = s.c.length - 1; let a = n - 1, b = n; if (z && win && z.set !== 'day' && z.set !== 'hour') { const sh = s.c.length - z.s.c.length; a = win[0] + sh; b = win[1] + sh; } lens.style.left = `${(Math.max(0, a) / n) * 100}%`; lens.style.right = `${100 - (b / n) * 100}%`; }
  if (life && lens) {
    let grab: { mode: 'move' | 'l' | 'r'; x: number; a: number; b: number } | null = null;
    life.addEventListener('pointerdown', (e) => { const s = lifeSet(); if (!s) return; if (!o.data?.full) need('full'); const r = life.getBoundingClientRect(), n = s.c.length - 1, at = ((e.clientX - r.left) / r.width) * n; const sh = z && win && daily() ? s.c.length - z.s.c.length : 0; let a = win && daily() ? win[0] + sh : n - 250, b = win && daily() ? win[1] + sh : n; const px = n / r.width, reach = e.pointerType === 'mouse' ? 9 : 18, inside = at > a && at < b, dl = Math.abs(at - a) / px, dr = Math.abs(at - b) / px; let mode: 'move' | 'l' | 'r' = 'move'; if ((b - a) / px > reach * 3 || !inside) { if (dl < reach && dl < dr) mode = 'l'; else if (dr < reach) mode = 'r'; } if (mode === 'move' && !inside) { const len = b - a; a = clamp(at - len / 2, 0, n - len); b = a + len; setWindow(a, b, true); } grab = { mode, x: e.clientX, a, b }; life.setPointerCapture(e.pointerId); life.classList.add('grab'); });
    life.addEventListener('pointermove', (e) => { if (!grab) return; const s = lifeSet() as PriceSet, n = s.c.length - 1, d = ((e.clientX - grab.x) / life.clientWidth) * n; if (Math.abs(e.clientX - grab.x) < 2) return; if (grab.mode === 'l') setWindow(Math.min(clamp(grab.a + d, 0, n), grab.b - 8), grab.b); else if (grab.mode === 'r') setWindow(grab.a, Math.max(clamp(grab.b + d, 0, n), grab.a + 8)); else setWindow(grab.a + d, grab.b + d); });
    const drop = () => { grab = null; life.classList.remove('grab'); }; life.addEventListener('pointerup', drop); life.addEventListener('pointercancel', drop);
  }

  /* ── Choices ── */
  const NAMES: Record<string, string> = { volume: 'Volume', ma20: '20-day average', ma200: '200-day average' };
  function drawOpts() {
    const label = (k: string) => (k === 'levels' ? o.levelsLabel ?? 'Levels' : k === 'markers' ? o.markersLabel ?? 'Events' : k === 'compare' ? o.benchLabel ?? 'Benchmark' : NAMES[k]);
    const sizes: (Unit | 'auto')[] = ['auto', ...(o.hours ? ['h1', 'h4'] as Unit[] : []), ...UNITS];
    opts.innerHTML = layerIds().map((k) => `<label class="pc-opt"><input type="checkbox" data-pc-layer="${k}" ${on(k) ? 'checked' : ''}><i class="k-${k}"></i>${esc(label(k))}</label>`).join('') + (isCurve(o) ? '' : `<label class="pc-opt"><input type="checkbox" data-pc-log ${z?.log ? 'checked' : ''}>Percentage scale</label><label class="pc-opt pc-size">One candle<select data-pc-unit>${sizes.map((u) => `<option value="${u}" ${u === unit ? 'selected' : ''}>${u === 'auto' ? 'Automatic' : UNIT_WORD[u]}</option>`).join('')}</select></label>`);
  }
  if (!layerIds().length) ($('[data-pc-opts]') as HTMLElement).hidden = true;
  const click = (e: Event) => {
    const t = (e.target as Element).closest<HTMLElement>('button'); if (!t || !host.contains(t)) return; const d = t.dataset;
    if (d.pcRange) { const r = d.pcRange as RangeId; if (unit === 'h1' || unit === 'h4') unit = 'auto'; wanted = range = r; for (const k of setsFor(r)) failed.delete(k); const s = z?.set; if (!pickData(o, r)) { pend(r); return; } paint(s === 'short' || s === 'full'); report(); }
    else if (d.pcStep) step(d.pcStep as Step);
    else if ('pcRsi' in d) { const seen = t.getAttribute('aria-pressed') === 'true'; rsi = !seen; if (rsi && (z?.set === 'day' || range === '1D')) go('6M'); else { if (unit === 'h1' || unit === 'h4') unit = 'auto'; swap(); } if (rsi && z && isStep(z.unit) && z.unit !== 'day') need('full', true); say(rsi ? 'RSI shown' : 'RSI hidden'); }
    else if (d.pcKind) { kind = d.pcKind as typeof kind; keep(o.styleKey, { version: 1, kind }); if (kind === 'line' && (unit === 'h1' || unit === 'h4')) unit = 'auto'; swap(); if (kind === 'candles' && z?.set === 'day') say('One day has no open, high and low for each price, so it stays a line. Choose a longer period for candles.'); }
    else if ('pcOpts' in d) { const open = opts.hidden; opts.hidden = !open; t.setAttribute('aria-expanded', String(open)); if (open) drawOpts(); }
    else if ('pcFull' in d) full();
    else if (d.pcRetry) { failed.delete(d.pcRetry as SetId); msg.hidden = true; paint(); }
  };
  /** Go to a period, or to the longest one there is when the share is younger. */
  function go(r: RangeId) { const list = offered(o.ranges, o.data); wanted = range = list.includes(r) ? r : list[list.length - 1]; for (const k of setsFor(range)) failed.delete(k); if (pickData(o, range)) swap(); else pend(range); }
  /** Daily, weekly or monthly. The period stays when it suits the interval. When it holds too few points to read, or more candles
   *  than fit, it moves to the one that does: six months of days, a year of weeks, five years of months. */
  function step(u: Step) {
    unit = u; const days = daily() && win ? win[1] - win[0] + 1 : 0, bars = days / UNIT_DAYS[u], whole = range === 'MAX' && z?.set === 'full';
    const few = u !== 'day' && bars < 20 && !(whole && isYoung(o)), many = kind === 'candles' && !!z && bars * 2.6 > z.w - z.gut;
    if (!days || few || many) go(u === 'day' ? '6M' : u === 'week' ? '1Y' : '5Y'); else swap();
    if (rsi && u !== 'day') need('full', true); say(`${STEP_NAME[u]} ${kind === 'candles' ? 'candles' : 'closes'}${range ? `, ${RANGE_NAME[range].toLowerCase()}` : ''}`); if (!opts.hidden) drawOpts();
  }
  /** The old picture stays, dimmed, while a longer history loads. */
  function pend(r: RangeId) { const k = setsFor(r).at(-1) as SetId; plot.classList.add('busy'); marks(); if ($('.pc-sub')) $('.pc-sub').textContent = k === 'full' ? 'Loading the whole history…' : 'Loading prices…'; need(k); if (failed.has(k)) paint(); }
  function report() { if (z && win) say(`${range ? RANGE_NAME[range] : 'Window'}: ${o.format(z.s.c[win[0]])} to ${o.format(z.s.c[win[1]])}${isCurve(o) ? '' : `, ${signedPct((z.s.c[win[1]] / z.base - 1) * 100)}`}`); }
  function swap() { paint(); if (!reduced()) main.animate?.([{ opacity: 0.15 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' }); }
  const change = (e: Event) => { const t = e.target as HTMLInputElement & HTMLSelectElement; if (t.dataset.pcLayer) { prefs = { ...prefs, [t.dataset.pcLayer]: t.checked }; keep(o.layersKey, { version: 1, layers: prefs }); swap(); } else if ('pcLog' in t.dataset) { log = t.checked; swap(); } else if ('pcUnit' in t.dataset) { unit = t.value as Unit | 'auto'; if (unit !== 'auto') { kind = 'candles'; if (z?.set === 'day' && unit !== 'h1' && unit !== 'h4') range = '6M'; } swap(); if (z && unit !== 'auto' && z.unit !== unit) say(`Too many candles of ${UNIT_WORD[unit]} for this period; showing ${UNIT_WORD[z.unit]}.`); } };
  host.addEventListener('click', click); host.addEventListener('change', change);

  /* ── Full screen: the same chart moved to the top layer and back ── */
  let dialog: HTMLDialogElement | null = null;
  function full() {
    if (dialog) { dialog.close(); return; } const parts = [...host.childNodes].filter((n) => n !== dialog); const box = document.createElement('dialog'); dialog = box; box.className = 'pc-dialog'; box.setAttribute('aria-label', `${o.name} chart, full screen`);
    const height = host.offsetHeight; host.style.minHeight = `${height}px`; const inner = document.createElement('div'); inner.className = 'pc pc-inner'; const title = document.createElement('p'); title.className = 'pc-title'; title.textContent = o.name; inner.append(title, ...parts); box.append(inner); host.append(box);
    for (const k of ['keydown', 'pointerdown', 'pointermove', 'pointerup', 'touchstart', 'touchmove', 'touchend']) box.addEventListener(k, (e) => { if (k !== 'keydown' || (e as KeyboardEvent).key === 'Escape' || (e as KeyboardEvent).key === 'Tab') e.stopPropagation(); }, { passive: true });
    const b = host.querySelector('[data-pc-full]') as HTMLElement; b.innerHTML = icon('close'); b.setAttribute('aria-label', 'Close full screen');
    box.addEventListener('close', () => { title.remove(); host.append(...inner.childNodes); box.remove(); dialog = null; host.style.minHeight = ''; b.innerHTML = icon('full'); b.setAttribute('aria-label', 'Full screen'); fit(); b.focus(); }); box.showModal(); fit();
  }
  let box = ''; const fit = () => { const k = `${plot.clientWidth}x${plot.clientHeight}`; if (dead || k === box || !plot.clientWidth) return; box = k; const keepRange = range; if (z || keepRange) paint(); drawLife(); };
  const eyes = new ResizeObserver(() => fit()); eyes.observe(plot);

  box = `${plot.clientWidth}x${plot.clientHeight}`; paint(); drawLife();
  /* The whole history follows quietly once the first chart stands, so the Lifeline and Max answer at once. Not on a metered line. */
  const later = !isCurve(o) && !metered && o.load ? setTimeout(() => { if (!dead) { if (!o.data?.short && !o.data?.full && !flights.has('short')) need('short', true); setTimeout(() => { if (!dead) need('full', true); }, 900); } }, 700) : 0;
  return {
    update(next) { const moved = (next.data || next.live) && z && hover == null && !gauge && !fingers.size; o = resolve({ ...o, ...next, data: { ...o.data, ...next.data } }); if (o.data && (next.live || next.data)) for (const k of ['day', 'short', 'full'] as SetId[]) if (o.data[k]) o.data[k] = withLive(o.data[k] as PriceSet, k, o.live); if (next.levels || next.markers || moved || !z) refresh(); if (next.data?.short || next.data?.full) drawLife(); },
    range(r) { wanted = range = r; if (pickData(o, r)) paint(true); else pend(r); },
    destroy() { dead = true; cancelAnimationFrame(raf); clearTimeout(later); eyes.disconnect(); flights.forEach((c) => c.abort()); host.removeEventListener('click', click); host.removeEventListener('change', change); dialog?.remove(); host.innerHTML = ''; },
  };
}
/** The Worker's hourly bars as a set; an hour without its four consistent prices is left out. */
export function hourSet(j: { t?: Num[]; o?: Num[]; h?: Num[]; l?: Num[]; c?: Num[]; v?: Num[] }): PriceSet | null {
  const s = { t: [] as number[], o: [] as Num[], h: [] as Num[], l: [] as Num[], c: [] as number[] };
  for (let i = 0; i < (j.t?.length ?? 0); i++) { const t = j.t![i], o = j.o?.[i], h = j.h?.[i], l = j.l?.[i], c = j.c?.[i]; if (fin(t) && validCandle(o, h, l, c)) { s.t.push(t); s.o.push(o as number); s.h.push(h as number); s.l.push(l as number); s.c.push(c as number); } }
  return s.t.length > 1 ? s : null;
}
