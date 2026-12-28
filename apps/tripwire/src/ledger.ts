/** The forward ledger: every pick every engine makes, every night, whether or not anyone took it. This is the only unbiased record:
 *  the engines' thresholds were chosen with no backtest, so what counts is what happens AFTER a pick is written down.
 *  Append-only. A night is recorded once; picks are never edited, and a stale data day is refused. Outcomes are replayed from real
 *  daily bars with the same rules the in-app tracker uses (`evaluatePaper`), so the two can never disagree. */
import type { Bar, Paper } from './tracker.ts';
import { ENGINES, type Run } from './quant.ts';
import { NO_BOOKING_FROM, styleDef, styleOf, targetsFor } from './exits.ts';
import { rulesFor } from './rules.ts';
import { covered, isSpecialDay, isTradingDay, lastFinishedSession, nextSession, OPEN_MIN } from './calendar.ts';
import { entryProofHash, entryProofPayload } from './entryproof.ts';
import { outcomeView, preservePosition } from './positionstate.ts';
import { evaluateTrail } from './trail.ts';

export interface LedgerPick { id: string; engine: string; sym: string; asOf: string; ref: number; stop: number; horizon: number; score: number; rank: number; sector?: string | null; targets?: import('./tracker.ts').PaperTargets | null; agreement?: import('./agreement.ts').Agreement; /** item 0r Fix 5, additive: the signals gate state on the pick date, read from the published gate history. Absent when the date was never published — the gate's value cannot be measured for a pick whose night is missing, so it is left blank, never guessed. */ gateOn?: boolean }
export interface Outcome { status: 'pending' | 'open' | 'closed' | 'skipped' | 'void'; final: boolean; entry?: number; entryDay?: string; exit?: number; exitDay?: string; reason?: string; r?: number | null; /** item 0r Fix 5, additive: R after the ledger's 0.25% cost assumption alone — the price-only R less the cost expressed in R (0.25 / stop-width-%), from `rNetOf`. The stored `r` is the tracker's P&L basis (already net of that cost AND slippage, ladder-blended); the two differ by the slippage treatment, and `r` is never rewritten. Absent on outcomes written before the fix that no replay has reached since. */ rNet?: number | null; pct?: number | null; sessions?: number; mark?: number; niftyPct?: number | null; skipReason?: string; /** the profit ladder, when the pick traded under one */ t1Hit?: boolean; t2Hit?: boolean; /** the session (India date) and the price at which each target filled */ t1Day?: string; t1Px?: number; t2Day?: string; t2Px?: number; /** the India date of the last daily bar this outcome was replayed against: the session the outcome stage reached (absent on outcomes written before this field) */ markDay?: string }
export interface EntryReceipt { artifactId: number; sealedAt: string; payloadSha256: string; artifactSha256: string }
export interface EntryInput { screenSha256: string; codeSha: string }
export interface Day { asOf: string; recorded: string; entryInput?: EntryInput; entryReceipt?: EntryReceipt; /** the eligibility rule version this night was written under; absent on nights written before versions existed (those are elig-1) */ rules?: string; engines: Record<string, { eligible: number; passed: number; picked: number; skippedWideStop: number; /** item 0r, additive: present only on nights written under the fix */ skippedCooldown?: number; skippedCap?: number; skippedTrendFloor?: number; qualifying?: number }>; /** the per-symbol funnel record for this night: names that passed a rule's tests but were not picked, and names the wide-stop rule set aside, each with its reason. Present only on nights written after the record was introduced; earlier nights keep their counts and are never reconstructed. */ funnel?: Record<string, import('./quant.ts').FunnelName[]> }
export interface Ledger { schema: 'tripwire-ledger/1'; started: string; updated: string; cost: number; days: Day[]; picks: LedgerPick[]; outcomes: Record<string, Outcome>;
  transitions?: { id: string; at: string; from: string; to: string; reason: string }[];
  /** picks struck from the record, with the reason. A pick is never deleted or edited: it is voided in the open and left out of every total. */
  voided?: Record<string, string>;
  /** A void can reserve its already-used slot for later nights already decided before the correction. Never a result or live slot. */
  voidBookThrough?: Record<string, string>;
  correctionAudit?: { id: string; at: string; reason: string; sourceLedger: string; previousOutcome: Outcome }[];
  /** Display copies only (withoutRetired), never written: the full pick list as filed, so a sealed night's entry proof still verifies after the retired engines' picks are taken out of view. */
  proofPicks?: LedgerPick[] }
