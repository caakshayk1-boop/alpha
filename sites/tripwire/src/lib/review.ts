/* The two-month review (28 Dec 2026, owner: "complete analysis of trades & rules … which engines should we close").
   Two kinds of figure, kept apart and labelled:
   - LIVE: worked out at every build from the same ledger and the same auto-book the Book and Record pages read
     (planAutoBook, the filed outcomes, realised()). Nothing here writes to the ledger or changes a rule.
   - DATED: the rule-change back-test, replayed once on 28 Dec 2026 over the record to the 24 Dec 2026 close with the
     tracker's own fill, stop, ladder and cost rules (replay matched 218 of 238 recorded exits within 0.02R). It does not
     update by itself and says so.
   Decided the same day (owner: "do all … short term also pause … imagining they did not exist"): Short-Term is retired, so it is out of
   every figure here as everywhere on the site, and two shadows record the suggested exits beside the live rules (ledger.ts SHADOWS). */
import type { Ledger } from '@tw/ledger.ts';
import { RETIRED, SHADOW_ENGINES, SHADOWS } from '@tw/ledger.ts';
import { DEFAULT_CFG, MAX_OPEN_NOW, PAPER_SIZING, TICKET, TICKET_WEIGHT, SECTOR_CAP, planAutoBook, realised, type AutoPlan } from '@tw/autobook.ts';
import { targetsFor } from '@tw/exits.ts';
import { outcomeView } from '@tw/positionstate.ts';
import type { Review, ReviewTable, Tone } from '@askakshay/ui/components/ReviewCard.tsx';

const ENG = ['MOM', 'QLT'] as const;
const NAME: Record<string, string> = { MOM: 'Momentum', QLT: 'Quality' };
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
    /* Capital in use counts the shares still held (28 Dec 2026: half is sold at the first target, so the full buy overstated it,
       ₹9.5 lakh here against ₹8.88 lakh on the Guardrails page). The Guardrails and Book pages count it this way. */
    const left = o.status === 'open' ? outcomeView({ ...t.pick, qty: t.qty, takenAt: t.takenAt, targets: targetsFor(t.pick) } as never, o as never)?.ladder?.qtyLeft ?? (o.t1Hit ? null : t.qty) : t.qty;
    const held = typeof left === 'number' ? o.entry * left : cap;
    if (o.status === 'closed') { b.closed++; if ((o.r ?? 0) > 0) b.wins++; b.closedR += o.r ?? 0; b.realisedInr += realised(o, t.qty) ?? 0; }
    else if (o.status === 'open') { b.open++; b.openInr += (o.pct / 100) * cap; b.openR += o.r ?? 0; b.deployedInr += held; }
    else continue;
    if (o.entryDay) for (const d of nights) if (d >= o.entryDay && (o.status === 'open' || (o.exitDay && d < o.exitDay))) daily.set(d, (daily.get(d) ?? 0) + (o.status === 'open' && (!o.t1Day || d >= (o.t1Day as string)) ? held : cap));
  }
  const record: Record<string, EngineRecord> = {};
  for (const p of L.picks) {
    if (L.voided?.[p.id] || RETIRED.has(p.engine)) continue;
    const o = L.outcomes[p.id]; if (!o) continue;
    const key = p.engine;
    const x = (record[key] ??= { id: key, closed: 0, open: 0, closedR: 0, openR: 0, stops: 0, breakEven: 0, timeExits: 0, targets: 0 });
    if (o.status === 'closed') { x.closed++; x.closedR += o.r ?? 0; const why = o.reason ?? ''; if (why.startsWith('Stopped at break-even') || why.startsWith('Trailing')) x.breakEven++; else if (why.startsWith('Stop')) x.stops++; else if (why.startsWith('Time')) x.timeExits++; else if (why.startsWith('Target')) x.targets++; }
    else if (o.status === 'open') { x.open++; x.openR += o.r ?? 0; }
  }
  const refusals = { sector: 0, held: 0, full: 0, other: 0 };
  for (const r of plan.refused) { if (SHADOW_ENGINES.has(r.pick.engine) || RETIRED.has(r.pick.engine) || L.voided?.[r.pick.id]) continue; const w = r.why; if (w.includes('in one sector') || w.includes('sector')) refusals.sector++; else if (w.includes('already held')) refusals.held++; else if (w.includes('full')) refusals.full++; else refusals.other++; }
  /* The risk-sized paper book (28 Dec 2026, owner: "As suggested"): the same ledger planned with PAPER_SIZING, set beside the live book for the
     positions picked from its first night. Nothing here is traded or written. */
  const since = (pl: AutoPlan) => { const x = { pnl: 0, inUse: 0, trades: 0, closed: 0 };
    for (const t of pl.taken) { if (t.pick.asOf < PAPER_SIZING.from) continue; const o = L.outcomes[t.pick.id]; if (!o || typeof o.entry !== 'number' || typeof o.pct !== 'number') continue;
      if (o.status === 'closed') { x.closed++; x.pnl += realised(o, t.qty) ?? 0; } else if (o.status === 'open') { x.pnl += (o.pct / 100) * o.entry * t.qty; x.inUse += o.entry * t.qty; } else continue; x.trades++; }
    return x; };
  const sizing = { from: PAPER_SIZING.from, live: since(plan), paper: since(planAutoBook(L, { ...DEFAULT_CFG, sizing: PAPER_SIZING })) };
  const dv = [...daily.values()];
  const deployed = Object.values(book).reduce((a, b) => a + b.deployedInr, 0);
  const openN = Object.values(book).reduce((a, b) => a + b.open, 0);
  return {
    asOf: L.days.at(-1)?.asOf ?? null, first: nights[0] ?? null, nights: nights.length, book, record, refusals, sizing,
    deployed, openN, avgDeployed: nights.length ? dv.reduce((a, x) => a + x, 0) / nights.length : 0, peakDeployed: dv.length ? Math.max(...dv) : 0,
    sizeInr: MAX_OPEN_NOW * TICKET, slots: MAX_OPEN_NOW, ticket: TICKET, weights: Object.fromEntries(Object.entries(TICKET_WEIGHT).filter(([k]) => !RETIRED.has(k))), sectorCap: SECTOR_CAP,
  };
}

