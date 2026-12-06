/** The treemap's continuous diverging colour scale (the Finviz/TradingView discipline, in the
 *  family's own ink): colour runs from the family's printed loss red through a paper neutral at
 *  exactly zero to the family's printed gain green, saturating at a fixed cap per window. The
 *  cap is a constant of the window — never fitted to the day — so the same shade means the same
 *  move on any date, and the legend beside the map prints the range in force.
 *
 *  The caps sit past the 90th percentile of each window's published moves (day p90 ≈ 2.9%,
 *  week ≈ 8%, month ≈ 19% on the December 2026 editions), so an ordinary day still shows its
 *  texture while a violent move reaches full ink. Text colour is chosen from the tile's own
 *  luminance: ink on the pale half of the scale, white on the saturated half — a tile is
 *  readable at every point of the ramp, and the move's sign is always printed beside the
 *  colour, never carried by it alone. */
export type MapWindow = 'day' | 'week' | 'month';
export const MAP_WINDOWS: readonly { key: MapWindow; label: string; noun: string; cap: number }[] = [
  { key: 'day', label: '1 day', noun: 'one day', cap: 5 },
  { key: 'week', label: '1 week', noun: 'one week', cap: 10 },
  { key: 'month', label: '1 month', noun: 'one month', cap: 20 },
];
export const windowMeta = (w: MapWindow) => MAP_WINDOWS.find(x => x.key === w)!;

type RGB = [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
/* Stops per side, t = |move| / cap clamped to [0, 1]: paper → tint → the family's print ink. */
const NEUTRAL = hex('#ECE9E1');
const UP: RGB[] = [NEUTRAL, hex('#8CC7A6'), hex('#0B6B43')];
const DOWN: RGB[] = [NEUTRAL, hex('#E79A93'), hex('#A3221B')];
const INK = '#131A33';
const PAPER = '#FFFFFF';

const lerp = (a: RGB, b: RGB, t: number): RGB => [
  Math.round(a[0] + (b[0] - a[0]) * t),
  Math.round(a[1] + (b[1] - a[1]) * t),
  Math.round(a[2] + (b[2] - a[2]) * t),
];
const side = (stops: RGB[], t: number): RGB => (t <= 0.5 ? lerp(stops[0], stops[1], t * 2) : lerp(stops[1], stops[2], (t - 0.5) * 2));
const css = (c: RGB) => `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
/** Relative luminance (WCAG) of a scale colour — decides the tile's text colour. */
const luminance = (c: RGB) => {
  const f = (v: number) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
};

export interface HeatColour { bg: string; fg: string }
/** The colour pair for one move on the window's scale. Pure and total: any finite move maps
 *  inside the ramp, clamped at the cap; zero is exactly the neutral. */
export function heatColour(move: number, cap: number): HeatColour {
  const t = Math.max(-1, Math.min(1, move / cap));
  const rgb = t === 0 ? NEUTRAL : side(t > 0 ? UP : DOWN, Math.abs(t));
  return { bg: css(rgb), fg: luminance(rgb) > 0.32 ? INK : PAPER };
}

/** The legend's gradient: the same stops the tiles wear, so the bar cannot drift from the map. */
export function heatScaleGradient(cap: number): string {
  const at = (move: number) => heatColour(move, cap).bg;
  return `linear-gradient(90deg, ${at(-cap)} 0%, ${at(-cap / 2)} 25%, ${at(0)} 50%, ${at(cap / 2)} 75%, ${at(cap)} 100%)`;
}
