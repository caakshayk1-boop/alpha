/** The family's one chart mathematics: moving averages, Wilder RSI and the geometry helpers every
 *  chart surface shares (Alpha's company chart and Board session chart, Tripwire's day chart,
 *  Rulebook's equity curve). Pure: no DOM, no clock, no React — a value computed here is the same
 *  value on every site, because there is only this implementation.
 *
 *  Derivations (stated once, for every surface that uses them):
 *  - smaAt(values, span): the simple moving average of the last `span` values, defined from the
 *    span-th value onward; before that the entry is null — an average is never drawn from fewer
 *    values than its span.
 *  - rsiAt(values, span = 14): Wilder's RSI over consecutive changes of the values as published.
 *    The first average gain/loss is the simple mean of the first `span` changes; later values use
 *    Wilder's smoothing ((prev × (span − 1)) + today's change) / span. The first RSI is defined at
 *    index `span`, so a series needs at least span + 1 values. A perfectly flat series reads 50
 *    (neutral); a series that only rose reads 100, only fell reads 0.
 *  Both operate on the closes of the series the chart displays — for a daily chart the completed
 *  daily closes, for a session chart the session's own prints — never on a second, unpublished
 *  series. */

export type SeriesValue = number | null;

const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Simple moving average, null until `span` values exist. Ported verbatim from Alpha's averageAt
 *  (chart-periods.ts) so the values Alpha already publishes under this name do not move. */
export function smaAt(values: readonly number[], span: number): SeriesValue[] {
  if (!Number.isInteger(span) || span < 1) return values.map(() => null);
  let sum = 0;
  return values.map((v, i) => {
    sum += v;
    if (i >= span) sum -= values[i - span];
    return i >= span - 1 ? sum / span : null;
  });
}

/** Wilder RSI over the values' consecutive changes; null until index `span`. Ported verbatim from
 *  Alpha's rsiAt (chart-periods.ts), including its seeding, so Alpha's published RSI values are
 *  unchanged by the move. */
export function rsiAt(values: readonly number[], span = 14): SeriesValue[] {
  const out: SeriesValue[] = values.map(() => null);
  if (!Number.isInteger(span) || span < 1 || values.length <= span) return out;
  let up = 0, down = 0;
  const scale = () => (up === 0 && down === 0 ? 50 : down === 0 ? 100 : 100 - 100 / (1 + up / down));
  for (let i = 1; i < values.length; i++) {
    const d = values[i] - values[i - 1];
    if (i <= span) {
      up += Math.max(0, d) / span; down += Math.max(0, -d) / span;
      if (i === span) out[i] = scale();
    } else {
      up = (up * (span - 1) + Math.max(0, d)) / span; down = (down * (span - 1) + Math.max(0, -d)) / span;
      out[i] = scale();
    }
  }
  return out;
}

/** The vertical domain covering every finite value in the given series (main, compare, overlays and
 *  reference levels alike), padded so the line never touches the frame: the pad is 8% of the range,
 *  floored so a nearly flat series still gets air. A domain is presentation, never a figure. */
export function valueDomain(series: readonly (readonly SeriesValue[])[], extra: readonly (number | null | undefined)[] = []): { lo: number; hi: number } {
  let min = Infinity, max = -Infinity;
  const eat = (v: number | null | undefined) => { if (fin(v)) { if (v < min) min = v; if (v > max) max = v; } };
  for (const s of series) for (const v of s) eat(v);
  for (const v of extra) eat(v);
  if (!Number.isFinite(min) || !Number.isFinite(max)) return { lo: 0, hi: 1 };
  if (max === min) { const pad = Math.max(Math.abs(max) * 0.002, 0.01); return { lo: min - pad, hi: max + pad }; }
  const pad = Math.max((max - min) * 0.08, max * 0.002, 0.01);
  return { lo: min - pad, hi: max + pad };
}

/** Polyline point-strings for a series, one string per unbroken run: nulls break the line into
 *  segments and are never interpolated across (the family's missing-stays-missing rule, drawn). */
export function lineSegments(values: readonly SeriesValue[], x: (i: number) => number, y: (v: number) => number): string[] {
  const out: string[] = []; let cur: string[] = [];
  values.forEach((v, i) => {
    if (!fin(v)) { if (cur.length) out.push(cur.join(' ')); cur = []; }
    else cur.push(`${round1(x(i))},${round1(y(v))}`);
  });
  if (cur.length) out.push(cur.join(' '));
  return out;
}

/** Area polygons under a line, one per unbroken run, closed along the baseline y = baseY. */
export function areaSegments(values: readonly SeriesValue[], x: (i: number) => number, y: (v: number) => number, baseY: number): string[] {
  const out: string[] = []; let cur: { i: number; v: number }[] = [];
  const flush = () => {
    if (cur.length) out.push(`${round1(x(cur[0].i))},${round1(baseY)} ${cur.map((p) => `${round1(x(p.i))},${round1(y(p.v))}`).join(' ')} ${round1(x(cur[cur.length - 1].i))},${round1(baseY)}`);
    cur = [];
  };
  values.forEach((v, i) => { if (!fin(v)) flush(); else cur.push({ i, v }); });
  flush();
  return out;
}

