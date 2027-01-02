/* The terminal chart's arithmetic (2 Jan 2027), apart from the drawing so it can be tested. Missing values stay missing: a line
   breaks where it has none, and nothing is carried across the gap. */
export type Vals = (number | null)[];
const fin = (v: number | null | undefined): v is number => typeof v === 'number' && Number.isFinite(v);
/** Round steps (1, 2, 2.5 or 5 times a power of ten) inside the range: about `want` of them. */
export function ticks(lo: number, hi: number, want = 4): number[] {
  if (!(hi > lo)) return [lo];
  const raw = (hi - lo) / want, p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= raw * 0.75)!, out: number[] = [];
  for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + step * 1e-9; v += step) out.push(Math.abs(v) < step * 1e-6 ? 0 : +v.toFixed(10));
  return out;
}
export function bounds(lists: Vals[], also: number[] = [], pad = 0.08): [number, number] {
  const all = [...lists.flat().filter(fin), ...also];
  if (!all.length) return [0, 1];
  const lo = Math.min(...all), hi = Math.max(...all), span = hi - lo || Math.abs(hi) * 0.02 || 1;
  return [lo - span * pad, hi + span * pad];
}
/** An SVG path in a 0–100 box, broken at every missing value. */
export function path(vals: Vals, lo: number, hi: number): string {
  let pen = false, d = '';
  vals.forEach((v, i) => { if (!fin(v)) { pen = false; return; } d += `${pen ? 'L' : 'M'}${(vals.length > 1 ? (i / (vals.length - 1)) * 100 : 50).toFixed(3)},${((1 - (v - lo) / (hi - lo)) * 100).toFixed(3)}`; pen = true; });
  return d;
}
/** The average of the last n values at each point; null until there are n, or where one of them is missing. */
export function average(vals: Vals, n: number): Vals {
  return vals.map((_, i) => { if (i < n - 1) return null; const w = vals.slice(i - n + 1, i + 1); return w.every(fin) ? (w as number[]).reduce((a, b) => a + b, 0) / n : null; });
}
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "1 Jan", or "1 Jan 27" with the year. Written by hand so the server's page and the phone's match. */
export const dayWords = (iso: string, year = false) => `${+iso.slice(8, 10)} ${MON[+iso.slice(5, 7) - 1]}${year ? ' ' + iso.slice(2, 4) : ''}`;
/** Up to `max` labels under the plot: month starts on a long span, even steps on a short one. None sits where it would be cut. */
export function dateMarks(days: string[], max = 4): { i: number; text: string }[] {
  const n = days.length; if (n < 2) return [];
  if (n > 70) {
    const first = days.flatMap((d, i) => (i && d.slice(0, 7) !== days[i - 1].slice(0, 7) && i > n * 0.05 && i < n * 0.95 ? [i] : [])), step = Math.ceil(first.length / max);
    return first.filter((_, k) => k % step === 0).map((i) => ({ i, text: days[i].slice(5, 7) === '01' ? days[i].slice(0, 4) : MON[+days[i].slice(5, 7) - 1] }));
  }
  const k = Math.min(max, n); return Array.from({ length: k }, (_, j) => Math.round(((j + 0.5) / k) * (n - 1))).map((i) => ({ i, text: dayWords(days[i]) }));
}
/** Runs of one state: [key, from, to) in index terms. */
export function runs(keys: (string | null)[]): { key: string | null; from: number; to: number }[] {
  const out: { key: string | null; from: number; to: number }[] = [];
  keys.forEach((k, i) => { const last = out.at(-1); if (last && last.key === k) last.to = i + 1; else out.push({ key: k, from: i, to: i + 1 }); });
  return out;
}
