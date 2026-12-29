/* The Rulebook's smarter home (29 Dec 2026, owner: "modern, smarter, tech-powered … information in nutshells … no
   duplicacies … everything live"). Three parts that replace the Smart P&L card, the "At a glance" stack and the screen list:
   - BookMap: the whole ₹1 crore book as one picture. Every holding is a tile sized by what it is worth now and tinted by its
     move since entry, grouped by the screen that bought it, beside the cash that is not invested.
   - MonthClock: the one-month limit as a timeline. Each holding sits on the day its month ends, beside the next weekly run.
   - ScreenRace: the three screens head to head, net after charges, with what each holds.
   Every rupee is the ledger's (data.ts); a delayed price only re-marks an open entry's shares between closes, before charges,
   and each part says which basis it shows. Geometry is SVG attributes in percent, never a style attribute (the CSP). */
import { useMemo, useState, type ReactNode } from 'react';
import { fmt } from '@askakshay/ui/app-kit/ui';
import { daysTo, dmy, flag, liveMove, rs, tone, type Entry, type EntryMarks, type RbData } from './logic.ts';

const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dm = (iso: string | null | undefined) => { if (!iso) return '—'; const t = new Date(iso.slice(0, 10) + 'T00:00:00Z'); return `${t.getUTCDate()} ${MON[t.getUTCMonth()]}`; };
const lakh = (v: number | null | undefined) => (fin(v) ? `₹${(Math.abs(v) / 1e5).toFixed(Math.abs(v) >= 1e6 ? 1 : 2)} lakh` : '—');
const signedLakh = (v: number | null | undefined) => (fin(v) ? `${v > 0 ? '+' : v < 0 ? '−' : ''}${lakh(v)}` : '—');

/* ───────────────────────── Squarified treemap (Bruls, Huizing, van Wijk) ───────────────────────── */
type Box = { x: number; y: number; w: number; h: number };
function squarify<T>(items: { v: number; d: T }[], box: Box): (Box & { d: T })[] {
  const out: (Box & { d: T })[] = [];
  const total = items.reduce((a, x) => a + x.v, 0);
  if (!(total > 0)) return out;
  const scale = (box.w * box.h) / total;
  let rest = [...items].filter((x) => x.v > 0).sort((a, b) => b.v - a.v).map((x) => ({ a: x.v * scale, d: x.d }));
  let b = { ...box };
  const worst = (row: { a: number }[], side: number) => { const s = row.reduce((a, x) => a + x.a, 0); const mx = Math.max(...row.map((x) => x.a)), mn = Math.min(...row.map((x) => x.a)); return Math.max((side * side * mx) / (s * s), (s * s) / (side * side * mn)); };
  while (rest.length) {
    const side = Math.min(b.w, b.h); let row = [rest[0]]; let i = 1;
    while (i < rest.length && worst([...row, rest[i]], side) <= worst(row, side)) { row.push(rest[i]); i++; }
    rest = rest.slice(i);
    const s = row.reduce((a, x) => a + x.a, 0);
    if (b.w >= b.h) { const w = s / b.h; let y = b.y; for (const r of row) { const h = r.a / w; out.push({ x: b.x, y, w, h, d: r.d }); y += h; } b = { x: b.x + w, y: b.y, w: b.w - w, h: b.h }; }
    else { const h = s / b.w; let x = b.x; for (const r of row) { const w = r.a / h; out.push({ x, y: b.y, w, h, d: r.d }); x += w; } b = { x: b.x, y: b.y + h, w: b.w, h: b.h - h }; }
  }
  return out;
}

type Q = { d: RbData; marks: EntryMarks; open: (s: string, id?: string) => void; checked: boolean; offline: boolean; settled: boolean; live: boolean; stamp: string | null };
const screenName = (d: RbData, id: string) => d.screens.find((s) => s.id === id)?.name ?? id;
/** Five tint steps a side, from the move since entry: a small move reads pale, a big one deep. */
const step = (pct: number | null) => (pct == null ? 0 : Math.min(5, Math.ceil(Math.abs(pct) / 3)));

