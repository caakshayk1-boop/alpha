'use client';

import Link from 'next/link';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { gsap, prefersReduced } from '@/lib/motion';
import { RollNum } from '@/components/RollNum';
import { useSummary } from '@/lib/data';
import { dateLabel, num, pct } from '@/lib/format';

/** The cover (Alpha 7.1, 1 Dec 2026): a magazine front page. A masthead rule with the date and the edition, the day's result as the
 *  headline in the condensed display face, a two-sentence standfirst, the search beside it. Every word is built from the summary feed
 *  (/api/summary) and says nothing it cannot count. The entrance, once a session: the headline's lines rise out of their own masks in
 *  turn, the figure rolls, the standfirst and the search settle. Off with reduced motion or Motion off. */
export function Hero() {
  const sum = useSummary();
  const d = sum.data;
  const [play, setPlay] = useState(false);
  const [today, setToday] = useState<string | null>(null);
  useEffect(() => {
    let seen = false; try { seen = !!sessionStorage.getItem('alpha:hero-roll'); sessionStorage.setItem('alpha:hero-roll', '1'); } catch { /* storage blocked */ }
    setPlay(!prefersReduced() && !seen);
    setToday(new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }));
  }, []);
  const up = d?.day.up ?? null, down = d?.day.down ?? null, n = d?.day.counted ?? d?.count ?? null;
  const rose = up != null && down != null && up >= down;
  const lead = d ? (rose ? up : down) : null;
  const ready = lead != null && n != null;
  const secs = d?.sectors?.filter((s) => s.n >= 10) ?? [];
  const top = secs.length ? [...secs].sort((a, b) => b.median - a.median)[0] : null;
  const low = secs.length ? [...secs].sort((a, b) => a.median - b.median)[0] : null;
  const share = d?.above200 && d.above200.withHistory > 0 ? Math.round((d.above200.above / d.above200.withHistory) * 100) : null;

  const root = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (!play || !ready || !root.current) return undefined;
    const q = gsap.utils.selector(root.current);
    const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
    tl.from(q('.a7-mast > *'), { opacity: 0, duration: 0.5, stagger: 0.06 })
      .from(q('.a7-line > span'), { yPercent: 105, duration: 0.9, stagger: 0.09 }, 0.1)
      .from(q('.a7-deck, .a7-hero-act'), { y: 14, opacity: 0, duration: 0.7, stagger: 0.08 }, 0.45);
    return () => { tl.progress(1).kill(); };
  }, [play, ready]);

  return (
    <section className="a7-hero a7-cover" aria-labelledby="a7-h" ref={root}>
      <div className="wrap">
        <div className="a7-mast">
          <span>{today ?? ' '}</span>
          <span className="a7-mast-r">{d?.as_of ? <>The close of {dateLabel(d.as_of)} · NSE · {num(d.count)} companies</> : <span className="skel" style={{ display: 'inline-block', width: 220, height: 12 }} />}</span>
        </div>
        <div className="a7-cover-grid">
          <h1 id="a7-h" className="a7-h1">
            {ready ? <>
              <span className="a7-line"><span><RollNum value={num(lead)} play={play} className="a7-big" /> of {num(n)}</span></span>
              <span className="a7-line"><span>companies <em className="a7-em">{rose ? 'rose.' : 'fell.'}</em></span></span>
            </> : <span className="a7-line"><span>Indian markets, one company at a time.</span></span>}
          </h1>
          <div className="a7-cover-side">
            <p className="a7-deck">
              {top && low && top.name !== low.name ? <>{top.name} led the sectors at {pct(top.median, 2)}; {low.name} trailed at {pct(low.median, 2)}. </> : null}
              {share != null ? <>{share}% of the market closes above its 200-day average. </> : null}
              <b>Alpha is a research desk for Indian stocks:</b> every figure has a source, and nothing here is a buy or sell call.
            </p>
            <div className="a7-hero-act">
              <button type="button" className="a7-search" onClick={() => window.dispatchEvent(new Event('alpha:search'))} aria-keyshortcuts="/">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
                <span>{d?.count ? `Search ${num(d.count)} companies` : 'Search companies'}</span><kbd aria-hidden>/</kbd>
              </button>
              <nav className="a7-paths" aria-label="Start from"><Link href="/screen/">Screen</Link><Link href="/markets/">Markets</Link><Link href="/brief/">The brief</Link><Link href="/compare/">Compare</Link></nav>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
