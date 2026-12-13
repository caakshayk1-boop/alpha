/* decision-ledger/1: the user's own paper record. One ledger for rules, locked paper decisions and evening outcomes.
   Paper only: nothing here places, sizes or recommends a trade. Discipline is scored on following your own rules, never on profit.
   Pure functions; the device store lives in store.ts. */
import { isTradingDay, prevSession, istClock } from '../../../../../apps/tripwire/src/calendar.ts';

export const SCHEMA = 'decision-ledger/1';
export const MIN_OUTCOMES = 5;
export const RISK_CHOICES = [0.5, 1, 2] as const;
export const CHECK_INS = ['morning', 'evening', 'both'] as const;
export const SOURCES = ['board', 'rulebook', 'tripwire', 'alpha', 'own'] as const;
export const ACTIONS = ['paper-take', 'sit-out'] as const;
const MIN_REASON = 12;

export type RiskPct = (typeof RISK_CHOICES)[number];
export type CheckIn = (typeof CHECK_INS)[number];
export type Source = (typeof SOURCES)[number];
export type Action = (typeof ACTIONS)[number];
export type Answers = { maxOpen: number; riskPct: RiskPct; checkIn: CheckIn };
export type Rulebook = { version: 1; createdAt: string; maxOpen: number; riskPct: RiskPct; checkIn: CheckIn; rules: string[] };
export type Checklist = { ruleFired: boolean; withinLimits: boolean; reasonWritten: boolean; exitLevelSet: boolean };
export type Draft = { symbol: string; source: Source; action: Action; reason: string; level: number | null; riskPct: number; checklist: Checklist };
export type Decision = Draft & { id: string; seq: number; at: string; day: string; rulebookVersion: number; prev: string | null; hash: string };
export type Outcome = { id: string; decisionId: string; at: string; day: string; followed: boolean; closed: boolean; note: string };
export type Imported = { key: string; at: string; raw: string | null; items: number | null; unreadable: boolean };
export type Ledger = { schema: typeof SCHEMA; createdAt: string; updatedAt: string; rulebook: Rulebook | null; decisions: Decision[]; outcomes: Outcome[]; imported: Imported[] };
export type Trip = { rule: string; message: string; action: string };
export type Discipline = { locked: number; outcomes: number; followed: number; broken: number; pending: number; score: number | null; streak: number; needed: number };

export const CHECKLIST_LABELS: Record<keyof Checklist, string> = {
  ruleFired: 'A rule I wrote down applies here',
  withinLimits: 'This stays inside my open and risk limits',
  reasonWritten: 'I wrote the reason in my own words',
  exitLevelSet: 'I set the level where I would close it on paper',
};

/** The exchange day of an instant, read in India time, where the market's day is. */
export const exchangeDay = (iso: string): string => istClock(Date.parse(iso)).day;

export function emptyLedger(now: string): Ledger {
  return { schema: SCHEMA, createdAt: now, updatedAt: now, rulebook: null, decisions: [], outcomes: [], imported: [] };
}

/** Three answers become rulebook v1. They set only your own limits and routine: no names, engines or amounts. */
export function rulebookFrom(a: Answers, now: string): Rulebook {
  if (!Number.isInteger(a.maxOpen) || a.maxOpen < 1 || a.maxOpen > 20) throw new Error('maxOpen must be a whole number from 1 to 20');
  if (!RISK_CHOICES.includes(a.riskPct)) throw new Error(`riskPct must be one of ${RISK_CHOICES.join(', ')}`);
  if (!CHECK_INS.includes(a.checkIn)) throw new Error(`checkIn must be one of ${CHECK_INS.join(', ')}`);
  const routine = a.checkIn === 'both' ? 'every morning and every evening' : a.checkIn === 'morning' ? 'every morning' : 'every evening';
  const rules = [
    `Hold no more than ${a.maxOpen} open paper decision${a.maxOpen === 1 ? '' : 's'} at once.`,
    `Put at most ${a.riskPct}% of the paper account at risk on any one decision.`,
    'Write the reason and the closing level before locking a decision.',
    `Check in ${routine}, and log the outcome the same day.`,
  ];
  return { version: 1, createdAt: now, maxOpen: a.maxOpen, riskPct: a.riskPct, checkIn: a.checkIn, rules };
}

