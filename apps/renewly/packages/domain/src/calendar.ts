import { Temporal } from '@js-temporal/polyfill';

/** True only for a real Gregorian YYYY-MM-DD date (years 0001–9999). */
export function validateCalendarDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date.startsWith('0000')) return false;
  try { return Temporal.PlainDate.from(date, { overflow: 'reject' }).toString() === date; }
  catch { return false; }
}

export function calendarDate(date: string): Temporal.PlainDate {
  if (!validateCalendarDate(date)) throw new RangeError(`Invalid calendar date: ${date}`);
  return Temporal.PlainDate.from(date);
}

/** Calendar days, not elapsed 24-hour periods; positive when date follows today. */
export function daysBetween(today: string, date: string): number {
  return calendarDate(today).until(calendarDate(date), { largestUnit: 'days' }).days;
}

/** Obtain an item's local date from an explicit ISO instant; no implicit clock. */
export function todayInZone(timezone: string, now: string): string {
  return Temporal.Instant.from(now).toZonedDateTimeISO(timezone).toPlainDate().toString();
}

/** Add positive whole months, clamping to the ORIGINAL anchor day. */
export function advance(date: string, months: number, anchorDay: number): string {
  if (!Number.isSafeInteger(months) || months < 1) throw new RangeError('months must be a positive safe integer');
  if (!Number.isInteger(anchorDay) || anchorDay < 1 || anchorDay > 31) throw new RangeError('anchorDay must be 1–31');
  const month = calendarDate(date).with({ day: 1 }).add({ months });
  const result = month.with({ day: Math.min(anchorDay, month.daysInMonth) }).toString();
  if (!validateCalendarDate(result)) throw new RangeError('Result is outside supported calendar years');
  return result;
}

/** Localized date without converting it to the viewer's timezone. */
export function formatDate(date: string, locale: string): string {
  const value = calendarDate(date);
  const utc = new Date(0);
  utc.setUTCFullYear(value.year, value.month - 1, value.day);
  return new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC', calendar: 'gregory' }).format(utc);
}
