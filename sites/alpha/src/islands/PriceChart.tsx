import { useEffect, useState } from 'react';

/** The company's price: daily closes from /api/chart with its 20 and 50-day averages, and the 200-day average from the screen as a level.
 *  Ranges 1M, 3M, 6M, 1Y. Drawn as SVG (no chart library: the family stack). A range the API cannot serve says so. */
type Chart = { t: number[]; c: (number | null)[] };
const RANGES: [string, string][] = [['1mo', '1M'], ['3mo', '3M'], ['6mo', '6M'], ['1y', '1Y']];
const g1 = (v: number) => String(Math.round(v * 10) / 10);
const sma = (c: number[], n: number) => c.map((_, i) => (i < n - 1 ? null : c.slice(i - n + 1, i + 1).reduce((a, b) => a + b, 0) / n));
export default function PriceChart({ sym, sma200 }: { sym: string; sma200: number | null }) {
  const [r, setR] = useState('6mo'); const [d, setD] = useState<Chart | null>(null); const [err, setErr] = useState(false);
  useEffect(() => { setD(null); setErr(false); fetch(`/api/chart?s=${encodeURIComponent(sym)}&r=${r}`).then((x) => (x.ok ? x.json() : Promise.reject())).then((j) => (Array.isArray(j?.c) ? setD(j) : setErr(true))).catch(() => setErr(true)); }, [sym, r]);
  const c = (d?.c ?? []).filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
  const W = 800, H = 300;
  const lo = c.length ? Math.min(...c, sma200 ?? Infinity) * 0.98 : 0, hi = c.length ? Math.max(...c, sma200 ?? -Infinity) * 1.02 : 1;
  const x = (i: number) => (i / Math.max(1, c.length - 1)) * W, y = (v: number) => H - ((v - lo) / (hi - lo)) * H;
  const line = (a: (number | null)[]) => a.map((v, i) => (v == null ? null : `${g1(x(i))},${g1(y(v))}`)).filter(Boolean).join(' ');
  const first = d?.t?.[0] ? new Date(d.t[0] * 1000).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : null;
  return (
    <figure className="panel chart">
      <div className="chart-h"><h2 className="t-heading">Price{first ? ` since ${first}` : ''}</h2><div className="chips" role="group" aria-label="Range">{RANGES.map(([k, l]) => <button key={k} type="button" className="chip" aria-pressed={r === k} onClick={() => setR(k)}>{l}</button>)}</div></div>
      {err ? <p className="asof chart-msg">Prices for this range could not be loaded just now. The figures below are from the close and are unaffected.</p>
        : !c.length ? <div className="chart-wait" aria-busy="true" />
        : <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="chart-svg" role="img" aria-label={`${sym} daily close over ${c.length} sessions with its 20 and 50-day averages`}>
            {sma200 != null && sma200 > lo && sma200 < hi && <line x1="0" x2={W} y1={g1(y(sma200))} y2={g1(y(sma200))} className="c-200" vectorEffect="non-scaling-stroke" />}
            {c.length >= 50 && <polyline points={line(sma(c, 50))} className="c-50" vectorEffect="non-scaling-stroke" />}
            {c.length >= 20 && <polyline points={line(sma(c, 20))} className="c-20" vectorEffect="non-scaling-stroke" />}
            <polyline points={line(c)} className="c-px" vectorEffect="non-scaling-stroke" />
          </svg>}
      <figcaption className="chart-k"><span><i className="k-px" />Daily close</span><span><i className="k-20" />20-day average</span><span><i className="k-50" />50-day average</span>{sma200 != null && <span><i className="k-200" />200-day average at the close</span>}</figcaption>
    </figure>
  );
}
