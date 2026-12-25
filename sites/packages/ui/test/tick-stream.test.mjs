import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTickStream } from '../src/tick-stream.mjs';
import { quoteChannel } from '../src/nse-quotes.mjs';

const OPEN = Date.parse('2026-12-24T11:00:00+05:30');
function world(at) {
  const saved = { now: Date.now, window: globalThis.window, document: globalThis.document, location: globalThis.location }; let now = at; const timers = new Set();
  Date.now = () => now;
  globalThis.window = Object.assign(new EventTarget(), { setInterval: (f) => { timers.add(f); return f; }, clearInterval: (f) => timers.delete(f) });
  globalThis.document = Object.assign(new EventTarget(), { visibilityState: 'visible' }); globalThis.location = { href: 'https://alpha.askakshay.com/' };
  const sockets = [];
  class Socket { constructor(url) { this.url = url; this.readyState = 0; this.sent = []; sockets.push(this); } send(m) { this.sent.push(JSON.parse(m)); } close() { this.readyState = 3; }
    open() { this.readyState = 1; this.onopen(); } say(up, t = []) { this.onmessage({ data: JSON.stringify({ up, t }) }); } }
  return { sockets, Socket, timers, pass: (ms) => { now += ms; }, now: () => now, tick: async () => { for (const f of [...timers]) f(); for (let i = 0; i < 6; i++) await null; }, end: () => { Date.now = saved.now; Object.assign(globalThis, { window: saved.window, document: saved.document, location: saved.location }); } };
}
test('one socket for the page, asking for the names in view and nothing when hidden', async () => {
  const w = world(OPEN); try {
    const line = createTickStream({ Socket: w.Socket }); let names = ['TCS']; const got = [];
    const off = line.watch((r) => got.push(...r), () => names), off2 = line.watch(() => {}, () => ['INFY']);
    assert.equal(w.sockets.length, 1); assert.equal(w.sockets[0].url, 'wss://alpha.askakshay.com/api/stream');
    w.sockets[0].open(); assert.deepEqual(w.sockets[0].sent, [{ s: ['TCS', 'INFY'] }]); assert.equal(line.healthy(), false);
    w.sockets[0].say(true, [['TCS', 1, null, 5], ['X', 0, null, 5], 'junk']); assert.deepEqual(got, [['TCS', 1, null, 5]]); assert.equal(line.healthy(), true);
    names = ['LT']; await w.tick(); assert.deepEqual(w.sockets[0].sent.at(-1), { s: ['LT', 'INFY'] });
    document.visibilityState = 'hidden'; await w.tick(); assert.equal(line.healthy(), false); assert.equal(w.sockets[0].readyState, 3);
    document.visibilityState = 'visible'; await w.tick(); assert.equal(w.sockets.length, 2); off(); off2(); assert.equal(w.timers.size, 0);
  } finally { w.end(); }
});
test('an address that never opens is left alone for five minutes', async () => {
  const w = world(OPEN); try {
    const line = createTickStream({ Socket: w.Socket }); line.watch(() => {}, () => ['TCS']);
    for (let i = 0; i < 3; i++) { w.sockets.at(-1).onclose(); w.pass(20_000); await w.tick(); }
    const n = w.sockets.length; w.pass(200_000); await w.tick(); assert.equal(w.sockets.length, n); w.pass(100_000); await w.tick(); assert.equal(w.sockets.length, n + 1);
  } finally { w.end(); }
});
test('pushed trades reach the view at once, keep the polled base, never rewind, and slow the poll only while healthy', async () => {
  const w = world(OPEN); try {
    const line = createTickStream({ Socket: w.Socket }); let polls = 0; const seen = [], t = OPEN / 1000;
    const stop = quoteChannel(async () => { polls++; return [['TCS', [100, 80, t - 30]]]; }, 12_000, { stream: () => ['TCS'], line })((s) => seen.push(s));
    for (let i = 0; i < 6; i++) await null;
    w.sockets[0].open(); w.pass(1000); w.sockets[0].say(true, [['TCS', 104, 99, t + 1]]);
    assert.equal(seen.at(-1).quotes.get('TCS').px, 104); assert.equal(seen.at(-1).quotes.get('TCS').pct.toFixed(6), '30.000000', 'against the polled 80, not the stream’s 99'); assert.equal(seen.at(-1).pushed, true);
    w.sockets[0].say(true, [['TCS', 50, null, t - 40], ['TCS', 51, null, t + 900]]); assert.equal(seen.at(-1).quotes.get('TCS').px, 104);
    w.pass(13_000); w.sockets[0].say(true); await w.tick(); assert.equal(polls, 1, 'healthy: no 12-second poll');
    w.pass(26_000); await w.tick(); assert.equal(polls, 2, 'quiet for 25 s: polling resumes'); stop(); assert.equal(w.timers.size, 0);
  } finally { w.end(); }
});
test('after the close and on a holiday a pushed trade changes nothing', async () => {
  const w = world(Date.parse('2026-12-25T11:00:00+05:30')); try {
    const line = createTickStream({ Socket: w.Socket }), seen = []; quoteChannel(async () => [], 12_000, { closePreview: true, stream: () => ['TCS'], line })((s) => seen.push(s));
    for (let i = 0; i < 6; i++) await null; w.sockets[0].open(); const n = seen.length; w.sockets[0].say(false, [['TCS', 9, null, w.now() / 1000]]); assert.equal(seen.length, n);
  } finally { w.end(); }
});
