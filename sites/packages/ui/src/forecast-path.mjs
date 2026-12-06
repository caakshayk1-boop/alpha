/** The ForecastSlider's arithmetic (Construct pattern, 6 Dec 2026 — the "Forecast glass" shape
 *  from AK's Construct Design reference, rebuilt in the family's own code): a slider walks a
 *  path the owning surface has already computed, and every figure the slider shows is a point
 *  of that path, read — never recomputed, never interpolated. This module is the pure half:
 *  given the path's points it says which point an index names and where a target is crossed.
 *  A point is { label, value, valueText, note? }: the label names the moment (a month, an age),
 *  the value is the path's own number (used only for the crossing test), and valueText is the
 *  surface's own formatting of it — the slider prints the surface's words, not its own. */

const validPoint = (p) => p && typeof p.label === 'string' && typeof p.value === 'number'
  && Number.isFinite(p.value) && typeof p.valueText === 'string';

/** The path with anything unusable removed — a point that cannot be read is not a point. */
export function cleanPoints(points) {
  return Array.isArray(points) ? points.filter(validPoint) : [];
}

/** An index held inside the path: below the start is the start, past the end is the end. */
export function clampIndex(points, index) {
  const n = cleanPoints(points).length;
  if (!n || typeof index !== 'number' || !Number.isFinite(index)) return 0;
  return Math.min(n - 1, Math.max(0, Math.round(index)));
}

/** The readout for one position on the path: the point itself and where it stands on the walk
 *  (the first point is "today" in every adoption so far — the surface names it in its label). */
export function forecastReadout(points, index) {
  const pts = cleanPoints(points);
  if (pts.length < 2) return null;
  const i = clampIndex(pts, index);
  return { index: i, point: pts[i], isFirst: i === 0, isLast: i === pts.length - 1, count: pts.length };
}

/** The first point at which the path reaches `target` — the crossing the slider marks on its
 *  track. −1 when the path never reaches it (a falling path, a target beyond the horizon):
 *  the mark is then absent, never placed by guess. */
export function crossingIndex(points, target) {
  if (typeof target !== 'number' || !Number.isFinite(target)) return -1;
  const pts = cleanPoints(points);
  for (let i = 0; i < pts.length; i++) if (pts[i].value >= target) return i;
  return -1;
}
