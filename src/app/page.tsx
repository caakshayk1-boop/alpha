'use client';

import { useEffect } from 'react';
import { TodayProvider } from '@/components/widgets/DayContext';
import { Rv } from '@/components/ui';
import { TodayProgress } from '@/components/today/Progress';
import { ComingUp, EvidenceOnNames, YourNames } from '@/components/today/Today';
import { Hero } from '@/components/home/Hero';
import { TodayMoved } from '@/components/home/TodayMoved';
import { MarketField } from '@/components/home/MarketField';
import { NiftyReading } from '@/components/home/NiftyReading';
import { DeskTiles } from '@/components/home/DeskTiles';
import { useStoredList } from '@/lib/store';

/** Today, Alpha 8 (1 Dec 2026; the approved family blueprint, docs/family/BLUEPRINT.md): the night cover with the live ticker and the
 *  day's result, what moved (sectors and the largest movers), every company as one dot, the Nifty read plainly, the family's desks,
 *  and your own names and what is due. The deeper sections live on their own pages (Markets, Rotation, Research). */
export default function Home() {
  // the retired since-your-last-visit panel left a snapshot in browsers that saw it; Privacy no longer lists the key, so it goes
  useEffect(() => { try { localStorage.removeItem('alpha-last-visit'); } catch { /* storage blocked */ } }, []);
  const [watch] = useStoredList('alpha-watchlist');
  const following = watch.length > 0;
  return (
    <TodayProvider>
      <Hero />
      <TodayMoved />
      <section className="wrap a8-chapter" aria-labelledby="mf-h">
        <header className="a8-ch-h"><div><h2 id="mf-h">Every company, one dot</h2><p>Each dot is one company’s day change on its sector’s row. Tap or hover a dot to see the company.</p></div></header>
        <MarketField />
      </section>
      <NiftyReading />
      <DeskTiles />
      <section className="wrap a8-chapter" aria-labelledby="a8-you-h">
        <header className="a8-ch-h"><div><h2 id="a8-you-h">Your desk</h2><p>Your names and what is due, kept in this browser.</p></div></header>
        <div className="a8-you">
          <Rv><YourNames /></Rv>
          {following && <Rv><EvidenceOnNames /></Rv>}
          <Rv><ComingUp /></Rv>
        </div>
        <TodayProgress quietWhenEmpty />   {/* keeps journal reviews that come due and the blocked-storage notice (Codex review on #152) */}
      </section>
    </TodayProvider>
  );
}
