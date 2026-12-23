/** NSE cash-market sessions. Holiday lists for 2026 and 2027 copied (with attribution) from the NSE circulars as recorded in Tripwire's calendar.ts;
 *  not imported across apps. A year not covered is NOT guessed: covered() says false. Refresh each December. */
export const CAL = { through: '2027-12-31', version: 'nse-2027-1' };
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
const ms = (d: string) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
const iso = (m: number) => new Date(m).toISOString().slice(0, 10);
export const covered = (d: string) => d <= CAL.through && d >= '2026-01-01';
export function isSession(d: string): boolean { const w = new Date(ms(d)).getUTCDay(); return w !== 0 && w !== 6 && !HOLIDAYS[d]; }
export function nextSession(d: string): string { let m = ms(d); do { m += 86400000; } while (!isSession(iso(m))); return iso(m); }
export function prevSession(d: string): string { let m = ms(d); do { m -= 86400000; } while (!isSession(iso(m))); return iso(m); }
/** The IST session date whose daily bar is still forming at `nowMs`: today's date, on a session day, before 16:30 IST (the close is 15:30;
 *  the extra hour lets the provider settle the bar). Otherwise null. A ledger must never be marked to a forming bar: on 1 Dec 2026 a
 *  run started at 14:17 IST recorded that day from mid-session prices, and the book is append-only. Pure (clock passed in). */
export function formingSession(nowMs: number): string | null {
  const ist = new Date(nowMs + 5.5 * 3600000); const day = ist.toISOString().slice(0, 10);
  return isSession(day) && ist.getUTCHours() * 60 + ist.getUTCMinutes() < 16 * 60 + 30 ? day : null;
}
