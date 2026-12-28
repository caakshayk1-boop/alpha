/* The two-month review (28 Dec 2026, owner: "complete analysis of trades & rules … which engines should we close").
   Two kinds of figure, kept apart and labelled:
   - LIVE: worked out at every build from the same ledger and the same auto-book the Book and Record pages read
     (planAutoBook, the filed outcomes, realised()). Nothing here writes to the ledger or changes a rule.
   - DATED: the rule-change back-test, replayed once on 28 Dec 2026 over the record to the 24 Dec 2026 close with the
     tracker's own fill, stop, ladder and cost rules (replay matched 218 of 238 recorded exits within 0.02R). It does not
     update by itself and says so. Suggestions are text: no rule, engine or weight changes without the owner's yes. */
import type { Ledger } from '@tw/ledger.ts';
import { SHADOW_ENGINES } from '@tw/ledger.ts';
import { MAX_OPEN_NOW, TICKET, TICKET_WEIGHT, SECTOR_CAP, realised, type AutoPlan } from '@tw/autobook.ts';
import type { Review, ReviewTable, Tone } from '@askakshay/ui/components/ReviewCard.tsx';

const ENG = ['MOM', 'QLT', 'ST'] as const;
const NAME: Record<string, string> = { MOM: 'Momentum', QLT: 'Quality', ST: 'Short-Term' };
const r2 = (x: number) => Math.round(x * 100) / 100;
const inr = (v: number) => (v < 0 ? '−' : '') + '₹' + Math.round(Math.abs(v)).toLocaleString('en-IN');
const sinr = (v: number) => (v > 0 ? '+' : '') + inr(v);
const lakh = (v: number) => '₹' + (v / 1e5).toLocaleString('en-IN', { maximumFractionDigits: 1 }) + ' lakh';
const num = (v: number) => (v < 0 ? '−' : '') + Math.abs(v).toLocaleString('en-IN');
const sR = (v: number) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1) + 'R';
const tone = (v: number): Tone => (v > 0 ? 'up' : v < 0 ? 'down' : 'flat');
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

export interface EngineBook { id: string; closed: number; wins: number; closedR: number; realisedInr: number; open: number; openInr: number; openR: number; deployedInr: number }
export interface EngineRecord { id: string; closed: number; open: number; closedR: number; openR: number; stops: number; breakEven: number; timeExits: number; targets: number }

/** Pure, from the ledger and the plan the site already builds. */
export function reviewFacts(L: Ledger, plan: AutoPlan) {
  const book: Record<string, EngineBook> = {};
  const nights = [...new Set(L.picks.map((p) => p.asOf))].sort();
  const daily = new Map<string, number>();
  for (const t of plan.taken) {
    const o = L.outcomes[t.pick.id]; const e = t.pick.engine;
    const b = (book[e] ??= { id: e, closed: 0, wins: 0, closedR: 0, realisedInr: 0, open: 0, openInr: 0, openR: 0, deployedInr: 0 });
    if (!o || typeof o.entry !== 'number' || typeof o.pct !== 'number') continue;
    const cap = o.entry * t.qty;
    if (o.status === 'closed') { b.closed++; if ((o.r ?? 0) > 0) b.wins++; b.closedR += o.r ?? 0; b.realisedInr += realised(o, t.qty) ?? 0; }
    else if (o.status === 'open') { b.open++; b.openInr += (o.pct / 100) * cap; b.openR += o.r ?? 0; b.deployedInr += cap; }
    else continue;
    if (o.entryDay) for (const d of nights) if (d >= o.entryDay && (o.status === 'open' || (o.exitDay && d < o.exitDay))) daily.set(d, (daily.get(d) ?? 0) + cap);
  }
  const record: Record<string, EngineRecord> = {};
  for (const p of L.picks) {
    if (L.voided?.[p.id]) continue;
    const o = L.outcomes[p.id]; if (!o) continue;
    const key = SHADOW_ENGINES.has(p.engine) ? p.engine : p.engine;
    const x = (record[key] ??= { id: key, closed: 0, open: 0, closedR: 0, openR: 0, stops: 0, breakEven: 0, timeExits: 0, targets: 0 });
    if (o.status === 'closed') { x.closed++; x.closedR += o.r ?? 0; const why = o.reason ?? ''; if (why.startsWith('Stopped at break-even') || why.startsWith('Trailing')) x.breakEven++; else if (why.startsWith('Stop')) x.stops++; else if (why.startsWith('Time')) x.timeExits++; else if (why.startsWith('Target')) x.targets++; }
    else if (o.status === 'open') { x.open++; x.openR += o.r ?? 0; }
  }
  const refusals = { sector: 0, held: 0, full: 0, other: 0 };
  for (const r of plan.refused) { if (SHADOW_ENGINES.has(r.pick.engine)) continue; const w = r.why; if (w.includes('in one sector') || w.includes('sector')) refusals.sector++; else if (w.includes('already held')) refusals.held++; else if (w.includes('full')) refusals.full++; else refusals.other++; }
  const dv = [...daily.values()];
  const deployed = Object.values(book).reduce((a, b) => a + b.deployedInr, 0);
  const openN = Object.values(book).reduce((a, b) => a + b.open, 0);
  return {
    asOf: L.days.at(-1)?.asOf ?? null, first: nights[0] ?? null, nights: nights.length, book, record, refusals,
    deployed, openN, avgDeployed: nights.length ? dv.reduce((a, x) => a + x, 0) / nights.length : 0, peakDeployed: dv.length ? Math.max(...dv) : 0,
    sizeInr: MAX_OPEN_NOW * TICKET, slots: MAX_OPEN_NOW, ticket: TICKET, weights: TICKET_WEIGHT, sectorCap: SECTOR_CAP,
  };
}

