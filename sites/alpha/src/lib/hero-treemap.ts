/* A squarified treemap (Bruls, Huizing, van Wijk) for the home hero's heat map: items in, one
   rectangle each out, in a box. Pure layout — the caller owns the figures and the colours. The
   Map page's own layout lives in treemap.ts; this one carries generic payloads so the hero can
   nest sector blocks around company cells. */
export interface Rect { x: number; y: number; w: number; h: number }
export interface Cell<T> { item: T; v: number; r: Rect }

export function squarifyCells<T>(items: { item: T; v: number }[], box: Rect): Cell<T>[] {
  const total = items.reduce((a, b) => a + b.v, 0);
  if (total <= 0 || items.length === 0) return [];
  const scale = (box.w * box.h) / total;
  const nodes = items.map((i) => ({ ...i, a: i.v * scale }));
  const out: Cell<T>[] = [];
  let { x, y, w, h } = box;
  let row: typeof nodes = [];
  const worst = (r: typeof nodes, side: number) => {
    const sum = r.reduce((a, b) => a + b.a, 0);
    const max = Math.max(...r.map((q) => q.a));
    const min = Math.min(...r.map((q) => q.a));
    return Math.max((side * side * max) / (sum * sum), (sum * sum) / (side * side * min));
  };
  const place = (r: typeof nodes) => {
    const side = Math.min(w, h);
    const sum = r.reduce((a, b) => a + b.a, 0);
    const thick = sum / side;
    if (w >= h) { let yy = y; for (const q of r) { const hh = q.a / thick; out.push({ item: q.item, v: q.v, r: { x, y: yy, w: thick, h: hh } }); yy += hh; } x += thick; w -= thick; }
    else { let xx = x; for (const q of r) { const ww = q.a / thick; out.push({ item: q.item, v: q.v, r: { x: xx, y, w: ww, h: thick } }); xx += ww; } y += thick; h -= thick; }
  };
  let i = 0;
  while (i < nodes.length) {
    const side = Math.min(w, h);
    const cand = [...row, nodes[i]];
    if (row.length === 0 || worst(cand, side) <= worst(row, side)) { row = cand; i++; } else { place(row); row = []; }
  }
  if (row.length) place(row);
  return out;
}
