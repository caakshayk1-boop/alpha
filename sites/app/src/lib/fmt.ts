/* Presentation only. Every figure comes from a ledger or engine output; a missing figure is a dash, never a zero. */
export const DASH = '—';
const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const MIN = '−';
export const rsSigned = (v: unknown, dp = 0) => (fin(v) ? `${v > 0 ? '+' : v < 0 ? MIN : ''}₹${Math.abs(v).toLocaleString('en-IN', { minimumFractionDigits: dp, maximumFractionDigits: dp })}` : DASH);
export const rs = (v: unknown, dp = 0) => (fin(v) ? `${v < 0 ? MIN : ''}₹${Math.abs(v).toLocaleString('en-IN', { minimumFractionDigits: dp, maximumFractionDigits: dp })}` : DASH);
export const rSigned = (v: unknown, dp = 2) => (fin(v) ? `${v > 0 ? '+' : v < 0 ? MIN : ''}${Math.abs(v).toFixed(dp)}R` : DASH);
export const pct = (v: unknown, dp = 1) => (fin(v) ? `${v < 0 ? MIN : ''}${Math.abs(v).toFixed(dp)}%` : DASH);
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** 2026-12-11 → 11 Dec 2026. Anything else passes through unchanged. */
export const day = (iso: string | null | undefined) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? ''); return m ? `${Number(m[3])} ${MON[Number(m[2]) - 1]} ${m[1]}` : (iso ?? DASH); };
export const dir = (v: unknown) => (fin(v) ? (v > 0 ? 'up' : v < 0 ? 'down' : 'flat') : 'flat');
