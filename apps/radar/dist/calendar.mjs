export const CALENDAR = {
    years: '2026 and 2027',
    from: '2026-01-01',
    through: '2027-12-31',
    source: 'NSE circulars, Holidays for the calendar year 2026 - Equities (read 27 Oct 2026) and NSE/CMTR/78111 for 2027 (22 Dec 2026)',
    version: 'nse-2027-1'
};
export const HOLIDAYS = {
    '2026-01-15': 'Municipal Corporation Election, Maharashtra',
    '2026-01-26': 'Republic Day',
    '2026-03-03': 'Holi',
    '2026-03-26': 'Shri Ram Navami',
    '2026-03-31': 'Shri Mahavir Jayanti',
    '2026-04-03': 'Good Friday',
    '2026-04-14': 'Dr. Baba Saheb Ambedkar Jayanti',
    '2026-05-01': 'Maharashtra Day',
    '2026-05-28': 'Bakri Id',
    '2026-06-26': 'Muharram',
    '2026-09-14': 'Ganesh Chaturthi',
    '2026-10-02': 'Mahatma Gandhi Jayanti',
    '2026-10-20': 'Dussehra',
    '2026-11-10': 'Diwali-Balipratipada',
    '2026-11-24': 'Prakash Gurpurb Sri Guru Nanak Dev',
    '2026-12-25': 'Christmas',
    '2027-01-26': 'Republic Day',
    '2027-03-10': 'Id-Ul-Fitr (Ramadan Eid)',
    '2027-03-22': 'Holi',
    '2027-03-26': 'Good Friday',
    '2027-04-14': 'Dr. Baba Saheb Ambedkar Jayanti',
    '2027-04-15': 'Shri Ram Navami',
    '2027-04-19': 'Shri Mahavir Jayanti',
    '2027-05-17': 'Bakri Id',
    '2027-06-16': 'Muharram',
    '2027-10-29': 'Diwali Laxmi Pujan'
};
export const SPECIAL = {
    '2026-11-08': 'Diwali Laxmi Pujan: Muhurat trading, a short evening session whose hours the exchange announces',
    '2027-10-29': 'Diwali Laxmi Pujan: Muhurat trading, a short session whose hours the exchange announces'
};
const DAY_MS = 86400000;
export const OPEN_MIN = 9 * 60 + 15, CLOSE_MIN = 15 * 60 + 30;
export const AUCTION_FROM = '2026-12-07', AUCTION_END_MIN = 15 * 60 + 45; // NSE CMTR/77355 includes matching after order entry ends.
export const sessionEndMin = (day)=>day >= AUCTION_FROM ? AUCTION_END_MIN : CLOSE_MIN;
const parse = (iso)=>Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
const iso = (ms)=>new Date(ms).toISOString().slice(0, 10);
export const istClock = (nowMs)=>{
    const d = new Date(nowMs + 330 * 60000);
    return {
        day: d.toISOString().slice(0, 10),
        mins: d.getUTCHours() * 60 + d.getUTCMinutes(),
        wd: d.getUTCDay()
    };
};
export const covered = (day)=>day >= CALENDAR.from && day <= CALENDAR.through;
export const holidayName = (day)=>HOLIDAYS[day] ?? null;
export function isTradingDay(day) {
    const wd = new Date(parse(day)).getUTCDay();
    return wd !== 0 && wd !== 6 && !HOLIDAYS[day];
}
export function prevSession(day) {
    let t = parse(day) - DAY_MS;
    while(!isTradingDay(iso(t)))t -= DAY_MS;
    return iso(t);
}
export function nextSession(day) {
    let t = parse(day) + DAY_MS;
    while(!isTradingDay(iso(t)))t += DAY_MS;
    return iso(t);
}
export function sessionsBetween(a, b) {
    let n = 0;
    for(let t = parse(a) + DAY_MS; t <= parse(b); t += DAY_MS)if (isTradingDay(iso(t))) n++;
    return n;
}
export function lastFinishedSession(nowMs = Date.now()) {
    const { day, mins } = istClock(nowMs);
    return isTradingDay(day) && mins >= 16 * 60 ? day : prevSession(day);
}
export function marketOpenNow(nowMs = Date.now()) {
    const { day, mins } = istClock(nowMs);
    return isTradingDay(day) && mins >= OPEN_MIN && mins < CLOSE_MIN;
}
export function marketActiveNow(nowMs = Date.now()) {
    const { day, mins } = istClock(nowMs);
    return isTradingDay(day) && mins >= OPEN_MIN && mins < sessionEndMin(day);
}
export function closureToday(nowMs = Date.now()) {
    const { day } = istClock(nowMs);
    const h = holidayName(day);
    return h ? `NSE holiday: ${h}` : null;
}
export const calendarNote = (nowMs = Date.now())=>{
    const { day } = istClock(nowMs);
    return covered(day) ? null : `The session calendar covers ${CALENDAR.years} only; for ${day.slice(0, 4)} every weekday is treated as a session.`;
};
export function holidayStatement() {
    const n = Object.keys(HOLIDAYS).length;
    const sp = Object.keys(SPECIAL).map((d)=>`${d.slice(8)}/${d.slice(5, 7)}/${d.slice(0, 4)}`);
    return `Exchange holidays are modelled. The session calendar (${CALENDAR.version}) lists the ${n} NSE equity-market holidays of ${CALENDAR.years}, read from the exchange's own circulars, so a listed holiday is never counted as a session or as lateness, and a shut market is never expected to be printing.${sp.length ? ` The Muhurat sessions on ${sp.join(' and ')} are listed but not modelled: their hours are announced separately.` : ''} The calendar covers ${CALENDAR.years} only; for any other year every weekday is treated as a session, and the app says so.`;
}
export const isSpecialDay = (day)=>!!SPECIAL[day];
