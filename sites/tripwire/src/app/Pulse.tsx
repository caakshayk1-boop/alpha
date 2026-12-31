/* Tripwire's smarter home (29 Dec 2026, owner: "modern, smarter, tech-powered … information in nutshells … no duplicacies …
   everything live"). Three parts that replace five stacked cards:
   - BookPulse: the whole paper book in one figure, the ledger's rupee total at the close moved by today's delayed prices,
     with the closed record, the open book, capital in use and the fall from the best close as four tiles under it.
   - WireBoard: every open position on one shared R axis, a wire from its stop to its target with the close mark and the live
     price on it, sorted by what needs a look. It folds in the old "near a line", "moved most" and "time stops" cards.
   - RuleRace: Momentum against Quality, head to head in rupees, from the same facts the two-month review prints.
   Every rupee figure is the ledger's (data.ts); live prices only re-mark open positions between closes, and each figure says
   which it is. Geometry is SVG attributes in percent, never a style attribute (the CSP blocks those in markup). */
import { useMemo, useState } from 'react';
import { Roll, fmt } from '@askakshay/ui/app-kit/ui';
import { quoteStamp } from '@askakshay/ui/nse-quotes';
import { rupeesShort } from '@askakshay/ui/components/pnl-smart.mjs';
import { markTotal } from '../lib/portfolio.ts';
import { positionTick } from './freshness.ts';
import { liveR, near, fmtR, toneR, type TwData, type OpenPos, type Tick } from './logic.ts';

const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const sign = (v: number) => (v > 0 ? '+' : v < 0 ? '−' : '');
const inr = (v: number | null | undefined, dp = 0) => (fin(v) ? `${sign(v)}₹${fmt.px(Math.abs(v), dp)}` : '—');
const short = (v: number | null | undefined) => (fin(v) ? `${sign(v)}${rupeesShort(Math.abs(v))}` : '—');
const toneOf = (v: number | null | undefined) => (!fin(v) ? 'flat' : v > 0 ? 'up' : v < 0 ? 'down' : 'flat');
const lakh = (v: number) => `₹${(v / 1e5).toFixed(v >= 1e6 ? 1 : 2).replace(/\.0+$/, '')} lakh`;
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dm = (iso: string | null | undefined) => { if (!iso) return '—'; const t = new Date(iso.slice(0, 10) + 'T00:00:00Z'); return `${t.getUTCDate()} ${MON[t.getUTCMonth()]}`; };

type Q = { d: TwData; ticks: Record<string, Tick>; phase?: string; state: { phase: string } | null; open: (s: string, id?: string) => void };

/** Each open position with its live tick (if a later delayed print passed the market clock), its live R and its close R. */
export function useLiveRows(d: TwData, ticks: Record<string, Tick>) {
  return useMemo(() => d.open.map((x) => {
    const t = positionTick(x, ticks[x.sym]);
    const live = liveR(x, t?.px);
    return { x, t, live, r: live ?? x.r, closeR: x.r, px: t?.px ?? x.mark };
  }), [d.open, ticks]);
}