/* ───────────────────────── The book map ───────────────────────── */
export function BookMap({ d, marks, open, checked, offline, settled, live, stamp }: Q) {
  const [hot, setHot] = useState<string | null>(null);
  const rows = useMemo(() => d.open.map((e) => {
    const m = marks[e.id]; const px = m?.px ?? e.last;
    const value = e.qty != null && px != null ? e.qty * px : e.invested ?? 0;
    const mv = liveMove(e, px);
    const today = live && m?.source === 'delayed' && e.qty != null && e.last != null ? e.qty * (m.px! - e.last) : null;
    return { e, value, pct: mv?.pct ?? e.pct ?? null, gain: mv?.rs ?? null, today };
  }), [d.open, marks, live]);
  const cash = d.account.cash ?? 0;
  const shares = rows.reduce((a, r) => a + r.value, 0);
  const W = 150, H = 100;
  const groups = d.screens.map((s) => ({ s, rows: rows.filter((r) => r.e.screen === s.id), v: rows.filter((r) => r.e.screen === s.id).reduce((a, r) => a + r.value, 0) })).filter((g) => g.v > 0);
  const top = squarify<{ kind: 'cash' } | { kind: 'screen'; id: string }>([...groups.map((g) => ({ v: g.v, d: { kind: 'screen' as const, id: g.s.id } })), ...(cash > 0 ? [{ v: cash, d: { kind: 'cash' as const } }] : [])], { x: 0, y: 0, w: W, h: H });
  const px = (v: number, of: number) => `${((v / of) * 100).toFixed(3)}%`;
  const tiles: ReactNode[] = []; const labels: ReactNode[] = [];
  for (const t of top) {
    if (t.d.kind === 'cash') {
      tiles.push(<rect key="cash" x={px(t.x, W)} y={px(t.y, H)} width={px(t.w, W)} height={px(t.h, H)} className="rbx-cash" />);
      labels.push(<text key="cash-l" x={px(t.x + 2.5, W)} y={px(t.y + 8, H)} className="rbx-tl">Cash</text>, <text key="cash-v" x={px(t.x + 2.5, W)} y={px(t.y + 15, H)} className="rbx-tv">{lakh(cash)}</text>, <text key="cash-p" x={px(t.x + 2.5, W)} y={px(t.y + 21.5, H)} className="rbx-tv">{fin(d.account.equity) ? `${Math.round((cash / (shares + cash)) * 100)}% of the book` : ''}</text>);
      continue;
    }
    const id = t.d.id; const g = groups.find((x) => x.s.id === id)!;
    const inner = squarify(g.rows.map((r) => ({ v: r.value, d: r })), { x: t.x + 0.6, y: t.y + 0.6, w: t.w - 1.2, h: t.h - 1.2 });
    tiles.push(<rect key={'g' + id} x={px(t.x, W)} y={px(t.y, H)} width={px(t.w, W)} height={px(t.h, H)} className="rbx-grp" data-scr={id} />);
    for (const c of inner) {
      const r = c.d; const wPx = (c.w / W) * 330, hPx = (c.h / H) * 280;
      const fits = Math.floor((wPx - 6) / 6.4); const name = r.e.sym.length <= fits ? r.e.sym : fits >= 5 ? r.e.sym.slice(0, fits - 1) + '…' : null;
      const mid = !!name && hPx >= 16; const big = mid && hPx >= 34 && wPx >= 40;
      tiles.push(<rect key={r.e.id} x={px(c.x + 0.35, W)} y={px(c.y + 0.35, H)} width={px(Math.max(0.3, c.w - 0.7), W)} height={px(Math.max(0.3, c.h - 0.7), H)} rx="3"
        className="rbx-tile" data-tone={tone(r.pct)} data-step={step(r.pct)} data-hot={hot === r.e.id || undefined}
        tabIndex={0} role="button" aria-label={`${r.e.sym}, ${screenName(d, r.e.screen)}: ${rs(r.value)} held, ${r.pct != null ? fmt.pct(r.pct) : 'no move'} since entry`}
        onClick={() => open(r.e.sym, r.e.id)} onKeyDown={(ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); open(r.e.sym, r.e.id); } }}
        onPointerEnter={() => setHot(r.e.id)} onPointerLeave={() => setHot(null)} />);
      if (mid) labels.push(<text key={r.e.id + 'l'} x={px(c.x + c.w / 2, W)} y={px(c.y + c.h / 2 - (big ? 1.5 : 0), H)} textAnchor="middle" className="rbx-ts">{name}</text>);
      if (big) labels.push(<text key={r.e.id + 'p'} x={px(c.x + c.w / 2, W)} y={px(c.y + c.h / 2 + 6, H)} textAnchor="middle" className="rbx-tp">{r.pct != null ? fmt.pct(r.pct, 1) : ''}</text>);
    }
  }
  const big1 = [...rows].sort((a, b) => b.value - a.value)[0];
  const best = [...rows].filter((r) => r.gain != null).sort((a, b) => b.gain! - a.gain!);
  const since = `Since the ${dm(d.asOf)} close: `;
  const status = since + (offline ? 'Offline. Only the published ledger is shown.' : !rows.length ? 'No open entries to reprice.' : live ? `delayed Yahoo Finance quotes · ${stamp ?? ''}` : settled ? 'Market closed. Tiles show the published close.' : checked ? 'No comparable later quotes available. Tiles show the published close.' : 'Checking for later quotes…');
  return (
    <section className="card rbx-map" aria-labelledby="h-map">
      <div className="card-head"><h2 id="h-map">The book at a glance</h2><a className="link" href="/calls/">All {rows.length} entries</a></div>
      <p className="rbx-cap">Each tile is a holding, sized by what it is worth and tinted by its move since entry, grouped by the screen that bought it.</p>
      <svg className="rbx-svg" role="group" aria-label="The book: holdings by screen, and cash">{tiles}{labels}</svg>
      <ul className="rbx-legend" aria-label="Screens">{groups.map((g) => <li key={g.s.id}><i className="scr-dot" data-scr={g.s.id} aria-hidden="true" />{g.s.name}<b>{lakh(g.v)}</b></li>)}<li><i className="rbx-cash-dot" aria-hidden="true" />Cash<b>{lakh(cash)}</b></li></ul>
      <ul className="rbx-facts">
        {big1 && <li><span>Biggest holding</span><b>{big1.e.sym}</b><small>{lakh(big1.value)} · {Math.round((big1.value / (shares + cash)) * 100)}% of the book</small></li>}
        {best[0] && <li><span>Best since entry</span><b data-tone={tone(best[0].gain)}>{best[0].e.sym}</b><small>{rs(best[0].gain, true)} · {fmt.pct(best[0].pct, 1)}</small></li>}
        {best.length > 1 && <li><span>Worst since entry</span><b data-tone={tone(best.at(-1)!.gain)}>{best.at(-1)!.e.sym}</b><small>{rs(best.at(-1)!.gain, true)} · {fmt.pct(best.at(-1)!.pct, 1)}</small></li>}
      </ul>
      <p className="rbx-foot" role="status">{status}</p>
    </section>
  );
}