/** A dated correction to the forward record. Without `sym` it voids every pick that engine wrote that night (a rule bug); with `sym`, only that
 *  company's pick (a corporate action that broke its levels). It voids; it never edits a pick or an outcome. */
export interface Correction { engine: string; asOf: string; sym?: string; reason: string; preserveBookThrough?: string }
export const MIN_TRADES = 30;

export const emptyLedger = (now: string, cost = 0.25): Ledger => ({ schema: 'tripwire-ledger/1', started: now.slice(0, 10), updated: now, cost, days: [], picks: [], outcomes: {} });

/** Item 0r Fix 5: the price-only R of an outcome, less the ledger's cost assumption expressed in R.
 *  Price-only R is measured off the fill: (exit − fill) / (fill − stop), with a filled Target 1 blended in at half
 *  weight (half the shares left there). The cost in R is the cost % divided by the pick's stop width in % of the
 *  signal price (a 0.25% cost against a 5% stop is 0.05R). Null whenever the outcome carries no fill or no end
 *  price (the exit, or the mark while open): a figure that cannot be worked out is not guessed. */
export function rNetOf(pick: { ref: number; stop: number }, o: { entry?: number; exit?: number; mark?: number; t1Hit?: boolean; t1Px?: number }, costPct: number): number | null {
  const end = o.exit ?? o.mark;
  if (!(o.entry && o.entry > 0) || end == null || !(pick.ref > pick.stop)) return null;
  const risk = o.entry - pick.stop; if (!(risk > 0)) return null;
  const gross = o.t1Hit && o.t1Px != null ? ((o.t1Px - o.entry) + (end - o.entry)) / 2 / risk : (end - o.entry) / risk;
  const stopPct = ((pick.ref - pick.stop) / pick.ref) * 100;
  return Math.round((gross - costPct / stopPct) * 100) / 100;
}
export const pickId = (asOf: string, engine: string, sym: string) => `${asOf}|${engine}|${sym}`;