/* ───────────────────────── The book, one figure ───────────────────────── */
export function BookPulse({ d, ticks, phase, onRecord }: Q & { onRecord: () => void }) {
  const rows = useLiveRows(d, ticks);
  const b = d.pnl;
  const est = markTotal(d.open.map((x, i) => ({ qty: x.qty, mark: x.mark, net: x.net, price: rows[i].t?.px, t: rows[i].t?.t })));
  const full = est.delta != null && b?.total != null;
  const total = full ? Math.round((b!.total! + est.delta!) * 100) / 100 : b?.total ?? null;
  const openNow = full && b?.open.value != null ? Math.round((b.open.value + est.delta!) * 100) / 100 : b?.open.value ?? null;
  const liveOpenR = rows.length && rows.every((y) => y.live != null) ? Math.round(rows.reduce((a, y) => a + y.live!, 0) * 100) / 100 : null;
  const closeOpenR = rows.length && rows.every((y) => y.closeR != null) ? Math.round(rows.reduce((a, y) => a + y.closeR!, 0) * 100) / 100 : null;
  const openR = liveOpenR ?? closeOpenR;
  const size = d.sizeInr ?? null; const inUse = d.book.deployedInr;
  const usePct = size && fin(inUse) ? Math.round((inUse / size) * 100) : null;
  const curve = d.curve; // closed book in R, in exit order (the ledger files exits, not daily marks)
  const wins = d.closed.filter((x) => x.r > 0).length;
  const stampT = est.newest ? quoteStamp(est.newest) : null;
  const tag = full ? (phase === 'closed' ? 'Last trades' : 'Live · delayed') : 'Ledger close';
  return (
    <section className="card twx-pulse" aria-labelledby="h-pulse" data-live={full || undefined}>
      <p className="twx-pulse-head"><span id="h-pulse">The book</span><b className="twx-live" data-on={full || undefined}><i aria-hidden="true" />{tag}{full && stampT ? ` · ${stampT.replace(/^\d+ \w+ \d{4}, /, '')}` : b?.asOf ? ` · ${dm(b.asOf)}` : ''}</b></p>
      <div className="twx-pulse-main">
        <div>
          <p className="twx-big" data-tone={toneOf(total)}>{fin(total) && total > 0 && <span>+</span>}{fin(total) && total < 0 && <span>−</span>}<Roll value={fin(total) ? Math.abs(total) : null} prefix="₹" dp={0} /></p>
          <p className="twx-sub">
            {full ? <><b data-tone={toneOf(est.delta)}>{inr(est.delta)}</b> since the {dm(b?.asOf)} close</> : <>Closed and open, after costs, at the {dm(b?.asOf)} close</>}
            {b?.day && <><br /><b data-tone={toneOf(b.day.value)}>{inr(b.day.value)}</b> booked at that close, {b.day.label.replace(/ on .*/, '')}</>}
          </p>
        </div>
        <Curve pts={curve.map((c) => c.r)} />
      </div>
      <ul className="twx-tiles">
        <li className="tw-rec"><button type="button" onClick={onRecord}>
          <span className="tw-label">Closed record</span>
          <b data-tone={toneR(d.book.totalR)}>{fmtR(d.book.totalR)}</b>
          <small>{d.book.closes} closes · {d.closed.length ? `${Math.round((wins / d.closed.length) * 100)}% won` : '—'} · <span className="nowrap">{short(b?.booked.value)}</span></small>
        </button></li>
        <li><span className="tw-label">Open now</span>
          <b data-tone={toneR(openR)}>{fmtR(openR)}</b>
          <small>{d.open.length} positions, before costs · <span className="nowrap">{short(openNow)}</span>{liveOpenR == null ? ' at close' : ' live'}</small></li>
        <li><span className="tw-label">In use</span>
          <b>{fin(inUse) ? lakh(inUse) : '—'}</b>
          <small>{usePct != null && size ? `${usePct}% of ${lakh(size)}` : '—'}{d.slots ? ` · ${d.open.length}/${d.slots} slots` : ''}</small>
          {usePct != null && <svg className="twx-meter" aria-hidden="true"><rect width="100%" height="4" rx="2" className="twx-meter-bg" /><rect width={`${Math.max(2, usePct)}%`} height="4" rx="2" /></svg>}</li>
        <li><span className="tw-label">From the best close</span>
          <b data-tone={b?.fromPeak && b.fromPeak.value < 0 ? 'down' : 'flat'}>{b?.fromPeak ? short(b.fromPeak.value) : 'At its best'}</b>
          <small>{b?.fromPeak ? `best ${short(b.fromPeak.peak)} on ${dm(b.fromPeak.peakDate)}` : `the ${dm(b?.asOf)} close is the book's highest`}</small></li>
      </ul>
      <p className="twx-foot">{b?.reconciles ? 'Ties to its ledger' : b ? 'Does not tie to its ledger' : 'No ledger total'} · paper only{full && est.oldest ? ` · delayed quotes from ${quoteStamp(est.oldest).replace(/^\d+ \w+ \d{4}, /, '')}` : ''}. R is the result divided by the risk taken.</p>
    </section>
  );
}