/* ───────────────────────── The month clock ───────────────────────── */
export function MonthClock({ d, marks, open, nextRun, lastRun }: Pick<Q, 'd' | 'marks' | 'open'> & { nextRun: string | null; lastRun: string | null }) {
  const from = d.asOf;
  const rows = d.open.map((e) => ({ e, days: daysTo(from, e.exitBy), f: flag(e, marks[e.id]?.px, from) })).filter((r) => r.days != null).sort((a, b) => a.days! - b.days!);
  const span = Math.max(31, ...rows.map((r) => r.days! + 2));
  const runDays = nextRunDays(lastRun, from);
  const week = rows.filter((r) => r.days! >= 0 && r.days! <= 7);
  const warn = d.open.filter((e) => { const f = flag(e, marks[e.id]?.px, from); return f === 'below-stop' || f === 'near-stop'; });
  const X = (days: number) => `${(4 + (Math.max(0, Math.min(span, days)) / span) * 92).toFixed(2)}%`;
  const byDay = new Map<number, typeof rows>();
  for (const r of rows) { const k = Math.round(r.days!); byDay.set(k, [...(byDay.get(k) ?? []), r]); }
  return (
    <section className="card rbx-clock" aria-labelledby="h-due">
      <div className="card-head"><h2 id="h-due">Due this week</h2><span className="muted">{week.length ? `${week.length} reach the limit` : 'None flagged'}{warn.length ? ` · ${warn.length} near a stop` : ''}</span></div>
      <p className="rbx-cap">The one-month limit on a timeline: each holding sits on the day its month ends. Since 29 Dec a name the screen still lists is kept, and its month restarts.</p>
      <svg className="rbx-time" aria-hidden="true">
        <line x1="4%" x2="96%" y1="62" y2="62" className="rbx-axis" />
        {[0, 7, 14, 21, 28].filter((v) => v <= span).map((v) => <g key={v}><line x1={X(v)} x2={X(v)} y1="58" y2="66" className="rbx-axis" /><text x={X(v)} y="80" textAnchor="middle" className="rbx-ax">{v === 0 ? dm(from) : `+${v}d`}</text></g>)}
        <rect x={X(0)} width={`${((7 / span) * 92).toFixed(2)}%`} y="14" height="52" className="rbx-week" />
        {runDays != null && runDays <= span && <g><line x1={X(runDays)} x2={X(runDays)} y1="8" y2="66" className="rbx-run" /><text x={X(runDays)} y="7" textAnchor="middle" className="rbx-ax rbx-run-t">Next run</text></g>}
        {[...byDay.entries()].map(([k, list]) => { const n = list.length; const rr = Math.min(13, 5 + (n - 1) * 1.6); const stop = list.some((r) => r.f === 'below-stop' || r.f === 'near-stop');
          const net = list.reduce((a, r) => a + (r.e.pnl ?? 0), 0);
          return <g key={k}><circle cx={X(k)} cy="44" r={rr} className="rbx-pin" data-tone={tone(net)} data-flag={stop ? 'stop' : undefined} />{n > 1 && <text x={X(k)} y="48" textAnchor="middle" className="rbx-pin-n">{n}</text>}</g>; })}
      </svg>
      <ul className="rbx-soon">{rows.slice(0, 4).map((r) => (
        <li key={r.e.id}><button type="button" onClick={() => open(r.e.sym, r.e.id)}>
          <b>{r.e.sym}</b><small>{screenName(d, r.e.screen)}</small>
          <span data-tone={r.days! <= 7 ? 'warn' : undefined}>{r.days! <= 0 ? 'Limit ends at this close' : `${dm(r.e.exitBy)} · ${r.days} ${r.days === 1 ? 'day' : 'days'}`}</span>
        </button></li>))}</ul>
      <p className="rbx-foot">A warning records no exit. The ledger records an exit only at a weekly run or a published close.</p>
    </section>
  );
}
/** Days from the ledger close to the next weekly publish: the Saturday a week after the latest run's publish (as nextRun in RbApp). */
function nextRunDays(lastRun: string | null, from: string | null): number | null {
  if (!lastRun || !from) return null;
  const t = new Date(lastRun + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + 1);
  t.setUTCDate(t.getUTCDate() + ((6 - t.getUTCDay() + 7) % 7) + 7);
  return Math.round((t.getTime() - Date.parse(from + 'T00:00:00Z')) / 86_400_000);
}

