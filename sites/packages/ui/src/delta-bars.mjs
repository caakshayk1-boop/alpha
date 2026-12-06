/** The DeltaBars' arithmetic (Construct pattern, 6 Dec 2026 — the "Bar chart" shape from AK's
 *  Construct Design reference, rebuilt in the family's own code): one published series, a
 *  window of its last N points, the bars of those points, and the period delta — the last
 *  point against the window's first, as a percentage. This module is the pure half; the
 *  component renders from it, so the server paint is the whole behaviour and the range
 *  switch only chooses which already-rendered window stands.
 *
 *  A point is { date, value }: the date is the series' own (an ISO day), the value its own
 *  published figure. A window with fewer than two usable points is not a window — barWindow
 *  returns null and the surface states the range unavailable, in words, on the widget. */

const validPoint = (p) => p && typeof p.date === 'string' && typeof p.value === 'number' && Number.isFinite(p.value) && p.value > 0;

/** The series with anything unusable removed, oldest first (the caller's order is trusted
 *  for chronology; duplicates by date keep the last, as a corrected print supersedes). */
export function cleanSeries(series) {
  const byDate = new Map();
  for (const p of Array.isArray(series) ? series : []) if (validPoint(p)) byDate.set(p.date, p);
  return [...byDate.values()].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/** The last `sessions` points and the delta across them. The delta is measured from the
 *  window's first close to its last — the period's start, as the pattern's contract states. */
export function barWindow(series, sessions) {
  const pts = cleanSeries(series);
  if (typeof sessions !== 'number' || !Number.isFinite(sessions) || sessions < 2 || pts.length < 2) return null;
  const win = pts.slice(-Math.floor(sessions));
  if (win.length < 2) return null;
  const first = win[0], last = win[win.length - 1];
  return { points: win, first, last, deltaPct: (last.value / first.value - 1) * 100, held: pts.length };
}

/** Bar heights as percentages of the plot: scaled between the window's own low and high —
 *  a close series moves in small percentages, and a zero-baseline would draw five identical
 *  pillars and say nothing. The floor keeps the lowest bar visible as a bar; the component
 *  states the scaling in words beside the figures, which are printed exactly. */
export function barHeights(points, floorPct = 14) {
  const vs = (Array.isArray(points) ? points : []).map((p) => p?.value).filter((v) => typeof v === 'number' && Number.isFinite(v));
  if (!vs.length) return [];
  const lo = Math.min(...vs), hi = Math.max(...vs), span = hi - lo;
  return vs.map((v) => (span > 0 ? floorPct + ((v - lo) / span) * (100 - floorPct) : 100));
}