/** Record one night's picks. Idempotent per data day; refuses a day older than the newest recorded one (the data did not move). */
export function record(l: Ledger, runs: readonly Run[], asOf: string, now: string, entryInput?: EntryInput, gateOn?: boolean | null): { ledger: Ledger; added: number; skipped: null | 'already recorded' | 'stale data' } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(asOf)) return { ledger: l, added: 0, skipped: 'stale data' };
  if (l.days.some((d) => d.asOf === asOf)) return { ledger: l, added: 0, skipped: 'already recorded' };
  if (l.days.length && asOf < l.days[l.days.length - 1].asOf) return { ledger: l, added: 0, skipped: 'stale data' };
  const picks: LedgerPick[] = runs.flatMap((r) => r.picks.map((p) => ({ id: pickId(asOf, p.engine, p.sym), engine: p.engine, sym: p.sym, asOf, ref: p.ref, stop: p.stop, horizon: p.horizon, score: p.score, rank: p.rank, sector: p.sector ?? null, targets: targetsFor({ ...p, asOf }), ...(p.agreement ? { agreement: p.agreement } : {}), ...(typeof gateOn === 'boolean' ? { gateOn } : {}) })));
  const engines: Day['engines'] = {}; for (const r of runs) engines[r.id] = { eligible: r.funnel.eligible, passed: r.funnel.passed, picked: r.funnel.picked, skippedWideStop: r.funnel.skippedWideStop,
    ...(r.funnel.skippedCooldown !== undefined ? { skippedCooldown: r.funnel.skippedCooldown } : {}), ...(r.funnel.skippedCap !== undefined ? { skippedCap: r.funnel.skippedCap } : {}),
    ...(r.funnel.skippedTrendFloor !== undefined ? { skippedTrendFloor: r.funnel.skippedTrendFloor } : {}), ...(r.funnel.qualifying !== undefined ? { qualifying: r.funnel.qualifying } : {}) };
  const funnel: NonNullable<Day['funnel']> = {}; for (const r of runs) if (r.funnelNames?.length) funnel[r.id] = r.funnelNames;
  return { ledger: { ...l, updated: now, days: [...l.days, { asOf, recorded: now, rules: runs[0]?.rules ?? rulesFor(asOf), engines, ...(Object.keys(funnel).length ? { funnel } : {}), ...(entryInput ? { entryInput } : {}) }], picks: [...l.picks, ...picks], transitions: [...(l.transitions ?? []), ...picks.map((p) => ({ id: p.id, at: now, from: 'candidate', to: 'pending', reason: 'Entry qualification passed; fixed stop, horizon and targets recorded' }))] }, added: picks.length, skipped: null };
}
/** Void the picks a correction names. Idempotent; nothing is removed, and the reason is kept beside the pick. */
export function applyCorrections(l: Ledger, fixes: readonly Correction[]): Ledger {
  const voided = { ...(l.voided ?? {}) }, voidBookThrough = { ...(l.voidBookThrough ?? {}) };
  let added = false;
  for (const f of fixes) for (const p of l.picks) {
    if (p.engine !== f.engine || p.asOf !== f.asOf || (f.sym && p.sym !== f.sym)) continue;
    if (!voided[p.id]) { voided[p.id] = f.reason; added = true; }
    if (f.sym && f.preserveBookThrough && f.preserveBookThrough >= p.asOf && voidBookThrough[p.id] !== f.preserveBookThrough) {
      voidBookThrough[p.id] = f.preserveBookThrough; added = true;
    }
  }
  return added ? { ...l, voided, ...(Object.keys(voidBookThrough).length ? { voidBookThrough } : {}) } : l;
}
/** The moment a pick could first be acted on: the close of its data day, 15:30 India time (10:00 UTC). */
export const takenAtFor = (asOf: string): number => { const [y, m, d] = asOf.split('-').map(Number); return Date.UTC(y, m - 1, d, 10, 0) / 1000; };
/** Earlier cohorts retain the recorded policy. The specific December 1 incident is corrected separately.
 * The December 2 set was already present in the protected remote at 23:26 UTC before the December 3 open. */
export const ENTRY_PROOF_FROM = '2026-12-03';
const sha = /^[a-f0-9]{64}$/;
const utc = (value?: string) => value && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/.test(value) ? Date.parse(value) : NaN;
export function intendedOpen(asOf: string): { day: string; ms: number } | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(asOf) || !covered(asOf) || !isTradingDay(asOf) || isSpecialDay(asOf) || !Number.isFinite(Date.parse(asOf)) || new Date(asOf).toISOString().slice(0, 10) !== asOf) return null;
  let day = nextSession(asOf);
  while (covered(day) && isSpecialDay(day)) day = nextSession(day);
  return covered(day) && isTradingDay(day) ? { day, ms: Date.parse(day + 'T00:00:00Z') + (OPEN_MIN - 330) * 60_000 } : null;
}
/** The receipt is written only after verified GitHub artifact creation, for the exact day, rule version and selected rows. */
export function validEntryReceipt(day: Day, receipt: EntryReceipt): boolean {
  const intended = intendedOpen(day.asOf), recorded = utc(day.recorded), sealed = utc(receipt.sealedAt);
  return !!intended && !!day.rules && !!day.entryInput && sha.test(day.entryInput.screenSha256) && /^[a-f0-9]{40}$/.test(day.entryInput.codeSha) && Number.isFinite(recorded) && recorded >= takenAtFor(day.asOf) * 1000
    && sealed >= recorded && sealed < intended.ms && Number.isSafeInteger(receipt.artifactId) && receipt.artifactId > 0
    && sha.test(receipt.payloadSha256) && sha.test(receipt.artifactSha256);
}
export function entryTiming(l: Ledger, asOf: string, now = l.updated): { state: 'legacy' } | { state: 'ready'; day: string; taken: number } | { state: 'waiting' | 'missed'; reason: string } {
  if (asOf < ENTRY_PROOF_FROM) return { state: 'legacy' };
  const intended = intendedOpen(asOf), night = l.days.find((d) => d.asOf === asOf);
  if (!intended) return { state: 'missed', reason: 'Research only: no verified ordinary NSE entry session in the covered calendar.' };
  const recorded = utc(night?.recorded);
  if (night?.entryReceipt && validEntryReceipt(night, night.entryReceipt) && entryProofHash(entryProofPayload(l, night)) === night.entryReceipt.payloadSha256) return { state: 'ready', day: intended.day, taken: recorded / 1000 };
  if (recorded >= intended.ms || utc(now) >= intended.ms) return { state: 'missed', reason: `Missed entry · research only: no verified selection receipt before the ${intended.day} NSE open.` };
  if (!Number.isFinite(recorded) || !night?.rules) return { state: 'missed', reason: 'Research only: the original selection timestamp or rules cannot be verified.' };
  return { state: 'waiting', reason: 'Awaiting verified pre-open selection receipt. No position taken.' };
}
const dayKey = (t: number) => Math.floor((t + 19800) / 86400);
const isoOf = (t: number) => new Date((t + 19800) * 1000).toISOString().slice(0, 10);

