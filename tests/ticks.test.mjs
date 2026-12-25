import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Ticks, allowedOrigin, decodePricing, fromUpstream, parseWatch, tickStream, toTick, toUpstream, MAX_SYMBOLS } from '../worker/ticks.mjs';
import { relayStream } from '../worker/stream-relay.mjs';

// The upstream message, built by hand: 1 id, 2 price (float), 3 time (zigzag ms), 12 change (float), with fields we skip in between.
const varint = (v) => { const out = []; v = BigInt(v); do { let b = Number(v & 127n); v >>= 7n; if (v) b |= 128; out.push(b); } while (v); return out; };
const float = (field, v) => { const b = Buffer.alloc(4); b.writeFloatLE(v); return [...varint(field << 3 | 5), ...b]; };
const text = (field, s) => [...varint(field << 3 | 2), ...varint(Buffer.byteLength(s)), ...Buffer.from(s)];
const pricing = ({ id, price, time, change }) => Uint8Array.from([...text(1, id), ...float(2, price), ...varint(3 << 3), ...varint(BigInt(time) * 2n), ...text(4, 'INR'), ...varint(9 << 3), ...varint(2 * 123456), ...(change === undefined ? [] : float(12, change))]);
const frame = (p) => JSON.stringify({ type: 'pricing', message: Buffer.from(pricing(p)).toString('base64') });
const T = Date.parse('2026-12-24T11:00:00+05:30');

test('one upstream trade becomes our name, the quoted paise, its previous close and its own time', () => {
  assert.deepEqual(toTick(frame({ id: 'RELIANCE.NS', price: 1228.8, time: T, change: -6.2 }), T + 500), ['RELIANCE', 1228.8, 1235, T / 1000]);
  assert.deepEqual(toTick(frame({ id: '^NSEI', price: 25280.4, time: T, change: -245.6 }), T), ['^NIFTY', 25280.4, 25526, T / 1000]);
  assert.equal(toTick(frame({ id: 'INR=X', price: 85.1234, time: T }), T)[1], 85.1234);
  assert.equal(toTick(frame({ id: 'TCS.NS', price: 100, time: T }), T)[2], null, 'no change sent: the previous close is unknown, not equal to the price');
});
test('nothing that is not a dated, priced, offered trade gets through', () => {
  for (const f of ['', 'x', null, '{"type":"heartbeat"}', '{"type":"pricing","message":"!!"}', frame({ id: 'AAPL', price: 1, time: T }), frame({ id: 'TCS.NS', price: 0, time: T }),
    frame({ id: 'TCS.NS', price: -4, time: T }), frame({ id: 'TCS.NS', price: 9, time: 5 }), frame({ id: 'TCS.NS', price: 9, time: T + 60_000 })]) assert.equal(toTick(f, T), null, String(f));
  assert.throws(() => decodePricing(pricing({ id: 'TCS.NS', price: 1, time: T }).slice(0, 6)));
});
test('names map both ways, and a page can only ask for what is offered', () => {
  for (const s of ['TCS', 'M&M', 'BAJAJ-AUTO', '^NIFTY', '^BTC']) assert.equal(fromUpstream(toUpstream(s)), s);
  assert.equal(toUpstream('^AAPL'), null); assert.equal(toUpstream('tcs'), null);
  assert.deepEqual([...parseWatch('{"s":["TCS","TCS","bad one",7,"^NIFTY"]}')], ['TCS', '^NIFTY']);
  assert.equal(parseWatch('{"s":"TCS"}'), null); assert.equal(parseWatch('nope'), null); assert.equal(parseWatch('x'.repeat(5000)), null);
  assert.equal(parseWatch(JSON.stringify({ s: Array.from({ length: 400 }, (_, i) => 'S' + i) })).size, MAX_SYMBOLS);
});
test('only the family pages may connect', async () => {
  for (const o of ['https://alpha.askakshay.com', 'https://askakshay.com', 'https://radar-preview.some-name.workers.dev']) assert.ok(allowedOrigin(o), o);
  for (const o of [null, '', 'https://evil.com', 'https://askakshay.com.evil.com', 'https://evilaskakshay.com', 'http://alpha.askakshay.com', 'https://x-preview.a.workers.dev']) assert.ok(!allowedOrigin(o), String(o));
  const req = (h) => new Request('https://alpha.askakshay.com/api/stream', { headers: h });
  const ask = (h, env = {}) => tickStream({ headers: new Headers(h) }, env, () => 'k').then((r) => r.status);
  assert.equal((await tickStream(req({}), {})).status, 426);
  assert.equal(await ask({ upgrade: 'websocket', origin: 'https://evil.com' }), 403);
  assert.equal(await ask({ upgrade: 'websocket', origin: 'https://alpha.askakshay.com' }), 503);
  assert.equal(await ask({ upgrade: 'websocket', origin: 'https://alpha.askakshay.com' }, { TICKS: {}, TICK_LIMIT: { limit: async () => ({ success: false }) } }), 429);
  assert.equal((await relayStream(req({}), {})).status, 503);
  let seen; await relayStream(req({ origin: 'https://radar.askakshay.com' }), { ALPHA: { fetch: async (r) => { seen = r; return new Response(); } } });
  assert.equal(seen.url, 'https://alpha.askakshay.com/api/stream'); assert.equal(seen.headers.get('origin'), 'https://radar.askakshay.com');
});

