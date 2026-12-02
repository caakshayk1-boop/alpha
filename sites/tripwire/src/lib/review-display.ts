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
  if (n == null || !Number.isFinite(n) || n < 0) return '—';
  return screen && screen.asOf === date && screen.total >= n ? `${n.toLocaleString('en-IN')} of ${screen.total.toLocaleString('en-IN')}` : n.toLocaleString('en-IN');
}
