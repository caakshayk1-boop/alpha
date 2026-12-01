'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { gsap, prefersReduced } from '@/lib/motion';
import { RollNum } from '@/components/RollNum';
import { Chg, Flash } from '@/components/ui';
import { useLiveQuotes, useSummary } from '@/lib/data';
import { num, pct } from '@/lib/format';

/** The cover (Alpha 8, 1 Dec 2026; the approved family blueprint, docs/family/BLUEPRINT.md). A night slab inset inside the page
 *  margins, whatever the page theme: the live ticker, the day's result as the headline, a standfirst, one search, and beside it how
 *  the companies closed. Every word is counted from /api/summary and /api/quotes; a quote or a figure that is missing is left out,
 *  never guessed. Motion, once a session: the headline's lines rise out of their masks, the figure rolls, the rest settles; three
 *  light beams drift slowly behind the text (transform only). All of it off with reduced motion or Motion off. */
const TICKER = ['nifty', 'sensex', 'banknifty', 'vix', 'usdinr', 'gold'] as const;
const NAMES: Record<(typeof TICKER)[number], string> = { nifty: 'Nifty 50', sensex: 'Sensex', banknifty: 'Nifty Bank', vix: 'India VIX', usdinr: 'USD/INR', gold: 'Gold, US$' };

function Ticker() {
  const q = useLiveQuotes();
  const byId = new Map((q.data?.quotes ?? []).map((x) => [x.id, x] as const));
  const items = TICKER.map((id) => ({ id, q: byId.get(id) })).filter((x) => x.q && typeof x.q.price === 'number');
  if (!items.length) return <div className="a8-ticker" aria-hidden="true" />;
  return (
    <ul className="a8-ticker" aria-label="Index, rupee and gold quotes" tabIndex={0}>
      {items.map(({ id, q: x }) => (
        <li key={id}>
          <span className="a8-tk-n">{NAMES[id]}</span>
          <span className="a8-tk-p num"><Flash value={x!.price}>{x!.prefix}{num(x!.price, 2)}</Flash></span>
          <span className="a8-tk-c"><Chg v={x!.pct} /></span>
        </li>
      ))}
    </ul>
  );
}

/** a coordinate or width for SVG and CSS, one decimal place (geometry, not a figure a reader sees) */
const g1 = (v: number) => String(Math.round(v * 10) / 10);
const weekday = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-IN', { weekday: 'long', timeZone: 'UTC' });
const short = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });

export function Hero() {
  const sum = useSummary();
  const d = sum.data;
  const [play, setPlay] = useState(false);
  useEffect(() => {
    let seen = false; try { seen = !!sessionStorage.getItem('alpha:hero-roll'); sessionStorage.setItem('alpha:hero-roll', '1'); } catch { /* storage blocked */ }
    setPlay(!prefersReduced() && !seen);
  }, []);
  const up = d?.day.up ?? null, down = d?.day.down ?? null, flat = d?.day.flat ?? null, n = d?.day.counted ?? d?.count ?? null;
  const rose = up != null && down != null && up >= down;
  const lead = d ? (rose ? up : down) : null;
  const ready = lead != null && n != null && n > 0;
  const secs = d?.sectors?.filter((s) => s.n >= 10) ?? [];
  const top = secs.length ? [...secs].sort((a, b) => b.median - a.median)[0] : null;
  const fell = secs.filter((s) => s.median < 0);
  const low = secs.length ? [...secs].sort((a, b) => a.median - b.median)[0] : null;
  const a200 = d?.above200 && d.above200.withHistory > 0 ? d.above200 : null;

  const root = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (!play || !ready || !root.current) return undefined;
    const q = gsap.utils.selector(root.current);
    const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
    tl.from(q('.a8-ticker li'), { opacity: 0, y: -6, duration: 0.5, stagger: 0.05 })
      .from(q('.a8-line > span'), { yPercent: 105, duration: 0.9, stagger: 0.09 }, 0.1)
      .from(q('.a8-settle'), { y: 10, opacity: 0, duration: 0.7, stagger: 0.08 }, 0.45);
    return () => { tl.progress(1).kill(); };
  }, [play, ready]);

  const w = (v: number | null) => (v != null && n ? `${g1((v / n) * 100)}%` : '0%');
  return (
    <section className="a8-cover" aria-labelledby="a8-h" ref={root}>
      <div className="a8-beams" aria-hidden="true"><i /><i /><i /></div>
      <div className="wrap a8-in">
        <Ticker />
        <div className="a8-grid">
          <div className="a8-copy">
            <h1 id="a8-h" className="a8-h1">
              {ready ? <>
                <span className="a8-line"><span><RollNum value={num(lead)} play={play} className="a8-big" /> of {num(n)} companies</span></span>
                <span className="a8-line"><span>{rose ? 'rose' : 'fell'} at {d?.as_of ? `${weekday(d.as_of)}’s` : 'the'} close.</span></span>
              </> : <span className="a8-line"><span>Indian markets, one company at a time.</span></span>}
            </h1>
            <p className="a8-deck a8-settle">
              {top && top.median > 0 ? <>{top.name} led with a median gain of {pct(top.median, 2, false)}. </> : null}
              {fell.length === 1 ? <>{fell[0].name} {fell[0].name.endsWith('s') ? 'were' : 'was'} the only sector to slip. </> : low && low !== top && low.median < 0 ? <>{low.name} fell the most, at {pct(low.median, 2)}. </> : null}
              Alpha is a research desk for Indian stocks: every figure has a source and a date, and nothing here is a buy or sell call.
            </p>
            <div className="a8-search-row a8-settle">
              <button type="button" className="a8-search" onClick={() => window.dispatchEvent(new Event('alpha:search'))} aria-keyshortcuts="/">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
                <span>{d?.count ? `Search ${num(d.count)} companies by name or symbol` : 'Search companies by name or symbol'}</span>
                <kbd aria-hidden>/</kbd>
              </button>
            </div>
          </div>
          {d && n ? (
            <aside className="a8-closed a8-settle" aria-labelledby="a8-closed-h">
              <div className="a8-closed-top"><h2 id="a8-closed-h">How the {num(n)} closed</h2>{d.as_of && <p className="a8-asof">Close of {short(d.as_of)}</p>}</div>
              <div className="a8-bar" role="img" aria-label={`${num(up)} rose, ${num(flat)} were flat, ${num(down)} fell`}>
                <b className="u" style={{ width: w(up) }} /><b className="f" style={{ width: w(flat) }} /><b className="d" style={{ width: w(down) }} />
              </div>
              <dl className="a8-three">
                <div><dt>rose</dt><dd className="u">{num(up)}</dd></div>
                <div><dt>flat</dt><dd>{num(flat)}</dd></div>
                <div><dt>fell</dt><dd className="d">{num(down)}</dd></div>
              </dl>
              {a200 && (
                <div className="a8-200">
                  <p><span>Above their 200-day average</span><b>{num(a200.above)} of {num(a200.withHistory)}</b></p>
                  <div className="a8-meter" aria-hidden="true"><b style={{ width: `${g1((a200.above / a200.withHistory) * 100)}%` }} /></div>
                  <p className="a8-asof">{num(a200.withHistory)} have enough history for the average.</p>
                </div>
              )}
            </aside>
          ) : <div className="a8-closed a8-closed-wait" aria-hidden="true" />}
        </div>
      </div>
    </section>
  );
}
