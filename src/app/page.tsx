'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { TodayProvider } from '@/components/widgets/DayContext';
import { Rv } from '@/components/ui';
import { VisionToday } from '@/components/widgets/VisionBoard';
import { TodayProgress } from '@/components/today/Progress';
import { Family } from '@/components/today/Family';
import { ComingUp, EvidenceOnNames, MarketRead, MarketStrip, Previews, WorthInvestigating, YourNames } from '@/components/today/Today';
import { Hero } from '@/components/home/Hero';
import { LeadStories } from '@/components/home/LeadStories';
import { MarketField } from '@/components/home/MarketField';
import { useStoredList } from '@/lib/store';

/** Today, Alpha 7 (1 Dec 2026): the market field opens the page, the three desks (Alpha, Tripwire, Rulebook) follow it, then the
 *  day in detail: the Barometer and breadth beside your names and what is due, the market strip and the deeper sections. */
export default function Home() {
  // the retired since-your-last-visit panel left a snapshot in browsers that saw it; Privacy no longer lists the key, so it goes
  useEffect(() => { try { localStorage.removeItem('alpha-last-visit'); } catch { /* storage blocked */ } }, []);
  const [watch] = useStoredList('alpha-watchlist');
  const following = watch.length > 0;
  return (
    <TodayProvider>
      <Hero />
      <LeadStories />
      <section className="wrap a7-chapter" aria-labelledby="mf-h">
        <header className="a7-chapter-h"><p className="a7-kicker">The market in one picture</p><h2 id="mf-h" className="a7-sec">Every company Alpha screens, where it closed</h2></header>
        <MarketField />
      </section>
      <Family />
      <div className="wrap fp a7-day">
        <header className="fp-lead a7-day-head"><h2 className="a7-sec">The day in detail</h2><MarketRead part="head" /></header>
        <div className="fp-baro">
          <MarketRead part="baro" />
        </div>
        <aside className="fp-side" aria-label="Breadth and your desk">
          <MarketRead part="breadth" />
          <Rv><YourNames /></Rv>
          {following && <Rv><EvidenceOnNames /></Rv>}
          <Rv><ComingUp /></Rv>
          <Rv><TodayProgress quietWhenEmpty /></Rv>   {/* keeps journal reviews that come due and the blocked-storage notice (Codex review on #152) */}
        </aside>
      </div>
      <div className="section2"><MarketStrip /></div>
      <WorthInvestigating />
      <VisionToday />
      <section className="wrap section2" aria-label="Sector rotation"><Previews /></section>

      <section className="wrap section2" aria-label="Alpha Pro">
        <div className="card tight pro-strip">
          <p><b>Alpha Pro is coming.</b> <span className="muted">Same-session data, change alerts, exports and research memos. Better tools, never buy or sell calls.</span></p>
          <Link className="act" href="/pro/">See what Pro includes</Link>
        </div>
      </section>
    </TodayProvider>
  );
}