const closedIds = (L: Ledger) => new Set(L.outcomes.filter((o) => o.closed).map((o) => o.decisionId));
/** Paper-takes still open: locked, with no closing outcome. Sitting out opens nothing. */
export function openDecisions(L: Ledger): Decision[] {
  const closed = closedIds(L);
  return L.decisions.filter((d) => d.action === 'paper-take' && !closed.has(d.id));
}

/** Every guardrail the draft trips, each with the rule it comes from and the step that clears it. */
export function checkLock(L: Ledger, d: Draft): { ok: boolean; trips: Trip[] } {
  const r = L.rulebook;
  if (!r) return { ok: false, trips: [{ rule: 'rulebook', message: 'There is no rulebook yet.', action: 'Set your rulebook first: three questions.' }] };
  const trips: Trip[] = [];
  const take = d.action === 'paper-take';
  if (!d.symbol || !d.symbol.trim()) trips.push({ rule: 'symbol', message: 'No stock named.', action: 'Name the stock this decision is about.' });
  if (!d.reason || d.reason.trim().length < MIN_REASON) trips.push({ rule: 'reason', message: 'The reason is too short to check later.', action: `Write the reason in a sentence (at least ${MIN_REASON} characters).` });
  const need: (keyof Checklist)[] = take ? ['ruleFired', 'withinLimits', 'reasonWritten', 'exitLevelSet'] : ['reasonWritten'];
  const missing = need.filter((k) => !d.checklist?.[k]);
  if (missing.length) trips.push({ rule: 'checklist', message: `Unticked: ${missing.map((k) => CHECKLIST_LABELS[k].toLowerCase()).join('; ')}.`, action: 'Go through the checklist, or sit this one out.' });
  if (take) {
    if (d.level == null || !Number.isFinite(d.level) || d.level <= 0) trips.push({ rule: 'level', message: 'No closing level set.', action: 'Set the level where you would close it on paper.' });
    if (!Number.isFinite(d.riskPct) || d.riskPct <= 0 || d.riskPct > r.riskPct) trips.push({ rule: 'risk', message: `Risk must be above 0 and at most ${r.riskPct}% (your rule 2).`, action: `Bring the risk to ${r.riskPct}% or less.` });
    const open = openDecisions(L);
    const sym = d.symbol?.trim().toUpperCase();
    if (sym && open.some((o) => o.symbol.trim().toUpperCase() === sym)) trips.push({ rule: 'duplicate', message: `${sym} is already open on paper.`, action: 'Log its outcome before locking it again.' });
    if (open.length >= r.maxOpen) trips.push({ rule: 'open-limit', message: `${open.length} of ${r.maxOpen} open (your rule 1).`, action: 'Close one on paper first, or sit this one out.' });
  }
  return { ok: trips.length === 0, trips };
}