/* ───────────────────────── The screen race ───────────────────────── */
export function screenBars(d: RbData) {
  const max = Math.max(1, ...d.screens.map((s) => Math.abs(s.net ?? 0)));
  return (s: RbData['screens'][number]) => Math.max(1.5, (Math.abs(s.net ?? 0) / max) * 100);
}
/* ───────────────────────── A screen's scorecard (Screens tab) ───────────────────────── */
const ENDS = [
  { k: 'target', label: 'Target', test: /Target|above the target/ },
  { k: 'stop', label: 'Stop', test: /Stop hit|through the stop/ },
  { k: 'list', label: 'Left the list', test: /Left the list/ },
  { k: 'time', label: 'One month', test: /One month/ },
  { k: 'other', label: 'Other', test: /./ },
] as const;
/** One screen's closed record: the share of closed entries that made money as a ring, what was booked, the open P&L, and how
 *  its closed entries ended, as one stacked bar (target, stop, dropped from the list, one month up). */
export function ScreenStats({ d, s }: { d: RbData; s: RbData['screens'][number] }) {
  const cl = d.closed.filter((c) => c.screen === s.id);
  const wins = cl.filter((c) => c.pnl > 0).length;
  const won = cl.length ? (wins / cl.length) * 100 : null;
  const booked = cl.reduce((a, c) => a + c.pnl, 0);
  const openNet = fin(s.net) ? s.net - booked : null;
  return (
    <div className="rbx-scr">
      <span className="rbx-ring" role="img" aria-label={won == null ? 'No closed entries yet' : `${wins} of ${cl.length} closed entries made money`}>
        <svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="18" pathLength={100} className="rbx-ring-bg" />{won != null && <circle cx="22" cy="22" r="18" pathLength={100} className="rbx-ring-arc" strokeDasharray={`${won.toFixed(1)} 100`} />}</svg>
        <b>{cl.length ? `${wins}/${cl.length}` : '–'}</b><small>won</small>
      </span>
      <dl className="rbx-scr-facts">
        <div><dt>Booked</dt><dd data-tone={tone(booked)}>{cl.length ? rs(booked, true) : '—'}</dd></div>
        <div><dt>Open P&amp;L</dt><dd data-tone={tone(openNet)}>{s.open ? rs(openNet, true) : '—'}</dd></div>
        <div><dt>Open now</dt><dd>{s.open}</dd></div>
        <div><dt>Listed {s.runDate ? dm(s.runDate) : 'last run'}</dt><dd>{s.listed ?? '—'}</dd></div>
      </dl>
      <EndsBar closed={cl} />
    </div>
  );
}
/** How a set of closed entries ended, as one stacked bar with its key: target, stop, dropped from the list, one month up. */
export function EndsBar({ closed: cl, title }: { closed: RbData['closed']; title?: string }) {
  const ends = ENDS.map((e) => ({ ...e, n: 0 }));
  for (const c of cl) { const hit = ends.find((e) => e.test.test(c.reason)); if (hit) hit.n += 1; }
  const shown = ends.filter((e) => e.n > 0);
  if (!shown.length) return null;
  let x = 0;
  return (
    <div className="rbx-ends">
      <p className="rbx-ends-h">{title ?? `How its ${cl.length} closed ${cl.length === 1 ? 'entry' : 'entries'} ended`}</p>
      <svg className="rbx-ends-bar" viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true">
        {shown.map((e) => { const w = (e.n / cl.length) * 100; const r = <rect key={e.k} x={`${x}%`} y="0" width={`${Math.max(0, w - 0.6)}%`} height="100%" rx="1.5" data-end={e.k} />; x += w; return r; })}
      </svg>
      <ul className="rbx-ends-key">{shown.map((e) => <li key={e.k} data-end={e.k}><i aria-hidden="true" />{e.label} <b>{e.n}</b></li>)}</ul>
    </div>
  );
}
export { signedLakh };
export type { Entry };
