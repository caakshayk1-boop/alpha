/* Alpha's market hero (1 Jan 2027, design step 1 of 6: visual hierarchy). One thing first: the market's state at the last
   close, as the regime feed names it. Then the index. Then the three figures the label rests on. Then the date and basis.
   Alpha is research, not a trading desk, so the hero names a condition and never an action: no "trade" or "no trade". */
import type { Quote } from '../islands/quotes.ts';
import type { IndexYear, Regime } from './store.ts';
import { useMemo } from 'react';
import { lastVisit } from '@askakshay/ui/pro/shell';
import { fmt, tone } from './rules.ts';

const day = (iso: string) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const stamp = (at: number | null | undefined) => { if (!at) return null; const d = new Date(at < 1e12 ? at * 1000 : at); return d.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }) + ' IST'; };
const ord = (v: number) => { const r = Math.round(v), t = r % 100; return `${r}${t >= 11 && t <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][r % 10] ?? 'th'}`; };

/* Step 4 (1 Jan 2027): the market as the hero's canvas. The Nifty's past year fills the card edge to edge; the stretch of sessions in
   the current state is shaded; the 52-week high and the 200-day average are drawn where they sit. These are past levels for
   reading the chart, not targets or forecasts. The layer is decoration: it takes no taps and hides from screen readers. */
type Canvas = { line: string; area: string; shadeFrom: number | null; hi: { y: number; v: number } | null; ma: { y: number; v: number } | null; last: { x: number; y: number } };
const TOP = 8, BOT = 64;             // the line stays above the glass panel that floats over the band's foot; the fill runs on under it
function canvas(year: IndexYear, days: number | null): Canvas | null {
  const c = year.c;            // the series' last bar is today's while a session runs, so no live point is appended
  if (c.length < 30) return null;
  const lo = Math.min(...c), hiV = Math.max(...c), span = hiV - lo || 1;
  const ma = c.length >= 200 ? c.slice(-200).reduce((a, b) => a + b, 0) / 200 : null;
  const pad = span * 0.08, min = Math.min(lo, ma ?? lo) - pad, max = Math.max(hiV, ma ?? hiV) + pad;
  const x = (i: number) => (i / (c.length - 1)) * 100, y = (v: number) => TOP + (1 - (v - min) / (max - min)) * (BOT - TOP);
  const pts = c.map((v, i) => `${x(i)},${y(v)}`);
  return {
    line: 'M' + pts.join(' L'), area: `M0,100 L${pts.join(' L')} L100,100 Z`,
    shadeFrom: days != null && days > 0 && days < c.length ? x(c.length - 1 - days) : null,
    hi: { y: y(hiV), v: hiV }, ma: ma != null ? { y: y(ma), v: ma } : null, last: { x: 100, y: y(c[c.length - 1]) },
  };
}
/* The key to the chart sits above it, one line, so no label is ever drawn across the line (1 Jan 2027, after the owner's phone). */
function HeroKey({ cv, days }: { cv: Canvas; days: number | null }) {
  return (
    <ul className="mh-key" aria-label="Chart key">
      {cv.hi && <li><i className="mh-key-hi" aria-hidden="true" />52-week high <b>{fmt.px(cv.hi.v, 0)}</b></li>}
      {cv.ma && <li><i className="mh-key-ma" aria-hidden="true" />200-day average <b>{fmt.px(cv.ma.v, 0)}</b></li>}
      {cv.shadeFrom != null && days != null && <li><i className="mh-key-st" aria-hidden="true" />Last {days} {days === 1 ? 'session' : 'sessions'}, this state</li>}
    </ul>
  );
}
function HeroCanvas({ cv, regimeKey }: { cv: Canvas; regimeKey: string }) {
  return (
    <div className="mh-canvas" aria-hidden="true" data-regime={regimeKey}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">
        {cv.shadeFrom != null && <rect className="mh-shade" x={cv.shadeFrom} y="0" width={100 - cv.shadeFrom} height="100" />}
        <path className="mh-area" d={cv.area} />
        {cv.ma && <line className="mh-lv mh-lv-ma" x1="0" x2="100" y1={cv.ma.y} y2={cv.ma.y} />}
        {cv.hi && <line className="mh-lv mh-lv-hi" x1="0" x2="100" y1={cv.hi.y} y2={cv.hi.y} />}
        <path className="mh-line" d={cv.line} />
      </svg>
      <i className="mh-dot" style={{ left: `${cv.last.x}%`, top: `${cv.last.y}%` }} />
    </div>
  );
}