function canonical(v: unknown): string {
  if (v === null || typeof v !== 'object') return JSON.stringify(v ?? null);
  if (Array.isArray(v)) return `[${v.map(canonical).join(',')}]`;
  const o = v as Record<string, unknown>;
  return `{${Object.keys(o).filter((k) => o[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${canonical(o[k])}`).join(',')}}`;
}
async function sha256(text: string): Promise<string> {
  const buf = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
const hashed = (d: Omit<Decision, 'hash' | 'id'>) => ({
  seq: d.seq, at: d.at, day: d.day, symbol: d.symbol, source: d.source, action: d.action, reason: d.reason,
  level: d.level, riskPct: d.riskPct, checklist: d.checklist, rulebookVersion: d.rulebookVersion, prev: d.prev,
});

/** Lock a paper decision: time-stamped, hashed and chained to the one before. Refuses if any guardrail trips. */
export async function lockDecision(L: Ledger, d: Draft, now: string): Promise<Ledger> {
  const res = checkLock(L, d);
  if (!res.ok) throw new Error(`Not locked: ${res.trips.map((t) => `${t.rule} (${t.message})`).join('; ')}`);
  const last = L.decisions.at(-1);
  const base = {
    symbol: d.symbol.trim().toUpperCase(), source: d.source, action: d.action, reason: d.reason.trim(),
    level: d.action === 'paper-take' ? d.level : null, riskPct: d.action === 'paper-take' ? d.riskPct : 0,
    checklist: { ...d.checklist }, seq: L.decisions.length, at: now, day: exchangeDay(now),
    rulebookVersion: L.rulebook!.version, prev: last ? last.hash : null,
  };
  const hash = await sha256(canonical(hashed(base)));
  const dec: Decision = { ...base, id: `d${base.seq}-${hash.slice(0, 8)}`, hash };
  return { ...L, decisions: [...L.decisions, dec], updatedAt: now };
}

/** Recompute every hash and link. The first decision that does not match is where the record was changed. */
export async function verifyChain(L: Ledger): Promise<{ ok: true } | { ok: false; at: number }> {
  let prev: string | null = null;
  for (let i = 0; i < L.decisions.length; i++) {
    const d = L.decisions[i];
    const h = await sha256(canonical(hashed(d)));
    if (d.seq !== i || d.prev !== prev || d.hash !== h || d.id !== `d${i}-${h.slice(0, 8)}`) return { ok: false, at: i };
    prev = d.hash;
  }
  return { ok: true };
}

/** The evening check: did you follow your rules, and is the paper position closed. */
export function addOutcome(L: Ledger, o: { decisionId: string; followed: boolean; closed: boolean; note: string }, now: string): Ledger {
  if (!L.decisions.some((d) => d.id === o.decisionId)) throw new Error(`unknown decision ${o.decisionId}`);
  if (closedIds(L).has(o.decisionId)) throw new Error(`decision ${o.decisionId} is already closed`);
  const out: Outcome = { id: `o${L.outcomes.length}-${o.decisionId}`, decisionId: o.decisionId, at: now, day: exchangeDay(now), followed: !!o.followed, closed: !!o.closed, note: String(o.note ?? '').trim() };
  return { ...L, outcomes: [...L.outcomes, out], updatedAt: now };
}

/** Process, not profit: share of outcomes where you followed your rules, and the run of sessions with every outcome followed.
    A streak counts exchange sessions (weekends and NSE holidays skip); it lapses when the last checked-in session is older than the one before today. */
export function discipline(L: Ledger, today: string): Discipline {
  const followed = L.outcomes.filter((o) => o.followed).length;
  const broken = L.outcomes.length - followed;
  const withOutcome = new Set(L.outcomes.map((o) => o.decisionId));
  const byDay = new Map<string, boolean>();
  for (const o of L.outcomes) byDay.set(o.day, (byDay.get(o.day) ?? true) && o.followed);
  let streak = 0;
  let day = isTradingDay(today) ? today : prevSession(today);
  if (!byDay.has(day)) day = prevSession(day);
  while (byDay.get(day) === true) { streak++; day = prevSession(day); }
  return {
    locked: L.decisions.length, outcomes: L.outcomes.length, followed, broken,
    pending: L.decisions.filter((d) => !withOutcome.has(d.id)).length,
    score: L.outcomes.length >= MIN_OUTCOMES ? Math.round((followed / L.outcomes.length) * 100) : null,
    streak, needed: MIN_OUTCOMES,
  };
}

const isStr = (v: unknown) => typeof v === 'string' && v.length > 0;
/** What is wrong with a file that claims to be a ledger, in words. Empty means it is fine to load. */
export function validateLedger(x: unknown): string[] {
  const e: string[] = [];
  if (!x || typeof x !== 'object' || Array.isArray(x)) return ['not a ledger object'];
  const L = x as Record<string, unknown>;
  if (L.schema !== SCHEMA) e.push(`schema is ${JSON.stringify(L.schema)}, expected ${SCHEMA}`);
  if (!isStr(L.createdAt)) e.push('createdAt missing');
  if (L.rulebook !== null) {
    const r = L.rulebook as Rulebook | undefined;
    if (!r || r.version !== 1 || !Number.isInteger(r.maxOpen) || !RISK_CHOICES.includes(r.riskPct) || !CHECK_INS.includes(r.checkIn) || !Array.isArray(r.rules)) e.push('rulebook is not a valid v1 rulebook');
  }
  if (!Array.isArray(L.decisions)) e.push('decisions is not a list');
  else (L.decisions as Decision[]).forEach((d, i) => {
    if (!d || typeof d !== 'object' || !isStr(d.id) || !isStr(d.hash) || !isStr(d.at) || !isStr(d.symbol) || !ACTIONS.includes(d.action) || typeof d.seq !== 'number') e.push(`decision ${i} is incomplete`);
  });
  if (!Array.isArray(L.outcomes)) e.push('outcomes is not a list');
  else (L.outcomes as Outcome[]).forEach((o, i) => { if (!o || !isStr(o.decisionId) || !isStr(o.at) || typeof o.followed !== 'boolean') e.push(`outcome ${i} is incomplete`); });
  if (L.imported !== undefined && !Array.isArray(L.imported)) e.push('imported is not a list');
  return e;
}
