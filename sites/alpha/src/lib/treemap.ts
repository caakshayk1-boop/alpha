/** Squarified treemap layout (Bruls, Huizing & van Wijk): items are packed into rows along the
    short side of the remaining rectangle, keeping tile aspect ratios near 1 so labels stay legible.
    Pure geometry — the caller supplies values (published market value) and the target box; the
    returned rectangles tile the box exactly, in the input's order of placement (largest first is
    the caller's choice, not this module's). */
export interface TreeItem { key: string; value: number }
export interface TreeRect { key: string; x: number; y: number; w: number; h: number }

const sum = (row: readonly { area: number }[]) => row.reduce((s, r) => s + r.area, 0);
const worst = (row: readonly { area: number }[], side: number) => {
  const s = sum(row);
  if (!s || !side) return Infinity;
  let mx = 0, mn = Infinity;
  for (const r of row) { if (r.area > mx) mx = r.area; if (r.area < mn) mn = r.area; }
  return Math.max((side * side * mx) / (s * s), (s * s) / (side * side * mn));
};

export function squarify(items: readonly TreeItem[], x: number, y: number, w: number, h: number): TreeRect[] {
  const usable = items.filter(i => i.value > 0);
  const total = usable.reduce((s, i) => s + i.value, 0);
  if (!total || w <= 0 || h <= 0) return [];
  const scale = (w * h) / total;
  const rects: TreeRect[] = [];
  let row: { key: string; area: number }[] = [];
  let rx = x, ry = y, rw = w, rh = h;
  const layoutRow = () => {
    const s = sum(row);
    if (rw >= rh) {
      const colW = s / rh;
      let cy = ry;
      for (const it of row) { const ih = it.area / colW; rects.push({ key: it.key, x: rx, y: cy, w: colW, h: ih }); cy += ih; }
      rx += colW; rw -= colW;
    } else {
      const rowH = s / rw;
      let cx = rx;
      for (const it of row) { const iw = it.area / rowH; rects.push({ key: it.key, x: cx, y: ry, w: iw, h: rowH }); cx += iw; }
      ry += rowH; rh -= rowH;
    }
    row = [];
  };
  for (const item of usable) {
    const next = { key: item.key, area: item.value * scale };
    if (row.length && worst([...row, next], Math.min(rw, rh)) > worst(row, Math.min(rw, rh))) layoutRow();
    row.push(next);
  }
  if (row.length) layoutRow();
  return rects;
}

/** Label degradation by tile size: a tile only carries the text that fits without truncation.
    full — symbol, company name and the move; mid — symbol and the move; sym — symbol alone;
    none — the tile stays a link (its aria-label carries everything) but prints nothing. */
export type TileLabel = 'full' | 'mid' | 'sym' | 'none';
export function tileLabel(w: number, h: number): TileLabel {
  if (w >= 118 && h >= 60) return 'full';
  if (w >= 72 && h >= 38) return 'mid';
  if (w >= 44 && h >= 24) return 'sym';
  return 'none';
}
