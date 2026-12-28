/** Two active factor engines (and two retired), each a published idea turned into fixed, pre-stated rules over the screen. They rank; they do not predict.
 *
 *  MOM  Momentum. Twelve-month return skipping the latest month (Jegadeesh and Titman 1993), with nearness to the 52-week
 *       high (George and Hwang 2004), only above the 200-day average and ahead of the Nifty.
 *  QLT  Quality at a fair price. Greenblatt's Magic Formula rank (return on capital and earnings yield), the Piotroski F-score
 *       (2000) and return on capital (Novy-Marx 2013), only above the 200-day average so a cheap falling stock is not bought.
 *  LVT  Steady uptrend. The low-volatility anomaly (Ang, Hodrick, Xing and Zhang 2006; Frazzini and Pedersen 2014) with a
 *       trend filter (Faber 2007): calm stocks that are still rising.
 *
 *  Honest status: that evidence comes from other markets and periods. Tripwire has NOT backtested these on Indian prices, and the
 *  repository's earlier engines failed their walk-forward tests, so nothing here is claimed to work. The paper tracker is the test.
 *  Missing data is never a pass. Ranks are percentiles inside the eligible set, not probabilities. */
import type { Row } from './screen.ts';
import { CURRENT_RULES, eligibleUnder, rulesFor, stepsFor, type RulesId } from './rules.ts';
import { isFinancialSector, eligibilityOf, riskGradeOf, topicOf, RISK_NAME } from './eligibility.ts';

export type EngineId = 'MOM' | 'QLT' | 'LVT' | 'ST';
export type Q = Row & { r6m?: number | null; r1y?: number | null; sd1y?: number | null; atr_pct?: number | null; piotroski?: number | null; mf?: { rank?: number; of?: number } | null };
const n = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

export interface EngineDef { /** set when an engine has stopped making picks: its record stays, its rules stay, nothing new is written */ retired?: string; /** why it was retired, as the book says it */ retiredWhy?: string; id: EngineId; name: string; line: string; theory: string; horizon: number; atrMult: number; maxStopPct: number; top: number; perSector: number; how: string[] }
export const ENGINES: EngineDef[] = [
  { id: 'ST', retired: '2026-12-28', retiredWhy: 'The owner paused and closed it on 28 Dec 2026 after the two-month review (+0.2R over 137 picks). Its rows stay in the stored file and are left out of every figure.', name: 'Short-Term', line: 'A confirmed turn near the 20-day support proxy', horizon: 10, atrMult: 1.5, maxStopPct: 8, top: 5, perSector: 2, theory: 'Rule-based forward test; no published back-test', how: ['Three outputs: short-term trend, support retest, and daily RSI confirmation.', 'Liquid universe and maximum 8% stop; minimum agreement is independently configurable.', 'Up to 10 sessions; stop 1.5 ATR below the signal close. Short-term means long-only, not short-selling.'] },
  { id: 'MOM', name: 'Momentum', line: 'Twelve-month winners, ignoring the last month', horizon: 20, atrMult: 2.5, maxStopPct: 12, top: 5, perSector: 2,
    theory: 'Jegadeesh and Titman (1993); George and Hwang (2004)',
    how: ['Score: 70% rank of the 12-month return skipping the latest month, 30% rank of nearness to the 52-week high. A pick needs a score of 90 or more out of 100.', 'All of these must hold at the close: above the 50-day average, with the 50-day above the 200-day; within 15% of the 52-week high; daily RSI from 50 to 75, both ends included; ahead of the Nifty over 3 months.', 'At most eight picks a night, two per sector, best score first. Held up to 20 sessions. Stop 2.5 ATR below the signal close; skipped if that is more than 12% away.'] },
  { id: 'QLT', name: 'Quality at a fair price', line: 'Profitable, cheap on earnings, not falling', horizon: 60, atrMult: 3, maxStopPct: 15, top: 5, perSector: 2,
    theory: 'Greenblatt (2005); Piotroski (2000); Novy-Marx (2013)',
    how: ['Score: 50% Magic Formula rank, 30% Piotroski score, 20% median return on capital. A pick needs a score of 90 or more out of 100.', 'All of these must hold: Piotroski score 7 or more; median ROCE 15% or more; debt to equity 1 or less; Magic Formula rank in the upper half; close above both its 50-day and 200-day averages. The financial sector is left out, as the Magic Formula leaves it out.', 'At most eight picks a night, two per sector, best score first. Held up to 60 sessions. Stop 3 ATR below the signal close; skipped if that is more than 15% away.'] },
  { id: 'LVT', retired: '2026-10-26', retiredWhy: 'The entries it wrote before it was retired came from a rule bug.', name: 'Steady uptrend', line: 'Calm stocks that are still rising', horizon: 40, atrMult: 2, maxStopPct: 10, top: 5, perSector: 2,
    theory: 'Ang, Hodrick, Xing and Zhang (2006); Frazzini and Pedersen (2014); Faber (2007)',
    how: ['Score: 60% calmness (lowest one-year volatility) and 40% rank of the 6-month return.', 'Must sit in the calmest quarter, close above its 200-day average, have a positive 6-month return and a risk grade below HIGH.', 'Held up to 40 sessions. Stop 2 ATR below the signal close; skipped if that is more than 10% away.'] },
];
/** Original factor baselines used by research replay. Live entries use SIGNAL_ENGINES and runSignalEngines, including their confirmation layer. */
export const ACTIVE = ENGINES.filter((e) => !e.retired && e.id !== 'ST');
export const SIGNAL_ENGINES = ENGINES.filter((e) => !e.retired);
export const engineDef = (id: EngineId) => ENGINES.find((e) => e.id === id)!;

