import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { Notes } from '../worker.js';

function fakeNotes() {
  const mem = new Map();
  const obj = new Notes({ storage: { get: async (k) => mem.get(k), put: async (k, v) => { mem.set(k, v); } } });
  return { mem, binding: { idFromName: () => 'owner', get: () => ({ fetch: (u, init) => obj.fetch(new Request(u, init)) }) } };
}
const T = 'https://tripwire.askakshay.com/api/';
const FEEDS = {};
const resetFeeds = () => {
  for (const k of Object.keys(FEEDS)) delete FEEDS[k];
  Object.assign(FEEDS, {
    [T + 'ledger']: { ledger: { days:[{asOf:'2026-11-18'}],updated:'2026-11-19T04:55:00Z',picks: [{ id: 'a', sym: 'TCS', engine: 'MOM', rank: 1, score: 90, asOf: '2026-11-10', stop: 100 }], outcomes: { a: { status: 'open', t1Hit: false, pct: 2, entry: 100, r: 0.2 } } } },
    'https://alpha.askakshay.com/signals.json': { gate: { date:'2026-11-18',on: false, checks: [] }, data_through:'2026-11-18',signals: [], record: {} },
    [T + 'tick?s=INFY']: { quotes: { INFY: { px: 96, prev: 150, pt:Date.parse('2026-11-19T05:00:00Z')/1000,live: true } } },
    [T + 'bars?s=INFY']:{bars:{INFY:{t:[Date.parse('2026-11-18T03:45:00Z')/1000],c:[100]}}},
    [T + 'rsi']: { as_of:'2026-11-18',rows: { INFY: [50, 50, 50] } },
    [T + 'news']: { events: [] },
  });
};
const sent = [];
let telegramOk = true;
globalThis.fetch = async (url, init) => {
  if (String(url).includes('api.telegram.org')) { if (!telegramOk) return new Response('{}', { status: 500 }); sent.push(JSON.parse(init.body)); return new Response('{}'); }
  const b = FEEDS[String(url)];
  return b ? Response.json(b) : new Response('{}', { status: 404 });
};
const mk = () => { const n = fakeNotes(); return { n, env: { BOT_TOKEN: 't', OWNER_CHAT_ID: '42', WEBHOOK_SECRET: 's', NOTES: n.binding } }; };
const tick = async (env, iso) => { const jobs = []; await worker.scheduled({ scheduledTime: Date.parse(iso) }, env, { waitUntil: (p) => jobs.push(p) }); await Promise.all(jobs); };
const cmd = (env, text) => worker.fetch(new Request('https://x/telegram', { method: 'POST', headers: { 'x-telegram-bot-api-secret-token': 's' }, body: JSON.stringify({ message: { chat: { id: 42 }, text } }) }), env);
const hit = () => { FEEDS[T+'ledger'].ledger.updated='2026-11-19T05:08:00Z'; FEEDS[T + 'ledger'].ledger.outcomes.a = { status: 'open', t1Hit: true, pct: 9, entry: 100, r: 1.2 }; };

test('routine paper target updates no longer send automatic messages',async()=>{
 resetFeeds();sent.length=0;const {env}=mk();
 await tick(env,'2026-11-19T05:05:00Z');hit();await tick(env,'2026-11-19T05:10:00Z');
 assert.equal(sent.length,0);
});
test('03:00 MYT operations sends one useful report only, stops after Saturday',async()=>{
 resetFeeds();sent.length=0;const {env}=mk();
 const slot='2026-12-02T19:00:00Z';
 await tick(env,'2026-12-02T18:55:00Z');assert.equal(sent.length,0);
 await tick(env,slot);assert.equal(sent.length,1);
 assert.match(sent[0].text,/Operations check · 2026-12-03 03:00 MYT/);
 assert.match(sent[0].text,/Needs attention/);
 assert.match(sent[0].text,/Expected NSE session: 2026-12-02/);
 assert.doesNotMatch(sent[0].text,/gate|signal|paper pick/i);
 await tick(env,'2026-12-02T19:05:00Z');assert.equal(sent.length,1);
 await tick(env,'2026-12-04T19:00:00Z');assert.equal(sent.length,2,'Saturday report');
 await tick(env,'2026-12-05T19:00:00Z');assert.equal(sent.length,2,'Sunday off');
 await tick(env,'2026-12-06T19:00:00Z');assert.equal(sent.length,2,'trial completed');
});
test('a failed operations send is retried within the same clock window',async()=>{
 resetFeeds();sent.length=0;const {env}=mk();
 telegramOk=false;await tick(env,'2026-12-02T19:00:00Z');telegramOk=true;assert.equal(sent.length,0);
 await tick(env,'2026-12-02T19:05:00Z');assert.equal(sent.length,1);
});
test('/watch then a 4% drop inside market hours alerts; the same move is not repeated', async () => {
  resetFeeds(); sent.length = 0;
  const { env } = mk();
  const realNow = Date.now;
  Date.now = () => Date.parse('2026-11-19T05:00:00Z');
  await cmd(env, '/watch infy');
  Date.now = realNow;
  assert.match(sent[0].text, /Watching: INFY/);
  await tick(env, '2026-11-19T05:05:00Z');
  const alerts = sent.filter((m) => /Alerts \(/.test(m.text));
  assert.equal(alerts.length, 1);
  assert.match(alerts[0].text, /INFY<\/b> -4\.00% vs dated prior close \(96, delayed\)/);
  await tick(env, '2026-11-19T05:10:00Z');
  assert.equal(sent.filter((m) => /Alerts \(/.test(m.text)).length, 1);
});
test('a reminder is sent once at its time, and kept if Telegram refuses it', async () => {
  resetFeeds(); sent.length = 0;
  const { env, n } = mk();
  const realNow = Date.now;
  Date.now = () => Date.parse('2026-11-19T04:00:00Z');
  await cmd(env, '/remind 14:00 check <INFY> stop');
  Date.now = realNow;
  assert.match(sent[0].text, /Reminder 1 set for Thu 19 Nov 14:00 MYT/);
  await tick(env, '2026-11-19T05:55:00Z');
  assert.equal(sent.length, 1, 'not yet due');
  telegramOk = false;
  await tick(env, '2026-11-19T06:00:00Z');
  telegramOk = true;
  assert.equal(n.mem.get('kv:remind').length, 1, 'kept');
  await tick(env, '2026-11-19T06:05:00Z');
  assert.match(sent[1].text, /<b>Reminder<\/b>\ncheck &lt;INFY&gt; stop/);
  assert.equal(n.mem.get('kv:remind').length, 0);
  await tick(env, '2026-11-19T06:10:00Z');
  assert.equal(sent.length, 2);
});
test('/weekly sends the weekly review on demand', async () => {
  resetFeeds(); sent.length = 0;
  const { env } = mk();
  await cmd(env, '/weekly');
  assert.match(sent[0].text, /^<b>Weekly review/);
});
