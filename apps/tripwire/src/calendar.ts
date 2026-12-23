/** The exchange-session calendar: which days the NSE cash market trades, and the first and last session around any day. ONE answer for every clock in the app
 *  (the header strip, the freshness words, the polling that stops when the market is shut, the staleness of a screen, the Data screen).
 *
 *  SOURCE. NSE circular "Holidays for the calendar year 2026 - Equities", read from nseindia.com/resources/exchange-communication-holidays on 27 Oct 2026 and
 *  cross-checked against BSE's equity list and against the sessions the Nifty actually printed (test: every weekday of 2026 missing from the price history is
 *  in this list, and nothing in this list up to the history's last day traded). 2027: NSE circular NSE/CMTR/78111, 22 Dec 2026 (ten weekday closures; BSE announced the same dates).
 *  A year this file does not cover is NOT guessed: every weekday counts as a
 *  session and `covered()` says false, so a page can say the calendar ends rather than pretend.
 *  Weekend holidays on the circular (Mahashivratri, Id-Ul-Fitr, Independence Day) change nothing: the market is shut at weekends anyway.
 *  Muhurat trading (Diwali Laxmi Pujan: Sunday 8 Nov 2026, Friday 29 Oct 2027) is a short special session whose hours the exchange announces separately: it is recorded below and
 *  NOT modelled as an ordinary session (no bars, no ledger night is expected for it). */
export const CALENDAR = { years: '2026 and 2027', from: '2026-01-01', through: '2027-12-31', source: 'NSE circulars, Holidays for the calendar year 2026 - Equities (read 27 Oct 2026) and NSE/CMTR/78111 for 2027 (22 Dec 2026)', version: 'nse-2027-1' } as const;

export const HOLIDAYS: Readonly<Record<string, string>> = {
  '2026-01-15': 'Municipal Corporation Election, Maharashtra', '2026-01-26': 'Republic Day', '2026-03-03': 'Holi', '2026-03-26': 'Shri Ram Navami',
  '2026-03-31': 'Shri Mahavir Jayanti', '2026-04-03': 'Good Friday', '2026-04-14': 'Dr. Baba Saheb Ambedkar Jayanti', '2026-05-01': 'Maharashtra Day',
  '2026-05-28': 'Bakri Id', '2026-06-26': 'Muharram', '2026-09-14': 'Ganesh Chaturthi', '2026-10-02': 'Mahatma Gandhi Jayanti', '2026-10-20': 'Dussehra',
  '2026-11-10': 'Diwali-Balipratipada', '2026-11-24': 'Prakash Gurpurb Sri Guru Nanak Dev', '2026-12-25': 'Christmas',
  // 2027: NSE circular NSE/CMTR/78111, 22 Dec 2026.
  '2027-01-26': 'Republic Day', '2027-03-10': 'Id-Ul-Fitr (Ramadan Eid)', '2027-03-22': 'Holi', '2027-03-26': 'Good Friday',
  '2027-04-14': 'Dr. Baba Saheb Ambedkar Jayanti', '2027-04-15': 'Shri Ram Navami', '2027-04-19': 'Shri Mahavir Jayanti', '2027-05-17': 'Bakri Id',
  '2027-06-16': 'Muharram', '2027-10-29': 'Diwali Laxmi Pujan',
};
export const SPECIAL: Readonly<Record<string, string>> = { '2026-11-08': 'Diwali Laxmi Pujan: Muhurat trading, a short evening session whose hours the exchange announces',
  '2027-10-29': 'Diwali Laxmi Pujan: Muhurat trading, a short session whose hours the exchange announces' };

const DAY_MS = 86400000;
export const OPEN_MIN = 9 * 60 + 15, CLOSE_MIN = 15 * 60 + 30;
/** The closing auction (NSE, from Monday 7 Dec 2026): continuous trading still ends at CLOSE_MIN, but the session's final
 *  window — the closing auction for eligible names — runs to AUCTION_END_MIN. Before AUCTION_FROM there was no such window
 *  and the session simply ended at 15:30. One statement of the change, here, so every clock below inherits it. */
export const AUCTION_FROM = '2026-12-07', AUCTION_END_MIN = 15 * 60 + 40;
/** The minute the session's last window ends on `day`: the auction end on a day that has one, the continuous close before. */
export const sessionEndMin = (day: string): number => (day >= AUCTION_FROM ? AUCTION_END_MIN : CLOSE_MIN);
const parse = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
/** The Indian calendar day and minutes since midnight for an instant. */
export const istClock = (nowMs: number) => { const d = new Date(nowMs + 330 * 60000); return { day: d.toISOString().slice(0, 10), mins: d.getUTCHours() * 60 + d.getUTCMinutes(), wd: d.getUTCDay() }; };