/** Names the engines may consider at all. The rule is versioned in rules.ts; this is the version in force NOW. A night's run uses the version for ITS data day (rulesFor). */
export type { EligStep } from './rules.ts';
export const ELIG_STEPS = stepsFor(CURRENT_RULES) as unknown as { id: string; label: string; pass: (r: Q) => boolean }[];
export const eligible = (r: Q, rules: RulesId = CURRENT_RULES): boolean => eligibleUnder(r, rules);

export interface Ctx { elig: Q[]; pct: Record<string, Map<string, number>>; rules: RulesId }
/** Percentile of each name among those measured: share strictly below plus half the ties. Unmeasured names get no entry. */
export function pctMap(rows: readonly Q[], f: (r: Q) => number | null | undefined): Map<string, number> {
  const v = rows.map((r) => ({ s: r.sym, x: f(r) })).filter((a): a is { s: string; x: number } => n(a.x));
  const out = new Map<string, number>(); const N = v.length; const xs = v.map((a) => a.x).sort((p, q) => p - q);
  const lower = (t: number) => { let lo = 0, hi = N; while (lo < hi) { const m = (lo + hi) >> 1; if (xs[m] < t) lo = m + 1; else hi = m; } return lo; };
  const upper = (t: number) => { let lo = 0, hi = N; while (lo < hi) { const m = (lo + hi) >> 1; if (xs[m] <= t) lo = m + 1; else hi = m; } return lo; };
  for (const a of v) { const lt = lower(a.x); const eq = upper(a.x) - lt; out.set(a.s, ((lt + 0.5 * eq) / N) * 100); }   // O(n log n): the same number as counting pairs, without n squared work on every screen
  return out;
}
export const mom12_1 = (r: Q): number | null => (n(r.r1y) && n(r.r1m) && r.r1m > -100 ? ((1 + r.r1y / 100) / (1 + r.r1m / 100) - 1) * 100 : null);
const mfPct = (r: Q): number | null => (r.mf && n(r.mf.rank) && n(r.mf.of) && r.mf.of > 1 ? (1 - (r.mf.rank - 1) / (r.mf.of - 1)) * 100 : null);
export function buildCtx(rows: readonly Q[], rules: RulesId = CURRENT_RULES): Ctx {
  const elig = rows.filter((r) => eligible(r, rules));
  return { elig, rules, pct: {
    mom: pctMap(elig, mom12_1), high: pctMap(elig, (r) => r.from_high), pio: pctMap(elig, (r) => r.piotroski), roce: pctMap(elig, (r) => (isFinancialSector(r) ? null : r.roce_med)),
    mf: pctMap(elig, mfPct), sd: pctMap(elig, (r) => r.sd1y), r6: pctMap(elig, (r) => r.r6m),
  } };
}

export interface Criterion { label: string; pass: boolean | null; value: string }
export interface Evaluation { id: EngineId; eligible: boolean; criteria: Criterion[]; score: number | null; pass: boolean }
const pc = (v: number | null | undefined, dp = 0) => (n(v) ? `${v.toFixed(dp)}` : 'not measured');
const sgn = (v: number | null | undefined, dp = 1) => (n(v) ? `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(dp)}%` : 'not measured');
const test = (label: string, v: number | null | undefined, ok: (x: number) => boolean, show: string): Criterion => ({ label, pass: n(v) ? ok(v) : null, value: show });

/** Item 0r Fix 2: the Quality trend floor's criterion label, shared by `evaluate` and the run's funnel counter. */
export const QLT_FLOOR_LABEL = 'Close above the 50-day average (the trend floor)';

