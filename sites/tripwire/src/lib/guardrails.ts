/* The personal layer's model (blueprint Phase 2, §9 + §12): a visitor's own limits, the book facts
   they are checked against, and the deterministic evaluation of one against the other. Pure — no
   DOM, no storage, no ledger imports: the pages pass the book's published facts in, the scripts
   pass the visitor's saved settings in, and this file only judges. Every limit here is the
   visitor's own number, set by them on the onboarding page; Tripwire sets none of them.
   The rule model follows the playbook's Guardrail shape (metric, operator, threshold, unit,
   window, severity) and its starter near-band: within a tenth of the line is "near". */

export const SETTINGS_KEY = 'tripwire:guardrails:v1';
export const BREACH_KEY = 'tripwire:guardrails:breaches:v1';

export type StopMode = 'inr' | 'pct';
export interface StopSetting { mode: StopMode; value: number }

export interface GuardrailSettings {
  /** The capital the visitor tracks, in rupees — the denominator for every percentage. */
  capital: number | null;
  /** Most risk allowed in one position, as a percentage of capital. */
  riskPct: number | null;
  /** Most positions allowed open at once. */
  maxOpen: number | null;
  /** Most one recorded day may lose before the day is done. */
  dayStop: StopSetting | null;
  /** Most one week may lose before the week is done. */
  weekStop: StopSetting | null;
  /** Engine ids the visitor follows (MOM / QLT / ST) — a marking preference, never a filter. */
  engines: string[];
  /** The day the settings were last saved on this device (ISO date), or null. */
  updatedAt: string | null;
}

export const emptySettings = (): GuardrailSettings => ({
  capital: null, riskPct: null, maxOpen: null, dayStop: null, weekStop: null, engines: [], updatedAt: null,
});

const posNum = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null);
const parseStop = (v: unknown): StopSetting | null => {
  if (!v || typeof v !== 'object') return null;
  const s = v as { mode?: unknown; value?: unknown };
  const value = posNum(s.value);
  return (s.mode === 'inr' || s.mode === 'pct') && value != null ? { mode: s.mode, value } : null;
};

/** Parse what the onboarding page saved. Anything unreadable becomes "not set" — a corrupt
    value is never guessed at, and one bad field does not lose the rest. */
export function parseSettings(raw: string | null): GuardrailSettings {
  if (!raw) return emptySettings();
  try {
    const j = JSON.parse(raw) as Partial<GuardrailSettings>;
    return {
      capital: posNum(j.capital),
      riskPct: typeof j.riskPct === 'number' && Number.isFinite(j.riskPct) && j.riskPct > 0 && j.riskPct <= 100 ? j.riskPct : null,
      maxOpen: typeof j.maxOpen === 'number' && Number.isInteger(j.maxOpen) && j.maxOpen > 0 ? j.maxOpen : null,
      dayStop: parseStop(j.dayStop),
      weekStop: parseStop(j.weekStop),
      engines: Array.isArray(j.engines) ? j.engines.filter((e): e is string => e === 'MOM' || e === 'QLT' || e === 'ST') : [],
      updatedAt: typeof j.updatedAt === 'string' ? j.updatedAt : null,
    };
  } catch { return emptySettings(); }
}

export const hasAnySetting = (s: GuardrailSettings): boolean =>
  s.capital != null || s.riskPct != null || s.maxOpen != null || s.dayStop != null || s.weekStop != null || s.engines.length > 0;

/* ── Breach state: acknowledgements and cool-offs, one record per rule ─────────────────────── */

export interface BreachRecord {
  /** The date the current trip began (the evaluation's own since-date for that rule). */
  trippedOn: string;
  acknowledgedAt: string | null;
  cooloffUntil: string | null;
}
export type BreachMap = Partial<Record<RuleId, BreachRecord>>;

export function parseBreaches(raw: string | null): BreachMap {
  if (!raw) return {};
  try {
    const j = JSON.parse(raw) as Record<string, unknown>;
    const out: BreachMap = {};
    for (const id of ['risk', 'positions', 'daystop', 'weekstop'] as RuleId[]) {
      const b = j[id] as Partial<BreachRecord> | undefined;
      if (b && typeof b.trippedOn === 'string') {
        out[id] = {
          trippedOn: b.trippedOn,
          acknowledgedAt: typeof b.acknowledgedAt === 'string' ? b.acknowledgedAt : null,
          cooloffUntil: typeof b.cooloffUntil === 'string' ? b.cooloffUntil : null,
        };
      }
    }
    return out;
  } catch { return {}; }
}

