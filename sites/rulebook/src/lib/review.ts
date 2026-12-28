/* The two-month review for the Rulebook (28 Dec 2026, owner: "complete analysis of trades & rules … same for lockedfree").
   LIVE figures come from the ledger's own trade rows (tradeRows, the same selector every Rulebook page reads) at each build.
   The rule back-test is DATED: replayed once on 28 Dec 2026 on daily closes to the 24 Dec 2026 close (the close-based replay
   lands within ₹6,200 of the ledger's own −₹1,17,941 for the same 46 entries). Nothing here changes a rule. */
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

/* DATED: each change replayed on daily closes for all 46 entries to the 24 Dec 2026 close; ₹ after an approximate 0.12% for charges. */
const TESTS: { change: string; total: number; cq: number; mf: number; pi: number; qm: number; read: Tone }[] = [
  { change: 'Rules as they are (replayed)', total: -111788, cq: -87136, mf: -210615, pi: 97844, qm: 88119, read: undefined },
  { change: 'Profit target 10% for every screen', total: -22790, cq: -42623, mf: -164541, pi: 84260, qm: 100115, read: 'up' },
  { change: 'Profit target 8% for every screen', total: -56924, cq: -60909, mf: -173575, pi: 94899, qm: 82661, read: 'up' },
  { change: '12% trailing stop for every screen', total: -71906, cq: -82480, mf: -187714, pi: 97844, qm: 100444, read: 'up' },
  { change: '10% fixed stop for every screen', total: -85342, cq: -87136, mf: -186727, pi: 97844, qm: 90677, read: 'up' },
  { change: 'Never exit when the screen drops a name', total: -93176, cq: -13218, mf: -210615, pi: 56508, qm: 74149, read: 'warn' },
  { change: 'Two-month limit instead of one', total: -112273, cq: -126159, mf: -221108, pi: 149728, qm: 85267, read: 'warn' },
];