/** The nightly ledger follows the same completed ordinary sessions as its pick calendar.
 * Special sessions have no configured hours/entry policy and cannot silently open or close a position. */
export function completedLedgerBars(bars: readonly Bar[], nowMs: number): Bar[] {
  const through = lastFinishedSession(nowMs);
  return bars.filter((b) => Number.isFinite(b.t) && !b.forming && isoOf(b.t) <= through && isTradingDay(isoOf(b.t)));
}

/** A pick skipped as "Missed entry" whose receipt now verifies: the skip came from a seal that could not be checked at the time, not from the entry rule. */
export function isWronglyMissed(o: Outcome | undefined, timingState: string): boolean {
  return timingState === 'ready' && o?.status === 'skipped' && (o.skipReason ?? '').startsWith('Missed entry');
}

/** The picks the nightly replay must fetch bars for: not final, not voided, past their entry wait, plus any wrongly missed pick (which replays from scratch). */
export function needsReplay(l: Ledger, p: LedgerPick, now: string): boolean {
  if (l.voided?.[p.id]) return false;
  const state = entryTiming(l, p.asOf, now).state;
  if (state === 'waiting' || state === 'missed') return false;
  return !l.outcomes[p.id]?.final || isWronglyMissed(l.outcomes[p.id], state);
}

