/** The full-map treemap layout: one continuous canvas, two squarified levels (lib/treemap.ts).
 *  Sector frames take area in proportion to their companies' total published market value;
 *  inside a frame, each company's tile takes area in proportion to its own published market
 *  value. Two honesty floors keep the geometry truthful without inventing size: a sector
 *  frame is never smaller than 0.5% of the map's value (so a small sector stays a visible,
 *  labelled place), and a tile never smaller than 0.02% of its sector's value (a tappable
 *  sliver instead of a sub-pixel strip). Every larger area is strictly proportional, and the
 *  floors are stated on the page.
 *
 *  Pure geometry in CSS pixels for a caller-measured box; the renderer converts to percentages
 *  of the canvas, so the placed map is exact at any width. */
import { squarify, type TreeRect } from './treemap.ts';

export interface TreemapTileIn { key: string; value: number }
export interface TreemapGroupIn { label: string; items: readonly TreemapTileIn[] }
export interface TreemapGroupOut {
  label: string;
  rect: TreeRect;          // the sector frame, canvas coordinates
  headerH: number;         // the label strip reserved at the frame's top (0 when too short)
  total: number;           // the sector's published market value in scope
  tiles: TreeRect[];       // company tiles, canvas coordinates, gap-inset applied
}
export interface TreemapLayout { groups: TreemapGroupOut[]; total: number }

export const GROUP_FLOOR_SHARE = 0.005;
export const TILE_FLOOR_SHARE = 0.0002;

export function headerHeight(frameH: number): number {
  return frameH >= 58 ? 21 : frameH >= 36 ? 16 : 0;
}

export function layoutTreemap(groups: readonly TreemapGroupIn[], w: number, h: number, gap = 1): TreemapLayout {
  const live = groups
    .map(g => ({ label: g.label, items: g.items.filter(i => i.value > 0), total: g.items.reduce((s, i) => s + Math.max(0, i.value), 0) }))
    .filter(g => g.items.length && g.total > 0)
    .sort((a, b) => b.total - a.total || a.label.localeCompare(b.label));
  const total = live.reduce((s, g) => s + g.total, 0);
  if (!total || w <= 0 || h <= 0) return { groups: [], total: 0 };
  const groupFloor = total * GROUP_FLOOR_SHARE;
  const frames = squarify(live.map(g => ({ key: g.label, value: Math.max(g.total, groupFloor) })), 0, 0, w, h);
  const byLabel = new Map(frames.map(f => [f.key, f]));
  const out: TreemapGroupOut[] = [];
  for (const g of live) {
    const frame = byLabel.get(g.label);
    if (!frame) continue;
    const headerH = headerHeight(frame.h);
    const inner = { x: frame.x, y: frame.y + headerH, w: frame.w, h: Math.max(0, frame.h - headerH) };
    const tileFloor = g.total * TILE_FLOOR_SHARE;
    const sorted = [...g.items].sort((a, b) => b.value - a.value || a.key.localeCompare(b.key));
    const rects = squarify(sorted.map(i => ({ key: i.key, value: Math.max(i.value, tileFloor) })), inner.x, inner.y, inner.w, inner.h);
    const inset = gap / 2;
    const tiles = rects.map(r => ({
      key: r.key,
      x: r.x + inset, y: r.y + inset,
      w: Math.max(0.5, r.w - gap), h: Math.max(0.5, r.h - gap),
    }));
    out.push({ label: g.label, rect: frame, headerH, total: g.total, tiles });
  }
  return { groups: out, total };
}

/** Label tiers for the full map — the Finviz discipline, one rung finer than the panel map:
 *  a tile prints only what fits without truncation, degrading symbol + name + move → symbol +
 *  move → symbol → the company's initial → nothing (the tile stays a link; its aria-label
 *  carries everything). */
export type MapLabel = 'full' | 'mid' | 'sym' | 'init' | 'none';
export function mapLabel(w: number, h: number): MapLabel {
  if (w >= 116 && h >= 58) return 'full';
  if (w >= 68 && h >= 36) return 'mid';
  if (w >= 40 && h >= 22) return 'sym';
  if (w >= 17 && h >= 15) return 'init';
  return 'none';
}
