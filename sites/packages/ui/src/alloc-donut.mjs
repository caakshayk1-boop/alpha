/** The AllocDonut's geometry (Construct pattern, 6 Dec 2026 — the "Donut chart" / "Knead" pots
 *  shape from AK's Construct Design reference, rebuilt in the family's own code): an allocation
 *  drawn as stroke segments on one circle. This module is the pure half: given the segments'
 *  amounts it returns each segment's share and its dash geometry — the length of circle it
 *  covers and where that length starts. The component and its client both draw from here, so
 *  the server paint and every later repaint agree by construction.
 *
 *  A segment is { id, label, amount, amountText }: the amount is the surface's own figure
 *  (used only for shares and geometry), amountText is the surface's own formatting of it.
 *  A segment with no positive amount takes no arc — it is reported in `excluded` so the
 *  surface can name it in words instead of drawing it as nothing. */

export const DONUT_TONES = ['var(--hue)', 'var(--state)', 'var(--warn)', 'var(--up)', 'var(--down)'];

/** The gap between two arcs, in circle units — a breath of the background between segments.
 *  With a single segment there is no gap: the circle is whole. */
export const DONUT_GAP = 1.25;

export function donutArcs(segments, radius = 15.9155) {
  const C = 2 * Math.PI * radius;
  const list = (Array.isArray(segments) ? segments : []).filter((s) => s && typeof s.id === 'string' && typeof s.label === 'string');
  const total = list.reduce((a, s) => a + (typeof s.amount === 'number' && Number.isFinite(s.amount) ? s.amount : 0), 0);
  const excluded = list.filter((s) => !(typeof s.amount === 'number' && Number.isFinite(s.amount) && s.amount > 0));
  if (!(total > 0)) return { total: 0, circumference: C, arcs: [], excluded };
  const shown = list.filter((s) => typeof s.amount === 'number' && Number.isFinite(s.amount) && s.amount > 0);
  const gap = shown.length > 1 ? DONUT_GAP : 0;
  let at = 0;
  const arcs = shown.map((s, i) => {
    const share = s.amount / total;
    const len = Math.max(0, share * C - gap);
    const arc = { id: s.id, label: s.label, amount: s.amount, amountText: s.amountText ?? '', share, len, offset: at, tone: DONUT_TONES[i % DONUT_TONES.length] };
    at += share * C;
    return arc;
  });
  return { total, circumference: C, arcs, excluded };
}

/** A share as the family's words: a whole percent, with "less than 1%" below the rounding. */
export function shareText(share) {
  if (typeof share !== 'number' || !Number.isFinite(share) || share <= 0) return '0%';
  const pct = share * 100;
  return pct < 1 ? 'less than 1%' : `${Math.round(pct)}%`;
}
