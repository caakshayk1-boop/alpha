import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normaliseTickerFeed, tickerPrice, tickerChange, tickerSnapshotLabel } from '../src/lib/ticker-strip.ts';

const FEED = {
  fetched_at: '2026-12-04T04:00:00.000Z',
  quotes: {
    NIFTY: { price: 25648.5, prevClose: 25669.05, ts: 1796292000 },
    BANKNIFTY: { price: 63275.7, prevClose: 63786.1, ts: 1796292000 },
    INDIAVIX: { price: 15.31, prevClose: 16.1, ts: 1796292000 },
    USDINR: { price: 92.97, prevClose: 92.99, ts: 1796292000 },
    GOLD: { price: 2650.4, prevClose: 2641.0, ts: 1796292000 },
    SILVER: { price: 31.24, prevClose: 31.24, ts: 1796292000 },
    BRENT: { price: 95.8, prevClose: 94.9, ts: 1796292000 },
  },
};

test('a full feed yields all seven items in strip order with computed changes', () => {
  const items = normaliseTickerFeed(FEED);
  assert.deepEqual(items.map((i) => i.key), ['NIFTY', 'BANKNIFTY', 'INDIAVIX', 'USDINR', 'GOLD', 'SILVER', 'BRENT']);
  assert.deepEqual(items.map((i) => i.label), ['Nifty 50', 'Nifty Bank', 'India VIX', 'USD/INR', 'Gold', 'Silver', 'Brent']);
  const nifty = items[0];
  assert.equal(nifty.sign, 'down');
  assert.ok(Math.abs(nifty.change - -0.0801) < 0.001, `nifty change ${nifty.change}`);
  assert.equal(items[4].sign, 'up'); // gold
  assert.equal(items[5].sign, 'flat'); // silver, price == prevClose
  assert.equal(items[5].change, 0);
});

test('a symbol the feed does not carry is omitted, never placeholdered', () => {
  const partial = { fetched_at: FEED.fetched_at, quotes: { NIFTY: FEED.quotes.NIFTY, BRENT: FEED.quotes.BRENT } };
  assert.deepEqual(normaliseTickerFeed(partial).map((i) => i.key), ['NIFTY', 'BRENT']);
});

test('malformed quotes are omitted: null price, zero prevClose, NaN, strings, non-objects', () => {
  const dirty = {
    quotes: {
      NIFTY: { price: null, prevClose: 25000 },
      BANKNIFTY: { price: 63000, prevClose: 0 },
      INDIAVIX: { price: Number.NaN, prevClose: 16 },
      USDINR: { price: '92.97', prevClose: 92.99 },
      GOLD: 'not a quote',
      SILVER: { price: -31.24, prevClose: 31.24 },
      BRENT: { price: 95.8, prevClose: 94.9 },
    },
  };
  assert.deepEqual(normaliseTickerFeed(dirty).map((i) => i.key), ['BRENT']);
});

test('a malformed feed yields nothing at all', () => {
  for (const raw of [null, undefined, 42, 'feed', [], {}, { quotes: null }, { quotes: [] }, { quotes: 'x' }]) {
    assert.deepEqual(normaliseTickerFeed(raw), []);
  }
});

test('unknown symbols in the feed are ignored', () => {
  const extra = { quotes: { ...FEED.quotes, SENSEX: { price: 85000, prevClose: 84800 } } };
  assert.equal(normaliseTickerFeed(extra).length, 7);
});

test('the label is the tape state judged on the feed’s own stamp', () => {
  // A coherent feed: its quotes printed when it was fetched (Fri 4 Dec 2026, 09:30 IST).
  const fresh = { fetched_at: FEED.fetched_at, quotes: Object.fromEntries(Object.entries(FEED.quotes).map(([k, q]) => [k, { ...q, ts: 1796356800 }])) };
  // Read at the same moment: the session is open and the stamp is current — Open, with its time.
  assert.equal(tickerSnapshotLabel(fresh, new Date('2026-12-04T04:00:00Z')), 'Open · 09:30 IST');
  // The same feed read on Sunday: the market is shut and the label says Closed, with the date.
  assert.equal(tickerSnapshotLabel(fresh, new Date('2026-12-06T04:30:00Z')), 'Closed · Fri 4 Dec close');
  // The same feed still standing at 11:00 on its own session day, silent since 09:30: Delayed.
  assert.equal(tickerSnapshotLabel(fresh, new Date('2026-12-04T05:30:00Z')), 'Delayed · 09:30 IST');
  // The shared FEED fixture itself is incoherent — quotes of Thu 3 Dec fetched Fri 4 Dec — and
  // judged on its quotes' own stamps, as the tape judges its data: at Fri 09:30 it is a feed
  // carrying an earlier session into a live one.
  assert.equal(tickerSnapshotLabel(FEED, new Date('2026-12-04T04:00:00Z')), 'Delayed · Thu 3 Dec close');
  // A fetched_at-only feed in the closing auction (Mon 7 Dec, 15:35 IST) names the window.
  assert.equal(tickerSnapshotLabel({ fetched_at: '2026-12-07T10:04:00.000Z', quotes: {} }, new Date('2026-12-07T10:05:00Z')), 'Closing auction · 15:34 IST');
});

test('a feed without a readable stamp gets no invented label', () => {
  for (const raw of [null, 42, {}, { fetched_at: null }, { fetched_at: 1796292000 }, { fetched_at: 'not a date' }, { quotes: {} }]) {
    assert.equal(tickerSnapshotLabel(raw), null);
  }
});

test('formatting: Indian grouping, two decimals, true minus, signed percent', () => {
  assert.equal(tickerPrice(25648.5), '25,648.50');
  assert.equal(tickerPrice(92.97), '92.97');
  assert.equal(tickerPrice(1234567.891), '12,34,567.89');
  assert.equal(tickerChange(1.234), '+1.23%');
  assert.equal(tickerChange(-4.891), '−4.89%');
  assert.equal(tickerChange(0), '0.00%');
});
