'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { loadField, type FieldFeed } from './MarketField';
import { prefersReduced } from '@/lib/motion';
import { dateLabel, num, pct } from '@/lib/format';
import { companyHref } from '@/lib/slug';

/** The company's place in its sector at the last close (Alpha 7, 1 Dec 2026): one row of the home page's market field, this
 *  company marked. Points are the sector's companies by day change, sized by market value; the median is a tick. The rank is
 *  counted from the same figures. Nothing is drawn for a company or sector the field does not carry. */
const LIMIT = 6;
const W = 1000, H = 92, PAD = 14, CY = 50;

export function SectorStrip({ sym, sector }: { sym: string; sector: string | null | undefined }) {
  const [feed, setFeed] = useState<FieldFeed | null>(null);
  const [shown, setShown] = useState(false);
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => { let live = true; loadField().then((f) => { if (live) setFeed(f); }).catch(() => undefined); return () => { live = false; }; }, []);

  const m = useMemo(() => {
    if (!feed || !sector) return null;
    const si = feed.sectors.indexOf(sector); if (si < 0) return null;
    const rows = feed.rows.filter((r) => r[1] === si && r[3] != null).map((r) => ({ sym: r[0], cap: r[2], ch: r[3] as number }));
    const me = rows.find((r) => r.sym === sym); if (!me || rows.length < 3) return null;
    const maxCap = Math.max(...rows.map((r) => r.cap ?? 0), 1);
    const xOf = (v: number) => PAD + ((Math.max(-LIMIT, Math.min(LIMIT, v)) + LIMIT) / (2 * LIMIT)) * (W - 2 * PAD);
    const sorted = [...rows].sort((a, b) => (b.cap ?? 0) - (a.cap ?? 0));
    const placed: { sym: string; x: number; y: number; r: number; ch: number }[] = [];
    for (const r of sorted) {
      const rad = 2 + Math.sqrt((r.cap ?? 0) / maxCap) * 11; const x = xOf(r.ch); let y = CY;
      for (let k = 0; k < 50; k++) { const off = k === 0 ? 0 : Math.ceil(k / 2) * 2 * (k % 2 ? 1 : -1); y = CY + off; if (Math.abs(off) > 30) { y = CY + Math.sign(off) * 30; break; } if (!placed.some((p) => (p.x - x) ** 2 + (p.y - y) ** 2 < (p.r + rad + 0.8) ** 2)) break; }
      placed.push({ sym: r.sym, x, y, r: rad, ch: r.ch });
    }
    const byCh = [...rows].sort((a, b) => b.ch - a.ch); const rank = byCh.findIndex((r) => r.sym === sym) + 1;
    const med = byCh[Math.floor(byCh.length / 2)].ch;
    return { placed, me: placed.find((p) => p.sym === sym)!, rank, n: rows.length, med, xOf, ch: me.ch };
  }, [feed, sector, sym]);

  useEffect(() => {
    if (!m) return undefined;
    if (prefersReduced()) { setShown(true); return undefined; }
    const el = ref.current; if (!el) return undefined;
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setShown(true); io.disconnect(); } }, { threshold: 0.4 });
    io.observe(el); return () => io.disconnect();
  }, [m]);

  if (!m || !feed) return null;
  const x0 = m.xOf(0);
  return (
    <figure className="ss" aria-label={`${sym} closed ${pct(m.ch, 2)}, ${m.rank} of ${m.n} ${sector} companies by day change; the sector median was ${pct(m.med, 2)}.`}>
      <figcaption className="ss-cap">
        <span className="ss-k">Among {num(m.n)} {sector} companies{feed.as_of ? `, close of ${dateLabel(feed.as_of)}` : ''}</span>
        <span><b className={`num ${m.ch > 0 ? 'up' : m.ch < 0 ? 'down' : ''}`}>{pct(m.ch, 2)}</b> · {num(m.rank)}<span className="dim"> of {num(m.n)} by day change</span> · median <span className="num">{pct(m.med, 2)}</span></span>
      </figcaption>
      <svg ref={ref} className={`ss-svg${shown ? ' on' : ''}`} viewBox={`0 0 ${W} ${H}`} aria-hidden>
        {[-6, -4, -2, 2, 4, 6].map((t) => <line key={t} className="ss-grid" x1={m.xOf(t)} x2={m.xOf(t)} y1={8} y2={H - 12} />)}
        <line className="ss-zero" x1={x0} x2={x0} y1={4} y2={H - 8} />
        <line className="ss-med" x1={m.xOf(m.med)} x2={m.xOf(m.med)} y1={14} y2={H - 14} />
        {m.placed.map((p, i) => <circle key={p.sym} className={`ss-d ${p.sym === sym ? 'me' : p.ch > 0.05 ? 'up' : p.ch < -0.05 ? 'down' : 'flat'}`}
          cx={p.x} cy={p.y} r={p.r} style={{ ['--dx' as string]: `${x0 - p.x}px`, transitionDelay: `${Math.min(500, i * 3)}ms` }} />)}
        <circle className="ss-ring" cx={m.me.x} cy={m.me.y} r={m.me.r + 4} />
        {[-6, -3, 0, 3, 6].map((t) => <text key={t} className="ss-t" x={m.xOf(t)} y={H - 1}>{t === 0 ? '0%' : pct(t, 0)}</text>)}
      </svg>
      <p className="ss-foot dim">Size is market value. <Link className="link" href="/">See the whole market</Link>{m.placed.length > 1 ? <> · <Link className="link" href={companyHref(m.placed[0].sym)}>{m.placed[0].sym}</Link> is the sector&apos;s largest</> : null}</p>
    </figure>
  );
}