/** A stored record answers for the current trip only when its date is the trip's own date:
    a new trip on a new date starts unacknowledged, whatever an older trip's record says. */
export const breachFor = (map: BreachMap, rule: RuleId, trippedOn: string | null): BreachRecord | null =>
  trippedOn != null && map[rule]?.trippedOn === trippedOn ? map[rule]! : null;

/* ── The book facts the board judges against (built by lib/guardrail-facts.ts from the ledger) ── */

export interface OpenPositionFact { sym: string; engine: string; entryDay: string | null; riskInr: number | null; deployedInr?: number | null; sector?: string | null }
export interface CloseFact { sym: string; engine: string; r: number; inr: number | null }
export interface DayFact { day: string; inr: number | null; r: number; closes: CloseFact[] }

export interface BookFacts {
  /** The ledger's last recorded day — every fact below is as of this close. */
  asOf: string;
  openCount: number;
  openPositions: OpenPositionFact[];
  /** True when every open position's risk could be measured from its filed entry, stop and shares. */
  riskComplete: boolean;
  /** Symbols whose open risk is not on file (their card says so instead of estimating). */
  riskMissing: string[];
  /** The largest single open risk, or null when no open position's risk is measurable. */
  largestRisk: OpenPositionFact | null;
  totalOpenRiskInr: number | null;
  /** Realised result of the closes that exited on the last recorded day. */
  lastDay: DayFact;
  /** The recorded week (Monday to the last recorded day) of the last day, day by day. */
  weekFrom: string;
  week: DayFact[];
  weekInr: number | null;
  weekR: number;
}

/* ── Evaluation ─────────────────────────────────────────────────────────────────────────────── */

export type RuleId = 'risk' | 'positions' | 'daystop' | 'weekstop';
export type RuleState = 'within' | 'near' | 'tripped' | 'unset' | 'unmeasurable';

export interface RuleResult {
  rule: RuleId;
  state: RuleState;
  /** The visitor's limit in rupees (positions: in count), or null when unset/unmeasurable. */
  limitInr: number | null;
  /** The measured value in the same unit as the limit. */
  measure: number | null;
  /** limit − measure, in the limit's unit; negative when tripped. */
  headroom: number | null;
  /** The date the current trip began, when tripped and the date is on file. */
  trippedOn: string | null;
  /** Why a rule cannot be judged, in the page's own words, when state is unset/unmeasurable. */
  reason: string | null;
}

/** The playbook's near-band: within a tenth of the line is near. */
const NEAR = 0.1;
const r2 = (v: number) => Math.round(v * 100) / 100;

const stopLimitInr = (stop: StopSetting | null, capital: number | null): { limit: number | null; needsCapital: boolean } => {
  if (!stop) return { limit: null, needsCapital: false };
  if (stop.mode === 'inr') return { limit: stop.value, needsCapital: false };
  return capital != null ? { limit: r2((capital * stop.value) / 100), needsCapital: false } : { limit: null, needsCapital: true };
};

/** A day's loss as a positive amount; a profitable or close-less day loses nothing. A null
    rupee figure (an exit whose value is not on file) makes the loss unmeasurable, never zero. */
const lossOf = (inr: number | null): number | null => (inr == null ? null : Math.max(0, -inr));

function judgeLoss(rule: RuleId, stop: StopSetting | null, capital: number | null, realisedInr: number | null, days: DayFact[]): RuleResult {
  const { limit, needsCapital } = stopLimitInr(stop, capital);
  if (!stop) return { rule, state: 'unset', limitInr: null, measure: null, headroom: null, trippedOn: null, reason: 'No limit set' };
  if (needsCapital) return { rule, state: 'unset', limitInr: null, measure: null, headroom: null, trippedOn: null, reason: 'This limit is a percentage — it needs your capital figure, which is not set' };
  const loss = lossOf(realisedInr);
  if (loss == null || limit == null) return { rule, state: 'unmeasurable', limitInr: limit, measure: null, headroom: null, trippedOn: null, reason: 'A close in this window has no rupee value on file, so the loss cannot be added up honestly' };
  const headroom = r2(limit - loss);
  if (loss >= limit) {
    /* Since when: walk the window in order; the trip began the day the running loss reached the line. */
    let running = 0; let trippedOn: string | null = null;
    for (const d of days) { if (d.inr != null) running += Math.max(0, -d.inr); if (running >= limit) { trippedOn = d.day; break; } }
    return { rule, state: 'tripped', limitInr: limit, measure: loss, headroom, trippedOn, reason: null };
  }
  const near = loss > 0 && (limit - loss) / limit <= NEAR;
  return { rule, state: near ? 'near' : 'within', limitInr: limit, measure: loss, headroom, trippedOn: null, reason: null };
}