/** Replay every pick that is not final. `bars` has a key per symbol it could fetch; a missing symbol leaves its pick untouched, never zero. */
export function evaluateLedger(l: Ledger, bars: Record<string, Bar[] | null>, nifty: Bar[] | null, now: string): Ledger {
  const outcomes = { ...l.outcomes };
  const transitions = [...(l.transitions ?? [])];
  for (const p of l.picks) {
    if (l.voided?.[p.id]) continue;                       // struck from the record: never replayed, and voidOutcomes() below leaves it with no live outcome
    const timing = entryTiming(l, p.asOf, now);
    if (timing.state === 'waiting') { outcomes[p.id] = { status: 'pending', final: false }; continue; }
    if (timing.state === 'missed') {
      if (outcomes[p.id]?.status !== 'skipped' || outcomes[p.id]?.skipReason !== timing.reason) transitions.push({ id: p.id, at: now, from: outcomes[p.id]?.status ?? 'pending', to: 'skipped', reason: timing.reason });
      outcomes[p.id] = { status: 'skipped', final: true, skipReason: timing.reason };
      continue;
    }
    // A night that read as missed only because its receipt could not be verified at the time, and whose receipt now verifies,
    // is replayed from its intended opening rather than left skipped (12 Dec 2026: the gateOn backfill had broken valid seals).
    const wronglyMissed = isWronglyMissed(outcomes[p.id], timing.state);
    if (outcomes[p.id]?.final && !wronglyMissed) continue;
    const b = bars[p.sym]; if (!b || !b.length) { outcomes[p.id] = outcomes[p.id] ?? { status: 'pending', final: false }; continue; }   // no bars (missing OR empty) leaves the pick exactly as recorded, markDay included
    // Do not let a later bar substitute for the opening price of the intended session. A missing intended bar stays pending and fails the existing freshness check.
    if (timing.state === 'ready' && isoOf(b[b.length - 1].t) >= timing.day && !b.some((bar) => isoOf(bar.t) === timing.day && bar.t > timing.taken && !bar.forming)) {
      outcomes[p.id] ??= { status: 'pending', final: false };
      continue;
    }
    const paper: Paper = { id: p.id, sym: p.sym, engine: p.engine, asOf: p.asOf, ref: p.ref, stop: p.stop, horizon: p.horizon, qty: 100, takenAt: timing.state === 'ready' ? timing.taken : takenAtFor(p.asOf), targets: targetsFor(p) };
    // A wrongly missed night replays from scratch: its stored skip is not a position to preserve.
    const previous = wronglyMissed ? undefined : outcomes[p.id];
    // Item 0r Fix 4: a shadow pick replays by the trailing-stop variant, through the same position-integrity guards.
    const v = SHADOWS.some((x) => x.trail && x.id === p.engine)
      ? preservePosition(paper, b, null, l.cost, outcomeView(paper, previous), (pp, bb, _live, cc) => evaluateTrail(pp, bb, cc))
      : preservePosition(paper, b, null, l.cost, outcomeView(paper, previous));
    if (v.dataNote || (timing.state === 'ready' && (v.status === 'open' || v.status === 'closed') && (v.entryT == null || isoOf(v.entryT) !== timing.day))) continue;
    const markDay = b.length ? isoOf(b[b.length - 1].t) : undefined;
    const o: Outcome = { status: v.status === 'waiting' || v.status === 'pending' ? 'pending' : v.status, final: v.status === 'closed' || v.status === 'skipped' };
    if (markDay) o.markDay = markDay;
    if (v.status === 'skipped') o.skipReason = v.skipReason;
    if (v.ladder) { o.t1Hit = v.ladder.t1Hit; o.t2Hit = v.ladder.t2Hit; if (v.ladder.t1T != null) { o.t1Day = isoOf(v.ladder.t1T); o.t1Px = v.ladder.t1Px; } if (v.ladder.t2T != null) { o.t2Day = isoOf(v.ladder.t2T); o.t2Px = v.ladder.t2Px; } }
    if (v.status === 'open' || v.status === 'closed') {
      Object.assign(o, { entry: v.entry, entryDay: isoOf(v.entryT!), sessions: v.sessions, r: v.r, pct: v.pct });
      if (v.status === 'closed') Object.assign(o, { exit: v.exit, exitDay: isoOf(v.exitT!), reason: v.reason }); else o.mark = v.mark ?? undefined;
      const rn = rNetOf(p, o, l.cost); if (rn != null) o.rNet = rn;   // item 0r Fix 5: stamped beside r once the end price exists, never instead of it
      // the Nifty over the same days: from the open of the entry day to the close of the exit day (or the latest close while open)
      if (nifty && nifty.length) {
        const eb = nifty.find((x) => dayKey(x.t) === dayKey(v.entryT!));
        const xb = v.status === 'closed' ? nifty.find((x) => dayKey(x.t) === dayKey(v.exitT!)) : nifty[nifty.length - 1];
        o.niftyPct = eb && xb && eb.o > 0 ? Math.round(((xb.c / eb.o) - 1) * 10000) / 100 : null;
      }
    }
    if ((!previous || previous.status === 'pending') && ['open', 'closed'].includes(o.status)) transitions.push({ id: p.id, at: now, from: 'pending', to: 'open', reason: `Confirmed next-session entry on ${o.entryDay}` });
    if (o.t1Hit && !previous?.t1Hit) transitions.push({ id: p.id, at: now, from: 'open', to: 'partial', reason: `Target 1 filled on ${o.t1Day}; stop moved to the entry price` });
    if ((previous?.status ?? 'pending') !== o.status && o.status !== 'open') transitions.push({ id: p.id, at: now, from: o.status === 'closed' ? 'open' : previous?.status ?? 'pending', to: o.status, reason: o.reason ?? o.skipReason ?? 'Explicit entry rule' });
    if (wronglyMissed) transitions.push({ id: p.id, at: now, from: 'skipped', to: o.status, reason: 'Selection receipt verifies once the later gate annotation is left out of the proof; replayed from its intended opening' });
    outcomes[p.id] = o;
  }
  return voidOutcomes({ ...l, updated: now, outcomes, transitions });
}
/** Item 0r Fix 5, the migration half: every final closed outcome written before `rNet` existed gains the field,
 *  computed by the same `rNetOf` the replay stamps with. Additive only — a stored `r` is never rewritten, and an
 *  outcome that already carries `rNet` is left exactly as it is, so the fill is idempotent. Deliberately NOT part
 *  of `evaluateLedger`: a replay with no bars must leave every outcome untouched (the paper tests hold that
 *  contract), so the nightly writer calls this as its own step. */
