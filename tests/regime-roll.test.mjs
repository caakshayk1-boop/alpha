import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { label, roll, finished } from '../worker/regime.mjs';
const fx = JSON.parse(readFileSync(new URL('./fixtures/regime-rule.json', import.meta.url), 'utf8'));
const words = Object.fromEntries(['calm_trend', 'calm_range', 'highvol_trend', 'highvol_mr', 'crisis'].map((k) => [k, { t: 'T ' + k, d: 'D ' + k }]));
const at = (i, run = 3) => { const { ...t } = fx.labels[i]; return { ok: true, today: { ...t, ...words[t.regime] }, run_days: run, regimes: words, history: [{ date: t.date, regime: t.regime }] }; };
const upTo = (day) => fx.closes.filter(([d]) => d <= day);

test('the rule gives the publisher\'s own labels and figures for every day', () => {
  const mine = label(fx.closes);
  assert.equal(mine.length, fx.labels.length);
  mine.forEach((m, i) => {
    const t = fx.labels[i];
    assert.deepEqual([m.date, m.regime, m.above_200dma], [t.date, t.regime, t.above_200dma]);
    for (const [k, by] of [['close', .011], ['vol_ann_pct', .101], ['vol_pctile', .101], ['drawdown_pct', .011]]) assert.ok(Math.abs(m[k] - t[k]) <= by, `${m.date} ${k}: ${m[k]} ${t[k]}`);
  });
});
test('a feed one session behind is brought to the newest close', () => {
  for (const i of [10, 200, 300, fx.labels.length - 2]) {
    const next = fx.labels[i + 1], r = roll(at(i), upTo(next.date));
    assert.equal(r.today.date, next.date); assert.equal(r.today.regime, next.regime); assert.equal(r.today.t, 'T ' + next.regime);
    assert.equal(r.run_days, next.regime === fx.labels[i].regime ? 4 : 1); assert.equal(r.history.at(-1).date, next.date); assert.equal(r.rolled_from, fx.labels[i].date);
  }
});
test('a feed that is current, or that this cannot reproduce, is served as published', () => {
  const i = 100, f = at(i), more = upTo(fx.labels[i + 1].date);
  assert.equal(roll(f, upTo(f.today.date)), f); assert.equal(roll(f, []), f); assert.equal(roll(f, null), f);
  for (const o of [{ close: f.today.close + 5 }, { vol_ann_pct: f.today.vol_ann_pct + 1 }, { regime: 'crisis' }, { date: '2020-01-01' }, { date: null }]) { const g = { ...f, today: { ...f.today, ...o } }; assert.equal(roll(g, more), g); }
  assert.equal(roll(f, more.slice(-300)), f, 'too little history');
});
test('a forming session is never a close, and a missing last row is read from the last traded price', () => {
  const T = (s) => Date.parse(s + '+05:30') / 1000, res = (price, time, c = [100, 101, null]) => ({ timestamp: ['2026-12-30', '2026-12-31', '2027-01-01'].map((d) => T(d + 'T09:15:00')), indicators: { quote: [{ close: c }] }, meta: { regularMarketPrice: price, regularMarketTime: time } });
  const end = (r, now) => finished(r, T(now) * 1000).at(-1);
  assert.deepEqual(end(res(102, T('2027-01-01T15:41:00')), '2027-01-02T14:35:00'), ['2027-01-01', 102]);
  assert.deepEqual(end(res(102, T('2027-01-01T11:00:00'), [100, 101, 102]), '2027-01-01T11:00:10'), ['2026-12-31', 101]);
  assert.deepEqual(end(res(102, T('2027-01-01T13:00:00')), '2027-01-02T10:00:00'), ['2026-12-31', 101], 'a price from mid-session is not a close');
});
test('/data/regime.json and /api/feed-date agree on the rolled day, and fall back to the feed when Yahoo does not answer', async () => {
  const { default: worker } = await import('../worker/index.js');
  const real = globalThis.fetch, had = globalThis.caches, i = 200, next = fx.labels[i + 1].date, rows = upTo(next); let yahoo = true;
  globalThis.caches ??= { default: { match: async () => undefined, put: async () => {} } };
  globalThis.fetch = async (u) => String(u).includes('yahoo') ? yahoo ? Response.json({ chart: { result: [{ timestamp: rows.map(([d]) => Date.parse(d + 'T09:15:00+05:30') / 1000), indicators: { quote: [{ close: rows.map((r) => r[1]) }] }, meta: {} }] } }) : new Response('', { status: 429 }) : Response.json(at(i));
  const get = async (p) => (await worker.fetch(new Request('https://alpha.askakshay.com' + p), { ASSETS: { fetch: async () => new Response('', { status: 404 }) } }, { waitUntil() {} })).json();
  try {
    assert.equal((await get('/data/regime.json')).today.date, next); assert.equal((await get('/api/feed-date?name=regime')).date, next);
    yahoo = false; assert.equal((await get('/data/regime.json')).today.date, fx.labels[i].date);
  } finally { globalThis.fetch = real; if (!had) delete globalThis.caches; }
});