/** The closed book's running R as a soft area line, drawn in percent so it fills any width. */
function Curve({ pts }: { pts: number[] }) {
  if (pts.length < 2) return null;
  const lo = Math.min(0, ...pts), hi = Math.max(0, ...pts), span = hi - lo || 1;
  const W = 120, H = 48;
  const xy = pts.map((v, i) => [(i / (pts.length - 1)) * W, H - 4 - ((v - lo) / span) * (H - 8)] as const);
  const line = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const zero = H - 4 - ((0 - lo) / span) * (H - 8);
  return (
    <svg className="twx-curve" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`Closed record in R by exit, ${pts.length} steps, now ${fmtR(pts.at(-1))}`}>
      <defs><linearGradient id="twx-g" x1="0" x2="0" y1="0" y2="1"><stop offset="0" className="twx-g0" /><stop offset="1" className="twx-g1" /></linearGradient></defs>
      <line x1="0" x2={W} y1={zero} y2={zero} className="twx-zero" />
      <path d={`${line} L${W} ${H} L0 ${H}Z`} fill="url(#twx-g)" />
      <path d={line} className="twx-line" vectorEffect="non-scaling-stroke" />
      <circle cx={xy.at(-1)![0]} cy={xy.at(-1)![1]} r="2.2" className="twx-end" />
    </svg>
  );
}

/* ───────────────────────── The wires ───────────────────────── */
type Sort = 'look' | 'best' | 'worst' | 'time';
const SORTS: [Sort, string][] = [['look', 'Needs a look'], ['best', 'Best'], ['worst', 'Worst'], ['time', 'Time left']];
const ENG: Record<string, string> = { MOM: 'Momentum', QLT: 'Quality', ST: 'Short-Term', LVT: 'Low volatility' };

