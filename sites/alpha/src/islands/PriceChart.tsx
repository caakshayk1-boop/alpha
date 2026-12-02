import { useEffect, useMemo, useState } from 'react';
import { completedDailySeries, type DailyChart } from '../lib/daily-chart.ts';

/** The company's price: daily closes from /api/chart with the 20 and 50-day averages, the 200-day average from the screen as a level, and
 *  RSI(14) beneath. Two of ApexPro's tools live here now:
 *  - Divergence: where the last two swing lows (or highs) of price and RSI point opposite ways, both are marked and named in words.
 *  - Time Machine: a slider that winds the chart back to any session in the range and reads it as it stood then, with the change since.
 *  Drawn as SVG (no chart library: the family stack). A range the API cannot serve says so. Descriptions of the past, not forecasts. */
const RANGES: [string, string][] = [['3mo', '3M'], ['6mo', '6M'], ['1y', '1Y'], ['2y', '2Y']];
const g1 = (v: number) => String(Math.round(v * 10) / 10);
const fmt = (v: number | null | undefined, dp = 2) => (v == null || !Number.isFinite(v) ? '—' : v.toLocaleString('en-IN', { minimumFractionDigits: dp, maximumFractionDigits: dp }).replace('-', '−'));
const pctS = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)}%`;
const day = (t: number) => new Date(t * 1000).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
const sma = (c: number[], n: number) => c.map((_, i) => (i < n - 1 ? null : c.slice(i - n + 1, i + 1).reduce((a, b) => a + b, 0) / n));
/** Wilder's RSI over n sessions; null until n changes exist. */
export function rsi(c: number[], n = 14): (number | null)[] {
  const out: (number | null)[] = c.map(() => null);
  if (c.length <= n) return out;
  let up = 0, dn = 0;
  for (let i = 1; i <= n; i++) { const d = c[i] - c[i - 1]; if (d > 0) up += d; else dn -= d; }
  up /= n; dn /= n;
  out[n] = dn === 0 ? 100 : 100 - 100 / (1 + up / dn);
  for (let i = n + 1; i < c.length; i++) { const d = c[i] - c[i - 1]; up = (up * (n - 1) + Math.max(d, 0)) / n; dn = (dn * (n - 1) + Math.max(-d, 0)) / n; out[i] = dn === 0 ? 100 : 100 - 100 / (1 + up / dn); }
  return out;
}
/** Swing points: a close lower (or higher) than the k sessions either side. */
const swings = (c: number[], low: boolean, k = 5) => c.flatMap((v, i) => (i < k || i > c.length - 1 - k ? [] : c.slice(i - k, i + k + 1).every((w) => (low ? v <= w : v >= w)) ? [i] : []));
type Div = { kind: 'bull' | 'bear'; a: number; b: number };
/** The latest divergence among the last two swing lows (bullish: price lower, RSI higher) or highs (bearish: price higher, RSI lower). */
export function divergence(c: number[], r: (number | null)[]): Div | null {
  const found: Div[] = [];
  for (const low of [true, false]) {
    const s = swings(c, low).filter((i) => r[i] != null);
    if (s.length < 2) continue;
    const [a, b] = s.slice(-2);
    if (low && c[b] < c[a] && (r[b] as number) > (r[a] as number)) found.push({ kind: 'bull', a, b });
    if (!low && c[b] > c[a] && (r[b] as number) < (r[a] as number)) found.push({ kind: 'bear', a, b });
  }
  return found.sort((x, y) => y.b - x.b)[0] ?? null;
}

export default function PriceChart({ sym, sma200, snapshotDay }: { sym: string; sma200: number | null; snapshotDay: string | null }) {
  const [r, setR] = useState('1y'); const [d, setD] = useState<DailyChart | null>(null); const [err, setErr] = useState(false);
  const [at, setAt] = useState<number | null>(null);
  useEffect(() => {
    const request = new AbortController();
    setD(null); setErr(false); setAt(null);
    fetch(`/api/chart?s=${encodeURIComponent(sym)}&r=${r}`, { signal: request.signal })
      .then(res => { if (!res.ok) throw new Error('Chart request failed'); return res.json(); })
      .then((j: DailyChart) => {
        if (request.signal.aborted) return;
        if (!Array.isArray(j?.c) || !Array.isArray(j?.t) || j.c.length !== j.t.length) throw new Error('Incomplete chart response');
        setD(j);
      })
      .catch(() => { if (!request.signal.aborted) setErr(true); });
    return () => request.abort();
  }, [sym, r]);
  const { c, t } = useMemo(() => completedDailySeries(d, snapshotDay), [d, snapshotDay]);
  const R = useMemo(() => rsi(c), [c]);
  const m20 = useMemo(() => sma(c, 20), [c]), m50 = useMemo(() => sma(c, 50), [c]);
  const end = at == null ? c.length - 1 : Math.min(at, c.length - 1);
  const cv = c.slice(0, end + 1), rv = R.slice(0, end + 1);
  const dv = useMemo(() => divergence(c.slice(0, end + 1), R.slice(0, end + 1)), [c, R, end]);
  const W = 800, H = 260, HR = 90;
  const lo = c.length ? Math.min(...c, sma200 ?? Infinity) * 0.98 : 0, hi = c.length ? Math.max(...c, sma200 ?? -Infinity) * 1.02 : 1;
  const x = (i: number) => (i / Math.max(1, c.length - 1)) * W, y = (v: number) => H - ((v - lo) / (hi - lo)) * H, yr = (v: number) => HR - (v / 100) * HR;
  const line = (a: (number | null)[], f = y) => a.map((v, i) => (v == null ? null : `${g1(x(i))},${g1(f(v))}`)).filter(Boolean).join(' ');
  const past = at != null && end < c.length - 1;
  const since = past ? (c[c.length - 1] / c[end] - 1) * 100 : null;
  const rNow = rv[end];
  const divText = dv ? `${dv.kind === 'bull' ? 'Bullish' : 'Bearish'} divergence: between ${day(t[dv.a])} and ${day(t[dv.b])} the close made a ${dv.kind === 'bull' ? 'lower low' : 'higher high'} while RSI made a ${dv.kind === 'bull' ? 'higher low' : 'lower high'}.` : 'No divergence between the last two swing lows or highs of price and RSI.';
  return (
    <figure className="panel chart">
      <div className="chart-h"><h2 className="t-heading">{past ? `As it stood on ${day(t[end])}` : `Price${t[0] ? ` since ${day(t[0])}` : ''}`}</h2><div className="chips" role="group" aria-label="Range">{RANGES.map(([k, l]) => <button key={k} type="button" className="chip" aria-pressed={r === k} onClick={() => setR(k)}>{l}</button>)}</div></div>
      {err ? <p className="asof chart-msg">Prices for this range could not be loaded just now. The figures below are from the close and are unaffected.</p>
        : !d ? <div className="chart-wait" aria-busy="true" aria-label="Loading daily chart" />
        : !c.length ? <p className="asof chart-msg" role="status">No completed daily prices are available for this range yet. The delayed quote, when present, is shown separately above.</p>
        : <>
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="chart-svg" role="img" aria-label={`${sym} completed daily price over ${end + 1} sessions with its 20 and 50-day averages`}>
            {sma200 != null && sma200 > lo && sma200 < hi && !past && <line x1="0" x2={W} y1={g1(y(sma200))} y2={g1(y(sma200))} className="c-200" vectorEffect="non-scaling-stroke" />}
            {past && <polyline points={line(c.map((v, i) => (i >= end ? v : null)))} className="c-after" vectorEffect="non-scaling-stroke" />}
            {cv.length >= 50 && <polyline points={line(m50.slice(0, end + 1))} className="c-50" vectorEffect="non-scaling-stroke" />}
            {cv.length >= 20 && <polyline points={line(m20.slice(0, end + 1))} className="c-20" vectorEffect="non-scaling-stroke" />}
            <polyline points={line(cv)} className="c-px" vectorEffect="non-scaling-stroke" />
            {dv && <line x1={g1(x(dv.a))} y1={g1(y(c[dv.a]))} x2={g1(x(dv.b))} y2={g1(y(c[dv.b]))} className={`c-div ${dv.kind}`} vectorEffect="non-scaling-stroke" />}
            {past && <line x1={g1(x(end))} x2={g1(x(end))} y1="0" y2={H} className="c-at" vectorEffect="non-scaling-stroke" />}
          </svg>
          <svg viewBox={`0 0 ${W} ${HR}`} preserveAspectRatio="none" className="chart-rsi" role="img" aria-label={`RSI over 14 sessions${rNow != null ? `, ${fmt(rNow, 1)} on ${day(t[end])}` : ''}`}>
            <rect x="0" width={W} y={g1(yr(70))} height={g1(yr(30) - yr(70))} className="r-band" />
            <line x1="0" x2={W} y1={g1(yr(70))} y2={g1(yr(70))} className="r-l" vectorEffect="non-scaling-stroke" /><line x1="0" x2={W} y1={g1(yr(30))} y2={g1(yr(30))} className="r-l" vectorEffect="non-scaling-stroke" />
            <polyline points={line(rv, yr)} className="r-line" vectorEffect="non-scaling-stroke" />
            {dv && rv[dv.a] != null && rv[dv.b] != null && <line x1={g1(x(dv.a))} y1={g1(yr(rv[dv.a] as number))} x2={g1(x(dv.b))} y2={g1(yr(rv[dv.b] as number))} className={`c-div ${dv.kind}`} vectorEffect="non-scaling-stroke" />}
          </svg>
          <div className="tm">
            <label className="tm-l" htmlFor={`tm-${sym}`}>Time Machine</label>
            <input id={`tm-${sym}`} type="range" min={Math.min(60, c.length - 1)} max={c.length - 1} value={end} onChange={(e) => { const v = Number(e.target.value); setAt(v >= c.length - 1 ? null : v); }} aria-valuetext={day(t[end])} />
            {past && <button type="button" className="chip" onClick={() => setAt(null)}>Back to today</button>}
          </div>
          <p className="tm-read" aria-live="polite">On {day(t[end])} the daily bar showed ₹{fmt(c[end])}{m50[end] != null ? `, ${pctS((c[end] / (m50[end] as number) - 1) * 100)} against its 50-day average` : ''}{rNow != null ? `, RSI ${fmt(rNow, 1)}` : ''}.{since != null && ` Since then it has moved ${pctS(since)} to ₹${fmt(c[c.length - 1])}.`} {divText}</p>
        </>}
      <p className="asof chart-msg">Yahoo daily series, after the NSE closing window. Not an official NSE closing feed.</p>
      <figcaption className="chart-k"><span><i className="k-px" />Completed daily price</span><span><i className="k-20" />20-day average</span><span><i className="k-50" />50-day average</span>{sma200 != null && <span><i className="k-200" />200-day average at the close</span>}<span><i className="k-rsi" />RSI, 14 sessions; band 30 to 70</span></figcaption>
    </figure>
  );
}
