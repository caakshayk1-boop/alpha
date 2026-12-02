type Row = { last_date?: string | null };
type Screen = { as_of?: string; rows?: Row[] };
const iso = (x: unknown): x is string => {
  if (typeof x !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(x)) return false;
  const d = new Date(x + 'T00:00:00Z');
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0,10) === x;
};
/** A current file date is not current row coverage. This summary is display-only; it does not affect gates, picks or the ledger. */
export function screenCoverage(raw: Screen | null | undefined) {
  if (!raw || !iso(raw.as_of) || !Array.isArray(raw.rows) || !raw.rows.length) return null;
  const asOf = raw.as_of;
  let current = 0, older = 0, newer = 0, undated = 0;
  for (const r of raw.rows) {
    const d = r?.last_date;
    if (!iso(d)) undated++;
    else if (d === asOf) current++;
    else if (d < asOf) older++;
    else newer++;
  }
  return { asOf, total: raw.rows.length, current, older, newer, undated };
}
