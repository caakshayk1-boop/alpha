/** Geometry for the hero shape kit (DESIGN.md §13.2 (d), §13.6): the ring, the small circle and
 *  the tile the three home heroes compose their synopses from (AOTP-Clean Wave 1, 6 Dec 2026).
 *  This module is the pure half: given a published fraction it returns the ring's dash geometry.
 *  The shapes carry data in through props only — no site data is baked in here, and a fraction
 *  that is missing or not a number draws no arc at all: the surface renders its own designed
 *  not-published state in the centre instead of a guessed proportion. */

/** The ring's viewBox edge and radius: a 120-unit box, the stroke centred on r=54, so a stroke
 *  of up to 12 units never clips. One geometry for every ring in the family. */
export const RING_BOX = 120;
export const RING_R = 54;

/** A fraction is a share: a finite number, clamped to [0, 1]. Anything else is not a share —
 *  it returns null, and null draws no arc (the absence is the surface's to name, never a 0%
 *  the data did not say). */
export function clampFraction(fraction) {
  if (typeof fraction !== 'number' || !Number.isFinite(fraction)) return null;
  return Math.min(1, Math.max(0, fraction));
}

/** The ring's dash geometry for `fraction` of the circle at `radius`: the circumference, the
 *  arc length the fraction covers, and the dasharray strings for the resting state and for the
 *  settle animation's empty start (§13.6.1 — the stroke draws from nothing to the published
 *  proportion; the resting state is always the final proportion, so no-JS and reduced-motion
 *  readers see the finished ring). Returns null when the fraction is not a share. */
export function ringGeometry(fraction, radius = RING_R) {
  const f = clampFraction(fraction);
  if (f === null) return null;
  const c = 2 * Math.PI * radius;
  const arc = f * c;
  const round = (n) => Math.round(n * 1000) / 1000;
  return {
    fraction: f,
    circumference: round(c),
    arc: round(arc),
    dasharray: `${round(arc)} ${round(c)}`,
    settleFrom: `0 ${round(c)}`,
  };
}
