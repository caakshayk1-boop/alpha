'use client';

import { useLiveQuotes } from '@/lib/data';
import { num, pct } from '@/lib/format';

/** "Nifty 50, read plainly" (Alpha 8, the family blueprint; after Investtech's plain-English chart reading). The index's recent daily
 *  closes from /api/quotes with a least-squares trend drawn over them, the live price as the last point, the 52-week range, and one
 *  sentence that says what happened. A description, never a forecast. Without a series of at least five closes nothing is drawn. */
/** a coordinate or width for SVG and CSS, one decimal place (geometry, not a figure a reader sees) */
const g1 = (v: number) => String(Math.round(v * 10) / 10);

export function readTrend(series: number[]): { a: number; b: number } {
  const n = series.length; let sx = 0, sy = 0, sxx = 0, sxy = 0;
  series.forEach((v, i) => { sx += i; sy += v; sxx += i * i; sxy += i * v; });
  const den = n * sxx - sx * sx;
  const b = den ? (n * sxy - sx * sy) / den : 0;
  return { a: (sy - b * sx) / n, b };
}

export function NiftyReading() {
  const q = useLiveQuotes();
  const nf = q.data?.quotes.find((x) => x.id === 'nifty');
  const s = (nf?.series ?? []).filter((v) => Number.isFinite(v));
  if (!nf || typeof nf.price !== 'number' || s.length < 6) return null;
  const closes = s.slice(0, -1);   // the feed's last point is the live price
  const first = closes[0], last = closes[closes.length - 1];
  const span = ((last / first) - 1) * 100;
  const sessions = closes.length - 1;
  const { a, b } = readTrend(closes);
  const lo = Math.min(...s) * 0.995, hi = Math.max(...s) * 1.005;
  const W = 640, H = 240;
  const x = (i: number) => (i / (s.length - 1)) * W;
  const y = (v: number) => H - ((v - lo) / (hi - lo)) * H;
  const pts = s.map((v, i) => `${g1(x(i))},${g1(y(v))}`).join(' ');
  const range = nf.hi52 && nf.lo52 && nf.hi52 > nf.lo52 ? { lo: nf.lo52, hi: nf.hi52, at: (nf.price - nf.lo52) / (nf.hi52 - nf.lo52), off: ((nf.hi52 - nf.price) / nf.hi52) * 100 } : null;
  const day = typeof nf.pct === 'number' ? nf.pct : null;
  const lead = `${span >= 0 ? 'Up' : 'Down'} ${pct(Math.abs(span), 1, false)} across ${sessions} sessions${day != null ? `, then ${pct(Math.abs(day), 2, false)} ${day >= 0 ? 'higher' : 'lower'} in the latest session` : ''}.`;
  return (
    <section className="wrap a8-chapter" aria-labelledby="a8-read-h">
      <header className="a8-ch-h"><div><h2 id="a8-read-h">Nifty 50, read plainly</h2><p>The last {closes.length} daily closes, with the live price as the last point.</p></div></header>
      <div className="a8-read">
        <figure className="a8-panel a8-read-fig">
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`Nifty 50 over ${closes.length} sessions, from ${num(first)} to ${num(last)}, live ${num(nf.price)}`}>
            <line x1="0" x2={g1(x(closes.length - 1))} y1={g1(y(a))} y2={g1(y(a + b * (closes.length - 1)))} className="a8-trend" vectorEffect="non-scaling-stroke" />
            <polyline points={pts} className="a8-close" vectorEffect="non-scaling-stroke" />
          </svg>
          <figcaption><span><i className="k-close" />Daily close, last point live</span><span><i className="k-trend" />Trend: least squares over the {closes.length} closes</span></figcaption>
        </figure>
        <div className="a8-read-copy">
          <p className="a8-read-lead">{lead}</p>
          <p>Nifty 50 last closed at {num(last, 2)}, {pct(Math.abs(span), 1, false)} {span >= 0 ? 'above' : 'below'} where it stood {sessions} sessions earlier. Its latest price is {num(nf.price, 2)}{range ? `, ${pct(range.off, 1, false)} below its 52-week high` : ''}.</p>
          {range && (
            <div className="a8-range">
              <div><span>52-week low {num(range.lo)}</span><span>High {num(range.hi)}</span></div>
              <div className="a8-range-bar" aria-hidden="true"><b style={{ left: `${g1(Math.max(0, Math.min(1, range.at)) * 100)}%` }} /></div>
            </div>
          )}
          <p className="a8-asof">Reading rule: the latest close against the first close in the window, and the live price against its 52-week range. A description of what happened, not a forecast.</p>
        </div>
      </div>
    </section>
  );
}
