import { useEffect, useState } from 'react';
import { subscribe, type Quote } from './quotes.ts';
import { quoteStamp } from './live.ts';
import { useQuoteGlow } from './quote-effect.ts';

/** Markets (the approved board): India's index tiles with a 20-session line and the 52-week range; sector indices sorted by the day;
 *  the world, commodities and the rupee. All from /api/quotes, delayed. A quote without a price is left out; a missing series says so.
 *  If the quotes never arrive the board says so and offers a retry — it never sits on its skeleton. */
const sgn = (v: number, dp = 2) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(dp)}%`;
const cls = (v: number | null | undefined) => (v == null ? 'flat' : v > 0 ? 'up' : v < 0 ? 'down' : 'flat');
const fmt = (v: number) => v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const quoteTime = (q: Quote) => typeof q.at === 'number' && q.at > 0 && Number.isFinite(q.at) ? quoteStamp(q.at) : 'Time not reported';
const g1 = (v: number) => String(Math.round(v * 10) / 10);
function spark(s: number[], w: number, h: number) { if (s.length < 2) return ''; const lo = Math.min(...s), hi = Math.max(...s), r = hi - lo || 1; return s.map((v, i) => `${g1((i / (s.length - 1)) * w)},${g1(h - 3 - ((v - lo) / r) * (h - 6))}`).join(' '); }
const GROUPS: [string, string, string][] = [['World', 'Index', 'World'], ['Commodities', 'US$ futures', 'Commodities'], ['Currency and rates', 'Rate or %', 'Currency']];

function Live({ q, children }: { q: Quote; children: React.ReactNode }) {
  const pulse = useQuoteGlow(q);
  return <span className="glow" ref={pulse}>{children}</span>;
}
export default function MarketsBoard() {
  const [qs, setQs] = useState<Quote[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    setFailed(false);
    let got = false;
    const unsub = subscribe((q) => { got = true; setQs(q); });
    const t = window.setTimeout(() => { if (!got) setFailed(true); }, 15000);
    return () => { unsub(); window.clearTimeout(t); };
  }, [attempt]);
  if (!qs && failed) return (
    <div className="panel pad">
      <p role="status">The delayed quotes could not be loaded, so no prices are shown here. The dated breadth further down this page is from the last published close.</p>
      <p><button type="button" className="btn" onClick={() => setAttempt((n) => n + 1)}>Try again</button></p>
    </div>
  );
  if (!qs) return <div className="grid-4" aria-busy="true">{[0, 1, 2, 3].map((i) => <div key={i} className="panel qtile wait" />)}</div>;
  const priced = qs.filter((q) => typeof q.price === 'number');
  const india = priced.filter((q) => q.group === 'India');
  const sectors = priced.filter((q) => q.group === 'Sectors').sort((a, b) => (b.pct ?? -1e9) - (a.pct ?? -1e9));
  const rows = (g: string) => priced.filter((q) => q.group === g || (g === 'Currency' && q.group === 'Rates'));
  return (
    <>
      <div className="grid-4">
        {india.map((q) => { const s = q.series ?? []; const r = q.hi52 && q.lo52 && q.hi52 > q.lo52 ? (q.price! - q.lo52) / (q.hi52 - q.lo52) : null; return (
          <article key={q.id} className="panel qtile">
            <div className="qt-h"><h2 className="t-heading">{q.name}</h2><span className="asof">{q.id === 'vix' ? 'Volatility' : 'Index'}</span></div>
            <p className="qt-p"><Live q={q}><span className="t-figure qt-fig">{fmt(q.price!)}</span></Live>{q.pct != null && <span className={`num ${cls(q.pct)}`}>{q.pct > 0 ? '▲ ' : q.pct < 0 ? '▼ ' : ''}{sgn(q.pct)}</span>}</p><p className="asof">{quoteTime(q)}</p>
            {s.length > 1 ? <svg viewBox="0 0 200 56" preserveAspectRatio="none" className="qt-spark" role="img" aria-label={`${q.name} over ${s.length} sessions`}><polyline points={spark(s, 200, 56)} vectorEffect="non-scaling-stroke" /></svg> : <p className="asof">Series not published.</p>}
            {r != null && <div className="range"><div className="range-bar" aria-hidden="true"><b style={{ left: `${g1(Math.max(0, Math.min(1, r)) * 100)}%` }} /></div><div className="range-l"><span>52-week low {fmt(q.lo52!)}</span><span>high {fmt(q.hi52!)}</span></div></div>}
          </article>); })}
      </div>
      <section className="chapter" aria-labelledby="sec-h">
        <header className="ch-h"><div><h2 id="sec-h" className="t-section">Sector indices</h2><p className="asof">Sorted by today’s change. The 20-session column compares the last and first points in the displayed history. Sparkline colour shows that whole move, not the day’s change.</p></div></header>
        <div className="panel table-box" tabIndex={0}><table className="tbl">
          <thead><tr><th scope="col">Index</th><th scope="col" className="hide-s">Last 20 sessions</th><th scope="col" className="r">Today</th><th scope="col" className="r hide-s">20 sessions</th><th scope="col" className="r">Price</th></tr></thead>
          <tbody>{sectors.map((q) => { const s = q.series ?? []; const p20 = s.length > 1 ? (s[s.length - 1] / s[0] - 1) * 100 : null; return (
            <tr key={q.id}><th scope="row" className="tname">{q.name}</th>
              <td className="hide-s">{s.length > 1 ? <svg viewBox="0 0 200 32" preserveAspectRatio="none" className={`row-spark ${cls(p20)}`} aria-hidden="true"><polyline points={spark(s, 200, 32)} vectorEffect="non-scaling-stroke" /></svg> : <span className="asof">Series not published</span>}</td>
              <td className={`r ${cls(q.pct)}`}>{q.pct != null ? sgn(q.pct) : <span className="empty-cell">Not published</span>}</td><td className="r hide-s">{p20 != null ? sgn(p20) : <span className="empty-cell">Not published</span>}</td><td className="r"><Live q={q}>{fmt(q.price!)}</Live><small className="asof" style={{display:"block"}}>{quoteTime(q)}</small></td></tr>); })}</tbody>
        </table></div>
      </section>
      <section className="chapter" aria-labelledby="world-h">
        <header className="ch-h"><div><h2 id="world-h" className="t-section">The world, commodities and the rupee</h2><p className="asof">Prices are delayed and unofficial. Times are shown in IST; where the source sent no change, the row says Not published.</p></div></header>
        <div className="grid-3">{GROUPS.map(([name, unit, g]) => (
          <section key={g} className="panel" aria-label={name}>
            <header><h3 className="t-heading">{name}</h3><span className="asof">{unit}</span></header>
            <ul className="rows" role="list">{rows(g).map((q) => <li key={q.id} className="qrow"><span>{q.name}</span>{(q.series ?? []).length > 1 ? <svg viewBox="0 0 200 32" preserveAspectRatio="none" className={`row-spark ${cls(q.series![q.series!.length - 1] - q.series![0])}`} aria-hidden="true"><polyline points={spark(q.series!, 200, 32)} vectorEffect="non-scaling-stroke" /></svg> : <span />}<span className="qrow-v"><Live q={q}><b className="num">{fmt(q.price!)}</b></Live><span className={`num ${cls(q.pct)}`}>{q.pct != null ? sgn(q.pct) : <span className="empty-cell">Not published</span>}</span><small className="asof" style={{gridColumn:'1 / -1'}}>{quoteTime(q)}</small></span></li>)}</ul>
          </section>))}</div>
      </section>
    </>
  );
}
