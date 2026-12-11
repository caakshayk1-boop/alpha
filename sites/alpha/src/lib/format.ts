/** Formatting, once: the true minus, Indian digit grouping, dates as people say them. A missing figure is a dash. */
export const DASH = '—';
const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
export const num = (v: unknown, dp = 0) => (fin(v) ? v.toLocaleString('en-IN', { minimumFractionDigits: dp, maximumFractionDigits: dp }).replace('-', '−') : DASH);
export const pct = (v: unknown, dp = 1, sign = true) => { if (!fin(v)) return DASH; const t = Math.abs(v).toFixed(dp); const zero = Number(t) === 0; return `${zero ? '' : sign && v > 0 ? '+' : v < 0 ? '−' : ''}${t}%`; };
export const dir = (v: unknown) => (fin(v) ? (v > 0 ? 'up' : v < 0 ? 'down' : 'flat') : 'flat');
export const shortDate = (iso: string | null | undefined) => (iso ? new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : DASH);
export const longDate = (iso: string | null | undefined) => (iso ? new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : DASH);
export const weekday = (iso: string | null | undefined) => (iso ? new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-IN', { weekday: 'long', timeZone: 'UTC' }) : null);
/** geometry for SVG and CSS widths, one decimal place */
export const g1 = (v: number) => String(Math.round(v * 10) / 10);
/** Company URLs, unchanged from the old Alpha so every link keeps working: "&" becomes "_" (M&M is /company/M_M/). */
export const symToSlug = (sym: string) => sym.toUpperCase().replace(/&/g, '_');
export const slugToSym = (slug: string) => decodeURIComponent(slug).toUpperCase().replace(/_/g, '&');
export const companyHref = (sym: string) => `/company/${symToSlug(sym)}/`;
/** The symbols that get a /company/ page: in the screen, and a plain NSE symbol. A study or feed can name a company the screen has dropped. */
export const COMPANY_SYM = /^[A-Za-z0-9&-]{1,20}$/;
export const companyPageSyms = (rows: readonly { sym: string }[]) => new Set(rows.map((r) => r.sym).filter((s) => COMPANY_SYM.test(s)));