export function evaluate(id: EngineId, r: Q, ctx: Ctx): Evaluation {
  if (id === 'ST') throw new Error('Short-Term uses runSignalEngines; it has no legacy factor baseline');
  const el = eligible(r, ctx.rules); const g = (k: string) => ctx.pct[k].get(r.sym) ?? null;
  const above200 = n(r.price) && n(r.sma200) ? r.price > r.sma200 : null;
  const base: Criterion[] = [{ label: 'Liquid, priced, not a micro cap', pass: el, value: el ? 'yes' : 'no' }];
  const c: Criterion[] = [...base];
  let score: number | null = null;
  if (id === 'MOM') {
    const m = mom12_1(r), mp = g('mom'), hp = g('high');
    c.push({ label: 'Close above the 200-day average', pass: above200, value: n(r.sma200) ? `${pc(r.price, 2)} vs ${pc(r.sma200, 2)}` : 'not measured' });
    c.push(test('Ahead of the Nifty over 3 months', r.rs3m, (x) => x > 0, n(r.rs3m) ? `${r.rs3m > 0 ? '+' : '−'}${Math.abs(r.rs3m).toFixed(1)} pts` : 'not measured'));
    c.push(test('12-1 month return', m, () => true, sgn(m)));
    if (n(mp) && n(hp)) score = 0.7 * mp + 0.3 * hp;
    c.push(test('Score in the top fifth', score, (x) => x >= 80, n(score) ? `${score.toFixed(0)} of 100` : 'not measured'));
  } else if (id === 'QLT') {
    const sc = n(g('mf')) && n(g('pio')) && n(g('roce')) ? 0.5 * g('mf')! + 0.3 * g('pio')! + 0.2 * g('roce')! : null; score = sc;
    c.push({ label: 'Not a financial-sector company (the Magic Formula leaves the sector out)', pass: !isFinancialSector(r), value: isFinancialSector(r) ? 'financial sector' : 'no' });
    c.push(test('Piotroski score 7 or more', r.piotroski, (x) => x >= 7, n(r.piotroski) ? `${r.piotroski} of 9` : 'not measured'));
    c.push(test('Median ROCE 15% or more', r.roce_med, (x) => x >= 15, n(r.roce_med) ? `${r.roce_med.toFixed(1)}%` : 'not measured'));
    c.push(test('Debt to equity 1 or less', r.de, (x) => x >= 0 && x <= 1, n(r.de) ? r.de.toFixed(2) : 'not measured'));
    c.push({ label: 'Close above the 200-day average', pass: above200, value: n(r.sma200) ? `${pc(r.price, 2)} vs ${pc(r.sma200, 2)}` : 'not measured' });
    // Item 0r Fix 2 (the trend floor): the 2 Dec audit's Quality book averaged −0.45R buying value into downtrends.
    // A name under its 50-day average is not yet in the uptrend the engine's 60-session holding period assumes. The
    // audit's alternative leg — a stabilising base, no new 20-day low in 5 sessions — is not measurable: the
    // published screen carries no 20-day-low field, so it is named in the criterion text and never used as a pass.
    const above50 = n(r.price) && n(r.sma50) ? r.price > r.sma50 : null;
    c.push({ label: QLT_FLOOR_LABEL, pass: above50, value: n(r.sma50) ? `${pc(r.price, 2)} vs ${pc(r.sma50, 2)}; the stabilising-base alternative (no new 20-day low in 5 sessions) is not published by the screen, so a name under the average cannot be rescued by it` : 'not measured' });
    c.push({ label: 'Ranked by the Magic Formula', pass: n(mfPct(r)) ? true : null, value: r.mf?.rank ? `rank ${r.mf.rank} of ${r.mf.of}` : 'unranked' });
  } else {
    const calm = n(g('sd')) ? 100 - g('sd')! : null; const r6p = g('r6');
    if (n(calm) && n(r6p)) score = 0.6 * calm + 0.4 * r6p;
    c.push(test('In the calmest quarter (1-year volatility)', calm, (x) => x >= 75, n(r.sd1y) ? `${r.sd1y.toFixed(0)}% a year` : 'not measured'));
    c.push({ label: 'Close above the 200-day average', pass: above200, value: n(r.sma200) ? `${pc(r.price, 2)} vs ${pc(r.sma200, 2)}` : 'not measured' });
    c.push(test('Positive 6-month return', r.r6m, (x) => x > 0, sgn(r.r6m)));
    c.push({ label: 'Risk grade below HIGH', pass: r.risk_lvl ? r.risk_lvl !== 'HIGH' : null, value: r.risk_lvl ?? 'not graded' });
  }
  const need = c.filter((x) => x.label !== 'Score in the top fifth' || id === 'MOM');
  const pass = el && need.every((x) => x.pass === true) && n(score);
  return { id, eligible: el, criteria: c, score, pass };
}