export function WireBoard({ d, ticks, phase, open, limit = 8, full = false, onMore }: Q & { limit?: number; full?: boolean; onMore?: () => void }) {
  const rows = useLiveRows(d, ticks);
  const [sort, setSort] = useState<Sort>('look');
  const [all, setAll] = useState(false);
  /* The count chips filter the wires (31 Dec 2026): they looked like tabs, and on the owner's iPhone a tap on them did nothing. */
  const [only, setOnly] = useState<'stop' | 'target' | 'above' | 'under' | 'soon' | null>(null);
  if (!rows.length) return null;
  /* The axis stops a little past the furthest position (at least +2R), so a far second target never squeezes every wire flat. */
  const hiR = Math.min(6, Math.max(2, ...rows.map((y) => Math.max(y.r ?? 0, y.closeR ?? 0, !y.x.t1Hit && y.x.t1R != null ? y.x.t1R : 0) + 0.4)));
  const LO = -1.3;
  const X = (r: number) => `${(((Math.max(LO, Math.min(hiR, r)) - LO) / (hiR - LO)) * 100).toFixed(2)}%`;
  const tag = (y: (typeof rows)[number]) => near(y.r, y.x);
  const score = (y: (typeof rows)[number]) => (tag(y) === 'stop' ? 3 : tag(y) === 'target' ? 2 : 0) + ((y.x.left ?? 99) <= 2 ? 1.5 : 0) + Math.abs((y.live ?? y.closeR ?? 0) - (y.closeR ?? 0));
  const sorted = [...rows].sort((a, b) => sort === 'best' ? (b.r ?? -9) - (a.r ?? -9) : sort === 'worst' ? (a.r ?? 9) - (b.r ?? 9)
    : sort === 'time' ? (a.x.left ?? 999) - (b.x.left ?? 999) : score(b) - score(a) || (a.r ?? 0) - (b.r ?? 0));
  const keep = (y: (typeof rows)[number]) => only === 'stop' ? tag(y) === 'stop' : only === 'target' ? tag(y) === 'target' : only === 'above' ? (y.r ?? 0) >= 1
    : only === 'under' ? (y.r ?? 0) < 0 : only === 'soon' ? y.x.left != null && y.x.left <= 3 : true;
  const picked = only ? sorted.filter(keep) : sorted;
  const shown = all || full || only ? picked : picked.slice(0, limit);
  const nStop = rows.filter((y) => tag(y) === 'stop').length, nTgt = rows.filter((y) => tag(y) === 'target').length;
  const above1 = rows.filter((y) => (y.r ?? 0) >= 1).length, below0 = rows.filter((y) => (y.r ?? 0) < 0).length;
  const soon = rows.filter((y) => y.x.left != null && y.x.left <= 3).length;
  const liveN = rows.filter((y) => y.live != null).length;
  const newest = Math.max(0, ...rows.map((y) => y.t?.t ?? 0));
  const ticksAt = [-1, 0, 1, 2, 3, 4, 5].filter((v) => v <= hiR);
  return (
    <section className="card twx-wires" aria-labelledby="h-wires">
      <div className="card-head"><h2 id="h-wires">{full ? 'Every position on one line' : 'Needs a look'}</h2><span className="muted">{rows.length} open</span></div>
      <div className="twx-chips" role="group" aria-label="Show only">
        {([['stop', nStop, 'near a stop', nStop ? 'down' : undefined], ['target', nTgt, 'near a target', nTgt ? 'up' : undefined], ['above', above1, 'above +1R', undefined],
          ['under', below0, 'under water', undefined], ['soon', soon, 'time stop in 3 sessions', soon ? 'warn' : undefined]] as const).map(([k, n, label, tone]) => (
          <button key={k} type="button" data-tone={tone} aria-pressed={only === k} disabled={!n && only !== k} onClick={() => setOnly(only === k ? null : k)}><b>{n}</b> {label}</button>
        ))}
      </div>
      {only && <p className="twx-only">Showing {picked.length} of {rows.length} · <button type="button" className="link" onClick={() => setOnly(null)}>Show all</button></p>}
      {full && <div className="twx-sort" role="group" aria-label="Order the positions">
        {SORTS.map(([k, label]) => <button key={k} type="button" aria-pressed={sort === k} onClick={() => setSort(k)}>{label}</button>)}
      </div>}
      <div className="twx-axis" aria-hidden="true"><span /><svg>{ticksAt.map((v) => <g key={v}><line x1={X(v)} x2={X(v)} y1="12" y2="18" /><text x={X(v)} y="9" textAnchor="middle">{v === -1 ? 'SL' : v === 0 ? '0' : `+${v}R`}</text></g>)}</svg><span /></div>
      <ul className="twx-rows">
        {shown.map((y) => {
          const x = y.x; const n = tag(y); const t1 = x.t1R, t2 = x.t2R ?? 2;
          const moved = y.live != null && y.closeR != null && Math.abs(y.live - y.closeR) >= 0.01;
          return (
            <li key={x.id}>
              <button type="button" className="twx-row" data-near={n || undefined} onClick={() => open(x.sym, x.id)}
                aria-label={`${x.sym}, ${ENG[x.engine] ?? x.engine}: ${fmtR(y.r)}${y.live != null ? ' live' : ' at the close'}${n === 'stop' ? ', near its stop' : n === 'target' ? ', near its first target' : ''}${x.left != null ? `, ${x.left > 0 ? `${x.left} sessions left` : 'time stop at the next close'}` : ''}`}>
                <span className="twx-sym"><b>{x.sym}</b><small><i className="eng-dot" data-eng={x.engine} aria-hidden="true" />{x.engine}{x.left != null ? ` · ${x.left > 0 ? `${x.left} left` : 'due'}` : ''}</small></span>
                <svg className="twx-track" aria-hidden="true">
                  {ticksAt.map((v) => <line key={v} x1={X(v)} x2={X(v)} y1="4" y2="22" className={v === 0 ? 'twx-g-entry' : 'twx-g'} />)}
                  <line x1={X(-1)} x2={X(0)} y1="13" y2="13" className="twx-seg-risk" />
                  <line x1={X(0)} x2={X(t1 ?? t2)} y1="13" y2="13" className="twx-seg-run" />
                  {t1 != null && <line x1={X(t1)} x2={X(t2)} y1="13" y2="13" className="twx-seg-win" />}
                  {t1 != null && <circle cx={X(t1)} cy="13" r="2.5" className="twx-t1" data-hit={x.t1Hit || undefined} />}
                  {moved && <line x1={X(y.closeR!)} x2={X(y.live!)} y1="13" y2="13" className="twx-move" data-tone={toneR(y.live! - y.closeR!)} />}
                  {moved && <circle cx={X(y.closeR!)} cy="13" r="3" className="twx-ghost" />}
                  {y.r != null && <circle cx={X(y.r)} cy="13" r="5" className="twx-dot" data-tone={toneR(y.r)} data-near={n || undefined} key={y.r} />}
                </svg>
                <span className="twx-r" data-tone={toneR(y.r)}>{fmtR(y.r)}{full && y.t?.prev ? <small><em data-tone={toneR(y.t.px - y.t.prev)}>{fmt.pct((y.t.px / y.t.prev - 1) * 100)}</em></small> : null}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {!full && !only && rows.length > limit && (onMore ? <button type="button" className="desk-toggle twx-all" onClick={onMore}>All {rows.length} on the Book tab</button>
        : <button type="button" className="desk-toggle twx-all" aria-expanded={all} onClick={() => setAll(!all)}>{all ? `Show the first ${limit}` : `Show all ${rows.length}`}</button>)}
      <p className="twx-foot">Each wire runs from the stop (−1R) through the entry to the target. The hollow ring is the {dm(d.asOf)} close, the solid dot {liveN ? `today's delayed price (${liveN} of ${rows.length}${newest ? `, ${quoteStamp(newest).replace(/^\d+ \w+ \d{4}, /, '')}` : ''})` : 'the close mark'}{phase === 'closed' ? ', last trades' : ''}. {full ? ' The small figure under each R is the price move today.' : ''} An observation, never a recorded exit.</p>
    </section>
  );
}

/* ───────────────────────── The rule race ───────────────────────── */
export function RuleRace({ d, onRules }: { d: TwData; onRules: () => void }) {
  const race = (d.race ?? []).map((e) => ({ ...e, total: e.realisedInr + e.openInr }));
  if (!race.length) return null;
  const max = Math.max(1, ...race.map((e) => Math.abs(e.total)), ...race.map((e) => e.deployedInr / 10));
  const eng = (id: string) => d.engines.find((e) => e.id === id);
  const badges = d.review?.tabs.find((t) => t.id === 'verdict')?.items ?? [];
  return (
    <section className="card twx-race" aria-labelledby="h-race">
      <div className="card-head"><h2 id="h-race">Rule against rule</h2><button type="button" className="link" onClick={onRules}>The review</button></div>
      <ul className="twx-race-rows">
        {race.map((e) => { const en = eng(e.id); const w = (Math.abs(e.total) / max) * 100;
          return (
            <li key={e.id}>
              <p className="twx-race-name"><span className="engine-code" data-eng={e.id}>{e.id}</span>{e.name}<b data-tone={toneOf(e.total)}>{inr(e.total)}</b></p>
              <svg className="twx-race-bar" aria-hidden="true"><rect width="100%" height="8" rx="4" className="twx-meter-bg" /><rect width={`${Math.max(1.5, w).toFixed(1)}%`} height="8" rx="4" data-tone={toneOf(e.total)} /></svg>
              <p className="twx-race-facts"><span>{e.closed ? `${e.wins} of ${e.closed} book closes won` : 'No book closes yet'}</span><span>{e.open} open · {lakh(e.deployedInr)} in use</span>{en && <span>Closed {fmtR(en.totalR)} over {en.n}</span>}</p>
            </li>
          ); })}
      </ul>
      {badges.length > 0 && <ul className="twx-verdicts" aria-label="Where the two-month review stands">{badges.map((it) => <li key={it.id}><span className="rv-badge" data-tone={it.badge?.tone || undefined}>{it.badge?.text}</span>{it.title}</li>)}</ul>}
    </section>
  );
}

/* ───────────────────────── The shape of the record ───────────────────────── */
const BANDS: [number, number, string][] = [[-Infinity, -1, '≤−1'], [-1, -0.5, '−1'], [-0.5, 0, '−½'], [0, 0.5, '0'], [0.5, 1, '+½'], [1, 2, '+1'], [2, 3, '+2'], [3, Infinity, '+3']];
/** Every closed result counted into R bands: the record's shape beside its total, with the stops at the left and the runners at the right. */
export function RBands({ rs }: { rs: number[] }) {
  if (!rs.length) return null;
  const n = BANDS.map(([lo, hi]) => rs.filter((r) => r >= lo && r < hi).length);
  const max = Math.max(1, ...n);
  const W = 100 / BANDS.length;
  return (
    <figure className="twx-bands">
      <figcaption>Every close by result <small>{rs.filter((r) => r <= -0.95).length} near a full stop · {rs.filter((r) => r >= 1).length} at +1R or better</small></figcaption>
      <svg role="img" aria-label={`Closed results by R band: ${BANDS.map(([, , l], i) => `${l}: ${n[i]}`).join(', ')}`}>
        {n.map((v, i) => { const h = Math.max(3, (v / max) * 64); return <g key={i}>
          <rect x={`${(i * W + 1).toFixed(2)}%`} y={`${(70 - h).toFixed(1)}`} width={`${(W - 2).toFixed(2)}%`} height={h.toFixed(1)} rx="2" data-tone={i < 3 ? 'down' : 'up'} />
          <text x={`${(i * W + W / 2).toFixed(2)}%`} y={(66 - h).toFixed(1)} textAnchor="middle" className="twx-bn">{v || ''}</text>
          <text x={`${(i * W + W / 2).toFixed(2)}%`} y="84" textAnchor="middle" className="twx-bl">{BANDS[i][2]}</text></g>; })}
      </svg>
    </figure>
  );
}

/* ───────────────────────── A rule's scorecard ───────────────────────── */
/** A rule's record in one row: the share of closes won as a ring, the average close, the closes and the time limit, and what the
 *  rule did at the latest close (from the night's queue). */
export function RuleStats({ e, d }: { e: TwData['engines'][number]; d: TwData }) {
  const won = e.winRate;
  const tonight = (id: string) => d.queue.find((g) => g.id === id)?.items.filter((it) => it.engine === e.id).length ?? 0;
  const picked = tonight('taken'), closed = tonight('closed'), skipped = tonight('skipped');
  const open = d.open.filter((x) => x.engine === e.id).length;
  return (
    <div className="twx-rule">
      <span className="twx-ring" role="img" aria-label={won == null ? 'No closes yet' : `${Math.round(won)}% of closes won`}>
        <svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="18" pathLength={100} className="twx-ring-bg" />{won != null && <circle cx="22" cy="22" r="18" pathLength={100} className="twx-ring-arc" strokeDasharray={`${Math.max(0, Math.min(100, won)).toFixed(1)} 100`} />}</svg>
        <b>{won == null ? '–' : `${Math.round(won)}%`}</b><small>won</small>
      </span>
      <dl className="twx-rule-facts">
        <div><dt>Average close</dt><dd data-tone={toneR(e.avgR)}>{fmtR(e.avgR)}</dd></div>
        <div><dt>Closes</dt><dd>{e.n}</dd></div>
        <div><dt>Open now</dt><dd>{open}</dd></div>
        <div><dt>Time limit</dt><dd>{e.horizon} sessions</dd></div>
      </dl>
      <p className="twx-rule-night">At the {dm(d.asOf)} close: <b>{picked}</b> picked · <b>{closed}</b> closed · <b>{skipped}</b> passed over</p>
    </div>
  );
}
