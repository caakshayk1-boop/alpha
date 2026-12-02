/** Presentation helpers for the new Rulebook. Every figure comes from the ledger through @rb; these only format and draw. A missing figure is a dash. */
export const DASH = '—';
const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
/** ₹ with Indian grouping and the true minus. */
export const rs = (v: unknown, dp = 0) => (fin(v) ? `${v < 0 ? '−' : ''}₹${Math.abs(v).toLocaleString('en-IN', { minimumFractionDigits: dp, maximumFractionDigits: dp })}` : DASH);
export const rsSigned = (v: unknown, dp = 0) => (fin(v) ? `${v > 0 ? '+' : v < 0 ? '−' : ''}₹${Math.abs(v).toLocaleString('en-IN', { minimumFractionDigits: dp, maximumFractionDigits: dp })}` : DASH);
export const pct = (v: unknown, dp = 1, sign = true) => { if (!fin(v)) return DASH; const t = Math.abs(v).toFixed(dp); return `${Number(t) === 0 ? '' : sign && v > 0 ? '+' : v < 0 ? '−' : ''}${t}%`; };
export const px = (v: unknown) => (fin(v) ? v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : DASH);
export const n0 = (v: unknown) => (fin(v) ? v.toLocaleString('en-IN') : DASH);
export const dir = (v: unknown) => (fin(v) ? (v > 0 ? 'up' : v < 0 ? 'down' : 'flat') : 'flat');
export const g1 = (v: number) => String(Math.round(v * 10) / 10);
/** An SVG polyline for a series on a fixed box; nulls break the line into segments, never interpolated. */
export function lines(vals: (number | null)[], w: number, h: number, lo: number, hi: number): string[] {
  const x = (i: number) => (vals.length < 2 ? 0 : (i / (vals.length - 1)) * w), y = (v: number) => h - ((v - lo) / (hi - lo || 1)) * h;
  const out: string[] = []; let cur: string[] = [];
  vals.forEach((v, i) => { if (v == null) { if (cur.length) out.push(cur.join(' ')); cur = []; } else cur.push(`${g1(x(i))},${g1(y(v))}`); });
  if (cur.length) out.push(cur.join(' '));
  return out;
}
