'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useSummary, useUniverseWhen } from '@/lib/data';
import { dateLabel, pct } from '@/lib/format';
import { companyHref } from '@/lib/slug';
import { loadField, type FieldFeed } from './MarketField';

/** "What moved" (Alpha 8, the family blueprint): the sector medians beside the companies that rose and fell most among those worth
 *  ₹20,000 crore or more. Sector medians come from /api/summary, company moves from /field.json, names from /universe.json. A sector
 *  or company without a figure is left out; the headline is built from the same medians. Nothing moves here. */
const MIN_CAP = 20000;   // ₹ crore

export function sectorHeadline(secs: { name: string; median: number }[]): string | null {
  if (!secs.length) return null;
  const s = [...secs].sort((a, b) => b.median - a.median);
  const top = s[0], fell = s.filter((x) => x.median < 0);
  if (top.median <= 0) return fell.length === s.length ? 'Every sector fell' : `${top.name} held up best`;
  if (!fell.length) return `${top.name} led; no sector fell`;
  if (fell.length === 1) return `${top.name} led; ${fell[0].name.toLowerCase()} alone slipped`;
  return `${top.name} led; ${fell.length} sectors fell`;
}

export function TodayMoved() {
  const sum = useSummary();
  const uni = useUniverseWhen(true);
  const [field, setField] = useState<FieldFeed | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => { let live = true; loadField().then((f) => { if (live) setField(f); }).catch(() => { if (live) setFailed(true); }); return () => { live = false; }; }, []);

  const secs = (sum.data?.sectors ?? []).filter((s) => s.n > 0 && Number.isFinite(s.median));
  const order = [...secs].sort((a, b) => b.median - a.median);
  const scale = Math.max(1, ...order.map((s) => Math.abs(s.median)));
  const names = new Map((uni.data?.rows ?? []).map((r) => [r[0], r[2].replace(/\s+(Ltd\.?|Limited)$/i, '')] as const));
  const big = (field?.rows ?? []).filter((r) => r[2] != null && r[2] >= MIN_CAP && r[3] != null) as [string, number, number, number][];
  const gainers = [...big].sort((a, b) => b[3] - a[3]).slice(0, 6).filter((r) => r[3] > 0);
  const losers = [...big].sort((a, b) => a[3] - b[3]).slice(0, 6).filter((r) => r[3] < 0);
  const head = sectorHeadline(order);

  const Movers = ({ rows, dir, label }: { rows: typeof big; dir: 'up' | 'down'; label: string }) => (
    <section className="a8-panel" aria-label={label}>
      <header><h3>{label}</h3><span>Worth ₹20,000 cr or more</span></header>
      {rows.length ? (
        <ul className="a8-rows">
          {rows.map((r) => (
            <li key={r[0]}>
              <Link href={companyHref(r[0])}><b>{r[0]}</b><small>{names.get(r[0]) ?? field?.sectors[r[1]] ?? ''}</small></Link>
              <span className={`num ${dir}`}>{pct(r[3], 1)}</span>
            </li>
          ))}
        </ul>
      ) : <p className="a8-none">{failed ? 'The day’s company moves could not be loaded just now.' : field ? `No large company ${dir === 'up' ? 'rose' : 'fell'} at this close.` : 'Loading the day’s moves.'}</p>}
    </section>
  );

  return (
    <section className="wrap a8-chapter" aria-labelledby="a8-moved-h">
      <header className="a8-ch-h">
        <div>
          <h2 id="a8-moved-h">{head ?? 'What moved at the close'}</h2>
          <p>Median day change by sector{sum.data?.as_of ? `, close of ${dateLabel(sum.data.as_of)}` : ''}. Company moves from the same close.</p>
        </div>
        <Link className="a8-btn" href="/markets/">Open Markets</Link>
      </header>
      <div className="a8-three-col">
        <section className="a8-panel" aria-label="Sectors">
          <header><h3>Sectors</h3><span>Median, companies</span></header>
          {order.length ? (
            <ul className="a8-rows a8-secs">
              {order.map((s) => {
                const w = Math.round(Math.min(1, Math.abs(s.median) / scale) * 500) / 10;
                const dir = s.median > 0 ? 'up' : s.median < 0 ? 'down' : 'flat';
                return (
                  <li key={s.name}>
                    <span className="a8-sec-n">{s.name} <small>{s.n}</small></span>
                    <span className="a8-dbar" aria-hidden="true"><b className={dir} style={{ left: s.median >= 0 ? '50%' : `${50 - w}%`, width: `${w}%` }} /></span>
                    <span className={`num ${dir}`}>{pct(s.median, 2)}</span>
                  </li>
                );
              })}
            </ul>
          ) : <p className="a8-none">{sum.error ? 'The sector medians could not be loaded just now.' : 'Loading the sector medians.'}</p>}
        </section>
        <Movers rows={gainers} dir="up" label="Rose most" />
        <Movers rows={losers} dir="down" label="Fell most" />
      </div>
    </section>
  );
}
