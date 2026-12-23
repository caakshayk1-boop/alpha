/** Quote clocks label the provider's print, not the time this browser fetched it. */
const INDIA = 'Asia/Kolkata';
const dayFormat = new Intl.DateTimeFormat('en-CA', { timeZone: INDIA, year: 'numeric', month: '2-digit', day: '2-digit' });
const closeFormat = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });
const stampFormat = new Intl.DateTimeFormat('en-GB', { timeZone: INDIA, day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export function quoteDay(sec: number | null | undefined) {
  if (sec == null || !Number.isFinite(sec) || sec <= 0 || sec > 8.64e12) return null;
  const parts = Object.fromEntries(dayFormat.formatToParts(sec * 1000).map(p => [p.type, p.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}
export function quoteBasis(sec: number | null | undefined, expectedSession?: string) {
  const day = quoteDay(sec);
  if (!day || sec == null) return 'Delayed quote · time not reported · Yahoo Finance';
  return `${expectedSession && day < expectedSession ? 'Older delayed quote' : 'Delayed quote'} · ${stampFormat.format(sec * 1000)} IST · Yahoo Finance`;
}
export function closeBasis(asOf: string | null | undefined, edition?: string | null, flaggedStale = false) {
  if (!asOf || !/^\d{4}-\d{2}-\d{2}$/.test(asOf)) return 'Published screen · close date not reported';
  return `${flaggedStale || (edition && asOf < edition) ? 'Older screen close' : 'Published screen close'} · ${closeFormat.format(Date.parse(`${asOf}T00:00:00Z`))} · Alpha screen`;
}
export const TRIP_LIMIT = 'Saved only on this device. Alpha checks this trip while it is open and visible. No background, push or email alerts.';

type Bars = { t: number[]; c: number[]; prev: number | null };
type Print = { t: number; px: number; prev: number | null };

// Replace the forming minute or add the next actual print. A new session needs its own bars.
export function followIntraday(bars: Bars, q?: Print): Bars {
  const last = bars.t.at(-1);
  if (!last || !q || !Number.isFinite(q.px) || q.px <= 0 || q.t < last || quoteDay(last) !== quoteDay(q.t)) return bars;
  const replace = Math.floor(last / 60) === Math.floor(q.t / 60);
  const end = bars.t.length - Number(replace);
  return {
    t: [...bars.t.slice(0, end), q.t],
    c: [...bars.c.slice(0, end), q.px],
    prev: q.prev != null && Number.isFinite(q.prev) && q.prev > 0 ? q.prev : bars.prev,
  };
}

const chartTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: INDIA, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
export function intradayCaption(sec?: number) {
  return sec && quoteDay(sec) ? `1-minute bars · ${chartTime.format(sec * 1000)} IST` : '1-minute bars';
}
