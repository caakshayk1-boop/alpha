import { useEffect, useState } from 'react';
import '../styles/board.css';

/* The Board's hero: the Nifty 50's own session, from the delayed-quote layer the family already runs.
 * The path is the index's five-minute prints (/api/tick?i=1 → pulse.NIFTY: closes, last, previous
 * close, last-print time) — delayed and unofficial, and labelled so; the word "live" is never used
 * for it. One fetch on mount, the PriceChart pattern: no polling of its own is added. If the print
 * path is not published, the readout falls back to the family tape's delayed level (/api/ticker)
 * and the chart space says so; if neither answers, the card shows its designed empty state.
 * High and low are of the delayed prints plotted — the layer publishes no official session high
 * or low for the index, and none is invented. */

interface Pulse { t: unknown[]; c: unknown[]; px: unknown; pt: unknown; prev: unknown }
interface Hero { points: { t: number; c: number }[]; px: number; prev: number; pt: number }

const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;
const num = (v: number, dp = 2) => v.toLocaleString('en-IN', { minimumFractionDigits: dp, maximumFractionDigits: dp });
const istTime = (s: number) => new Date(s * 1000).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Kolkata' }) + ' IST';
const istDay = (s: number) => new Date(s * 1000).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
const pct = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(2)}%`;

function fromPulse(p: Pulse | undefined): Hero | null {
  if (!p || !Array.isArray(p.t) || !Array.isArray(p.c) || !fin(p.px) || !fin(p.prev) || !fin(p.pt)) return null;
  const points = p.t.map((t, i) => ({ t, c: p.c[i] })).filter((x): x is { t: number; c: number } => fin(x.t) && fin(x.c))
    .sort((a, b) => a.t - b.t);
  if (points.length < 2) return null;
  return { points, px: p.px, prev: p.prev, pt: p.pt };
}

export default function BoardHero() {
  const [hero, setHero] = useState<Hero | null>(null);
  const [level, setLevel] = useState<{ px: number; prev: number; pt: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const request = new AbortController();
    const timer = window.setTimeout(() => request.abort(), 12000);
    setHero(null); setLevel(null); setFailed(false);
    (async () => {
      try {
        const r = await fetch('/api/tick?i=1', { signal: request.signal, headers: { accept: 'application/json' } });
        if (r.ok) {
          const j = await r.json();
          const h = fromPulse(j?.pulse?.NIFTY);
          if (h) { if (!request.signal.aborted) setHero(h); return; }
        }
        throw new Error('no pulse');
      } catch {
        try {
          const r = await fetch('/api/ticker', { signal: request.signal, headers: { accept: 'application/json' } });
          if (!r.ok) throw new Error('no tape');
          const q = (await r.json())?.quotes?.NIFTY;
          if (!fin(q?.price) || !fin(q?.prevClose) || !fin(q?.ts)) throw new Error('no level');
          if (!request.signal.aborted) setLevel({ px: q.price, prev: q.prevClose, pt: q.ts });
        } catch { if (!request.signal.aborted) setFailed(true); }
      } finally { window.clearTimeout(timer); }
    })();
    return () => { window.clearTimeout(timer); request.abort(); };
  }, [retry]);

  if (failed) return (
    <div className="bh-state" role="status">
      <p>The Nifty’s delayed prints could not be read just now, so the chart is withheld rather than drawn from anything else.</p>
      <button className="btn" type="button" onClick={() => setRetry((r) => r + 1)}>Try again</button>
    </div>
  );
  if (!hero && !level) return <p className="bh-state" role="status">Loading the Nifty’s delayed prints…</p>;

  const px = hero ? hero.px : level!.px, prev = hero ? hero.prev : level!.prev, pt = hero ? hero.pt : level!.pt;
  const change = (px / prev - 1) * 100;
  const dirCls = change > 0 ? 'up' : change < 0 ? 'down' : 'flat';
  const high = hero ? Math.max(...hero.points.map((p) => p.c)) : null;
  const low = hero ? Math.min(...hero.points.map((p) => p.c)) : null;

  const W = 720, H = 252;
  let plot: React.ReactNode = null;
  if (hero) {
    const vals = [...hero.points.map((p) => p.c), prev];
    const min = Math.min(...vals), max = Math.max(...vals);
    const pad = Math.max((max - min) * 0.12, max * 0.0004, 1), lo = min - pad, hi = max + pad;
    const t0 = hero.points[0].t, t1 = Math.max(hero.points.at(-1)!.t, t0 + 1);
    const x = (t: number) => 5 + ((t - t0) / (t1 - t0)) * (W - 10);
    const y = (v: number) => H - ((v - lo) / (hi - lo)) * H;
    const line = hero.points.map((p) => `${x(p.t).toFixed(1)},${y(p.c).toFixed(1)}`).join(' ');
    plot = (
      <svg className="bh-chart" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img"
        aria-label={`Nifty 50 delayed prints for the session of ${istDay(pt)}: last ${num(px)}, ${pct(change)} against the previous close`}>
        {[0, 0.25, 0.5, 0.75, 1].map((i) => <line className="bh-grid" key={i} x1="0" x2={W} y1={H * i} y2={H * i} vectorEffect="non-scaling-stroke" />)}
        <polygon className={`bh-area ${dirCls}`} points={`${x(hero.points[0].t)},${H} ${line} ${x(hero.points.at(-1)!.t)},${H}`} />
        <line className="bh-prev" x1="0" x2={W} y1={y(prev)} y2={y(prev)} vectorEffect="non-scaling-stroke" />
        <polyline className={`bh-line ${dirCls}`} points={line} vectorEffect="non-scaling-stroke" fill="none" />
        <circle className={`bh-dot ${dirCls}`} cx={x(hero.points.at(-1)!.t)} cy={y(hero.points.at(-1)!.c)} r="4" />
      </svg>
    );
  }

  return (
    <>
      <p className="bh-status"><span className="pill" data-fresh="fresh" role="status"><i aria-hidden="true"></i>Delayed quotes · Nifty prints to {istTime(pt)} · session of {istDay(pt)}</span></p>
      <dl className="bh-readout">
        <div><dt>Last</dt><dd>{num(px)}</dd></div>
        <div><dt>Prev close</dt><dd>{num(prev)}</dd></div>
        <div><dt>Session high</dt><dd>{high !== null ? num(high) : 'Not published'}</dd></div>
        <div><dt>Session low</dt><dd>{low !== null ? num(low) : 'Not published'}</dd></div>
        <div><dt>Change</dt><dd className={dirCls}>{pct(change)}</dd></div>
      </dl>
      {plot ?? <p className="bh-state" role="status">The session’s print path is not published by the delayed-quote layer just now; the delayed level above is the tape’s own.</p>}
      {hero && <p className="bh-note">Five-minute closes from the delayed-quote layer; the dashed line is the previous close. Session high and low are of the prints plotted here, not the exchange’s official session high and low.</p>}
    </>
  );
}