/* DATED: replay of every recorded pick (Momentum 143, Quality 120, Short-Term 137 entered) to the 24 Dec 2026 close.
   Figures are the sum of each trade's % return, the same amount put in each trade, so a wider stop is not flattered by
   being measured in its own larger R. "Both halves" splits the picks at 24 Nov 2026. */
const BACKTEST: { change: string; mom: number; qlt: number; st: number; all: number; halves: string; read: Tone }[] = [
  { change: 'Rules as they are', mom: 896, qlt: 161, st: -2, all: 1054, halves: '—', read: undefined },
  { change: 'No profit booking (stop and time exit only)', mom: 947, qlt: 228, st: 37, all: 1213, halves: 'Better in both, every rule', read: 'up' },
  { change: 'Targets 2R and 4R for every rule', mom: 934, qlt: 165, st: 33, all: 1132, halves: 'Better in both', read: 'up' },
  { change: 'Stop 1.25× wider', mom: 921, qlt: 211, st: 24, all: 1156, halves: 'Better or equal in both', read: 'up' },
  { change: 'Stop 1.5× wider', mom: 922, qlt: 231, st: 65, all: 1218, halves: 'Better or equal in both', read: 'up' },
  { change: 'No booking and stop 1.25× wider', mom: 939, qlt: 248, st: 57, all: 1245, halves: 'Better in both', read: 'up' },
  { change: 'Trailing stop at the prior low after Target 1', mom: 839, qlt: 86, st: 12, all: 937, halves: 'Worse for Momentum and Quality', read: 'down' },
  { change: 'Stop stays put after Target 1', mom: 903, qlt: 161, st: -2, all: 1062, halves: 'No real difference', read: 'flat' },
  { change: 'Stop 0.8× tighter', mom: 828, qlt: 145, st: -46, all: 927, halves: 'Worse', read: 'down' },
  { change: 'Time limit half as long', mom: 520, qlt: 213, st: -32, all: 702, halves: 'Worse', read: 'down' },
  { change: 'Time limit 1.5× longer', mom: 1136, qlt: 161, st: -4, all: 1293, halves: 'Gain is mostly unclosed marks', read: 'warn' },
  { change: 'No 2% gap-up skip at entry', mom: 926, qlt: 180, st: 9, all: 1115, halves: 'Only 7 trades differ', read: 'flat' },
];
/* DATED: the auto-book replayed with the filed outcomes, to the 24 Dec 2026 close (closed plus open marks, after costs). */
const BOOKSIM: { what: string; total: number; avg: number; note: string }[] = [
  { what: 'Book as it runs', total: 117555, avg: 1156050, note: 'Matches the Smart P&L' },
  { what: 'Short-Term left out', total: 123357, avg: 1101196, note: '+₹5,802, less capital' },
  { what: 'Momentum at a half ticket, Short-Term out', total: 169875, avg: 1415495, note: 'Hindsight: Momentum led these two months' },
  { what: 'Sector cap 6 instead of 4', total: 118590, avg: 1422445, note: 'More capital, same P&L' },
  { what: 'No sector cap', total: 114921, avg: 1534377, note: 'More capital, less P&L' },
];

