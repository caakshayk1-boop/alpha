import { useEffect, useState } from 'react';
import '../styles/board.css';
import '@askakshay/ui/components/widget-state.css';
import '@askakshay/ui/components/freshness-badge.css';
import SeriesChart from '@askakshay/ui/components/SeriesChart.tsx';
import { rsiAt, smaAt } from '@askakshay/ui/chart-series';
import { badgeOf } from '@askakshay/ui/freshness-badge';

/* The Board's hero: the Nifty 50's own session, from the delayed-quote layer the family already runs.
 * The path is the index's five-minute prints (/api/tick?i=1 → pulse.NIFTY: closes, last, previous
 * close, last-print time) — delayed and unofficial, and labelled so; the word "live" is never used
 * for it. One fetch on mount, the PriceChart pattern: no polling of its own is added.
 *
 * The card is a StateBoundary surface (DESIGN.md §8.2): one state at a time, named by data-state,
 * and the last-known-good is never blanked by a state change.
 *   loading      — the skeleton stands in the card's own reserved geometry (data-ws="skeleton").
 *   success-data — the print path published: readout, the session chart, its note.
 *   partial      — the layer publishes the delayed level but not the print path: the readout
 *                  stands (Last / Prev close / Change — the high and low belong to the path and
 *                  are not restated), and a designed panel says what this state is, what IS
 *                  available (the level, drawn as a prev-close → last range bar between the two
 *                  published figures), and what the chart needs to appear. No bare absence line.
 *   error        — neither source answered: the chart is withheld, the panel says so, retry is
 *                  offered (data-ws="retry").
 * The FreshnessBadge rides the status line in both success states: the session position of the
 * figure itself, judged at view time from its own last-print time (badgeOf; never "live" — this
 * layer is delayed by construction). High and low are of the delayed prints plotted — the layer
 * publishes no official session high or low for the index, and none is invented. */

interface Pulse { t: unknown[]; c: unknown[]; px: unknown; pt: unknown; prev: unknown }
interface Hero { points: { t: number; c: number }[]; px: number; prev: number; pt: number }

