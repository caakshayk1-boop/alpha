/** Every paper position in one share, as facts for the summary under its chart (packages/ui position.ts) and for the other apps
 *  (/data/positions.json). Fills, levels, reasons and results come from the ledger through callModels and tradeRows, the same rows
 *  the call pages and the Record print. A name that passed a screen's latest run without being bought is listed with the reason. */
import type { PaperPosition } from '@askakshay/ui/position';
import { ledger, markFn, prices } from '@rb/data.ts';
import { callModels } from '@rb/callpage.ts';
import { ACTIVE_SCREENS as SCREENS } from '@rb/screens.ts';
import { paperPnl } from './paper-pnl.ts';

const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const slug = (s: string) => s.replace(/&/g, '_');
type Run = { screen_id: string; run_date: string; passed: string[]; listed?: string[]; taken?: string[]; skipped?: { symbol: string; why: string }[] };
let cache: Map<string, PaperPosition[]> | null = null;
function build(): Map<string, PaperPosition[]> {
  const L = ledger(), runs = L.runs as unknown as Run[], out = new Map<string, PaperPosition[]>(), marks = new Map(paperPnl().inputs.map((m) => [m.id, m]));
  const push = (sym: string, p: PaperPosition) => { const a = out.get(sym); if (a) a.push(p); else out.set(sym, [p]); };
  const def = (id: string) => SCREENS.find((s) => s.id === id);
  const why = (screen: string, sym: string, day: string): [string, string][] => {
    const s = def(screen), run = runs.find((r) => r.screen_id === screen && r.run_date === day), at = run?.listed?.indexOf(sym) ?? -1, rows: [string, string][] = [];
    if (s) rows.push(['The screen', s.short]);
    if (run) rows.push(['That run', at >= 0 ? `${run.passed.length} ${run.passed.length === 1 ? 'share' : 'shares'} passed; this one was number ${at + 1} of the ${run.listed!.length} listed` : `${run.passed.length} ${run.passed.length === 1 ? 'share' : 'shares'} passed`]);
    return rows;
  };
  for (const c of callModels(L, markFn(), prices)) {
    const p = c.pick, r = c.row, sym = p.symbol; if (p.status === 'voided') continue;
    const base = { id: p.id, book: 'Rulebook' as const, rule: c.screenName, signal: p.first_listed_run, why: why(p.screen_id, sym, p.first_listed_run), href: `/call/${c.slug}/` };
    const entry = r.entry && fin(r.entry_px) ? { day: r.entry, px: r.entry_px } : null, held = { qty: r.qty, put: fin(r.invested) ? Math.round(r.invested) : null };
    if (p.status === 'pending' || !entry) push(sym, { ...base, state: 'waiting' });
    else if (p.status === 'closed' && r.exit) push(sym, { ...base, ...held, state: 'closed', entry, exit: { day: r.exit, px: r.exit_px, why: r.reason }, result: { pct: r.pct, r: r.r, money: r.pnl } });
    else if (p.status === 'open') {
      const m = marks.get(p.id), rule = p.rule as { trailing?: boolean; stop_pct?: number; exit_on_drop?: boolean } | undefined;
      const notes = [rule?.trailing ? `The stop follows ${rule.stop_pct}% below the highest close` : '', rule?.exit_on_drop ? 'It is also sold if the screen drops it' : ''].filter(Boolean);
      push(sym, { ...base, ...held, state: 'open', entry, stop: r.stop, stopNote: notes.length ? notes.join('. ') : null, targets: fin(r.target) ? [{ px: r.target }] : [], lastDay: r.exit_by, mark: fin(r.last) && m?.markDay ? { px: r.last, day: m.markDay } : null });
    }
  }
  for (const s of SCREENS) {
    const run = runs.filter((r) => r.screen_id === s.id).sort((a, b) => a.run_date.localeCompare(b.run_date)).at(-1); if (!run) continue;
    for (const k of run.skipped ?? []) {
      if ((out.get(k.symbol) ?? []).some((p) => p.rule === s.name && (p.state === 'open' || p.state === 'waiting'))) continue;
      push(k.symbol, { id: `${s.id}:${k.symbol}:${run.run_date}:passed`, book: 'Rulebook', rule: s.name, state: 'missed', signal: run.run_date, note: k.why, why: why(s.id, k.symbol, run.run_date), href: `/name/${slug(k.symbol)}/` });
    }
  }
  return out;
}
export const allPositions = () => (cache ??= build());
export const symPositions = (sym: string): PaperPosition[] => allPositions().get(sym) ?? [];
