import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import { handle, SOURCES } from '../commands.js';

const feeds = {
  [SOURCES.pulse]: { fetched_at: 'T', quotes: { NIFTY: { px: 25136.8, prev: 22222, pt:Date.parse('2026-11-16T04:00:00Z')/1000 }, VIX: { px: 15.74, prev: 15.52, live: true } } },
  [SOURCES.signals]: { gate: { on: false, date: '2026-11-13' }, data_through: '2026-11-13', signals: [], record: { closed: 3, wins: 2, total_r: 1.5 } },
  [SOURCES.ledger]: {ledger:JSON.parse(readFileSync(new URL('../../tripwire/ledger/ledger.json',import.meta.url)))},
  [SOURCES.company('TCS')]: { row: { name: 'Tata <Consultancy>', sector: 'Technology', tier: 'large', price: 2379.5, fy: 'FY26', roce: 62.2, roe: 45.9, de: 0.11, rev_cagr: null } },
};
const mem = [];
const deps = {
  now:()=>Date.parse('2026-11-16T04:15:00Z'),
  getText:async url=>{ if(!url.endsWith('13112026.csv'))throw new Error('not yet');return 'Index Name,Index Date,Closing Index Value\nNifty 50,13-11-2026,25227.95'; },
  getJSON: async (u) => { if (!(u in feeds)) throw new Error('404'); return feeds[u]; },
  notes: {
    add: async (t) => (mem.push({ text: t, at: '2026-11-19T00:00:00Z' }), mem.length),
    list: async () => mem,
    del: async (n) => (n <= mem.length ? (mem.splice(n - 1, 1), true) : false),
  },
};

test('non-commands are ignored', async () => assert.equal(await handle('hello', deps), null));
test('pulse shows price and change, missing is n/a not zero', async () => {
  const r = await handle('/pulse', deps);
  assert.match(r, /Nifty: 25,136\.8 · -0\.36% · delayed print/);
  assert.match(r, /Bank Nifty: unavailable/);
});
test('signals reports gate off and no signals', async () => {
  const r = await handle('/signals@mybot', deps);
  assert.match(r, /Gate: OFF/);
  assert.match(r, /Open signals: none/);
});
test('tripwire summarises the last day', async () => assert.match(await handle('/tripwire', deps), /selected paper book · \d{4}-\d{2}-\d{2}.*\n\d+ open · \d+ awaiting · \d+ closed/));
test('rulebook before the ledger is published says so', async () => assert.match(await handle('/rulebook', deps), /not published yet/));
test('stock escapes HTML and shows n/a for null', async () => {
  const r = await handle('/stock tcs', deps);
  assert.match(r, /Tata &lt;Consultancy&gt;/);
  assert.match(r, /Rev CAGR n\/a%/);
});
test('stock rejects a bad symbol and reports unknown ones', async () => {
  assert.match(await handle('/stock ../x', deps), /Usage/);
  assert.match(await handle('/stock ZZZZ', deps), /No data for ZZZZ/);
});
test('notes add, list, delete', async () => {
  assert.match(await handle('/note buy milk <b>', deps), /note 1/);
  assert.match(await handle('/notes', deps), /1\. buy milk &lt;b&gt;/);
  assert.match(await handle('/del 1', deps), /Deleted note 1/);
  assert.match(await handle('/del 1', deps), /No note 1/);
  assert.match(await handle('/notes', deps), /No notes yet/);
});
test('digest survives one source failing', async () => {
  const r = await handle('/digest', deps);
  assert.match(r, /Market pulse/);
  assert.match(r, /Rulebook/);
});
test('a failing source gives a calm message', async () => {
  const r = await handle('/pulse', { ...deps, getJSON: async () => { throw new Error('x'); } });
  assert.match(r, /unavailable/);
});