export function evaluateGuardrails(s: GuardrailSettings, f: BookFacts): RuleResult[] {
  const out: RuleResult[] = [];

  /* Risk in one position: the largest filed risk against the visitor's per-trade line. */
  if (s.riskPct == null) out.push({ rule: 'risk', state: 'unset', limitInr: null, measure: null, headroom: null, trippedOn: null, reason: 'No limit set' });
  else if (s.capital == null) out.push({ rule: 'risk', state: 'unset', limitInr: null, measure: null, headroom: null, trippedOn: null, reason: 'This limit is a percentage — it needs your capital figure, which is not set' });
  else if (!f.riskComplete || !f.largestRisk || f.largestRisk.riskInr == null) out.push({ rule: 'risk', state: 'unmeasurable', limitInr: r2((s.capital * s.riskPct) / 100), measure: null, headroom: null, trippedOn: null, reason: `The written stop or the shares for ${f.riskMissing.join(', ') || 'an open position'} are not on file, so the largest risk cannot be measured honestly` });
  else {
    const limit = r2((s.capital * s.riskPct) / 100), measure = f.largestRisk.riskInr, headroom = r2(limit - measure);
    if (measure > limit) out.push({ rule: 'risk', state: 'tripped', limitInr: limit, measure, headroom, trippedOn: f.largestRisk.entryDay, reason: null });
    else out.push({ rule: 'risk', state: measure > 0 && (limit - measure) / limit <= NEAR ? 'near' : 'within', limitInr: limit, measure, headroom, trippedOn: null, reason: null });
  }

  /* Open positions: the count against the visitor's cap. */
  if (s.maxOpen == null) out.push({ rule: 'positions', state: 'unset', limitInr: null, measure: null, headroom: null, trippedOn: null, reason: 'No limit set' });
  else {
    const limit = s.maxOpen, measure = f.openCount, headroom = limit - measure;
    if (measure > limit) {
      const byEntry = [...f.openPositions].filter((p) => p.entryDay).sort((a, b) => a.entryDay!.localeCompare(b.entryDay!));
      out.push({ rule: 'positions', state: 'tripped', limitInr: limit, measure, headroom, trippedOn: byEntry[limit]?.entryDay ?? null, reason: null });
    } else out.push({ rule: 'positions', state: limit > 0 && (limit - measure) / limit <= NEAR ? 'near' : 'within', limitInr: limit, measure, headroom, trippedOn: null, reason: null });
  }

  /* The day and week loss stops, over the recorded windows. */
  out.push(judgeLoss('daystop', s.dayStop, s.capital, f.lastDay.inr, [f.lastDay]));
  out.push(judgeLoss('weekstop', s.weekStop, s.capital, f.weekInr, f.week));
  return out;
}

/** The board header's stacked counts (DESIGN.md §8.5, the StackSummary's figures): how many
 *  limits stand set, how many trips stand open — tripped and not yet acknowledged — and how
 *  many cool-offs are still running. Judged from the same evaluation and the same breach
 *  records the cards use, keyed the same way (a trip's record answers under the trip's own
 *  date, or this close when the date is not on file), so the stack can never disagree with
 *  the cards beneath it. Counts only: the stack restates no book figure. */
export interface StackCounts { set: number; total: number; openBreaches: number; acknowledged: number; cooling: number }

export function stackCounts(results: RuleResult[], breaches: BreachMap, asOf: string, now: number = Date.now()): StackCounts {
  let openBreaches = 0, acknowledged = 0, cooling = 0;
  for (const r of results) {
    if (r.state !== 'tripped') continue;
    const rec = breachFor(breaches, r.rule, r.trippedOn ?? asOf);
    if (rec?.acknowledgedAt) acknowledged++; else openBreaches++;
    if (rec?.cooloffUntil && new Date(rec.cooloffUntil).getTime() > now) cooling++;
  }
  return { set: results.filter((x) => x.state !== 'unset').length, total: results.length, openBreaches, acknowledged, cooling };
}

/** The board's one-line verdict, from the four judgements. */
export function boardVerdict(results: RuleResult[]): 'unset' | 'within' | 'near' | 'tripped' {
  if (results.every((x) => x.state === 'unset')) return 'unset';
  if (results.some((x) => x.state === 'tripped')) return 'tripped';
  if (results.some((x) => x.state === 'near')) return 'near';
  return 'within';
}
