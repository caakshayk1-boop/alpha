/** Quote clocks label the provider's print, not the time this browser fetched it. */
const INDIA = 'Asia/Kolkata';
const dayFormat = new Intl.DateTimeFormat('en-CA', { timeZone: INDIA, year: 'numeric', month: '2-digit', day: '2-digit' });
const stampFormat = new Intl.DateTimeFormat('en-GB', { timeZone: INDIA, day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export function quoteDay(sec: number | null | undefined) {
  return sec && Number.isFinite(sec) && sec > 0 && sec <= 8.64e12 ? dayFormat.format(sec * 1000) : null;
}
export function quoteBasis(sec: number | null | undefined, expectedSession?: string) {
  const day = quoteDay(sec);
  if (!day || sec == null) return 'Delayed quote · time not reported · Yahoo Finance';
  return `${expectedSession && day < expectedSession ? 'Older delayed quote' : 'Delayed quote'} · ${stampFormat.format(sec * 1000)} IST · Yahoo Finance`;
}
export function closeBasis(asOf: string | null | undefined, edition?: string | null) {
  if (!asOf || !/^\d{4}-\d{2}-\d{2}$/.test(asOf)) return 'Published screen · close date not reported';
  return `${edition && asOf < edition ? 'Older screen close' : 'Published screen close'} · ${asOf} IST · Alpha screen`;
}
export const TRIP_LIMIT = 'Saved only on this device. Alpha checks this trip while it is open and visible. No background, push or email alerts.';
