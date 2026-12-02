import { useEffect, useState } from 'react';
import { subscribe, type Quote } from './quotes.ts';
import { quoteStamp } from './live.ts';

/** "Nifty 50, read plainly" (after Investtech's chart reading): the recent closes with a least-squares trend, the live price as the last
 *  point, the 52-week range and one sentence. A description, never a forecast. Nothing is drawn without at least six points. */
export function trend(s: number[]) { const n = s.length; let sx = 0, sy = 0, sxx = 0, sxy = 0; s.forEach((v, i) => { sx += i; sy += v; sxx += i * i; sxy += i * v; }); const d = n * sxx - sx * sx; const b = d ? (n * sxy - sx * sy) / d : 0; return { a: (sy - b * sx) / n, b }; }
const g1 = (v: number) => String(Math.round(v * 10) / 10);
const n0 = (v: number, dp = 0) => v.toLocaleString('en-IN', { minimumFractionDigits: dp, maximumFractionDigits: dp });
const p = (v: number, dp = 1) => `${Math.abs(v).toFixed(dp)}%`;
export default function NiftyReading() {
  const [q, setQ] = useState<Quote | null | undefined>(undefined);
  useEffect(() => subscribe((qs) => setQ(qs?.find((x) => x.id === 'nifty') ?? null)), []);
  const s = (q?.series ?? []).filter((v) => Number.isFinite(v));
  if (!q || typeof q.price !== 'number' || s.length < 6) return <div className="read" aria-busy={q === undefined}><div className="panel read-fig read-wait" /><div className="read-copy"><p className="asof">{q === undefined ? 'Waiting for Nifty history.' : 'Nifty history is not available from the quote source.'}</p></div></div>;
  const closes = s.slice(0, -1); const first = closes[0], last = closes[closes.length - 1]; const span = (last / first - 1) * 100; const sessions = closes.length - 1;
  const { a, b } = trend(closes); const lo = Math.min(...s) * 0.995, hi = Math.max(...s) * 1.005; const W = 640, H = 240;
  const x = (i: number) => (i / (s.length - 1)) * W; const y = (v: number) => H - ((v - lo) / (hi - lo)) * H;
  const r = q.hi52 && q.lo52 && q.hi52 > q.lo52 ? { lo: q.lo52, hi: q.hi52, at: (q.price - q.lo52) / (q.hi52 - q.lo52), off: ((q.hi52 - q.price) / q.hi52) * 100 } : null;
  const day = typeof q.pct === 'number' ? q.pct : null;
  return (
    <div className="read">
      <figure className="panel read-fig">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`Nifty 50 over ${closes.length} sessions, from ${n0(first)} to ${n0(last)}; latest ${n0(q.price)}`}>
          <line x1="0" x2={g1(x(closes.length - 1))} y1={g1(y(a))} y2={g1(y(a + b * (closes.length - 1)))} className="k-trend-l" vectorEffect="non-scaling-stroke" />
          <polyline points={s.map((v, i) => `${g1(x(i))},${g1(y(v))}`).join(' ')} className="k-close-l" vectorEffect="non-scaling-stroke" />
        </svg>
        <figcaption><span><i className="k-close" />Daily close, last point the latest price</span><span><i className="k-trend" />Trend: least squares over the {closes.length} closes</span></figcaption>
      </figure>
      <div className="read-copy">
        <p className="read-lead">{span >= 0 ? 'Up' : 'Down'} {p(span)} across {sessions} sessions{day != null ? `, then ${p(day, 2)} ${day >= 0 ? 'higher' : 'lower'} in the latest session` : ''}.</p>
        <p>Nifty 50 last closed at {n0(last, 2)}, {p(span)} {span >= 0 ? 'above' : 'below'} where it stood {sessions} sessions earlier. Its last reported price is {n0(q.price, 2)}{r ? `, ${p(r.off)} below its 52-week high` : ''}.</p>
        {r && <div className="range"><div><span>52-week low {n0(r.lo)}</span><span>High {n0(r.hi)}</span></div><div className="range-bar" aria-hidden="true"><b style={{ left: `${g1(Math.max(0, Math.min(1, r.at)) * 100)}%` }} /></div></div>}
        <p className="asof">{typeof q.at === 'number' && Number.isFinite(q.at) && q.at > 0 ? quoteStamp(q.at) : 'Quote time not reported'} · Delayed and unofficial.</p>
        <p className="asof">Reading rule: the latest close against the first close in the window, and the latest price against its 52-week range. A description of what happened, not a forecast.</p>
      </div>
    </div>
  );
}
