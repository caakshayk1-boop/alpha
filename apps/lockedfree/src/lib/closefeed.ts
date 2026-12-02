import { num, type Feed, type Row } from './feed.ts';

/** A read-only reporting view. Do not use this to change weekly screen selection. */
export function closeFeedView(feed: Feed) {
  const rows = feed.rows.filter((r) => r.last_date === feed.asOf && (num(r, 'price') ?? 0) > 0);
  const changes = rows.map((r) => num(r, 'r1d')).filter((x): x is number => x != null);
  const average = (key: string) => {
    const eligible = rows.filter((r) => (num(r, key) ?? 0) > 0);
    const above = eligible.filter((r) => r.price > r[key]).length;
    return { eligible: eligible.length, above, pct: eligible.length ? 100 * above / eligible.length : null };
  };
  const a20 = average('sma20'), a50 = average('sma50'), a200 = average('sma200');
  const breadth: Row = { ...feed.meta.breadth, as_of: feed.asOf, counted: changes.length,
    advancing: changes.length ? changes.filter((x) => x > 0).length : null,
    declining: changes.length ? changes.filter((x) => x < 0).length : null,
    above20: a20.pct, above50: a50.pct, above200: a200.pct,
    above200_count: a200.eligible ? a200.above : null, above200_eligible: a200.eligible,
  };
  return { feed: { ...feed, rows, bySym: new Map(rows.map((r) => [r.sym, r])), meta: { ...feed.meta, breadth } },
    total: feed.rows.length, sameDate: rows.length, comparable: changes.length };
}