const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;
const num = (v: number, dp = 2) => v.toLocaleString('en-IN', { minimumFractionDigits: dp, maximumFractionDigits: dp });
const istTime = (s: number) => new Date(s * 1000).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Kolkata' }) + ' IST';
const istDay = (s: number) => new Date(s * 1000).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
const pct = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(2)}%`;
const moveWord = (v: number) => (v > 0 ? 'up' : v < 0 ? 'down' : 'flat');

function fromPulse(p: Pulse | undefined): Hero | null {
  if (!p || !Array.isArray(p.t) || !Array.isArray(p.c) || !fin(p.px) || !fin(p.prev) || !fin(p.pt)) return null;
  const points = p.t.map((t, i) => ({ t, c: p.c[i] })).filter((x): x is { t: number; c: number } => fin(x.t) && fin(x.c))
    .sort((a, b) => a.t - b.t);
  if (points.length < 2) return null;
  return { points, px: p.px, prev: p.prev, pt: p.pt };
}

/** The partial state's range bar: the session drawn between the only two figures the layer has
 *  published — the previous close and the last delayed level — on a domain padded by half the
 *  move at each end, so both markers sit inside the track and the distance between them is the
 *  move itself. A flat level draws one marker at the centre. Nothing else is plotted: no high,
 *  no low, no path is implied. */
function RangeBar({ prev, px }: { prev: number; px: number }) {
  const d = px - prev;
  const pad = Math.abs(d) * 0.5;
  const lo = Math.min(prev, px) - pad, hi = Math.max(prev, px) + pad;
  const at = (v: number) => (hi > lo ? ((v - lo) / (hi - lo)) * 100 : 50);
  const prevX = at(prev), pxX = at(px);
  const from = Math.min(prevX, pxX), span = Math.abs(pxX - prevX);
  return (
    <div className="bh-range" role="img" aria-label={`Session range so far: previous close ${num(prev)}, last ${num(px)}`}>
      <div className="bh-range-track" aria-hidden="true">
        {span > 0 && <span className={`bh-range-fill ${d > 0 ? 'up' : 'down'}`} style={{ left: `${from}%`, width: `${span}%` }}></span>}
        <span className="bh-range-mark prev" style={{ left: `${prevX}%` }}></span>
        <span className={`bh-range-mark last ${d > 0 ? 'up' : d < 0 ? 'down' : 'flat'}`} style={{ left: `${pxX}%` }}></span>
      </div>
      <p className="bh-range-labels" aria-hidden="true">
        {d === 0
          ? <span className="bh-range-lab" style={{ left: '50%' }}>Prev close and last — {num(px)}</span>
          : <><span className="bh-range-lab prev" style={{ left: `${prevX}%` }}>Prev close {num(prev)}</span><span className="bh-range-lab last" style={{ left: `${pxX}%` }}>Last {num(px)}</span></>}
      </p>
    </div>
  );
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

  const state = failed ? 'error' : hero ? 'success-data' : level ? 'partial' : 'loading';
  const px = hero ? hero.px : level?.px, prev = hero ? hero.prev : level?.prev, pt = hero ? hero.pt : level?.pt;
  const change = px !== undefined && prev !== undefined ? (px / prev - 1) * 100 : null;
  const dirCls = change !== null ? moveWord(change) : '';
  const high = hero ? Math.max(...hero.points.map((p) => p.c)) : null;
  const low = hero ? Math.min(...hero.points.map((p) => p.c)) : null;
  const closes = hero ? hero.points.map((p) => p.c) : [];
  const badge = pt !== undefined ? badgeOf({ at: pt * 1000 }) : null;

  return (
    <div className="bh" data-state={state}>
      <div className="bh-skel" data-ws="skeleton" aria-hidden="true">
        <span className="bh-skel-pill"></span>
        <div className="bh-skel-readout">{[0, 1, 2, 3, 4].map((i) => <span className="bh-skel-tile" key={i}><i></i><b></b></span>)}</div>
        <span className="bh-skel-chart"></span>
      </div>
      <p className="bh-load-note" role="status" hidden={state !== 'loading'}>Loading the Nifty’s delayed prints…</p>

      {state === 'error' && (
        <div className="bh-panel" role="status">
          <p className="bh-panel-h">Prints unavailable</p>
          <p>The Nifty’s delayed prints could not be read just now, so the chart is withheld rather than drawn from anything else. The twenty scores below are the edition’s own and stand as published.</p>
          <button className="btn" type="button" data-ws="retry" onClick={() => setRetry((r) => r + 1)}>Try again</button>
        </div>
      )}

      {(state === 'success-data' || state === 'partial') && px !== undefined && prev !== undefined && pt !== undefined && change !== null && (
        <>
          <p className="bh-status">
            <span className="pill" data-fresh="fresh" role="status"><i aria-hidden="true"></i>Delayed quotes · Nifty prints to {istTime(pt)} · session of {istDay(pt)}</span>
            {badge && <span className="freshness-badge" data-freshness-badge data-badge={badge.kind}><i aria-hidden="true"></i><span data-badge-text>{badge.text}</span></span>}
          </p>
          <dl className="bh-readout">
            <div><dt>Last</dt><dd>{num(px)}</dd></div>
            <div><dt>Prev close</dt><dd>{num(prev)}</dd></div>
            {state === 'success-data' && <div><dt>Session high</dt><dd>{high !== null ? num(high) : '—'}</dd></div>}
            {state === 'success-data' && <div><dt>Session low</dt><dd>{low !== null ? num(low) : '—'}</dd></div>}
            <div><dt>Change</dt><dd className={dirCls}>{pct(change)} · {moveWord(change)}</dd></div>
          </dl>
          {state === 'success-data' && hero ? (
            <>
              <SeriesChart
                labels={hero.points.map((p) => istTime(p.t))}
                values={closes}
                seriesLabel="Print"
                overlays={[{ id: 'ma20', label: '20-print average', values: smaAt(closes, 20) }]}
                rsi={rsiAt(closes)}
                defaultLayers={['prevclose']}
                layersKey="alpha-chart-layers-v1"
                rsiAbsence={`RSI (14) needs 15 prints; this session has ${closes.length} so far.`}
                prevClose={prev}
                times={hero.points.map((p) => p.t)}
                formatValue={(v) => num(v)}
                tone={dirCls}
                extra={(i) => <><span className="sc-read-k">Change</span> <b>{pct((closes[i] / prev - 1) * 100)}</b></>}
                ariaLabel={`Nifty 50 delayed prints for the session of ${istDay(pt)}: last ${num(px)}, ${pct(change)} against the previous close`}
              />
              <p className="bh-note">Five-minute closes from the delayed-quote layer; the dashed line is the previous close. Session high and low are of the prints plotted here, not the exchange’s official session high and low. The average and the RSI are computed from these prints and drawn from the chart’s Options.</p>
            </>
          ) : (
            <div className="bh-panel bh-partial">
              <p className="bh-panel-h">Delayed level only — no print path yet</p>
              <p>What this is: the delayed-quote layer is publishing the Nifty’s level, but not the session’s five-minute print path just now — so there is no chart to draw, and none is drawn from anything else.</p>
              <RangeBar prev={prev} px={px} />
              <p>What is available: the level above — last {num(px)} against the previous close of {num(prev)}, {pct(change)} {moveWord(change)}, printed at {istTime(pt)}. The session’s high and low belong to the print path and are not restated here. When the layer publishes the path, this card draws the session chart on the next load; until then it carries the level.</p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
