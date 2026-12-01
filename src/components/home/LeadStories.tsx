'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { loadField, type FieldFeed } from './MarketField';
import { useSummary } from '@/lib/data';
import { companyHref } from '@/lib/slug';
import { dateLabel, num, pct } from '@/lib/format';

/** The front page's three lead stories (Alpha 7, 1 Dec 2026): the sector that led, the largest company that moved most, and the
 *  share of the market in an uptrend. Each is one figure set large and one sentence, written from the summary feed and the market
 *  field; a story whose figure is missing is not printed, never guessed. */
export function LeadStories() {
  const sum = useSummary();
  const [field, setField] = useState<FieldFeed | null>(null);
  useEffect(() => { let live = true; loadField().then((f) => { if (live) setField(f); }).catch(() => undefined); return () => { live = false; }; }, []);
  const d = sum.data;

  const mover = useMemo(() => {
    if (!field) return null;
    const big = field.rows.filter((r) => r[2] != null && r[3] != null).sort((a, b) => (b[2] as number) - (a[2] as number)).slice(0, 100);
    if (big.length < 20) return null;
    const m = [...big].sort((a, b) => Math.abs(b[3] as number) - Math.abs(a[3] as number))[0];
    return { sym: m[0], sector: field.sectors[m[1]], ch: m[3] as number };
  }, [field]);

  const lead = d?.sectors?.length ? [...d.sectors].filter((s) => s.n >= 10).sort((a, b) => b.median - a.median)[0] : null;
  const lag = d?.sectors?.length ? [...d.sectors].filter((s) => s.n >= 10).sort((a, b) => a.median - b.median)[0] : null;
  const above = d?.above200 && d.above200.withHistory > 0 ? d.above200 : null;
  const share = above ? Math.round((above.above / above.withHistory) * 100) : null;
  if (!d) return null;

  return (
    <section className="wrap a7-leads" aria-label={`The day in three stories${d.as_of ? `, close of ${dateLabel(d.as_of)}` : ''}`}>
      {lead && <article className="a7-lead">
        <p className="a7-lead-k">The sector</p>
        <p className={`a7-lead-n num ${lead.median > 0 ? 'up' : lead.median < 0 ? 'down' : ''}`}>{pct(lead.median, 2)}</p>
        <h3 className="a7-lead-h">{lead.name} {lead.median >= 0 ? 'led' : 'fell least'}, the median of its {num(lead.n)} companies.</h3>
        {lag && lag.name !== lead.name && <p className="a7-lead-s">{lag.name} trailed at {pct(lag.median, 2)}.</p>}
        <Link className="a7-lead-go" href="/rotation/">Sector rotation</Link>
      </article>}
      {mover && <article className="a7-lead">
        <p className="a7-lead-k">The mover</p>
        <p className={`a7-lead-n num ${mover.ch > 0 ? 'up' : mover.ch < 0 ? 'down' : ''}`}>{pct(mover.ch, 2)}</p>
        <h3 className="a7-lead-h">{mover.sym} {mover.ch >= 0 ? 'rose' : 'fell'} the most among the 100 largest companies.</h3>
        <p className="a7-lead-s">{mover.sector}. A move, not a reason: the company page shows the evidence.</p>
        <Link className="a7-lead-go" href={companyHref(mover.sym)}>Open {mover.sym}</Link>
      </article>}
      {share != null && above && <article className="a7-lead">
        <p className="a7-lead-k">The trend</p>
        <p className="a7-lead-n num">{share}%</p>
        <h3 className="a7-lead-h">{num(above.above)} of {num(above.withHistory)} companies close above their 200-day average.</h3>
        <p className="a7-lead-s">{share >= 50 ? 'More of the market is in an uptrend than not.' : 'Most of the market is below its long-run trend.'}</p>
        <Link className="a7-lead-go" href="/markets/">Market breadth</Link>
      </article>}
    </section>
  );
}
