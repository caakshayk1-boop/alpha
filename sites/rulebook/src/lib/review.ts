/* The two-month review for the Rulebook (28 Dec 2026, owner: "complete analysis of trades & rules … same for lockedfree").
   LIVE figures come from the ledger's own trade rows (tradeRows, the same selector every Rulebook page reads) at each build.
   The rule back-test is DATED: replayed once on 28 Dec 2026 on daily closes to the 24 Dec 2026 close (the close-based replay
   lands within ₹6,200 of the ledger's own figure for the same entries). Decided the same day: Magic Formula is paused and out of every
   figure, and three shadow exits are recorded beside the live rules (@rb/shadow.ts). */
import type { TradeRow } from '@rb/view.ts';
import type { Review, ReviewTable, Tone } from '@askakshay/ui/components/ReviewCard.tsx';

const inr = (v: number) => (v < 0 ? '−' : '') + '₹' + Math.round(Math.abs(v)).toLocaleString('en-IN');
const sinr = (v: number) => (v > 0 ? '+' : '') + inr(v);
const lakh = (v: number) => '₹' + (v / 1e5).toLocaleString('en-IN', { maximumFractionDigits: 1 }) + ' lakh';
const tone = (v: number): Tone => (v > 0 ? 'up' : v < 0 ? 'down' : 'flat');
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dmy = (iso: string | null) => { if (!iso) return '—'; const [y, m, d] = iso.split('-'); return `${+d} ${MON[+m - 1]} ${y}`; };

export interface ScreenFacts { id: string; name: string; rule: string; closed: number; wins: number; realised: number; open: number; openPnl: number; invested: number; exits: Record<string, number>; exitPnl: Record<string, number> }
export function rulebookFacts(rows: TradeRow[], screens: { id: string; name: string }[], ruleOf: (id: string) => string, cfg: { capital?: number | null; ticket?: number | null; max_open?: number | null; sector_cap?: number | null }, asOf: string | null, start: string | null) {
  const by: Record<string, ScreenFacts> = {};
  for (const s of screens) by[s.id] = { id: s.id, name: s.name, rule: ruleOf(s.id), closed: 0, wins: 0, realised: 0, open: 0, openPnl: 0, invested: 0, exits: {}, exitPnl: {} };
  for (const t of rows) {
    const s = by[t.screen_id]; if (!s || t.pnl == null) continue;
    if (t.status === 'closed') { s.closed++; if (t.pnl > 0) s.wins++; s.realised += t.pnl; s.exits[t.reason] = (s.exits[t.reason] ?? 0) + 1; s.exitPnl[t.reason] = (s.exitPnl[t.reason] ?? 0) + t.pnl; }
    else if (t.status === 'open') { s.open++; s.openPnl += t.pnl; s.invested += t.invested ?? 0; }
  }
  const list = Object.values(by);
  const invested = list.reduce((a, s) => a + s.invested, 0);
  return { asOf, start, screens: list, invested, open: list.reduce((a, s) => a + s.open, 0), capital: cfg.capital ?? 0, ticket: cfg.ticket ?? 0, maxOpen: cfg.max_open ?? 0, sectorCap: cfg.sector_cap ?? 0 };
}

/* DATED: each change replayed on daily closes for every entry of the three active screens to the 24 Dec 2026 close; ₹ after an approximate 0.12% for charges.
   Magic Formula's column is gone with it (paused 28 Dec 2026). */
/* Replayed on daily closes for the 36 entries of the three running screens, 17 Nov to the 24 Dec close, ₹3.3 lakh each, 0.12% charges
   (28 Dec 2026). Tripwire's rules use a stop of 2.5 times the daily range (from closes), skip a stop wider than 12%, and bar a name for 10
   sessions after a stop-out, as Tripwire does. */
const TESTS: { change: string; cq: number; pi: number; qm: number; read: Tone }[] = [
  { change: 'Rules as they are (replayed)', cq: -87032, pi: 97730, qm: 86438, read: undefined },
  { change: 'Profit target 10% for every screen', cq: -42572, pi: 84162, qm: 98419, read: 'up' },
  { change: 'Profit target 8% for every screen', cq: -60837, pi: 94788, qm: 80986, read: 'up' },
  { change: '12% trailing stop for every screen', cq: -82382, pi: 97730, qm: 98748, read: 'up' },
  { change: '10% fixed stop for every screen', cq: -87032, pi: 97730, qm: 98748, read: 'flat' },
  { change: 'Never exit when the screen drops a name', cq: -5953, pi: 56443, qm: 72879, read: 'warn' },
  { change: '10% target, 12% trailing stop, no drop exit', cq: 23075, pi: 54363, qm: 97170, read: 'up' },
  { change: "Tripwire's trade rules: 2.5 ATR stop, half at 1.5R, 20 sessions", cq: -8649, pi: 56809, qm: 29467, read: 'down' },
  { change: "Tripwire's trade rules without half booking", cq: -33979, pi: 58404, qm: 28842, read: 'down' },
];
const sum = (x: (typeof TESTS)[number]) => x.cq + x.pi + x.qm;

