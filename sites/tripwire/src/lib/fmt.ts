/** Formatting for the new Tripwire: the true minus, Indian grouping, dates as people say them. A missing figure is a dash. */
export const DASH = '—';
const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
export const longDate = (iso: string | null | undefined) => (iso ? new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : DASH);
export const shortDate = (iso: string | null | undefined) => (iso ? new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : DASH);
export const px = (v: unknown) => (fin(v) ? v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : DASH);
export const n0 = (v: unknown) => (fin(v) ? v.toLocaleString('en-IN') : DASH);
export const pct = (v: unknown, dp = 1, sign = true) => { if (!fin(v)) return DASH; const t = Math.abs(v).toFixed(dp); return `${Number(t) === 0 ? '' : sign && v > 0 ? '+' : v < 0 ? '−' : ''}${t}%`; };
export const r = (v: unknown, dp = 2) => (fin(v) ? `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(dp)}R` : DASH);
export const dir = (v: unknown) => (fin(v) ? (v > 0 ? 'up' : v < 0 ? 'down' : 'flat') : 'flat');
export const g1 = (v: number) => String(Math.round(v * 10) / 10);

export const markDates = (first: string | null, last: string | null) => !first ? 'No dated marks' : first === last ? longDate(first) : `${longDate(first)} to ${longDate(last)}`;

const clockIst = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export function timestampIst(iso: string | null | undefined) {
  if (!iso || !/T.*(?:Z|[+-]\d{2}:\d{2})$/.test(iso)) return null;
  const date = new Date(iso);
  return Number.isFinite(date.getTime()) ? clockIst.format(date) + ' IST' : null;
}