/* DATED: replay of every recorded Momentum (143) and Quality (120) pick that entered, to the 24 Dec 2026 close.
   Figures are the sum of each trade's % return, the same amount put in each trade, so a wider stop is not flattered by
   being measured in its own larger R. "Both halves" splits the picks at 24 Nov 2026. Short-Term's column is gone with it. */
const BACKTEST: { change: string; mom: number; qlt: number; halves: string; read: Tone }[] = [
  { change: 'Rules as they are', mom: 896, qlt: 161, halves: '—', read: undefined },
  { change: 'No profit booking (stop and time exit only)', mom: 947, qlt: 228, halves: 'Better in both', read: 'up' },
  { change: 'Targets 2R and 4R', mom: 934, qlt: 165, halves: 'Better in both', read: 'up' },
  { change: 'Stop 1.25× wider', mom: 921, qlt: 211, halves: 'Better or equal in both', read: 'up' },
  { change: 'Stop 1.5× wider', mom: 922, qlt: 231, halves: 'Better or equal in both', read: 'up' },
  { change: 'No booking and stop 1.25× wider', mom: 939, qlt: 248, halves: 'Better in both', read: 'up' },
  { change: 'Trailing stop at the prior low after Target 1', mom: 839, qlt: 86, halves: 'Worse', read: 'down' },
  { change: 'Stop stays put after Target 1', mom: 903, qlt: 161, halves: 'No real difference', read: 'flat' },
  { change: 'Stop 0.8× tighter', mom: 828, qlt: 145, halves: 'Worse', read: 'down' },
  { change: 'Time limit half as long', mom: 520, qlt: 213, halves: 'Worse', read: 'down' },
  { change: 'Time limit 1.5× longer', mom: 1136, qlt: 161, halves: 'Gain is mostly unclosed marks', read: 'warn' },
  { change: 'No 2% gap-up skip at entry', mom: 926, qlt: 180, halves: 'Only a few trades differ', read: 'flat' },
];

