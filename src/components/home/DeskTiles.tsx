'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { rulebookLatest, tripwireLatest, type HubFeed } from '@/lib/family';
import { useSummary } from '@/lib/data';
import { num } from '@/lib/format';

const short = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });

/** "Go deeper in the family" (Alpha 8, the family blueprint): one night tile per tool, its hue as a 3px rule and a shape that turns on
 *  hover. Each tile's figure and line come from what that tool published (/api/hub) or from Alpha's own summary; until /api/hub answers
 *  the tile says it is checking, and a tool that did not answer says so. The words and links are in the first paint. */
export function DeskTiles() {
  const sum = useSummary();
  const [hub, setHub] = useState<HubFeed | null | 'failed'>(null);
  useEffect(() => {
    let live = true;
    fetch('/api/hub', { headers: { accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((j: HubFeed) => { if (live) setHub(j?.ok ? j : 'failed'); })
      .catch(() => { if (live) setHub('failed'); });
    return () => { live = false; };
  }, []);
  const feed = hub && hub !== 'failed' ? hub : null;
  const tw = hub === 'failed' ? { lines: ['Tripwire’s latest could not be read just now.'], setups: [] } : tripwireLatest(feed?.tripwire);
  const rbLines = hub === 'failed' ? ['Rulebook’s latest could not be read just now.'] : rulebookLatest(feed?.rulebook);
  const rbHead = feed?.rulebook.hub?.headline ?? null;
  const twData = feed?.tripwire.data ?? null;
  const led = feed?.tripwire.ledger ?? null;
  // what the three rules did at the last recorded close, from Tripwire's public ledger; the Swing feed's gate is a separate rule book, named as such
  const twFig = led ? `${num(led.entries)} ${led.entries === 1 ? 'pick' : 'picks'}` : 'The rule board';
  const twLines = led
    ? [`${led.fired} of ${led.rules ?? led.fired} rules picked names at the ${led.asOf ? short(led.asOf) : 'last'} close${led.eligible ? `, from ${num(led.eligible)} eligible companies` : ''}.`, ...(led.open != null ? [`The paper book holds ${num(led.open)} open${led.pending ? `, and ${num(led.pending)} ${led.pending === 1 ? 'pick waits' : 'picks wait'} for the next open` : ''}.`] : []), ...(twData ? [`Swing feed: market gate ${twData.gate.on ? 'on' : 'off'}${twData.gate.passed != null && twData.gate.of != null ? `, ${twData.gate.passed} of ${twData.gate.of} checks` : ''}.`] : [])]
    : tw.lines;
  return (
    <section className="wrap a8-chapter" aria-labelledby="a8-desk-h">
      <header className="a8-ch-h"><div><h2 id="a8-desk-h">Go deeper in the family</h2><p>Research starts here; the tool that owns the next question is one step away.</p></div></header>
      <div className="a8-tiles">
        <a className="a8-tile tw" href="https://tripwire.askakshay.com/">
          <span className="a8-shape" aria-hidden="true" />
          <span className="a8-tile-name">Tripwire</span>
          <span className="a8-tile-body"><span className="a8-tile-fig">{twFig}</span><span className="a8-tile-p">{twLines.join(' ')}</span></span>
          <span className="a8-tile-go">Open Tripwire</span>
        </a>
        <a className="a8-tile rb" href="https://lockedfree.askakshay.com/">
          <span className="a8-shape round" aria-hidden="true" />
          <span className="a8-tile-name">Rulebook</span>
          <span className="a8-tile-body"><span className="a8-tile-fig">{rbHead ? rbHead.replace(/\.$/, '') : 'The paper book'}</span><span className="a8-tile-p">{rbLines.filter((l) => l !== rbHead).join(' ')} Practise the same rules without money.</span></span>
          <span className="a8-tile-go">Open Rulebook</span>
        </a>
        <Link className="a8-tile al" href="/screen/">
          <span className="a8-shape square" aria-hidden="true" />
          <span className="a8-tile-name">Alpha screen</span>
          <span className="a8-tile-body"><span className="a8-tile-fig">{sum.data?.count ? `${num(sum.data.count)} companies` : 'The screen'}</span><span className="a8-tile-p">Filter by sector, size, valuation and score; every figure carries its source date.</span></span>
          <span className="a8-tile-go">Open the screen</span>
        </Link>
      </div>
    </section>
  );
}
