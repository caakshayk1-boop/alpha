/** The askakshay family (28 Nov 2026): the four products, in one list the Today block and the footer both read, and the rule that
 *  turns each product's own published data dates (/api/family, worker/family.js) into one line. Current / behind is decided by the
 *  hub's status contract (lib/status.ts), so this block, /status/ and every data stamp use the same calendar. No return figures,
 *  no rankings between products: each line says what the product is and how current its own data is. */
import { describe, expectedSession, plural, reconcile, type DataStatus, type Freshness } from './status.ts';

import type { FamilyId } from './familyList.ts';
export { FAMILY, type FamilyId, type FamilyMember } from './familyList.ts';

export interface FamilyDataset { label: string; asOf: string | null; cadence: 'daily' | 'weekly' }
export interface FamilyProduct { id: FamilyId; reached: boolean; datasets: FamilyDataset[] }
export interface FamilyFeed { ok: boolean; read_at: string; products: FamilyProduct[] }

export interface FamilyLine { state: Freshness | 'not-reached' | 'checking'; text: string; detail: string }

const RANK: Record<Freshness, number> = { current: 0, partial: 1, delayed: 2, stale: 3, missing: 4, unavailable: 4, error: 5 };
const short = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });

/** One product's line. The least current dataset sets the state; the detail names every dataset and its day. Pure (clock passed in). */
export function familyLine(p: FamilyProduct | undefined, now: Date): FamilyLine {
  if (!p) return { state: 'checking', text: 'Checking its data date', detail: '' };
  if (!p.reached) return { state: 'not-reached', text: 'Not reached just now', detail: 'The site did not answer the hub. Open it to check.' };
  if (!p.datasets.length) return { state: 'unavailable', text: 'Data date not published', detail: '' };
  const judged: DataStatus[] = reconcile(p.datasets.map((d, i) => ({ id: `${p.id}-${i}`, label: d.label, source: p.id, asOf: d.asOf, refreshedAt: null, cadence: d.cadence })), expectedSession(now));
  const worst = judged.reduce((a, b) => (RANK[b.state] > RANK[a.state] ? b : a));
  const detail = judged.map((d) => `${d.label}: ${d.asOf ? short(d.asOf) : 'no date'}`).join(' · ');
  const lag = plural(worst.lagSessions, worst.unit);
  const text = worst.state === 'current' ? `Current to ${short(worst.asOf as string)}`
    : worst.state === 'delayed' ? `${worst.label}: ${lag} behind`
    : worst.state === 'stale' ? `${worst.label}: stale, ${lag} behind`
    : `${worst.label}: ${describe(worst)}`;
  return { state: worst.state, text, detail };
}

/** When to leave Alpha for each tool (30 Nov 2026, the hub band on Today). Alpha's own copy, not the shared family list, so the
 *  three tool sites are unaffected. Says what the tool is for, never what it earned (tests/familyline.test.ts). */
export const HUB_USE: Record<Exclude<FamilyId, 'alpha'>, string> = {
  rulebook: 'you want a rule written down before the result is known, and every outcome it produced on paper, losses included.',
  tripwire: 'you want to know which published rules fired at the last close, and the case against each one.',
  apexpro: 'you are reading one company in depth and want to keep your own sourced research trail.',
};

/** /api/hub (worker/family.js): what Rulebook and Tripwire published at their last run. */
export interface HubSetup { sym: string; setup: string | null; status: 'open' | 'pending'; date: string | null }
export interface HubTripwire { asOf: string | null; gate: { on: boolean; passed: number | null; of: number | null; date: string | null }; count: number; items: HubSetup[]; bySym: Record<string, HubSetup> }
export interface HubRulebook { asOf: string | null; ledger: string | null; screens: { id: string; label: string; run: string | null }[] }
export interface HubFile { asOf: string | null; headline: string; items: { sym: string; text: string; asOf: string | null; href: string }[]; bySym: Record<string, { text: string; href: string }[]> }
export interface HubLedger { asOf: string | null; rules: number | null; fired: number; entries: number; eligible: number | null; open: number; pending: number; closed: number }
export interface HubFeed { ok: boolean; read_at: string; tripwire: { reached: boolean; data: HubTripwire | null; ledger?: HubLedger | null }; rulebook: { reached: boolean; data: HubRulebook | null; hub?: HubFile | null } }

const d = (iso: string | null) => (iso ? short(iso) : 'an unread date');
/** Tripwire's latest, in words: the gate, then what is live. Pure. */
export function tripwireLatest(t: HubFeed['tripwire'] | undefined): { lines: string[]; setups: HubSetup[] } {
  if (!t) return { lines: ['Checking Tripwire'], setups: [] };
  if (!t.reached) return { lines: ['Tripwire did not answer just now.'], setups: [] };
  if (!t.data) return { lines: ['Tripwire\'s rule book could not be read.'], setups: [] };
  const g = t.data.gate;
  const gate = g.passed !== null && g.of !== null ? `Market gate ${g.on ? 'on' : 'off'}: ${g.passed} of ${g.of} checks pass at the ${d(g.date)} close.` : `Market gate ${g.on ? 'on' : 'off'} at the ${d(g.date)} close.`;
  const live = t.data.count === 0 ? 'No company has an open or waiting setup.' : `${t.data.count} ${t.data.count === 1 ? 'company has a setup' : 'companies have setups'} open or waiting.`;
  return { lines: [gate, live], setups: t.data.items };
}
/** Rulebook's latest, in words: which screens ran and the ledger's day. Pure. */
export function rulebookLatest(r: HubFeed['rulebook'] | undefined): string[] {
  if (!r) return ['Checking Rulebook'];
  if (!r.reached) return ['Rulebook did not answer just now.'];
  if (!r.data) return ['Rulebook\'s snapshot could not be read.'];
  const ran = r.data.screens.filter((s) => s.run);
  const runs = new Set(ran.map((s) => s.run));
  const screens = !ran.length ? 'No screen run is published.' : runs.size === 1 ? `${ran.length} ${ran.length === 1 ? 'screen' : 'screens'} ran at the ${d(ran[0].run)} close: ${ran.map((s) => s.label).join(', ')}.` : `Screens: ${ran.map((s) => `${s.label} (${d(s.run)})`).join(', ')}.`;
  return [screens, ...(r.hub ? [r.hub.headline] : []), r.data.ledger ? `Paper ledger marked to ${d(r.data.ledger)}.` : 'Paper ledger date not published.'];
}
