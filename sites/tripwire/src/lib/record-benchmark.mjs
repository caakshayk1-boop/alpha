/** A matched-session price comparison, not the trade's fill-time or net return. The input is the reserved Tripwire index chart. */
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const EPOCH_MAX = 253402214399; // keep the Indian date representable as YYYY-MM-DD
const istDay = (t) => new Date((t + 19800) * 1000).toISOString().slice(0, 10);
const validDay = (s) => typeof s === 'string' && DAY.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;
const positive = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0;

/** @param {any} data @param {string} completedThrough @param {(day: string) => boolean} [isTradingDay] */
export function indexBars(data, completedThrough, isTradingDay = () => true) {
  const map = new Map();
  if (data?.ok !== true || data.sym !== 'NIFTY50' || data.source !== 'Yahoo Finance (^NSEI)' || data.interval !== '1d' || !validDay(completedThrough)) return map;
  const { t, o, c } = data;
  if (!Array.isArray(t) || !Array.isArray(o) || !Array.isArray(c) || t.length !== o.length || t.length !== c.length) return map;
  const duplicate = new Set();
  for (let i = 0; i < t.length; i++) {
    if (!Number.isSafeInteger(t[i]) || t[i] <= 0 || t[i] > EPOCH_MAX) continue;
    const day = istDay(t[i]);
    if (day > completedThrough || !isTradingDay(day)) continue;
    if (map.has(day)) duplicate.add(day);
    map.set(day, { open: positive(o[i]) ? o[i] : null, close: positive(c[i]) ? c[i] : null });
  }
  for (const day of duplicate) map.delete(day);
  return map;
}

/** @param {Map<string, {open: number | null, close: number | null}>} bars @param {string | undefined} entryDay @param {string | undefined} exitDay */
export function matchedNiftyReturn(bars, entryDay, exitDay) {
  if (!validDay(entryDay) || !validDay(exitDay) || entryDay > exitDay) return null;
  const open = bars.get(entryDay)?.open, close = bars.get(exitDay)?.close;
  if (!positive(open) || !positive(close)) return null;
  const value = (close / open - 1) * 100;
  return Number.isFinite(value) ? value : null;
}