export function rulebookReview(f: ReturnType<typeof rulebookFacts>, shadows: { id: string; title: string; entries: number; closed: number; open: number; pnl: number; livePnl: number }[] = []): Review {
  const tot = (s: ScreenFacts) => s.realised + s.openPnl;
  const all = f.screens.reduce((a, s) => a + tot(s), 0);
  const VERDICT: Record<string, { text: string; tone: Tone }> = { piotroski: { text: 'Keep', tone: 'up' }, 'quality-momentum': { text: 'Keep', tone: 'up' }, 'conservative-quality': { text: 'Watch', tone: 'warn' } };
  const best = [...f.screens].sort((a, b) => tot(b) - tot(a))[0], worst = [...f.screens].sort((a, b) => tot(a) - tot(b))[0];
  const exitsAll: Record<string, [number, number]> = {};
  for (const s of f.screens) for (const [k, n] of Object.entries(s.exits)) { const e = (exitsAll[k] ??= [0, 0]); e[0] += n; e[1] += s.exitPnl[k] ?? 0; }
  const exitLine = Object.entries(exitsAll).sort((a, b) => b[1][0] - a[1][0]).map(([k, [n, v]]) => `${k}: ${n} (${sinr(v)})`).join(' · ');
  const shadowLine = shadows.map((x) => `${x.title}: ${x.entries ? `${sinr(x.pnl)} against ${sinr(x.livePnl)} live, over ${x.entries} entries` : 'starts with the next weekly run'}`).join('. ');
  const screensT: ReviewTable = {
    head: ['Screen', 'Closed', 'Won', 'Booked', 'Open P&L', 'In use', 'Read'],
    rows: f.screens.map((s) => ({ key: s.id, cells: [s.name, String(s.closed), s.closed ? `${s.wins} of ${s.closed}` : '—', sinr(s.realised), sinr(s.openPnl), lakh(s.invested), VERDICT[s.id]?.text ?? '—'], tones: [undefined, undefined, undefined, tone(s.realised), tone(s.openPnl), undefined, VERDICT[s.id]?.tone] })),
    note: 'After charges, from the ledger. Booked is closed entries; open P&L is the open entries at the latest close.',
  };
  const tests: ReviewTable = {
    head: ['Change', 'All', 'Cons. Quality', 'Piotroski', 'Qual + Mom'],
    rows: TESTS.map((x, i) => ({ key: String(i), strong: i === 0, cells: [x.change, sinr(sum(x)), sinr(x.cq), sinr(x.pi), sinr(x.qm)], tones: [undefined, i ? (x.read ?? tone(sum(x) - sum(TESTS[0]))) : tone(sum(x)), tone(x.cq), tone(x.pi), tone(x.qm)] })),
    note: 'Replayed on daily closes for every entry of the three screens to the 24 Dec 2026 close, with about 0.12% for charges. Dated: it does not update by itself.',
  };
  const pick = (names: string[]): ReviewTable => ({ ...tests, rows: tests.rows.filter((r) => names.includes(r.cells[0])) });
  /** The pass mark, fixed on 28 Dec 2026 before any shadow had a result, so it cannot be moved to fit one (owner approved the plan that set it). */
const PASS_MARK = 'Pass mark, set on 28 Dec before any result: after at least four weeks and 20 closed trades, a shadow switches live only if it beats the live rule after charges with no deeper fall from its best. At about 15 entries a week held up to a month, that is likely six to eight weeks here.';
const t10 = TESTS[1], tr12 = TESTS[3], base = TESTS[0], combo = TESTS[6], twr = TESTS[7];
  return {
    title: 'Two-month review',
    basis: `Every weekly run from ${dmy(f.start)} to the ${dmy(f.asOf)} close. Active screens only: Magic Formula was paused on 28 Dec 2026 and is left out of every figure. Ledger figures update each night; the rule back-test is dated 24 Dec 2026.`,
    tabs: [
      { id: 'verdict', label: 'Verdict',
        lead: `${best.name} leads at ${sinr(tot(best))} and ${worst.name} trails at ${sinr(tot(worst))}. No entry has reached its profit target inside the one-month limit.`,
        facts: [
          { k: 'Book P&L, booked and open', v: sinr(all), tone: tone(all), sub: 'After charges, paper, active screens' },
          { k: 'Capital in use now, at cost', v: lakh(f.invested), sub: `${pct(f.invested, f.capital)}% of ${lakh(f.capital)} · ${f.open} of ${f.maxOpen} slots` },
          { k: 'Best screen', v: best.name, tone: 'up', sub: sinr(tot(best)) },
          { k: worst.name, v: sinr(tot(worst)), tone: tone(tot(worst)), sub: `${worst.wins} of ${worst.closed} closes won` },
        ],
        items: [
          { id: 'v1', title: 'Magic Formula paused', badge: { text: 'Done', tone: 'flat' }, now: 'Paused on 28 Dec 2026. It runs no more and opens nothing; its open calls close at the 28 Dec close.', found: 'None of its five closed calls made money over the two months.', suggest: 'Its rows stay in the stored ledger file and are left out of every figure on the site, the book worked out without them.' },
          { id: 'v2', title: 'Lower target, trailing stop, no drop exit: on shadow', badge: { text: 'Recording', tone: 'warn' }, now: 'Targets are 15% to 30% and nothing may be held past one month.', found: `No entry has reached its target. On the three screens a 10% target took the replay from ${sinr(sum(base))} to ${sinr(sum(t10))}, a 12% trailing stop to ${sinr(sum(tr12))}, and both together, with no drop exit, to ${sinr(sum(combo))}.`, suggest: `Every entry from 28 Dec is also replayed under each change, beside its live result. ${PASS_MARK} ${shadowLine}.` },
          { id: 'v3', title: 'No more sell-and-rebuy at one month', badge: { text: 'Done', tone: 'up' }, now: 'From 29 Dec 2026 a name the screen still lists is kept at the one-month limit; its month counts from the latest run that lists it.', found: 'Before, 9 of 16 one-month exits were bought back 1 to 5 sessions later, at ₹7,015 in charges.', suggest: 'The stop, the target and the exit when the screen drops a name still apply.' },
        ] },
      { id: 'screens', label: 'Screens', lead: 'Which screen earns, which holds capital, and what to do with each.', table: screensT, after: `Exits so far, by reason: ${exitLine}.` },
      { id: 'capital', label: '₹1 crore book',
        lead: `The book is ₹${(f.capital / 1e7).toLocaleString('en-IN')} crore with ${lakh(f.ticket)} a position, at most ${f.maxOpen} open and ${f.sectorCap} in one sector. A full book puts ${lakh(f.ticket * f.maxOpen)} to work. From 29 Dec 2026 each new position is ₹5 lakh and at most 20 run (₹3.3 lakh and 30 before): three screens taking their top five hold about 15 names, so the old 30 slots never filled and about 43% of the capital was in use. Positions bought before keep their size.`,
        facts: [
          { k: 'In use now, at cost', v: lakh(f.invested), sub: `${pct(f.invested, f.capital)}% of the capital` },
          { k: 'Cash not in use', v: lakh(f.capital - f.invested), sub: `${f.maxOpen - f.open} slots free` },
          ...f.screens.map((s) => ({ k: s.name, v: lakh(s.invested), sub: `${s.open} open` })),
        ] },
      { id: 'rules', label: 'Rules', lead: 'Tap a rule to see what it does now, what the record shows, and what is being tested.',
        items: [
          { id: 'session', title: 'Runs and holding time', badge: { text: 'Changed 29 Dec', tone: 'up' }, now: 'Each screen runs weekly, from Friday’s close. An entry fills at the signal close and is held up to one calendar month after the latest run that lists it.', found: 'Most closes so far are the one-month limit, and 9 of 16 of those names were bought back 1 to 5 sessions later because the screen still listed them, costing ₹7,015 in charges. A two-month limit for every entry leaves most entries unresolved in the replay.', suggest: 'Changed on 28 Dec 2026, on your yes: from 29 Dec a name the screen still lists is kept at the one-month limit instead of being sold and bought back; its month counts from the latest run that lists it.', table: pick(['Rules as they are (replayed)', 'Two-month limit instead of one']) },
          { id: 'size', title: 'Position size', badge: { text: 'Changed 29 Dec', tone: 'up' }, now: '₹5 lakh a position and at most 20 open from 29 Dec 2026; ₹3.3 lakh and 30 before.', found: 'On the same entries, ₹5 lakh made +₹1,35,472 against +₹88,942, with about ₹81 lakh in use on average against ₹53 lakh. The deepest fall (₹3.9 lakh against ₹2.6 lakh) and the worst trade (−₹84,799 against −₹55,626) grew in step. Sizing by stop distance did worse here: no closed entry has hit a stop, so the stop says little about risk.', suggest: 'Switched on your yes from the 2 Jan run. 20 × ₹5 lakh is the ₹1 crore, so the book cannot run short of cash.' },
          { id: 'entry', title: 'Entry', badge: { text: 'Keep', tone: 'up' }, now: 'Up to five listed names per screen per week, ₹5 lakh each from 29 Dec 2026, at most four in one sector and no second position in a held name.', found: 'Entries fill on the signal close, so there is no gap to skip. The old cap of 30 open was never reached. Names outside each screen’s top five did about −0.1% over the next month against +3.7% for those taken, where prices exist. Tripwire’s 10-session bar after a stop and its cap of two names from one sector a night were replayed here and changed nothing: no screen has listed more than two names from one sector in a run, and no stopped name came back within 10 sessions.', suggest: 'No change. Both would only copy the live book, so they are not recorded as shadows.' },
          { id: 'stop', title: 'Stop loss', badge: { text: 'On shadow', tone: 'warn' }, now: 'Fixed stops 15% to 20% below entry; Quality + Momentum trails 25% below its highest close.', found: 'On the three screens no entry has hit a stop yet. A 12% trailing stop improved the replay, mostly on Quality + Momentum.', suggest: 'The 12% trailing stop is recorded as a shadow.', table: pick(['Rules as they are (replayed)', '12% trailing stop for every screen', '10% fixed stop for every screen']) },
          { id: 'booking', title: 'Profit booking', badge: { text: 'On shadow', tone: 'warn' }, now: 'Targets: Piotroski 20%, Quality + Momentum 30%, Conservative Quality 15%.', found: 'No target has been reached inside the month. A 10% target was the largest single improvement in the replay.', suggest: 'The 10% target is recorded as a shadow.', table: pick(['Rules as they are (replayed)', 'Profit target 10% for every screen', 'Profit target 8% for every screen']) },
          { id: 'tripwire', title: "Tripwire's trade rules", badge: { text: 'Not better here', tone: 'down' }, now: 'Fixed percentage stops and targets, one-month limit, exit when the screen drops a name.', found: `Tripwire's rules (a stop at 2.5 times the daily range, half sold at 1.5R, 20 sessions, a 10-session bar after a stop) made ${sinr(sum(twr))} on these entries against ${sinr(sum(base))} for the rules as they are. These shares swing more than Tripwire's, so 6 of 36 entries were refused for a stop wider than 12%, and the tighter stops were hit more often.`, suggest: 'Keep the percentage rules. The 10% target and 12% trailing stop are recorded as shadows, alone and together.', table: pick(['Rules as they are (replayed)', "Tripwire's trade rules: 2.5 ATR stop, half at 1.5R, 20 sessions", "Tripwire's trade rules without half booking", '10% target, 12% trailing stop, no drop exit']) },
          { id: 'exit', title: 'Exit when the screen drops a name', badge: { text: 'Mixed', tone: 'warn' }, now: 'Piotroski, Quality + Momentum and Conservative Quality exit when the weekly run drops the name.', found: `Drop exits so far: ${exitsAll['Left the list']?.[0] ?? 0} entries, ${sinr(exitsAll['Left the list']?.[1] ?? 0)}. Never exiting on a drop helped Conservative Quality and hurt Piotroski in the replay.`, suggest: 'No change yet; the effect splits by screen and the sample is small.', table: pick(['Rules as they are (replayed)', 'Never exit when the screen drops a name']) },
        ] },
      { id: 'tests', label: 'Back-test', lead: 'Each change replayed on the same entries, one at a time.', table: tests },
    ],
    caveat: 'Seven weekly runs and a few dozen entries: every figure here is a small sample, and changes chosen on this data will look better on it than they will forward. Paper only, not advice.',
  };
}