export const covered = (day: string) => day >= CALENDAR.from && day <= CALENDAR.through;
export const holidayName = (day: string): string | null => HOLIDAYS[day] ?? null;
export function isTradingDay(day: string): boolean { const wd = new Date(parse(day)).getUTCDay(); return wd !== 0 && wd !== 6 && !HOLIDAYS[day]; }
export function prevSession(day: string): string { let t = parse(day) - DAY_MS; while (!isTradingDay(iso(t))) t -= DAY_MS; return iso(t); }
export function nextSession(day: string): string { let t = parse(day) + DAY_MS; while (!isTradingDay(iso(t))) t += DAY_MS; return iso(t); }
/** Trading days strictly after `a` up to and including `b`. */
export function sessionsBetween(a: string, b: string): number { let n = 0; for (let t = parse(a) + DAY_MS; t <= parse(b); t += DAY_MS) if (isTradingDay(iso(t))) n++; return n; }

/** The latest session whose close has passed (16:00 IST, to let the last prints and the close settle — the auction-era close completes at 15:40, so 16:00 still leaves the settle room). */
export function lastFinishedSession(nowMs = Date.now()): string {
  const { day, mins } = istClock(nowMs); return isTradingDay(day) && mins >= 16 * 60 ? day : prevSession(day);
}
/** True when the CONTINUOUS cash session is on right now by the clock and the calendar (09:15 to 15:30; the closing auction is a separate window — see marketActiveNow). */
export function marketOpenNow(nowMs = Date.now()): boolean { const { day, mins } = istClock(nowMs); return isTradingDay(day) && mins >= OPEN_MIN && mins < CLOSE_MIN; }
/** True while the market is still ACTIVE: the continuous session, or the closing-auction window on a day that has one (from 7 Dec 2026, to 15:40). For consumers that must keep working while prices can still print — the alert window, the quote-health judgement — rather than only while continuous trading runs. */
export function marketActiveNow(nowMs = Date.now()): boolean { const { day, mins } = istClock(nowMs); return isTradingDay(day) && mins >= OPEN_MIN && mins < sessionEndMin(day); }
/** Why the market is shut today, in words, or null when it is an ordinary trading day (or a weekend). */
export function closureToday(nowMs = Date.now()): string | null { const { day } = istClock(nowMs); const h = holidayName(day); return h ? `NSE holiday: ${h}` : null; }
export const calendarNote = (nowMs = Date.now()): string | null => { const { day } = istClock(nowMs); return covered(day) ? null : `The session calendar covers ${CALENDAR.years} only; for ${day.slice(0, 4)} every weekday is treated as a session.`; };

/** ONE statement about exchange holidays, for every screen that has to say whether they are handled (Data, Methodology, Help). It is built from this file's own tables, so it cannot drift from what
 *  the clocks do: the number of listed holidays, the version, the special session and the year the table stops. A screen quotes it; it never writes its own. */
export function holidayStatement(): string {
  const n = Object.keys(HOLIDAYS).length; const sp = Object.keys(SPECIAL).map((d) => `${d.slice(8)}/${d.slice(5, 7)}/${d.slice(0, 4)}`);
  return `Exchange holidays are modelled. The session calendar (${CALENDAR.version}) lists the ${n} NSE equity-market holidays of ${CALENDAR.years}, read from the exchange's own circulars, so a listed holiday is never counted as a session or as lateness, and a shut market is never expected to be printing.${sp.length ? ` The Muhurat sessions on ${sp.join(' and ')} are listed but not modelled: their hours are announced separately.` : ''} The calendar covers ${CALENDAR.years} only; for any other year every weekday is treated as a session, and the app says so.`;
}
/** True on a day the calendar lists as a special (Muhurat) session: a print then can be current although the ordinary clock says shut. Its hours are not modelled. */
export const isSpecialDay = (day: string): boolean => !!SPECIAL[day];
/** The session a position runs out of time: its entry session is the first of `horizon`. Null past the published holiday calendar. */
export function lastSession(entryDay: string, horizon: number): string | null {
  let d = entryDay; for (let i = 1; i < horizon; i++) { d = nextSession(d); if (!covered(d)) return null; }
  return covered(d) ? d : null;
}
