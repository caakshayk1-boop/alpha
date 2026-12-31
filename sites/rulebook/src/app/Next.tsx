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

type Q = { d: RbData; marks: EntryMarks; open: (s: string, id?: string) => void; checked: boolean; offline: boolean; settled: boolean; live: boolean; stamp: string | null };
const screenName = (d: RbData, id: string) => d.screens.find((s) => s.id === id)?.name ?? id;

/* ───────────────────────── The book at a glance (30 Dec 2026, owner: "fix it in a better, smarter way") ─────────────────────────
   One bar splits the book into each screen's holdings and cash, in the screens' own colours. Under it every holding is one
   labelled row, best to worst since entry: its screen's dot, its full symbol, what it is worth, and a bar that grows from zero
   to its move. A tap opens the entry. No tile is too small to name, and nothing is cut off. */
export function BookMap({ d, marks, open, checked, offline, settled, live, stamp }: Q) {
  const rows = useMemo(() => d.open.map((e) => {
    const m = marks[e.id]; const px = m?.px ?? e.last;
    const value = e.qty != null && px != null ? e.qty * px : e.invested ?? 0;
    const mv = liveMove(e, px);
    return { e, value, pct: mv?.pct ?? e.pct ?? null, gain: mv?.rs ?? null };
  }).sort((a, b) => (b.pct ?? -999) - (a.pct ?? -999)), [d.open, marks]);
  const cash = Math.max(0, d.account.cash ?? 0);
  const shares = rows.reduce((a, r) => a + r.value, 0);
  const total = shares + cash;
  const groups = d.screens.map((s) => { const g = rows.filter((r) => r.e.screen === s.id); return { s, n: g.length, v: g.reduce((a, r) => a + r.value, 0) }; }).filter((g) => g.v > 0);
  const share = (v: number) => (total > 0 ? (v / total) * 100 : 0);
  /* The scale runs to the second-largest move, so one outlier cannot flatten every other bar; a move past it ends in a notch. */
  const mags = rows.map((r) => Math.abs(r.pct ?? 0)).sort((a, b) => b - a);
  const reach = Math.max(10, mags[1] ?? mags[0] ?? 10);
  const X = (p: number) => 50 + (Math.max(-reach, Math.min(reach, p)) / reach) * 48;
  let x0 = 0;
  const ahead = rows.filter((r) => (r.pct ?? 0) > 0).length;
  const status = offline ? `Prices: the ${dm(d.asOf)} close. Offline, so only the published ledger shows.` : !rows.length ? 'No open entries.'
    : live ? `Prices: delayed Yahoo Finance quotes, ${stamp ?? ''}.` : settled ? `Prices: the ${dm(d.asOf)} close. Market closed.`
    : checked ? `Prices: the ${dm(d.asOf)} close. No newer quotes yet.` : 'Checking for newer prices…';
  return (
    <section className="card rbx-map" aria-labelledby="h-map">
      <div className="card-head"><h2 id="h-map">The book at a glance</h2><a className="link" href="/calls/">All {rows.length} entries</a></div>
      {/* 31 Dec 2026 (lighter home): the shares-and-cash line left this card; the statement above already shows both, and tapping
          them opens what is in each. The legend below still gives each screen's and the cash's lakh. */}
      <svg className="rbx-alloc" viewBox="0 0 100 10" preserveAspectRatio="none" role="img" aria-label={`The book: ${groups.map((g) => `${g.s.name} ${lakh(g.v)}`).join(', ')}, cash ${lakh(cash)}.`}>
        {groups.map((g) => { const w = share(g.v); const r = <rect key={g.s.id} x={x0} y="0" width={Math.max(0, w - 0.5)} height="10" className="rbx-seg" data-scr={g.s.id} />; x0 += w; return r; })}
        <rect x={x0} y="0" width={Math.max(0, 100 - x0)} height="10" className="rbx-seg" data-scr="cash" />
      </svg>
      <ul className="rbx-legend" aria-label="Screens">{groups.map((g) => <li key={g.s.id}><i className="scr-dot" data-scr={g.s.id} aria-hidden="true" />{g.s.name}<b>{lakh(g.v)}</b><small>· {g.n} held</small></li>)}<li><i className="rbx-cash-dot" aria-hidden="true" />Cash<b>{lakh(cash)}</b></li></ul>
      <div className="rbx-rank-head" aria-hidden="true"><span>Since entry, best first</span><span>{ahead} of {rows.length} ahead</span></div>
      <ol className="rbx-rank">{rows.map((r) => { const p = r.pct ?? 0; const a = X(0), b = X(p); return (
        <li key={r.e.id}><button type="button" onClick={() => open(r.e.sym, r.e.id)} aria-label={`${r.e.sym}, ${screenName(d, r.e.screen)}: ${rs(r.value)} held, ${r.pct != null ? fmt.pct(r.pct) : 'no move'} since entry`}>
          <span className="rbx-rank-id"><i className="scr-dot" data-scr={r.e.screen} aria-hidden="true" /><b>{r.e.sym}</b><small>{lakh(r.value)}</small></span>
          <svg className="rbx-rank-bar" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><line x1="50" x2="50" y1="0" y2="10" className="rbx-zero" />{r.pct != null && <rect x={Math.min(a, b)} y="2" width={Math.max(0.8, Math.abs(b - a))} height="6" rx="1.2" data-tone={tone(r.pct)} />}{Math.abs(p) > reach && <line x1={p > 0 ? 97 : 3} x2={p > 0 ? 97 : 3} y1="0" y2="10" className="rbx-over" />}</svg>
          <span className="rbx-rank-pct" data-tone={tone(r.pct)}>{r.pct != null ? fmt.pct(r.pct, 1) : '—'}</span>
        </button></li>
      ); })}</ol>
      <p className="rbx-foot" role="status">{status} Moves are before charges.</p>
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
  const quiet = !week.length && !warn.length;
  const X = (days: number) => `${(4 + (Math.max(0, Math.min(span, days)) / span) * 92).toFixed(2)}%`;
  const byDay = new Map<number, typeof rows>();
  for (const r of rows) { const k = Math.round(r.days!); byDay.set(k, [...(byDay.get(k) ?? []), r]); }
  return (
    <section className="card rbx-clock" aria-labelledby="h-due">
      <div className="card-head"><h2 id="h-due">Due this week</h2><span className="muted">{week.length ? `${week.length} reach the limit` : 'None flagged'}{warn.length ? ` · ${warn.length} near a stop` : ''}</span></div>
      {/* 31 Dec 2026 (lighter home): in a week where nothing reaches its limit and nothing is near a stop, the card is one line naming
          the next month end; the timeline and the list open under it. */}
      {quiet && rows[0] && <p className="rbx-quiet">Nothing reaches its one-month limit this week. Next:{' '}<button type="button" className="link rbx-next-name" onClick={() => open(rows[0].e.sym, rows[0].e.id)}>{rows[0].e.sym}</button>{' '}on {dm(rows[0].e.exitBy)}, in {rows[0].days} {rows[0].days === 1 ? 'day' : 'days'}.</p>}
      {quiet ? <details className="rbx-more"><summary>The month on a timeline</summary>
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
      </details> : <>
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
      </>}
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