export function rulebookReview(f: ReturnType<typeof rulebookFacts>): Review {
  const S = (id: string) => f.screens.find((s) => s.id === id)!;
  const tot = (s: ScreenFacts) => s.realised + s.openPnl;
  const all = f.screens.reduce((a, s) => a + tot(s), 0);
  const VERDICT: Record<string, { text: string; tone: Tone }> = { piotroski: { text: 'Keep', tone: 'up' }, 'quality-momentum': { text: 'Keep', tone: 'up' }, 'conservative-quality': { text: 'Watch', tone: 'warn' }, 'magic-formula': { text: 'Pause', tone: 'down' } };
  const mf = S('magic-formula');
  const exitsAll: Record<string, [number, number]> = {};
  for (const s of f.screens) for (const [k, n] of Object.entries(s.exits)) { const e = (exitsAll[k] ??= [0, 0]); e[0] += n; e[1] += s.exitPnl[k] ?? 0; }
  const exitLine = Object.entries(exitsAll).sort((a, b) => b[1][0] - a[1][0]).map(([k, [n, v]]) => `${k}: ${n} (${sinr(v)})`).join(' · ');
  const screensT: ReviewTable = {
    head: ['Screen', 'Closed', 'Won', 'Booked', 'Open P&L', 'In use', 'Read'],
    rows: f.screens.map((s) => ({ key: s.id, cells: [s.name, String(s.closed), s.closed ? `${s.wins} of ${s.closed}` : '—', sinr(s.realised), sinr(s.openPnl), lakh(s.invested), VERDICT[s.id]?.text ?? '—'], tones: [undefined, undefined, undefined, tone(s.realised), tone(s.openPnl), undefined, VERDICT[s.id]?.tone] })),
    note: 'After charges, from the ledger. Booked is closed entries; open P&L is the open entries at the latest close.',
  };
  const tests: ReviewTable = {
    head: ['Change', 'All', 'Cons. Quality', 'Magic F.', 'Piotroski', 'Qual + Mom'],
    rows: TESTS.map((x, i) => ({ key: String(i), strong: i === 0, cells: [x.change, sinr(x.total), sinr(x.cq), sinr(x.mf), sinr(x.pi), sinr(x.qm)], tones: [undefined, i ? (x.read ?? tone(x.total - TESTS[0].total)) : tone(x.total), tone(x.cq), tone(x.mf), tone(x.pi), tone(x.qm)] })),
    note: 'Replayed on daily closes for all 46 entries to the 24 Dec 2026 close, with about 0.12% for charges. Dated: it does not update by itself.',
  };
  const pick = (names: string[]): ReviewTable => ({ ...tests, rows: tests.rows.filter((r) => names.includes(r.cells[0])) });
  return {
    title: 'Two-month review',
    basis: `Every weekly run from ${dmy(f.start)} to the ${dmy(f.asOf)} close. Ledger figures update each night; the rule back-test is dated 24 Dec 2026.`,
    tabs: [
      { id: 'verdict', label: 'Verdict',
        lead: `Two screens make money and two lose it. Magic Formula alone stands at ${sinr(tot(mf))} against ${sinr(all)} for the whole book, and no entry has reached its profit target inside the one-month limit.`,
        facts: [
          { k: 'Book P&L, booked and open', v: sinr(all), tone: tone(all), sub: 'After charges, paper' },
          { k: 'Capital in use now', v: lakh(f.invested), sub: `${pct(f.invested, f.capital)}% of ${lakh(f.capital)} · ${f.open} of ${f.maxOpen} slots` },
          { k: 'Best screen', v: [...f.screens].sort((a, b) => tot(b) - tot(a))[0].name, tone: 'up', sub: sinr(tot([...f.screens].sort((a, b) => tot(b) - tot(a))[0])) },
          { k: 'Magic Formula', v: sinr(tot(mf)), tone: tone(tot(mf)), sub: `${mf.wins} of ${mf.closed} closes won` },
        ],
        items: [
          { id: 'v1', title: 'Pause Magic Formula', badge: { text: 'Pause', tone: 'down' }, now: 'Magic Formula takes up to five names a week at ₹3.3 lakh each, a 15% stop, a 15% target, and holds even when the screen drops the name.', found: `${mf.wins} of its ${mf.closed} closes won and ${mf.exits['Stop hit'] ?? 0} ended at the stop; its open entries stand at ${sinr(mf.openPnl)}. Without it the book would stand at ${sinr(all - tot(mf))} instead of ${sinr(all)}.`, suggest: 'Stop new Magic Formula entries and let the open ones run out under their rule. Five closes is a tiny sample, so revisit at 30.' },
          { id: 'v2', title: 'Lower the profit target', badge: { text: 'Test', tone: 'warn' }, now: 'Targets are 15% to 30% and nothing may be held past one month.', found: 'No entry has reached its target. In a month the median best close was between +0.3% and +7.3% by screen. A 10% target turned the replayed book from −₹1.12 lakh to −₹23 thousand, mostly by banking gains that later faded.', suggest: 'Shadow a 10% target for a month alongside the current rule before switching.' },
          { id: 'v3', title: 'Keep the one-month limit', badge: { text: 'Keep', tone: 'up' }, now: 'Every entry leaves after one calendar month at the latest.', found: 'The time exit closed most entries and booked the gains. Holding every closed entry to 24 Dec instead would have made about ₹20,600 less.', suggest: 'No change.' },
        ] },
      { id: 'screens', label: 'Screens', lead: 'Which screen earns, which holds capital, and what to do with each.', table: screensT, after: `Exits so far, by reason: ${exitLine}.` },
      { id: 'capital', label: '₹1 crore book',
        lead: `The book is ₹${(f.capital / 1e7).toLocaleString('en-IN')} crore with ${lakh(f.ticket)} a position, at most ${f.maxOpen} open and ${f.sectorCap} in one sector. A full book would put ${lakh(f.ticket * f.maxOpen)} to work, more than the capital, so the cash runs out before the slots do.`,
        facts: [
          { k: 'In use now', v: lakh(f.invested), sub: `${pct(f.invested, f.capital)}% of the capital` },
          { k: 'Cash not in use', v: lakh(f.capital - f.invested), sub: `${f.maxOpen - f.open} slots free` },
          ...f.screens.map((s) => ({ k: s.name, v: lakh(s.invested), sub: `${s.open} open` })),
        ] },
      { id: 'rules', label: 'Rules', lead: 'Tap a rule to see what it does now, what the record shows, and the suggested change.',
        items: [
          { id: 'session', title: 'Runs and holding time', badge: { text: 'Keep', tone: 'up' }, now: 'Each screen runs weekly, from Friday’s close. An entry fills at the signal close and is held for at most one calendar month.', found: 'Most closes so far are the one-month limit. Holding them longer would not have helped up to 24 Dec, and a two-month limit leaves most entries unresolved in the replay.', suggest: 'No change. Revisit after the first two-month window can be measured, in late January.', table: pick(['Rules as they are (replayed)', 'Two-month limit instead of one']) },
          { id: 'entry', title: 'Entry', badge: { text: 'Keep', tone: 'up' }, now: 'Up to five listed names per screen per week, ₹3.3 lakh each, at most four in one sector and no second position in a held name.', found: 'Entries fill on the signal close, so there is no gap to skip. The cap of 30 open has not been reached.', suggest: 'No change.' },
          { id: 'stop', title: 'Stop loss', badge: { text: 'Test tighter', tone: 'warn' }, now: 'Fixed stops 15% to 20% below entry; Quality + Momentum trails 25% below its highest close.', found: 'Only Magic Formula has hit a stop. A 12% trailing stop for every screen improved the replay by about ₹40,000, mostly on Magic Formula and Quality + Momentum.', suggest: 'Shadow a 12% trailing stop alongside the current rule.', table: pick(['Rules as they are (replayed)', '12% trailing stop for every screen', '10% fixed stop for every screen']) },
          { id: 'trail', title: 'Trailing stop', badge: { text: 'Test', tone: 'warn' }, now: 'Only Quality + Momentum trails, 25% below the highest close.', found: 'At 25% the trail never came into play inside a month. A 12% trail helped in the replay.', suggest: 'Test a 12% trail for all screens, on paper first.', table: pick(['Rules as they are (replayed)', '12% trailing stop for every screen']) },
          { id: 'booking', title: 'Profit booking', badge: { text: 'Test change', tone: 'warn' }, now: 'Targets: Piotroski 20%, Magic Formula 15%, Quality + Momentum 30%, Conservative Quality 15%.', found: 'No target has been reached. Only 6 of 42 priced entries closed at even half their target within the month.', suggest: 'Shadow a 10% target for every screen. It was the largest single improvement in the replay.', table: pick(['Rules as they are (replayed)', 'Profit target 10% for every screen', 'Profit target 8% for every screen']) },
          { id: 'exit', title: 'Exit when the screen drops a name', badge: { text: 'Mixed', tone: 'warn' }, now: 'Piotroski, Quality + Momentum and Conservative Quality exit when the weekly run drops the name; Magic Formula holds.', found: `Drop exits so far: ${exitsAll['Left the list']?.[0] ?? 0} entries, ${sinr(exitsAll['Left the list']?.[1] ?? 0)}. Never exiting on a drop helped Conservative Quality and hurt Piotroski in the replay.`, suggest: 'No change yet; the effect splits by screen and the sample is seven exits.', table: pick(['Rules as they are (replayed)', 'Never exit when the screen drops a name']) },
        ] },
      { id: 'tests', label: 'Back-test', lead: 'Each change replayed on the same entries, one at a time.', table: tests },
    ],
    caveat: 'Seven weekly runs, 46 entries and 28 closes: every figure here is a small sample, and changes chosen on this data will look better on it than they will forward. Paper only, not advice. No rule changes until you say so.',
  };
}