const round1 = (v: number) => String(Math.round(v * 10) / 10);

/* ── Bars: the candle mathematics (5 Dec 2026, second pass — AK: candles are required). A bar is
 *  one period's open/high/low/close AS PUBLISHED by a bar feed (Yahoo's daily or 60-minute bars,
 *  served by the family's Workers). Candles are never built from closes alone: a bar whose four
 *  prices are not all present and consistent is dropped or carried as null by the callers, exactly
 *  as the feeds themselves drop it. The two derivations below only ever combine real bars:
 *  - rollupBars(bars, 'weekly' | 'monthly'): a period's candle is its first bar's open, its highest
 *    high, its lowest low and its last bar's close, stamped with its last bar's time (the same
 *    convention Alpha's chartBars has always used). The first rolled period is dropped: a history
 *    can begin mid-week or mid-month, and a partial first candle would misstate the period.
 *  - aggregateHours(bars, per): intraday buckets of `per` consecutive bars inside one IST session
 *    day (never across days): first open, highest high, lowest low, last close, stamped with the
 *    bucket's first bar time. A day's final bucket may hold fewer bars — the session's own length
 *    decides that (375 minutes is not divisible by 4 hours), and the bucket is the day's real tail,
 *    never padded. */
export interface OhlcBar { t: number; o: number; h: number; l: number; c: number }

/** The family's candle-validity rule (Alpha's chartBars rule, shared): all four prices positive and
 *  the high/low bracketing both the open and the close. Anything else is not a candle. */
export const validCandle = (o: unknown, h: unknown, l: unknown, c: unknown): boolean =>
  [o, h, l, c].every((v) => typeof v === 'number' && Number.isFinite(v) && (v as number) > 0)
  && (l as number) <= Math.min(o as number, c as number) && (h as number) >= Math.max(o as number, c as number);

/** The IST calendar day (YYYY-MM-DD) of an epoch-seconds stamp — the calendar the data lives on. */
export const istDayKey = (t: number): string => new Date((t + 19800) * 1000).toISOString().slice(0, 10);

/** The grouping key of an IST day under a period: the day itself, its week's Monday, or its month. */
export function barPeriodKey(day: string, period: 'daily' | 'weekly' | 'monthly'): string {
  if (period === 'daily') return day;
  if (period === 'monthly') return day.slice(0, 7);
  const d = new Date(day + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

export function rollupBars(bars: readonly OhlcBar[], period: 'daily' | 'weekly' | 'monthly'): OhlcBar[] {
  if (period === 'daily') return [...bars];
  const out: OhlcBar[] = [];
  let key = '';
  for (const b of bars) {
    const k = barPeriodKey(istDayKey(b.t), period);
    if (k !== key) { key = k; out.push({ ...b }); }
    else { const a = out[out.length - 1]; a.h = Math.max(a.h, b.h); a.l = Math.min(a.l, b.l); a.c = b.c; a.t = b.t; }
  }
  return out.slice(1);
}

/* ── Layer preferences: which of a chart's optional elements are drawn (DESIGN.md §8.7 — clean
 *  by default, everything optional). The resting chart is the price, the axes and the last
 *  value; every additional element (each average, the RSI panel, a comparison line, the
 *  reference levels, the event markers, a previous-close line) is a layer the reader switches
 *  on from the chart's one Options control. The choice is kept per site under one key as
 *  {version: 1, layers: {id: boolean}}; the two functions below are the whole of the reading of
 *  that record, so every chart on every site reads a kept choice the same way. */
export function parseLayerPrefs(raw: string | null, ids: readonly string[]): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  if (!raw) return out;
  try {
    const j = JSON.parse(raw) as { version?: unknown; layers?: unknown };
    if (j?.version !== 1 || !j.layers || typeof j.layers !== 'object' || Array.isArray(j.layers)) return out;
    const layers = j.layers as Record<string, unknown>;
    for (const id of ids) if (typeof layers[id] === 'boolean') out[id] = layers[id] as boolean;
  } catch { /* a corrupt record reads as no choices kept */ }
  return out;
}

/** Is a layer drawn? A kept choice wins. Until one exists, the surface's own defaults decide:
 *  indicators default off everywhere; only the elements that are a surface's published subject
 *  (a book chart's levels and fills, a curve's benchmark) default on, and the caller names
 *  those in its defaultLayers. Turning every layer off returns the chart to the clean default. */
export function layerOn(prefs: Record<string, boolean> | null, defaults: readonly string[], id: string): boolean {
  if (prefs && typeof prefs[id] === 'boolean') return prefs[id];
  return defaults.includes(id);
}

export function aggregateHours(bars: readonly OhlcBar[], per: number): OhlcBar[] {
  if (!Number.isInteger(per) || per < 1) return [...bars];
  const out: OhlcBar[] = [];
  let day = '', n = 0;
  for (const b of bars) {
    const d = istDayKey(b.t);
    if (d !== day || n >= per) { day = d; n = 0; out.push({ ...b }); }
    else { const a = out[out.length - 1]; a.h = Math.max(a.h, b.h); a.l = Math.min(a.l, b.l); a.c = b.c; }
    n++;
  }
  return out;
}