export function fillRNet(l: Ledger): Ledger {
  let changed = false; const outcomes = { ...l.outcomes };
  for (const p of l.picks) {
    const o = outcomes[p.id];
    if (!o || !o.final || o.status !== 'closed' || typeof o.r !== 'number' || o.rNet !== undefined || l.voided?.[p.id]) continue;
    const rn = rNetOf(p, o, l.cost); if (rn != null) { outcomes[p.id] = { ...o, rNet: rn }; changed = true; }
  }
  return changed ? { ...l, outcomes } : l;
}
/** Item 0r Fix 5, the backfill half: stamp `gateOn` onto every pick that lacks it, from the published gate history
 *  (the signals feed's own `{d, on}` list). Exact date matches only — a night the history does not carry stays
 *  unstamped, and a pick already stamped at record time is never overwritten. Idempotent, like `fillRNet`, and
 *  likewise a writer step rather than part of any replay. */
export function stampGateOn(l: Ledger, history: readonly { d: string; on: boolean }[]): Ledger {
  const byDate = new Map(history.map((h) => [h.d, h.on]));
  let changed = false;
  const picks = l.picks.map((p) => {
    if (p.gateOn !== undefined) return p;
    const on = byDate.get(p.asOf); if (on === undefined) return p;
    changed = true; return { ...p, gateOn: on };
  });
  return changed ? { ...l, picks } : l;
}
/** A voided pick carries NO outcome: status 'void', final, and none of the live fields (entry, mark, r, pct, ladder). It was struck from the record, so a price, a mark or an R beside it would read as a live result.
 *  Applied by the writer (evaluateLedger) and again by the reader (useLedger), so a file written before this rule is also served clean. Idempotent; a pick that is not voided is untouched. */
export function voidOutcomes(l: Ledger): Ledger {
  const ids = Object.keys(l.voided ?? {}).filter((id) => l.outcomes[id]?.status !== 'void' && (l.outcomes[id] || l.picks.some((p) => p.id === id)));
  if (!ids.length) return l;
  const outcomes = { ...l.outcomes }; for (const id of ids) outcomes[id] = { status: 'void', final: true };
  return { ...l, outcomes };
}
/** Item 0r Fix 4, widened 28 Dec 2026: shadow engines exist to be MEASURED, never traded or headlined. Their picks are recorded and
 *  replayed like any other, but every total, book, snapshot, observation and entry block excludes them; `summarizeLedger`
 *  reports them separately in `shadows`. The ledger's own assertions (ledgerchecks) still cover them.
 *    ST-TRAIL  Short-Term with a trailing stop after Target 1 (2 Dec 2026). Short-Term is retired, so this one is too.
 *    MOM-HOLD  Momentum with no profit booking: no targets, only the stop and the time limit (two-month review, 28 Dec 2026).
 *    QLT-HOLD  Quality with no profit booking and a stop 1.25 times as far below the signal close (same review).
 *  From NO_BOOKING_FROM (28 Dec 2026) the live rules book no profit (exits.ts), so MOM-HOLD would only copy them and takes no new nights;
 *  QLT-HOLD now tests the 1.25× stop alone. The old ladder is kept on paper for comparison:
 *    MOM-BOOK  Momentum with the old profit booking: half at 1.5R, stop to the entry, the rest at 3R.
 *    QLT-BOOK  Quality with the old profit booking: half at 2R, stop to the entry, the rest at 4R. */