/* Since your last visit (2 Jan 2027, the full revamp): what this device saw at its last visit against today, read once per page
   load. Only the state's name and the Nifty's level: a description of what changed, not a signal. Nothing shows on a first visit
   or when nothing has moved since. */
type Visit = { date: string | null; label: string; px: number | null };
let visit: ReturnType<typeof lastVisit> | null = null;
function SinceVisit({ regime, px }: { regime: Regime; px: number | null }) {
  const was = useMemo(() => { if (typeof window === 'undefined') return null; visit ||= lastVisit('alpha:visit'); return visit.before as (Visit & { at: number }) | null; }, []);
  visit?.note({ date: regime.date ?? null, label: regime.label, px });
  if (!was || !was.date || was.date === regime.date) return null;
  const move = was.px && px ? ((px - was.px) / was.px) * 100 : null;
  return (
    <p className="mh-visit"><b>Since your last visit</b> on {day(was.date)}: {was.label === regime.label ? `still ${regime.label.toLowerCase()}` : `${was.label.toLowerCase()} to ${regime.label.toLowerCase()}`}
      {move != null && <> · Nifty 50 <span data-tone={tone(move)}>{fmt.pct(move)}</span></>}</p>
  );
}

export function MarketHero({ regime, failed, nifty, open, year }: { regime: Regime | null; failed: boolean; nifty?: Quote; open: boolean; year?: IndexYear | null }) {
  const cv = useMemo(() => (year && regime ? canvas(year, regime.days) : null), [year, regime?.days]);
  if (!regime) {
    return (
      <section className="mh" aria-labelledby="mh-state" data-wait={failed ? undefined : ''}>
        <p className="mh-cap">Market state</p>
        <h2 className="mh-state" id="mh-state">{failed ? 'Not available just now' : 'Reading the last close…'}</h2>
      </section>
    );
  }
  const livePx = nifty?.price != null && Number.isFinite(nifty.price) ? nifty.price : null;
  const px = livePx ?? regime.close;
  const pct = livePx != null && nifty?.pct != null ? nifty.pct : null;
  const stats: [string, string, string?][] = [
    ['Volatility', regime.volPct != null ? `${fmt.px(regime.volPct, 1)}%` : '—', regime.volRank != null ? `${ord(regime.volRank)} percentile` : undefined],
    ['From the high', regime.drawdown != null ? fmt.pct(-regime.drawdown, 1) : '—', 'Nifty 50'],
    ['200-day line', regime.above200 == null ? '—' : regime.above200 ? 'Above' : 'Below', regime.days != null ? `${regime.days} ${regime.days === 1 ? 'day' : 'days'} in this state` : undefined],
  ];
  return (
    <section className="mh" aria-labelledby="mh-state" data-regime={regime.key} data-canvas={cv ? '' : undefined}>
      <p className="mh-cap"><span>Market state</span>{regime.date && <span> · at the {day(regime.date)} close</span>}<span className="mh-gate">Research only</span></p>
      <h2 className="mh-state" id="mh-state">{regime.label}</h2>
      {regime.note && <p className="mh-note">{regime.note}</p>}
      <SinceVisit regime={regime} px={px ?? null} />
      <p className="mh-index">
        <span className="mh-index-k">Nifty 50</span>
        <b className="mh-index-v">{px != null ? fmt.px(px) : '—'}</b>
        {pct != null && <span className="mh-index-c" data-tone={tone(pct)}>{fmt.pct(pct)}</span>}
        <span className="mh-index-b">{livePx != null ? `${open ? 'delayed quote' : 'last quote'}${stamp(nifty?.at) ? ` · ${stamp(nifty?.at)}` : ''}` : regime.date ? `${day(regime.date)} close` : 'close'}</span>
      </p>
      {cv && <HeroKey cv={cv} days={regime.days} />}
      {cv && <HeroCanvas cv={cv} regimeKey={regime.key} />}
      <dl className="mh-stats">
        {stats.map(([k, v, sub]) => <div key={k}><dt>{k}</dt><dd>{v}</dd>{sub && <dd className="mh-sub">{sub}</dd>}</div>)}
      </dl>
      <p className="mh-foot">{cv ? 'Nifty 50 over the past year. ' : ''}A description of past prices, not a forecast, a signal or advice.</p>
    </section>
  );
}