export function tripwireReview(f: ReturnType<typeof reviewFacts>): Review {
  const b = (id: string) => f.book[id] ?? { id, closed: 0, wins: 0, closedR: 0, realisedInr: 0, open: 0, openInr: 0, openR: 0, deployedInr: 0 };
  const rc = (id: string) => f.record[id] ?? { id, closed: 0, open: 0, closedR: 0, openR: 0, stops: 0, breakEven: 0, timeExits: 0, targets: 0 };
  const total = ENG.reduce((a, e) => a + b(e).realisedInr + b(e).openInr, 0);
  const verdict: Record<string, { text: string; tone: Tone }> = {
    MOM: { text: 'Keep', tone: 'up' }, QLT: { text: 'Keep on test', tone: 'warn' }, ST: { text: 'Close in the book', tone: 'down' },
  };
  const engines: ReviewTable = {
    head: ['Rule', 'Book closes', 'Won', 'Book P&L', 'Capital in', 'Record R', 'Read'],
    rows: ENG.map((e) => { const x = b(e), r = rc(e); const pl = x.realisedInr + x.openInr; const rr = r.closedR + r.openR;
      return { key: e, cells: [NAME[e], String(x.closed), x.closed ? `${pct(x.wins, x.closed)}%` : '—', sinr(pl), lakh(x.deployedInr), sR(rr), verdict[e].text], tones: [undefined, undefined, undefined, tone(pl), undefined, tone(rr), verdict[e].tone] }; }),
    note: `Book P&L is closed plus open, after costs, for the positions the auto-book took. Record R counts every pick each rule wrote (closed plus open marks). Short-Term's trailing-stop shadow sits at ${sR(rc('ST-TRAIL').closedR + rc('ST-TRAIL').openR)} over ${rc('ST-TRAIL').closed + rc('ST-TRAIL').open} trades.`,
  };
  const ceiling = f.slots * f.ticket * Math.max(...Object.values(f.weights));
  const engineShare = ENG.map((e) => `${NAME[e]} ${lakh(b(e).deployedInr)}`).join(' · ');
  const bt: ReviewTable = {
    head: ['Change', 'Momentum', 'Quality', 'Short-Term', 'All', 'Both halves'],
    rows: BACKTEST.map((x, i) => ({ key: String(i), strong: i === 0, cells: [x.change, num(x.mom), num(x.qlt), num(x.st), num(x.all), x.halves], tones: [undefined, undefined, undefined, undefined, i ? tone(x.all - BACKTEST[0].all) : undefined, x.read] })),
    note: 'Sum of % returns per trade, the same amount in each trade, replayed with the tracker’s own fills and costs to the 24 Dec 2026 close. Higher is better. Dated: it does not update by itself.',
  };
  const rowsOf = (pick: string[]): ReviewTable => ({ head: bt.head, rows: bt.rows.filter((r) => pick.includes(r.cells[0])), note: bt.note });
  const st = rc('ST'), mom = rc('MOM'), qlt = rc('QLT');
  return {
    title: 'Two-month review',
    basis: `Every night from ${f.first ? dmy(f.first) : '—'} to the ${f.asOf ? dmy(f.asOf) : 'latest'} close (${f.nights} nights). Book and record figures update each night; the rule back-test is dated 24 Dec 2026.`,
    tabs: [
      { id: 'verdict', label: 'Verdict',
        lead: `Momentum earned the book's whole profit. Short-Term has earned nothing in ${st.closed + st.open} trades, Quality is still too young to judge, and the book is using ${pct(f.deployed, f.sizeInr)}% of its ${lakh(f.sizeInr)}.`,
        facts: [
          { k: 'Book P&L, closed and open', v: sinr(total), tone: tone(total), sub: 'After costs, paper' },
          { k: 'Capital in use now', v: lakh(f.deployed), sub: `${pct(f.deployed, f.sizeInr)}% of ${lakh(f.sizeInr)} · ${f.openN} of ${f.slots} slots` },
          { k: 'Momentum', v: sinr(b('MOM').realisedInr + b('MOM').openInr), tone: 'up', sub: `${b('MOM').wins} of ${b('MOM').closed} book closes won` },
          { k: 'Short-Term', v: sinr(b('ST').realisedInr + b('ST').openInr), tone: tone(b('ST').realisedInr + b('ST').openInr), sub: `Record ${sR(st.closedR + st.openR)} over ${st.closed + st.open} trades` },
        ],
        items: [
          { id: 'v1', title: 'Stop Short-Term taking book positions', badge: { text: 'Close', tone: 'down' }, now: 'Short-Term writes up to five picks a night and the book takes them at a quarter ticket.', found: `Over ${st.closed + st.open} trades its record is ${sR(st.closedR + st.openR)}: ${sR(st.closedR)} closed and ${sR(st.openR)} open, and its December picks lost money. The trailing-stop shadow did no better.`, suggest: `Keep it writing to the record as research, but take no book positions from it. In the replayed book this added ₹5,802, and it frees the ${lakh(b('ST').deployedInr)} Short-Term holds now.` },
          { id: 'v2', title: 'Drop or widen the profit booking', badge: { text: 'Test', tone: 'warn' }, now: 'Half the shares are sold at Target 1 and the stop moves to the entry; the rest goes at Target 2, the stop or the time limit.', found: 'With no booking at all, the replay made 15% more across all three rules, and it was better in both halves of the period for every rule. Momentum reached its 3R second target in only 3% of trades.', suggest: 'Run a shadow of "no booking" or "targets 2R and 4R" for a month before switching.' },
          { id: 'v3', title: 'Keep Quality, judge it at 30 natural closes', badge: { text: 'Keep', tone: 'warn' }, now: 'Quality holds for 60 sessions with a 3 ATR stop at a half ticket.', found: `Only ${qlt.closed} of its ${qlt.closed + qlt.open} trades have closed, and ${qlt.stops} of those closes were stops. Its open trades stand at ${sR(qlt.openR)}, so the record is ${sR(qlt.closedR + qlt.openR)} overall.`, suggest: 'No change yet. It holds the most capital for the least return so far, so it is the one to watch.' },
        ] },
      { id: 'engines', label: 'Engines', lead: 'Which rule earns, which holds capital, and what to do with each.', table: engines,
        after: `Momentum: ${mom.closed} record closes, ${mom.timeExits} by the time limit, ${mom.stops} by the stop. It wrote 146 picks on only 44 different names, so the real sample is smaller than the count.` },
      { id: 'capital', label: '₹50 lakh book',
        lead: `The book is sized at ${f.slots} slots of ${inr(f.ticket)}, ${lakh(f.sizeInr)} in all. The ticket weights (Momentum and Short-Term a quarter, Quality a half) mean a full book holds at most ${lakh(ceiling)}, so ${lakh(f.sizeInr)} can never be fully used under these rules.`,
        facts: [
          { k: 'In use now', v: lakh(f.deployed), sub: `${pct(f.deployed, f.sizeInr)}% of the book` },
          { k: 'Not in use', v: lakh(f.sizeInr - f.deployed), sub: `${f.slots - f.openN} slots free` },
          { k: 'Average in use', v: lakh(f.avgDeployed), sub: `Peak ${lakh(f.peakDeployed)}` },
          { k: 'Picks turned away', v: String(f.refusals.sector + f.refusals.held + f.refusals.full + f.refusals.other), sub: `Sector cap ${f.refusals.sector} · already held ${f.refusals.held} · other ${f.refusals.other + f.refusals.full}` },
        ],
        table: { head: ['Book replayed', 'P&L', 'Avg in use', 'Note'], rows: BOOKSIM.map((x, i) => ({ key: String(i), strong: i === 0, cells: [x.what, sinr(x.total), lakh(x.avg), x.note], tones: [undefined, i ? tone(x.total - BOOKSIM[0].total) : 'up', undefined, undefined] })), note: 'The auto-book replayed on the filed outcomes to the 24 Dec 2026 close. The sector cap turned away the most picks, but lifting it adds capital, not profit, so it can stay.' },
        after: `Capital by rule now: ${engineShare}.` },
      { id: 'rules', label: 'Rules', lead: 'Tap a rule to see what it does now, what the record shows, and the suggested change.',
        items: [
          { id: 'session', title: 'Sessions and time limit', badge: { text: 'Keep', tone: 'up' }, now: 'Momentum 20 sessions, Quality 60, Short-Term 10. The time exit is at the close of the last session.', found: `Momentum's time exits averaged +0.95R and made almost all its profit. Halving every time limit cut the replay by a third; a 1.5× longer limit looked better, but mostly on trades that have not closed yet.`, suggest: 'Keep the limits. A Momentum 30-session shadow is worth a month of watching before any change.', table: rowsOf(['Rules as they are', 'Time limit half as long', 'Time limit 1.5× longer']) },
          { id: 'entry', title: 'Entry', badge: { text: 'Keep', tone: 'up' }, now: 'Picks are written after the close and fill at the next open plus 0.1% slippage, skipped if that open is more than 2% above the signal close or at the stop.', found: 'The gap rule skipped 7 trades in two months. Taking them would have added a little, too few to read.', suggest: 'No change.', table: rowsOf(['Rules as they are', 'No 2% gap-up skip at entry']) },
          { id: 'stop', title: 'Stop loss', badge: { text: 'Test wider', tone: 'warn' }, now: 'Momentum 2.5 ATR, Quality 3 ATR, Short-Term 1.5 ATR below the signal close, fixed.', found: 'Most Quality and Short-Term losses were stops. A stop 1.25× to 1.5× wider did better in the replay for those two, with Momentum about the same. A tighter stop did worse everywhere.', suggest: 'Shadow a 1.25× wider stop for Quality and Short-Term. Note that each stopped trade then loses more, so the rupees at risk per trade rise.', table: rowsOf(['Rules as they are', 'Stop 1.25× wider', 'Stop 1.5× wider', 'Stop 0.8× tighter']) },
          { id: 'trail', title: 'Trailing stop', badge: { text: 'Do not add', tone: 'down' }, now: 'After Target 1 the stop moves to the entry and stays there. Short-Term also runs a shadow that trails at the prior session’s low.', found: 'Trailing at the prior low cut the replay by 11%, mostly by exiting Momentum and Quality winners early. The Short-Term shadow came out within 1R of the live rule over 29 paired trades.', suggest: 'Do not adopt a trailing stop. The Short-Term shadow has answered its question and can stop.', table: rowsOf(['Rules as they are', 'Trailing stop at the prior low after Target 1', 'Stop stays put after Target 1']) },
          { id: 'booking', title: 'Profit booking', badge: { text: 'Test change', tone: 'warn' }, now: 'Half sold at Target 1 (1R short term, 1.5R swing, 2R long term), the rest at Target 2 (2R, 3R, 4R).', found: 'Booking half early cost money for every rule: with no booking the replay made 15% more, better in both halves. Momentum touched 1.5R in 39% of trades but 3R in only 3%, so the second target almost never fills.', suggest: 'Shadow two options for a month: no booking, and targets at 2R and 4R. Switch only if the shadow agrees.', table: rowsOf(['Rules as they are', 'No profit booking (stop and time exit only)', 'Targets 2R and 4R for every rule', 'No booking and stop 1.25× wider']) },
          { id: 'exit', title: 'Exits overall', badge: { text: 'Keep', tone: 'up' }, now: 'A trade ends at the stop, Target 2 or the time limit, whichever comes first.', found: `Record closes by reason (time limit · stop · stop after Target 1 · Target 2): Momentum ${mom.timeExits} · ${mom.stops} · ${mom.breakEven} · ${mom.targets}; Quality ${qlt.timeExits} · ${qlt.stops} · ${qlt.breakEven} · ${qlt.targets}; Short-Term ${st.timeExits} · ${st.stops} · ${st.breakEven} · ${st.targets}.`, suggest: 'The time limit does the useful work. Changes belong in booking and the stop, above.' },
        ] },
      { id: 'tests', label: 'Back-test', lead: 'Each change replayed on the same two months, one at a time.', table: bt },
    ],
    caveat: 'Two months, one market mood, and the same names picked night after night: every figure here is a small sample, and changes chosen on this data will look better on it than they will forward. Paper only, not advice. No rule changes until you say so.',
  };
}
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function dmy(iso: string) { const t = new Date(iso + 'T00:00:00Z'); return `${t.getUTCDate()} ${MON[t.getUTCMonth()]} ${t.getUTCFullYear()}`; }
export { r2 };
