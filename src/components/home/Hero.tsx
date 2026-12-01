'use client';

import { prefersReduced } from '@/lib/motion';
import Link from 'next/link';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { gsap } from '@/lib/motion';
import { RollNum } from '@/components/RollNum';
import { MarketField } from './MarketField';
import { useSummary } from '@/lib/data';
import { dateLabel, num } from '@/lib/format';

/** The opening of Alpha 7 (1 Dec 2026): the day's result as one sentence, the market field under it, the search beside it.
 *  The sentence is built from the summary feed (/api/summary) and says nothing it cannot count. */
export function Hero() {
  const sum = useSummary();
  const d = sum.data;
  const [play, setPlay] = useState(false);
  useEffect(() => {
    const reduce = prefersReduced();
    let seen = false; try { seen = !!sessionStorage.getItem('alpha:hero-roll'); sessionStorage.setItem('alpha:hero-roll', '1'); } catch { /* storage blocked */ }
    setPlay(!reduce && !seen);
  }, []);
  const up = d?.day.up ?? null, down = d?.day.down ?? null, n = d?.day.counted ?? d?.count ?? null;
  const rose = up != null && down != null && up >= down;
  const lead = d ? (rose ? up : down) : null;
  const root = useRef<HTMLElement>(null);
  const ready = lead != null && n != null;
  // the entrance, once a session: the headline's words rise in turn, then the line under it and the search settle
  useLayoutEffect(() => {
    if (!play || !ready || !root.current) return undefined;
    const q = gsap.utils.selector(root.current);
    const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
    tl.from(q('.a7-asof'), { y: 8, opacity: 0, duration: 0.5 })
      .from(q('.a7-h1 .a7-w'), { yPercent: 60, opacity: 0, duration: 0.8, stagger: 0.07 }, 0.05)
      .from(q('.a7-sub, .a7-hero-act'), { y: 12, opacity: 0, duration: 0.6, stagger: 0.08 }, 0.3);
    return () => { tl.progress(1).kill(); };
  }, [play, ready]);

  return (
    <section className="a7-hero" aria-labelledby="a7-h" ref={root}>
      <div className="a7-hero-top wrap">
        <div className="a7-hero-copy">
          <p className="a7-asof">{d?.as_of ? <>Close of {dateLabel(d.as_of)} · NSE</> : <span className="skel" style={{ display: 'inline-block', width: 180, height: 12 }} />}</p>
          <h1 id="a7-h" className="a7-h1">
            {lead != null && n != null ? <><span className="a7-w"><RollNum value={num(lead)} play={play} className="a7-big" /></span> <span className="a7-w">of</span> <span className="a7-w">{num(n)}</span> <span className="a7-w">companies</span> <span className="a7-w a7-em">{rose ? 'rose.' : 'fell.'}</span></>
              : <span className="a7-w">Indian markets, one company at a time.</span>}
          </h1>
          <p className="a7-sub"><b>Alpha is a research desk for Indian stocks.</b> Every point below is a company Alpha screens, placed by how it moved at the close. Point at one to read it, open it to see its page; the rings are the names you follow.</p>
        </div>
        <div className="a7-hero-act">
          <button type="button" className="a7-search" onClick={() => window.dispatchEvent(new Event('alpha:search'))} aria-keyshortcuts="/">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
            <span>{d?.count ? `Search ${num(d.count)} companies` : 'Search companies'}</span><kbd aria-hidden>/</kbd>
          </button>
          <nav className="a7-paths" aria-label="Start from"><Link href="/screen/">Screen</Link><Link href="/markets/">Markets</Link><Link href="/brief/">The brief</Link><Link href="/compare/">Compare</Link></nav>
        </div>
      </div>
      <div className="wrap a7-field"><MarketField /></div>
    </section>
  );
}
