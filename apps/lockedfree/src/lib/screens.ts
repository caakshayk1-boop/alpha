/** The four screens: their definitions (id, name, version, and the short description the site prints) and the shared result types
 *  every screen run produces. THE ENGINES ARE NOT HERE. The screens that run in production are the feed evaluations in
 *  feedscreens.ts, at the ADR-015 (v2) thresholds; methodology.ts carries the same rules as the published prose.
 *  The statement-based engines that used to live in this file ran the BUILD-PLAN §5 (v1) thresholds — Piotroski passing at 8 of 9,
 *  Magic Formula top 15 over a ₹1,000 cr floor, Quality+Momentum at 15% ROCE and top-fifth momentum, Conservative at 0.5 debt/equity
 *  and 15% ROCE — while their labels described v2. They were retired on 5 Dec 2026 (audit finding F1) so that no code path can apply
 *  v1 rules under v2 labels. Changing a definition here (id, name, version, short) changes what the site prints and needs an ADR. */
export interface Year { fy: number; revenue?: number; gross_profit?: number; net_income?: number; cfo?: number; total_assets?: number; long_term_debt?: number;
  current_assets?: number; current_liabilities?: number; shares?: number; ebit?: number; net_fixed_assets?: number; equity?: number; total_debt?: number; cash?: number }
export interface Company { symbol: string; name?: string; sector?: string; mcap_cr?: number; years: Year[];   // newest first; values in rupees crore except shares
  close?: number; ma200?: number; mom_12_1?: number /* % */ }
export interface RuleResult { id: string; label: string; pass: boolean | null; value: string; threshold: string }
export interface StockResult { symbol: string; rules: RuleResult[]; scorable: boolean; passes: boolean; failed: RuleResult[]; score?: number }
export interface ScreenRun { screen_id: string; passed: string[]; /** v2: the screen's list, its best passers by score, at most 5 */ listed?: string[]; near_miss: { symbol: string; failed_rule: string; gap: string }[]; refused: string[]; not_scorable: string[]; universe_n: number; /** the screen's own universe after its own cuts (feed screens: the scorable count; Magic Formula: its eligible pool after the ₹5,000 cr cut and the source exclusions). Absent on runs filed before it was recorded. */ judged_n?: number; detail: Record<string, StockResult> }
export interface ScreenDef { id: string; name: string; version: number; short: string }

export const PIOTROSKI: ScreenDef = { id: 'piotroski', name: 'Piotroski F-Score', version: 2, short: 'Nine yes/no tests of improving financial health. All nine must pass, on a liquid stock in an uptrend.' };
export const MAGIC: ScreenDef = { id: 'magic-formula', name: 'Magic Formula', version: 2, short: 'Cheap and productive: ranks large, liquid stocks by earnings yield plus return on capital. The best 10 pass.' };
export const QUALITY_MOMENTUM: ScreenDef = { id: 'quality-momentum', name: 'Quality + Momentum', version: 2, short: 'High-return, fast-growing companies whose price is already in the top tenth for momentum. All five rules must hold.' };
export const CONSERVATIVE: ScreenDef = { id: 'conservative-quality', name: 'Conservative Quality', version: 2, short: 'Almost no debt, three years of 30%+ returns, profit fully backed by cash. Often very few names, sometimes none.' };
export const SCREENS: ScreenDef[] = [PIOTROSKI, MAGIC, QUALITY_MOMENTUM, CONSERVATIVE];
/** Screens the owner has paused (28 Dec 2026, after the two-month review: "magic formula, pause … both should be paused and closed … imagining they
 *  did not exist"). A paused screen runs no more, opens nothing, and its open calls close at the first session close on or after `on`. Its rows stay in the
 *  stored ledger file; every page reads the ledger through `withoutPaused` (ledger.ts), so the site shows the book as if the screen never ran. */
export const PAUSED: Record<string, { on: string; why: string }> = {
  'magic-formula': { on: '2026-12-28', why: 'Paused and closed by the owner on 28 Dec 2026 after the two-month review: none of its five closed calls made money.' },
};
export const ACTIVE_SCREENS: ScreenDef[] = SCREENS.filter((s) => !PAUSED[s.id]);
