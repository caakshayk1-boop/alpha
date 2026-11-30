'use client';
/** "In the tools" on a company page (30 Nov 2026, docs/family/PLAN.md step 1): what Rulebook and Tripwire say about this
 *  company, read from /api/hub. Tripwire's line is the company's own setup or says there is none; Rulebook's per-company line
 *  waits for its hub file, so until then it is a way in. Never a state it has not read. */
import { useEffect, useState } from 'react';
import { type HubFeed } from '@/lib/family';
import { dateLabel } from '@/lib/format';

export function InTools({ sym }: { sym: string }) {
  const [hub, setHub] = useState<HubFeed | null | 'failed'>(null);
  useEffect(() => {
    let live = true;
    fetch('/api/hub', { headers: { accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((j: HubFeed) => { if (live) setHub(j?.ok ? j : 'failed'); })
      .catch(() => { if (live) setHub('failed'); });
    return () => { live = false; };
  }, []);
  const t = hub && hub !== 'failed' ? hub.tripwire : null;
  const mine = t?.data?.bySym[sym] ?? null;
  const tw = hub === null ? 'Checking Tripwire' : !t || !t.reached || !t.data ? 'Tripwire could not be read just now'
    : mine ? `${mine.setup ?? 'A setup'} ${mine.status === 'open' ? 'open' : 'waiting to enter'}${mine.date ? ` since ${dateLabel(mine.date)}` : ''}`
    : `No open or waiting setup on ${sym}${t.data.asOf ? ` at the ${dateLabel(t.data.asOf)} close` : ''}`;
  const rb = hub && hub !== 'failed' ? hub.rulebook : null;
  const rbLines = rb?.hub?.bySym[sym] ?? [];
  const rbNone = hub === null ? 'Checking Rulebook' : !rb?.hub ? 'Written rules and a paper ledger for practising' : `Not in a Rulebook screen and no paper call${rb.hub.asOf ? ` at the ${dateLabel(rb.hub.asOf)} run` : ''}`;
  return (
    <section className="section2 intools" aria-labelledby="intools-h">
      <h2 id="intools-h" className="intools-h">In the tools</h2>
      <ul className="intools-l">
        <li><b>Tripwire</b><span>{tw}</span><a href="https://tripwire.askakshay.com/">Open Tripwire<span aria-hidden> ↗</span></a></li>
        {rbLines.length > 0
          ? rbLines.map((l, i) => <li key={l.text}><b>{i === 0 ? 'Rulebook' : ''}</b><span>{l.text}</span><a href={l.href}>Open in Rulebook<span aria-hidden> ↗</span></a></li>)
          : <li><b>Rulebook</b><span>{rbNone}</span><a href="https://lockedfree.askakshay.com/">Open Rulebook<span aria-hidden> ↗</span></a></li>}
      </ul>
    </section>
  );
}