export interface Pick { agreement?: import('./agreement.ts').Agreement; engine: EngineId; sym: string; name: string; sector?: string | null; /** facts about the pick a reader should see beside it (size class unpublished, risk grade not applicable) */ flags?: string[]; asOf: string; ref: number; stop: number; stopPct: number; horizon: number; score: number; rank: number; risk?: string | null; why: string[] }
/** One name a rule's tests passed over, with the reason in plain words. The funnel counts alone used to be kept; the names are
 *  recorded from the night this record was introduced, so the work queue can say who was skipped and why. History is never
 *  reconstructed: a night written before this field existed keeps its counts only. */
export interface FunnelName { sym: string; name: string; kind: 'wide-stop' | 'not-picked'; detail: string }
export interface Run { id: EngineId; /** the eligibility version this run was made under (always set by runEngine; optional so older fixtures still type) */ rules?: RulesId; picks: Pick[]; funnel: { universe: number; eligible: number; passed: number; skippedWideStop: number; picked: number; /** item 0r (Dec 2026), additive: candidates the entry filter suppressed (Fix 1), QLT candidates the trend floor turned away (Fix 2), and the day's score-threshold qualifying count (Fix 3). Absent on runs written before the fix and on the research baseline. */ skippedCooldown?: number; skippedCap?: number; skippedTrendFloor?: number; qualifying?: number }; /** the per-symbol funnel record for this run, when the runner kept it */ funnelNames?: FunnelName[] }

/** The main risk shown beside a pick, from the same eligibility layer as the company page: a flag about a figure that is not meaningful is never shown. */
function pickRisk(r: Q): string | null {
  const el = eligibilityOf(r); const g = riskGradeOf(r, el);
  if (el.financial) return 'Risk grade not applied: it is built from ratios that do not apply to financial-sector companies.';
  if (r.risk_top) { const tp = topicOf({ t: r.risk_top, k: '' }); if (!tp.metric || el.metrics[tp.metric].ok) return r.risk_top; }
  return g.level ? `${RISK_NAME} ${g.level} (a count of screen flags, not a safety rating).${g.note ? ` ${g.note}` : ''}` : null;
}
function pickFlags(r: Q): string[] {
  const out: string[] = []; const el = eligibilityOf(r);
  if (!el.size.known) out.push('Size class is not published for this name. The engine counts it as not micro; the feed cannot confirm that.');
  if (el.financial) out.push('Financial-sector company: statement ratios are not judged.');
  return out;
}
export function runEngine(id: EngineId, rows: readonly Q[], ctx: Ctx, asOf: string): Run {
  const def = engineDef(id);
  const passed = ctx.elig.map((r) => ({ r, e: evaluate(id, r, ctx) })).filter((x) => x.e.pass).sort((a, b) => b.e.score! - a.e.score! || a.r.sym.localeCompare(b.r.sym));
  const picks: Pick[] = []; const perSector = new Map<string, number>(); let wide = 0;
  const funnelNames: FunnelName[] = [];
  for (const { r, e } of passed) {
    const stopPct = def.atrMult * r.atr_pct!;
    if (stopPct > def.maxStopPct) { wide++; funnelNames.push({ sym: r.sym, name: r.name, kind: 'wide-stop', detail: `The stop would sit ${stopPct.toFixed(1)}% below the close; this rule allows at most ${def.maxStopPct}%.` }); continue; }
    const sec = r.sector ?? 'unknown'; if ((perSector.get(sec) ?? 0) >= def.perSector) { funnelNames.push({ sym: r.sym, name: r.name, kind: 'not-picked', detail: `${def.perSector} picks from ${sec} were already written by this rule.` }); continue; }
    if (picks.length >= def.top) break;
    perSector.set(sec, (perSector.get(sec) ?? 0) + 1);
    const ref = r.price!, stop = Math.round(ref * (1 - stopPct / 100) * 100) / 100;
    picks.push({ engine: id, sym: r.sym, name: r.name, sector: r.sector, asOf, ref, stop, stopPct: Math.round(((ref - stop) / ref) * 1000) / 10, horizon: def.horizon, score: Math.round(e.score!), rank: picks.length + 1, risk: pickRisk(r), flags: pickFlags(r),
      why: [...new Set(e.criteria.filter((x) => x.pass === true && x.label !== 'Liquid, priced, not a micro cap').map((x) => `${x.label}: ${x.value}`))] });
  }
  return { id, rules: ctx.rules, picks, funnel: { universe: rows.length, eligible: ctx.elig.length, passed: passed.length, skippedWideStop: wide, picked: picks.length }, funnelNames };
}
export function runAll(rows: readonly Q[], asOf: string): { runs: Run[]; ctx: Ctx; picks: Pick[] } {
  const ctx = buildCtx(rows, rulesFor(asOf)); const runs = ACTIVE.map((e) => runEngine(e.id, rows, ctx, asOf));
  return { runs, ctx, picks: runs.flatMap((r) => r.picks) };
}