export const SHADOWS: { id: string; of: string; title: string; stopMult?: number; noTargets?: boolean; trail?: boolean; ladder?: boolean; from?: string; until?: string }[] = [
  { id: 'ST-TRAIL', of: 'ST', title: 'Short-Term with a trailing stop (shadow)', trail: true },
  { id: 'MOM-HOLD', of: 'MOM', title: 'Momentum with no profit booking (shadow)', noTargets: true, until: NO_BOOKING_FROM },
  { id: 'QLT-HOLD', of: 'QLT', title: 'Quality with no profit booking and a 1.25× stop (shadow)', noTargets: true, stopMult: 1.25 },
  { id: 'MOM-BOOK', of: 'MOM', title: 'Momentum with the old profit booking (shadow)', ladder: true, from: NO_BOOKING_FROM },
  { id: 'QLT-BOOK', of: 'QLT', title: 'Quality with the old profit booking (shadow)', ladder: true, from: NO_BOOKING_FROM },
];
export const SHADOW_ENGINES = new Set(SHADOWS.map((x) => x.id));
/** An engine that has been retired is not part of any total or list shown to the reader; its rows stay in the stored record.
 *  A shadow of a retired engine is retired with it. */
const RETIRED_ENGINES = new Set(ENGINES.filter((e) => e.retired).map((e) => e.id as string));
export const RETIRED = new Set([...RETIRED_ENGINES, ...SHADOWS.filter((x) => RETIRED_ENGINES.has(x.of)).map((x) => x.id)]);
/** The ledger as the site shows it (28 Dec 2026, owner: "remove from all the previous histories, imagining they did not exist"): a retired
 *  engine's picks, outcomes, transitions and night counts are taken out of view, so every page reads as if it never ran. The stored file is
 *  untouched and stays the full record; `proofPicks` keeps the filed list so each night's entry proof still verifies. Idempotent. */
export function withoutRetired(l: Ledger): Ledger {
  if (l.proofPicks) return l;
  const keep = (id: string) => !RETIRED.has(id);
  const picks = l.picks.filter((p) => keep(p.engine)); const ids = new Set(picks.map((p) => p.id));
  const gone = l.picks.filter((p) => !ids.has(p.id)).map((p) => p.id); if (!gone.length) return l;
  const outcomes = { ...l.outcomes }; for (const id of gone) delete outcomes[id];
  const days = l.days.map((d) => ({ ...d, engines: Object.fromEntries(Object.entries(d.engines).filter(([k]) => keep(k))), ...(d.funnel ? { funnel: Object.fromEntries(Object.entries(d.funnel).filter(([k]) => keep(k))) } : {}) }));
  const strip = <T,>(r: Record<string, T> | undefined) => (r ? Object.fromEntries(Object.entries(r).filter(([k]) => ids.has(k) || !l.picks.some((p) => p.id === k))) : r);
  return { ...l, picks, outcomes, days, proofPicks: l.picks, transitions: l.transitions?.filter((t) => !gone.includes(t.id)),
    voided: strip(l.voided), voidBookThrough: strip(l.voidBookThrough), correctionAudit: l.correctionAudit?.filter((c) => !gone.includes(c.id)) };
}
/** Mirror one night's live picks into their shadow books: for each live pick of `asOf` whose engine has a shadow that is not retired,
 *  a pick under the shadow engine's name with the same prices and horizon, changed ONLY in the rule the shadow tests (its targets, its
 *  stop distance). Idempotent; a voided pick is not mirrored; called by the nightly writer after the night is recorded and before
 *  the entry-proof payload is computed, so the seal covers the shadow picks too. */
