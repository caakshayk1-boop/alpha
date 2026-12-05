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
