import { covered, isTradingDay, nextSession } from '../../../../apps/tripwire/src/calendar.ts';
import { GAP_SKIP_PCT } from '../../../../apps/tripwire/src/tracker.ts';

export const entryGapRule = `Paper entry uses the next session’s open, plus modelled slippage. The book skips an opening price above the signal close by more than ${GAP_SKIP_PCT}% or at or below the written stop. Exactly +${GAP_SKIP_PCT}% is allowed if the price is above the stop.`;

export function openResultCounts(values: unknown[]) {
  const counts = { ahead: 0, behind: 0, flat: 0, unknown: 0 };
  for (const v of values) {
    if (typeof v !== 'number' || !Number.isFinite(v)) counts.unknown++;
    else if (v > 0) counts.ahead++;
    else if (v < 0) counts.behind++;
    else counts.flat++;
  }
  return counts;
}

/** An archived edition never borrows a denominator from a more recent screen. */
export function eligibleLabel(n: number | null | undefined, date: string | null | undefined, screen: { asOf: string; total: number } | null) {
  if (n == null || !Number.isFinite(n) || n < 0) return 'Not recorded';
  return screen && screen.asOf === date && screen.total >= n ? `${n.toLocaleString('en-IN')} of ${screen.total.toLocaleString('en-IN')}` : n.toLocaleString('en-IN');
}

/** A missing edition is not a zero-observation edition. Counts are dated and populations stay separate. */
export function nightCoverage(days: readonly string[], gateHistory?: readonly { d: string; on: boolean }[], through?: string) {
  const day = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d + 'T00:00:00Z')) &&
    new Date(d + 'T00:00:00Z').toISOString().slice(0, 10) === d;
  const nights = [...new Set(days.filter(day))].sort();
  const verdicts = new Map<string, boolean | null>();
  for (const row of gateHistory ?? []) {
    if (!day(row.d) || typeof row.on !== 'boolean' || (through && row.d > through)) continue;
    if (!verdicts.has(row.d)) verdicts.set(row.d, row.on);
    else if (verdicts.get(row.d) !== row.on) verdicts.set(row.d, null);
  }
  const gate = [...verdicts.entries()].filter(([, on]) => on !== null).sort(([a], [b]) => a.localeCompare(b));
  return {
    recorded: nights.length, first: nights[0] ?? null, latest: nights.at(-1) ?? null,
    gateDays: gate.length, gateOn: gate.filter(([, on]) => on === true).length,
    gateFirst: gate[0]?.[0] ?? null, gateLatest: gate.at(-1)?.[0] ?? null,
  };
}

export const bookSelectionLabel = (state: 'open' | 'closed' | 'awaiting' | 'skipped' | undefined, voided: boolean) =>
  voided ? 'Voided' : state === 'open' ? 'Open in book' : state === 'closed' ? 'Closed in book'
  : state === 'awaiting' ? 'Awaiting entry' : state === 'skipped' ? 'Skipped at the open' : 'Not selected';

export function coverageText(qualifying: number, needed: number) {
  return qualifying >= needed ? `${qualifying} qualifying closes under current rules; still not proof of an edge.`
    : `${qualifying} of ${needed} qualifying closes under current rules; win rate withheld.`;
}

/** Only interior gaps in the verified calendar; the newest session can still be in flight. */
export function unrecordedSessions(days: readonly string[]) {
  const valid = [...new Set(days)].sort();
  if (!valid.length || valid.some((d) => !covered(d) || !/^\d{4}-\d{2}-\d{2}$/.test(d) ||
      !Number.isFinite(Date.parse(d + 'T00:00:00Z')) || new Date(d + 'T00:00:00Z').toISOString().slice(0, 10) !== d ||
      !isTradingDay(d))) return null;
  const seen = new Set(valid), missing: string[] = [];
  for (let d = nextSession(valid[0]); d < valid.at(-1)!; d = nextSession(d)) if (!seen.has(d)) missing.push(d);
  return missing;
}
