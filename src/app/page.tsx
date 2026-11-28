'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { TodayProvider } from '@/components/widgets/DayContext';
import { Rv } from '@/components/ui';
import { VisionToday } from '@/components/widgets/VisionBoard';
import { TodayProgress } from '@/components/today/Progress';
import { Family } from '@/components/today/Family';
import { ComingUp, EvidenceOnNames, Masthead, MarketRead, MarketStrip, Previews, WorthInvestigating, YourNames } from '@/components/today/Today';
import { useSummary } from '@/lib/data';
import { num } from '@/lib/format';
import { useStoredList } from '@/lib/store';
import { parseJournal } from '@/lib/journal';

/** The front-page search (28 Nov 2026): the one action most visits start with, beside the lead story instead of behind an icon.
 *  It opens the site's own search (the same dialog as ⌘K); the count is the screen's own, or no number at all. */
function FrontSearch() {
  const sum = useSummary();
  const n = sum.data?.count ?? null;
  return (
    <div className="fp-find-box">
      <h2 className="fp-kicker">Find a company</h2>
      <button type="button" className="fp-search" onClick={() => window.dispatchEvent(new Event('alpha:search'))} aria-keyshortcuts="/">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
        <span>{n ? `Search ${num(n)} companies by name or symbol` : 'Search companies by name or symbol'}</span>
        <kbd aria-hidden>/</kbd>
      </button>
      <nav className="fp-paths" aria-label="Start from">
        <Link href="/screen/">Screen</Link><Link href="/brief/">The brief</Link><Link href="/markets/">Markets</Link><Link href="/compare/">Compare</Link>
      </nav>
    </div>
  );
}

/** Today, as the front page of a daily paper (28 Nov 2026): one twelve-column grid. The lead story is the market read, the
 *  search sits beside it, the Barometer and the day's breadth below it, your names and what is due down the right-hand column;
 *  then the family, the market strip and the deeper sections. Every block is placed by the grid, nothing floats. */
export default function Home() {
  // the retired since-your-last-visit panel left a snapshot in browsers that saw it; Privacy no longer lists the key, so it goes
  useEffect(() => { try { localStorage.removeItem('alpha-last-visit'); } catch { /* storage blocked */ } }, []);
  // one clear action for a new visitor (build brief, phase 1): with nothing followed, the evidence digest and the daily progress
  // would each repeat "Find a company"; they appear once a company is followed
  const [watch] = useStoredList('alpha-watchlist');
  const following = watch.length > 0;
  // the daily progress also carries journal reviews that come due (alpha-journal, independent of the watchlist) and the notice
  // that this browser blocks storage: it stays whenever either applies (Codex review on #152)
  const [journalOrBlocked, setJournalOrBlocked] = useState(false);
  useEffect(() => { try { setJournalOrBlocked(parseJournal(localStorage.getItem('alpha-journal')).length > 0); } catch { setJournalOrBlocked(true); } }, []);
  return (
    <TodayProvider>
      <Masthead />
      <div className="wrap fp">
        <header className="fp-lead">
          <MarketRead part="head" />
          <p className="fp-standfirst"><b>Alpha is a research desk for Indian stocks.</b> Find companies worth reading about, follow the ones you own or like, and see exactly what changed each day, with sources. Evidence, never buy or sell calls.</p>
        </header>
        <aside className="fp-find" aria-label="Find and follow">
          <FrontSearch />
          <Rv><YourNames /></Rv>
        </aside>
        <div className="fp-baro">
          <MarketRead part="baro" />
          <MarketRead part="breadth" />
        </div>
        <aside className="fp-side" aria-label="Your desk">
          {following && <Rv><EvidenceOnNames /></Rv>}
          <Rv><ComingUp /></Rv>
          {(following || journalOrBlocked) && <Rv><TodayProgress /></Rv>}
        </aside>
      </div>
      <Family />
      <div className="section2"><MarketStrip /></div>
      <WorthInvestigating />
      <VisionToday />
      <section className="wrap section2" aria-label="Signals and rotation"><Previews /></section>

      <section className="wrap section2" aria-label="Alpha Pro">
        <div className="card tight pro-strip">
          <p><b>Alpha Pro is coming.</b> <span className="muted">Same-session data, change alerts, exports and research memos. Better tools, never buy or sell calls.</span></p>
          <Link className="act" href="/pro/">See what Pro includes</Link>
        </div>
      </section>
    </TodayProvider>
  );
}