const socket = () => { const on = {}, s = { sent: [], closed: false, accept() {}, send: (m) => s.sent.push(JSON.parse(m)), close() { s.closed = true; }, addEventListener: (k, f) => { on[k] = f; }, fire: (k, data) => on[k]?.({ data }) }; return s; };
const at = async (iso, run) => { const real = Date.now; Date.now = () => Date.parse(iso); try { return await run((ms) => { const v = Date.now() + ms; Date.now = () => v; }); } finally { Date.now = real; } };
const page = (hub, ws, s) => { hub.pages.set(ws, { syms: new Set(), sent: new Map(), since: Date.now(), n: 0 }); hub.watch(ws, JSON.stringify({ s })); };

test('one upstream connection serves every page; each page gets only its own names, once', () => at('2026-12-24T11:00:00+05:30', async (pass) => {
  const up = socket(), real = globalThis.fetch; let dials = 0; globalThis.fetch = async () => { dials++; return { webSocket: up, status: 101 }; };
  try {
    const hub = new Ticks({}, {}), a = socket(), b = socket();
    page(hub, a, ['TCS', '^NIFTY']); await new Promise(setImmediate); page(hub, b, ['INFY', 'TCS']);
    assert.equal(dials, 1);
    assert.deepEqual(up.sent, [{ subscribe: ['TCS.NS', '^NSEI'] }, { subscribe: ['INFY.NS'] }]);
    up.fire('message', frame({ id: 'TCS.NS', price: 4000, time: Date.now(), change: 10 }));
    a.sent.length = b.sent.length = 0; hub.turn();
    assert.deepEqual(a.sent[0].t, [['TCS', 4000, 3990, Date.now() / 1000]]); assert.equal(a.sent[0].up, true); assert.equal(b.sent[0].t.length, 1);
    pass(1000); a.sent.length = 0; hub.turn(); assert.equal(a.sent.length, 0, 'no trade, nothing sent');
    up.fire('message', frame({ id: 'TCS.NS', price: 3900, time: Date.now() - 5000 })); hub.turn(); assert.equal(a.sent.length, 0, 'an older trade never rewinds a price');
    hub.watch(b, '{"s":["INFY"]}'); hub.watch(a, '{"s":["^NIFTY"]}');
    assert.deepEqual(up.sent.at(-1), { unsubscribe: ['TCS.NS'] });
    pass(31_000); hub.turn(); assert.ok(up.closed, 'a silent line is dropped');
  } finally { globalThis.fetch = real; }
}));
test('on an NSE holiday shares ask for nothing, and round-the-clock instruments still stream', () => at('2026-12-25T11:00:00+05:30', async () => {
  const up = socket(), real = globalThis.fetch; let dials = 0; globalThis.fetch = async () => { dials++; return { webSocket: up, status: 101 }; };
  try {
    const hub = new Ticks({}, {}), a = socket(); page(hub, a, ['TCS', '^NIFTY']); assert.equal(dials, 0); assert.equal(a.sent[0].up, false);
    hub.watch(a, '{"s":["TCS","^BTC"]}'); await new Promise(setImmediate); assert.equal(dials, 1); assert.deepEqual(up.sent, [{ subscribe: ['BTC-USD'] }]);
  } finally { globalThis.fetch = real; }
}));
test('a refused upstream backs off and pages are told it is down', () => at('2026-12-24T11:00:00+05:30', async (pass) => {
  const real = globalThis.fetch; let dials = 0; globalThis.fetch = async () => { dials++; return { status: 403 }; };
  try {
    const hub = new Ticks({}, {}), a = socket(); page(hub, a, ['TCS']); await new Promise(setImmediate); hub.turn(); hub.turn(); assert.equal(dials, 1); assert.equal(a.sent.at(-1).up, false);
    pass(2100); hub.turn(); await new Promise(setImmediate); assert.equal(dials, 2); pass(2100); hub.turn(); assert.equal(dials, 2, 'the wait grows');
    for (let i = 0; i < 95; i++) hub.watch(a, '{"s":["TCS"]}'); assert.ok(a.closed, 'a page that floods is dropped'); assert.equal(hub.pages.size, 0);
  } finally { globalThis.fetch = real; }
}));