export function tripwireReview(f: ReturnType<typeof reviewFacts>): Review {
  const b = (id: string) => f.book[id] ?? { id, closed: 0, wins: 0, closedR: 0, realisedInr: 0, open: 0, openInr: 0, openR: 0, deployedInr: 0 };
  const rc = (id: string) => f.record[id] ?? { id, closed: 0, open: 0, closedR: 0, openR: 0, stops: 0, breakEven: 0, timeExits: 0, targets: 0 };
  const total = ENG.reduce((a, e) => a + b(e).realisedInr + b(e).openInr, 0);
  const verdict: Record<string, { text: string; tone: Tone }> = { MOM: { text: 'Keep', tone: 'up' }, QLT: { text: 'Keep on test', tone: 'warn' } };
  /** The pass mark, fixed on 28 Dec 2026 before any shadow had a result, so it cannot be moved to fit one (owner approved the plan that set it). */
  const PASS_MARK = 'Pass mark, set on 28 Dec before any result: after at least four weeks and 20 closed trades, a shadow switches live only if it beats the live rule after charges with no deeper fall from its best.';
  const shadows = SHADOWS.filter((x) => !RETIRED.has(x.id)).map((x) => ({ ...x, r: rc(x.id) }));
  const shadowLine = shadows.map((x) => `${x.title.replace(' (shadow)', '')}: ${x.r.closed + x.r.open ? `${sR(x.r.closedR + x.r.openR)} over ${x.r.closed + x.r.open} trades` : 'starts with the next night'}`).join('. ');
  const z = f.sizing;
  const sizingLine = z.paper.trades || z.live.trades ? `Since the 28 Dec picks, the risk-sized paper book has ${sinr(z.paper.pnl)} over ${z.paper.trades} trades with ${lakh(z.paper.inUse)} in use; the live book ${sinr(z.live.pnl)} over ${z.live.trades} with ${lakh(z.live.inUse)}.` : 'The risk-sized paper book starts with the 28 Dec picks.';
  const engines: ReviewTable = {
    head: ['Rule', 'Book closes', 'Won', 'Book P&L', 'Capital in', 'Record R', 'Read'],
    rows: ENG.map((e) => { const x = b(e), r = rc(e); const pl = x.realisedInr + x.openInr; const rr = r.closedR + r.openR;
      return { key: e, cells: [NAME[e], String(x.closed), x.closed ? `${pct(x.wins, x.closed)}%` : '—', sinr(pl), lakh(x.deployedInr), sR(rr), verdict[e].text], tones: [undefined, undefined, undefined, tone(pl), undefined, tone(rr), verdict[e].tone] }; }),
    note: `Book P&L is closed plus open, after costs, for the positions the auto-book took. Record R counts every pick each rule wrote (closed plus open marks). Shadows, recorded beside the live rules and never traded: ${shadowLine}.`,
  };
  const ceiling = f.slots * f.ticket * Math.max(...Object.values(f.weights));
  const engineShare = ENG.map((e) => `${NAME[e]} ${lakh(b(e).deployedInr)}`).join(' · ');
  const bt: ReviewTable = {
    head: ['Change', 'Momentum', 'Quality', 'Both', 'Both halves'],
    rows: BACKTEST.map((x, i) => ({ key: String(i), strong: i === 0, cells: [x.change, num(x.mom), num(x.qlt), num(x.mom + x.qlt), x.halves], tones: [undefined, undefined, undefined, i ? tone(x.mom + x.qlt - BACKTEST[0].mom - BACKTEST[0].qlt) : undefined, x.read] })),
    note: 'Sum of % returns per trade, the same amount in each trade, replayed with the tracker’s own fills and costs to the 24 Dec 2026 close. Higher is better. Dated: it does not update by itself.',
  };
  const rowsOf = (pick: string[]): ReviewTable => ({ head: bt.head, rows: bt.rows.filter((r) => pick.includes(r.cells[0])), note: bt.note });
  const mom = rc('MOM'), qlt = rc('QLT');
  return {
    title: 'Two-month review',
    basis: `Every night from ${f.first ? dmy(f.first) : '—'} to the ${f.asOf ? dmy(f.asOf) : 'latest'} close (${f.nights} nights). Active rules only: Short-Term was retired on 28 Dec 2026 and is left out of every figure. Book and record figures update each night; the rule back-test is dated 24 Dec 2026.`,
    tabs: [
      { id: 'verdict', label: 'Verdict',
        lead: `Momentum earns the book's profit and Quality is still too young to judge. The book is using ${pct(f.deployed, f.sizeInr)}% of its ${lakh(f.sizeInr)}.`,
        facts: [
          { k: 'Book P&L, closed and open', v: sinr(total), tone: tone(total), sub: 'After costs, paper, active rules' },
          { k: 'Capital in use now, at cost', v: lakh(f.deployed), sub: `${pct(f.deployed, f.sizeInr)}% of ${lakh(f.sizeInr)} · ${f.openN} of ${f.slots} slots` },
          { k: 'Momentum', v: sinr(b('MOM').realisedInr + b('MOM').openInr), tone: tone(b('MOM').realisedInr + b('MOM').openInr), sub: `${b('MOM').wins} of ${b('MOM').closed} book closes won` },
          { k: 'Quality', v: sinr(b('QLT').realisedInr + b('QLT').openInr), tone: tone(b('QLT').realisedInr + b('QLT').openInr), sub: `Record ${sR(qlt.closedR + qlt.openR)} over ${qlt.closed + qlt.open} trades` },
        ],
        items: [
          { id: 'v1', title: 'Short-Term retired', badge: { text: 'Done', tone: 'flat' }, now: 'Retired on 28 Dec 2026. It writes no new picks and takes no book positions.', found: 'Over two months its record came to about nothing, and its trailing-stop shadow did no better.', suggest: 'Its trades stay in the stored ledger file and are left out of every figure on the site, the book replayed without them.' },
          { id: 'v2', title: 'Profit booking switched off', badge: { text: 'Done', tone: 'up' }, now: 'From the 28 Dec 2026 close the whole position is held until the stop or the time limit. Picks made before then keep the half-at-Target-1 plan they were entered under.', found: 'With no booking at all, the replay made about 11% more for Momentum and Quality together, better in both halves: the clearest result of the review.', suggest: `The old booking keeps running on paper beside the live rules, and so does a 1.25× wider Quality stop. ${PASS_MARK} ${shadowLine}.` },
          { id: 'v4', title: 'Risk-based trade size, on paper', badge: { text: 'Recording', tone: 'warn' }, now: 'Each trade is ₹25,000 for Momentum and ₹50,000 for Quality, so even a full book of 50 holds at most ₹25 lakh, and it has averaged about ₹10 lakh in use.', found: 'Sized by risk instead (₹20,000 lost at the stop for Momentum, ₹10,000 for Quality, at most ₹5 lakh in one name, never more than ₹50 lakh in use), the same trades made about ₹5.8 lakh against ₹1.2 lakh in the two months to 24 Dec, with about ₹42 lakh in use on average. Rupee swings grow about ten times, and most of the gain came from Momentum in a rising market.', suggest: `It runs on paper beside the live book from the 28 Dec 2026 picks for four weeks, then switches only on your yes. ${sizingLine}` },
          { id: 'v3', title: 'Keep Quality, judge it at 30 natural closes', badge: { text: 'Keep', tone: 'warn' }, now: 'Quality holds for 60 sessions with a 3 ATR stop at a half ticket.', found: `Only ${qlt.closed} of its ${qlt.closed + qlt.open} trades have closed, and ${qlt.stops} of those closes were stops. Its open trades stand at ${sR(qlt.openR)}, so the record is ${sR(qlt.closedR + qlt.openR)} overall.`, suggest: 'No change yet. It holds the most capital for its return so far, so it is the one to watch.' },
        ] },
      { id: 'engines', label: 'Engines', lead: 'Which rule earns, which holds capital, and what to do with each.', table: engines,
        after: `Momentum: ${mom.closed} record closes, ${mom.timeExits} by the time limit, ${mom.stops} by the stop. It picks the same names often, so the real sample is smaller than the count.` },
      { id: 'capital', label: '₹50 lakh book',
        lead: `The book is sized at ${f.slots} slots of ${inr(f.ticket)}, ${lakh(f.sizeInr)} in all. The ticket weights (Momentum a quarter, Quality a half) mean a full book holds at most ${lakh(ceiling)}, so ${lakh(f.sizeInr)} can never be fully used under these rules.`,
        facts: [
          { k: 'In use now, at cost', v: lakh(f.deployed), sub: `${pct(f.deployed, f.sizeInr)}% of the book · shares still held` },
          { k: 'Not in use', v: lakh(f.sizeInr - f.deployed), sub: `${f.slots - f.openN} slots free` },
          { k: 'Average in use', v: lakh(f.avgDeployed), sub: `Peak ${lakh(f.peakDeployed)}` },
          { k: 'Picks turned away', v: String(f.refusals.sector + f.refusals.held + f.refusals.full + f.refusals.other), sub: `Sector cap ${f.refusals.sector} · already held ${f.refusals.held} · other ${f.refusals.other + f.refusals.full}` },
        ],
        after: `Capital by rule now: ${engineShare}. The sector cap turned away the most picks, but in the 24 Dec replay lifting it added capital, not profit, so it stays. ${sizingLine}` },
      { id: 'rules', label: 'Rules', lead: 'Tap a rule to see what it does now, what the record shows, and what is being tested.',
        items: [
          { id: 'session', title: 'Sessions and time limit', badge: { text: 'Keep', tone: 'up' }, now: 'Momentum 20 sessions, Quality 60. The time exit is at the close of the last session.', found: `Momentum's time exits made almost all its profit. Halving every time limit cut the replay by about a third; a 1.5× longer limit looked better, but mostly on trades that have not closed yet.`, suggest: 'Keep the limits.', table: rowsOf(['Rules as they are', 'Time limit half as long', 'Time limit 1.5× longer']) },
          { id: 'entry', title: 'Entry', badge: { text: 'Keep', tone: 'up' }, now: 'Picks are written after the close and fill at the next open plus 0.1% slippage, skipped if that open is more than 2% above the signal close or at the stop.', found: 'The gap rule skipped only a few trades in two months, too few to read.', suggest: 'No change.', table: rowsOf(['Rules as they are', 'No 2% gap-up skip at entry']) },
          { id: 'stop', title: 'Stop loss', badge: { text: 'On shadow', tone: 'warn' }, now: 'Momentum 2.5 ATR, Quality 3 ATR below the signal close, fixed.', found: 'Most Quality losses were stops. A stop 1.25× to 1.5× wider did better in the replay for Quality, with Momentum about the same. A tighter stop did worse.', suggest: 'Quality’s shadow records a 1.25× wider stop. Each stopped trade then loses more, so the rupees at risk per trade rise.', table: rowsOf(['Rules as they are', 'Stop 1.25× wider', 'Stop 1.5× wider', 'Stop 0.8× tighter']) },
          { id: 'trail', title: 'Trailing stop', badge: { text: 'Do not add', tone: 'down' }, now: 'After Target 1 the stop moves to the entry and stays there.', found: 'Trailing at the prior low cut the replay by about an eighth, mostly by exiting Momentum and Quality winners early.', suggest: 'Do not adopt a trailing stop.', table: rowsOf(['Rules as they are', 'Trailing stop at the prior low after Target 1', 'Stop stays put after Target 1']) },
          { id: 'booking', title: 'Profit booking', badge: { text: 'Switched off', tone: 'up' }, now: 'None from 28 Dec 2026: the stop or the time limit ends the whole position. Before that, half was sold at Target 1 (1.5R swing, 2R long term) and the rest at Target 2 (3R, 4R).', found: 'Booking half early cost money for both rules: with no booking the replay made about 11% more, better in both halves. Momentum touched 1.5R in 39% of trades but 3R in only 3%, so the second target almost never fills.', suggest: 'Switched off on 28 Dec 2026, on your yes. The old booking is recorded as a shadow, so the switch is judged forward too.', table: rowsOf(['Rules as they are', 'No profit booking (stop and time exit only)', 'Targets 2R and 4R', 'No booking and stop 1.25× wider']) },
          { id: 'exit', title: 'Exits overall', badge: { text: 'Keep', tone: 'up' }, now: 'A trade ends at the stop, Target 2 or the time limit, whichever comes first.', found: `Record closes by reason (time limit · stop · stop after Target 1 · Target 2): Momentum ${mom.timeExits} · ${mom.stops} · ${mom.breakEven} · ${mom.targets}; Quality ${qlt.timeExits} · ${qlt.stops} · ${qlt.breakEven} · ${qlt.targets}.`, suggest: 'The time limit does the useful work. Changes belong in booking and the stop, above.' },
          { id: 'lockedfree', title: "LockedFree's trade rules", badge: { text: 'Not better here', tone: 'down' }, now: 'Stops and targets set in units of each share’s own daily range (ATR), half booked at Target 1, a session limit, a 10-session bar after a stop.', found: "LockedFree uses fixed percentages, a trailing stop and an exit when its screen drops a name. On Tripwire's trades a trailing stop cut the replay by about an eighth. The other way round, Tripwire's rules made ₹77,627 on LockedFree's 36 entries against ₹97,136 for its own rules, because those shares swing more than a 12% stop allows.", suggest: 'Keep Tripwire’s trade rules. The changes worth testing are its own: no half booking and a wider Quality stop, both on shadow.' },
        ] },
      { id: 'tests', label: 'Back-test', lead: 'Each change replayed on the same two months, one at a time.', table: bt },
    ],
    caveat: 'Two months, one market mood, and the same names picked night after night: every figure here is a small sample, and changes chosen on this data will look better on it than they will forward. Paper only, not advice.',
  };
}
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function dmy(iso: string) { const t = new Date(iso + 'T00:00:00Z'); return `${t.getUTCDate()} ${MON[t.getUTCMonth()]} ${t.getUTCFullYear()}`; }
export { r2 };
