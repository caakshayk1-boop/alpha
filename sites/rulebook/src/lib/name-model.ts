/** One name, as the rule remembers it (5 Dec 2026): every paper call the ledger holds on the name
 *  (from callpage.ts' callModels — the same models the call pages and the entries table render, so
 *  this page cannot disagree with them) and the name's standing in the current feed's screen runs
 *  (feedscreens' runsFor — the published rule checks, evaluated on the current feed at build time).
 *  The page set is the ledger's names plus every name on a screen's current passed list; a passed
 *  name the ledger has not called yet gets a checks-only page that says so plainly. A name in
 *  neither set has no page: the rule has nothing to say about it, and inventing a stance is not
 *  an option. */
import { ledger, markFn, prices } from '@rb/data.ts';
import { callModels } from '@rb/callpage.ts';
import { feedAvailable, loadFeed } from '@rb/feed.ts';
import { runsFor } from '@rb/feedscreens.ts';
import { SCREENS } from '@rb/screens.ts';

export const nameSlug = (s: string) => s.replace(/&/g, '_');
export const nameHref = (sym: string) => `/name/${nameSlug(sym)}/`;

export interface NameCall {
  slug: string; screenName: string; status: string; listed: string; headline: string;
  entryDate: string | null; entryPx: number | null; exitDate: string | null; exitPx: number | null;
  reason: string; r: number | null; stop: number | null; target: number | null;
}
export interface RuleCheck { label: string; pass: boolean | null; value: string; threshold: string }
export interface ScreenChecks { screenId: string; screenName: string; state: 'passes' | 'fails' | 'not-scorable' | 'not-judged'; passed: number; total: number; rules: RuleCheck[] }
export interface ChartLevelOut { value: number; label: string; tone: 'entry' | 'stop' | 'target' }
export interface ChartMarkerOut { date: string; label: string; tone: 'entry' | 'exit' | 'info' }
export interface NameModel {
  sym: string; company: string | null; calls: NameCall[];
  levels: ChartLevelOut[]; markers: ChartMarkerOut[];
  checks: ScreenChecks[] | null; feedAsOf: string | null; ledgerAsOf: string | null;
}

const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const screenName = (id: string) => SCREENS.find((s) => s.id === id)?.name ?? id;

let cache: { symbols: string[]; bySym: Map<string, NameModel> } | null = null;
function build() {
  const L = ledger();
  const models = callModels(L, markFn(), prices);
  const feed = feedAvailable() ? loadFeed() : null;
  const runs = feed ? runsFor(feed) : null;
  const syms = new Set<string>();
  for (const p of L.picks) syms.add(p.symbol);
  if (runs) for (const run of runs) for (const s of run.passed) syms.add(s);
  const bySym = new Map<string, NameModel>();
  for (const sym of syms) {
    const calls: NameCall[] = models.filter((c) => c.pick.symbol === sym).map((c) => ({
      slug: c.slug, screenName: c.screenName, status: c.pick.status, listed: c.firstListed, headline: c.headline,
      entryDate: c.row.entry, entryPx: c.row.entry_px, exitDate: c.row.exit, exitPx: c.row.exit_px,
      reason: c.row.reason, r: c.row.r, stop: c.row.stop, target: c.row.target,
    })).sort((a, b) => b.listed.localeCompare(a.listed));
    const markers: ChartMarkerOut[] = [];
    for (const c of calls) {
      if (c.entryDate) markers.push({ date: c.entryDate, label: `Entry · ${c.screenName}`, tone: 'entry' });
      if (c.exitDate) markers.push({ date: c.exitDate, label: `Exit · ${c.reason}`, tone: 'exit' });
    }
    /* The drawn levels belong to the live call when there is one (an open or waiting entry), else
     * to the most recent call — the stop and target the rule actually attached, from the ledger row. */
    const primary = calls.find((c) => c.status === 'open' || c.status === 'pending') ?? calls[0] ?? null;
    const levels: ChartLevelOut[] = primary ? [
      ...(fin(primary.entryPx) ? [{ value: primary.entryPx, label: 'Entry', tone: 'entry' as const }] : []),
      ...(fin(primary.stop) ? [{ value: primary.stop, label: 'Stop', tone: 'stop' as const }] : []),
      ...(fin(primary.target) ? [{ value: primary.target, label: 'Target', tone: 'target' as const }] : []),
    ] : [];
    const checks: ScreenChecks[] | null = runs ? runs.map((run) => {
      const d = run.detail[sym];
      if (!d) return { screenId: run.screen_id, screenName: screenName(run.screen_id), state: 'not-judged' as const, passed: 0, total: 0, rules: [] };
      return {
        screenId: run.screen_id, screenName: screenName(run.screen_id),
        state: !d.scorable ? 'not-scorable' as const : d.passes ? 'passes' as const : 'fails' as const,
        passed: d.rules.filter((x) => x.pass === true).length, total: d.rules.length,
        rules: d.rules.map((x) => ({ label: x.label, pass: x.pass, value: x.value, threshold: x.threshold })),
      };
    }) : null;
    const row = feed?.bySym.get(sym) as Record<string, unknown> | undefined;
    bySym.set(sym, {
      sym, company: typeof row?.name === 'string' ? row.name : typeof row?.company === 'string' ? row.company : null,
      calls, levels, markers: markers.sort((a, b) => a.date.localeCompare(b.date)),
      checks, feedAsOf: feed?.asOf ?? null, ledgerAsOf: L.as_of ?? null,
    });
  }
  return { symbols: [...syms].sort(), bySym };
}
const built = () => (cache ??= build());
export const nameSymbols = () => built().symbols;
export const nameModel = (sym: string) => built().bySym.get(sym) ?? null;
