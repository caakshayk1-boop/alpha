// The market's state, brought up to the newest finished close (2 Jan 2027). The published feed (trading-dashboard regime.py) runs in
// the evening from Yahoo's daily bars, which often still lack that day's Nifty close, so its label sat one session behind: on
// Saturday 2 Jan it still read "31 Dec". This is the same published rule, number for number (tests/regime-roll.test.mjs holds it to
// regime.py's own output), applied to the closes after the feed's date. It speaks only when it first reproduces the feed's label and
// figures for the feed's own day from the same series; otherwise the feed is served as published. A forming session is never used.
const YEAR = 252, LOOK = 504;
export const RULE = { high: 70, crisis: 85, drawdown: 15 };
const ist = (ms) => new Date(ms + 19_800_000).toISOString();
export const dayOf = (sec) => ist(sec * 1000).slice(0, 10);
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const near = (a, b, by) => a == null || b == null ? a == null && b == null : Math.abs(a - b) <= by;
const round = (v, d) => v == null ? null : Math.round(v * 10 ** d) / 10 ** d;

export function classify(close, s50, s200, rank, fall) {
  if (fall != null && rank != null && fall >= RULE.drawdown && rank >= RULE.crisis) return 'crisis';
  const above = s200 != null && close > s200;
  if (rank != null && rank >= RULE.high) return above ? 'highvol_trend' : 'highvol_mr';
  return above && s50 != null && s50 > s200 ? 'calm_trend' : 'calm_range';
}

/** Labels for the days from `first` on. closes: [[day, close]…], oldest first. A day with under 504 sessions before it has none. */
export function label(closes, first = '') {
  const px = closes.map((c) => c[1]), out = [];
  const from = Math.max(LOOK, closes.findIndex(([d]) => d >= first));
  if (!closes.length || closes.at(-1)[0] < first || px.length <= LOOK) return out;
  const vols = px.map((_, i) => {
    if (i < from - LOOK) return null;
    const r = []; for (let k = Math.max(1, i - 19); k <= i; k++) r.push(Math.log(px[k] / px[k - 1]));
    if (r.length < 15) return null;
    const m = mean(r); return Math.sqrt(mean(r.map((x) => (x - m) ** 2))) * Math.sqrt(YEAR) * 100;
  });
  for (let i = from; i < px.length; i++) {
    const c = px[i], v = vols[i], hist = vols.slice(i - LOOK, i).filter((x) => x != null);
    const rank = v != null && hist.length >= 250 ? hist.filter((x) => x <= v).length / hist.length * 100 : null;
    const s50 = mean(px.slice(i - 49, i + 1)), s200 = mean(px.slice(i - 199, i + 1)), top = Math.max(...px.slice(i - 251, i + 1)), fall = (top - c) / top * 100;
    out.push({ date: closes[i][0], regime: classify(c, s50, s200, rank, fall), close: round(c, 2), vol_ann_pct: round(v, 1), vol_pctile: round(rank, 1), drawdown_pct: round(fall, 2), above_200dma: c > s200 });
  }
  return out;
}

/** Yahoo's chart answer as finished daily closes. The close of the newest session is often missing from the daily rows for hours; the
 *  same answer carries it as the last traded price with its time, used only once that session is over. */
export function finished(res, now = Date.now()) {
  const today = ist(now), over = today.slice(11, 16) >= '15:45', done = (d) => d < today.slice(0, 10) || d === today.slice(0, 10) && over;
  const m = new Map(), c = res?.indicators?.quote?.[0]?.close ?? [];
  (res?.timestamp ?? []).forEach((t, i) => { if (c[i] > 0 && done(dayOf(t))) m.set(dayOf(t), c[i]); });
  const t = res?.meta?.regularMarketTime, p = res?.meta?.regularMarketPrice;
  if (p > 0 && t > 0 && done(dayOf(t)) && ist(t * 1000).slice(11, 16) >= '15:29' && !m.has(dayOf(t))) m.set(dayOf(t), p);
  return [...m].sort((a, b) => a[0] < b[0] ? -1 : 1);
}

export function roll(feed, closes) {
  const was = feed?.today;
  if (!feed?.ok || !/^\d{4}-\d{2}-\d{2}$/.test(was?.date ?? '') || !(closes?.at(-1)?.[0] > was.date)) return feed;
  const days = label(closes, was.date), same = days[0];
  // The rank is a count over 504 days, so one differing past bar can move it a little; the label must be identical.
  if (same?.date !== was.date || same.regime !== was.regime || !near(same.close, was.close, 1) || !near(same.vol_ann_pct, was.vol_ann_pct, .2) || !near(same.vol_pctile, was.vol_pctile, 2) || !near(same.drawdown_pct, was.drawdown_pct, .1) || same.above_200dma !== was.above_200dma) return feed;
  const last = days.at(-1), words = feed.regimes?.[last.regime];
  if (!words?.t) return feed;
  let run = Number.isInteger(feed.run_days) ? feed.run_days : null;
  for (let i = 1; i < days.length; i++) run = days[i].regime === days[i - 1].regime ? run == null ? null : run + 1 : 1;
  return { ...feed, today: { ...last, ...words }, run_days: run, rolled_from: was.date,
    ...(Array.isArray(feed.history) ? { history: [...feed.history, ...days.slice(1).map(({ date, regime }) => ({ date, regime }))].slice(-500) } : {}) };
}
