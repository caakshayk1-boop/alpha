/* Rulebook app: the build-time snapshot the app island starts from. Every figure comes from the Rulebook's own
   modules — the same ones the Ledger console, Entries, Screens and Record pages read — gathered into one object. */
import { datedMove } from '@askakshay/ui/components/price-list.ts';
import { lastClose } from '../lib/display-prices.ts';
import { ledger, markFn, prices } from '@rb/data.ts';
import { callModels } from '@rb/callpage.ts';
import { tradeRows, heroSeries, closedStats } from '@rb/view.ts';
import { ruleText } from '@rb/exitrules.ts';
import { ACTIVE_SCREENS as SCREENS } from '@rb/screens.ts';
import { paperPnl } from '../lib/paper-pnl.ts';
import { reconcileAccount } from '../lib/record-trust.ts';
import type { RbData } from './logic.ts';
import { rulebookSmart } from '../lib/pnl-smart.ts';
import { rulebookFacts, rulebookReview } from '../lib/review.ts';
import { shadowResults } from '@rb/shadow.ts';

const DAY = 86_400_000;
export function appData(): RbData {
  const L = ledger(), mark = markFn();
  const rows = tradeRows(L, mark);
  const { inputs } = paperPnl();
  const bridge = reconcileAccount(L, inputs);
  const source = new Map(inputs.map((m) => [m.id, m]));
  const exact = bridge?.status === 'tied';
  const hrefOf = new Map(callModels(L, mark, prices).map((c) => [c.pick.id, `/call/${c.slug}/`]));
  const pts = heroSeries(L, 'all'); const last = pts.at(-1);
  const isNew = (d: string | null) => !!d && !!L.as_of && (Date.parse(L.as_of) - Date.parse(d)) / DAY >= 0 && (Date.parse(L.as_of) - Date.parse(d)) / DAY <= 7;
  const open = rows.filter((t) => t.status === 'open').map((t) => ({ id: t.id, sym: t.symbol, screen: t.screen_id, entry: t.entry, entryPx: t.entry_px, closeMove:datedMove(lastClose(t.symbol),t.last,source.get(t.id)?.markDay), qty: t.qty, invested: t.invested, last: t.last, markDay: source.get(t.id)?.markDay ?? null, lastFillDay: source.get(t.id)?.fills.map((f) => f.date).sort().at(-1) ?? null, stop: t.stop, target: t.target, exitBy: t.exit_by, pnl: t.pnl, pct: t.pct, href: hrefOf.get(t.id) ?? null, isNew: isNew(t.entry) }))
    .sort((a, b) => (a.exitBy ?? '9').localeCompare(b.exitBy ?? '9') || a.sym.localeCompare(b.sym));
  const closed = rows.filter((t) => t.status === 'closed' && t.pnl != null && t.exit).map((t) => ({ sym: t.symbol, screen: t.screen_id, exit: t.exit!, pnl: t.pnl!, pct: t.pct, reason: t.reason, href: hrefOf.get(t.id) ?? null }))
    .sort((a, b) => b.exit.localeCompare(a.exit) || a.sym.localeCompare(b.sym));
  const st = closedStats(rows);
  const latest = (id: string) => [...L.runs].filter((r) => r.screen_id === id).sort((a, b) => a.run_date.localeCompare(b.run_date)).at(-1);
  return {
    asOf: L.as_of, capital: L.config.capital ?? null,
    pnl: { ...rulebookSmart().brief, href: '/calls/#paper-pnl' },
    account: { equity: exact ? bridge?.equity ?? null : bridge?.filedEquity ?? null, exact, cash: bridge?.cash ?? null, shares: bridge?.markedValue ?? null, sinceStart: last?.ret ?? null, bench: last?.bench ?? null, bookedNet: bridge?.bookedNet ?? null, openNet: bridge?.openNet ?? null },
    curve: pts.map((p) => ({ d: p.date, ret: p.ret, bench: p.bench })),
    screens: SCREENS.map((s) => {
      const sRows = rows.filter((t) => t.screen_id === s.id); const nets = sRows.flatMap((t) => (t.pnl != null ? [t.pnl] : []));
      const run = latest(s.id);
      return { prices: (run ? run.listed ?? run.passed : []).map(lastClose), id: s.id, name: s.name, short: s.short, rule: ruleText(s.id), open: sRows.filter((t) => t.status === 'open').length, net: nets.length ? Math.round(nets.reduce((a, x) => a + x, 0) * 100) / 100 : null, listed: run ? (run.listed ?? run.passed).length : null, runDate: run?.run_date ?? null };
    }),
    open, waiting: rows.filter((t) => t.status === 'pending').map((t) => ({ sym: t.symbol, screen: t.screen_id })), closed,
    stats: { n: st.n, wins: st.wins, best: st.best, worst: st.worst, avgHold: st.avgHold },
    review: rulebookReview(rulebookFacts(rows, SCREENS, ruleText, L.config, L.as_of, [...L.runs].map((r) => r.run_date).sort()[0] ?? null), shadowResults(L, prices, (p) => rows.find((t) => t.id === p.id)?.pnl ?? null)),
  };
}