export function mirrorShadowPicks(l: Ledger, asOf: string): Ledger {
  const have = new Set(l.picks.map((p) => p.id)); const twins: LedgerPick[] = [];
  for (const p of l.picks) {
    if (p.asOf !== asOf || l.voided?.[p.id] || SHADOW_ENGINES.has(p.engine)) continue;
    for (const sh of SHADOWS) {
      if (sh.of !== p.engine || RETIRED.has(sh.id) || (sh.from && asOf < sh.from) || (sh.until && asOf >= sh.until)) continue;
      const id = pickId(asOf, sh.id, p.sym); if (have.has(id)) continue;
      const stop = sh.stopMult ? Math.round((p.ref - (p.ref - p.stop) * sh.stopMult) * 100) / 100 : p.stop;
      const ladder = sh.ladder ? (() => { const d = styleDef(styleOf(p.horizon)); return { style: d.id, t1R: d.t1, t2R: d.t2 }; })() : undefined;
      twins.push({ ...p, id, engine: sh.id, stop, ...(sh.noTargets ? { targets: null } : {}), ...(ladder ? { targets: ladder } : {}) });
    }
  }
  return twins.length ? { ...l, picks: [...l.picks, ...twins] } : l;
}
export interface EngineRecord { engine: string; days: number; picks: number; closed: number; open: number; skipped: number; pending: number; totalR: number; avgR: number | null; winRate: number | null; avgExcess: number | null; enough: boolean;
  /** item 0r Fix 6, additive: gross winning R over gross losing R on closed trades; null when there are no losses (or no closes) — a factor with nothing beneath it is not a number. */
  profitFactor: number | null;
  /** item 0r Fixes 5+6: the closed total in net-of-cost R — the stored `rNet` where the replay stamped it, derived by the same `rNetOf` where it did not; an outcome whose fill is not recorded contributes nothing. */
  totalRNet: number;
  /** the R the open positions are carrying at their last marks (the sum of their recorded `r`) */
  openUnrealisedR: number;
  /** distinct companies among the record's picks */
  uniqueSymbols: number }
export function summarizeLedger(l: Ledger): { all: EngineRecord; engines: EngineRecord[]; shadows: (EngineRecord & { title: string })[]; first: string | null; last: string | null } {
  const one = (engine: string | null, shadow = false): EngineRecord => {
    const ps = l.picks.filter((p) => (!engine || p.engine === engine) && !l.voided?.[p.id] && !RETIRED.has(p.engine) && (shadow ? SHADOW_ENGINES.has(p.engine) : !SHADOW_ENGINES.has(p.engine)));
    const pairs = ps.map((p) => ({ p, o: l.outcomes[p.id] })).filter((x) => !!x.o); const os = pairs.map((x) => x.o);
    const closedPairs = pairs.filter((x) => x.o.status === 'closed' && typeof x.o.r === 'number'); const closed = closedPairs.map((x) => x.o); const totalR = closed.reduce((s, o) => s + o.r!, 0);
    const grossWin = closed.filter((o) => o.r! > 0).reduce((s, o) => s + o.r!, 0); const grossLoss = Math.abs(closed.filter((o) => o.r! < 0).reduce((s, o) => s + o.r!, 0));
    const ex = closed.filter((o) => typeof o.pct === 'number' && typeof o.niftyPct === 'number'); const enough = closed.length >= MIN_TRADES;
    return { engine: engine ?? 'ALL', days: l.days.length, picks: ps.length, closed: closed.length, open: os.filter((o) => o.status === 'open').length, skipped: os.filter((o) => o.status === 'skipped').length,
      pending: ps.length - os.filter((o) => o.status !== 'pending').length,
      totalR: Math.round(totalR * 100) / 100, avgR: enough ? Math.round((totalR / closed.length) * 100) / 100 : null, winRate: enough ? Math.round((closed.filter((o) => o.r! > 0).length / closed.length) * 100) : null,
      avgExcess: ex.length >= MIN_TRADES ? Math.round((ex.reduce((s, o) => s + (o.pct! - o.niftyPct!), 0) / ex.length) * 100) / 100 : null, enough,
      profitFactor: grossLoss > 0 ? Math.round((grossWin / grossLoss) * 100) / 100 : null,
      totalRNet: Math.round(closedPairs.reduce((s, x) => s + (x.o.rNet ?? rNetOf(x.p, x.o, l.cost) ?? 0), 0) * 100) / 100,
      openUnrealisedR: Math.round(os.filter((o) => o.status === 'open' && typeof o.r === 'number').reduce((s, o) => s + o.r!, 0) * 100) / 100,
      uniqueSymbols: new Set(ps.map((p) => p.sym)).size };
  };
  return { all: one(null), engines: ENGINES.filter((e) => !e.retired).map((e) => e.id as string).map((e) => one(e)), shadows: SHADOWS.filter((x) => !RETIRED.has(x.id)).map((x) => ({ ...one(x.id, true), title: x.title })), first: l.days[0]?.asOf ?? null, last: l.days[l.days.length - 1]?.asOf ?? null };
}
