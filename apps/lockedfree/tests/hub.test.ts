import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildHub } from '../src/lib/hub.ts';
import { emptyLedger } from '../src/lib/ledger.ts';

const slug = (p: { symbol: string; screen_id: string; first_listed_run: string }) => `${p.symbol}-${p.first_listed_run}-${p.screen_id}`;
test('hub.json: screen members and live paper calls by company; an empty book says so', () => {
  const L = { ...emptyLedger(), as_of: '2026-11-27' };
  const none = buildHub(L, { piotroski: { name: 'Piotroski F-score', symbols: ['TCS'], asOf: '2026-11-27' } }, slug as never);
  assert.equal(none.schema, 'askakshay-hub/1');
  assert.equal(none.headline, 'No paper entry is open or waiting to fill.');
  assert.deepEqual(none.items, []);
  assert.deepEqual(none.bySym.TCS, [{ text: 'In the Piotroski F-score screen at its 27 Nov 2026 run', href: 'https://lockedfree.askakshay.com/screens/#piotroski' }]);
  const pick = (symbol: string, status: string, run: string) => ({ id: symbol, screen_id: 'piotroski', symbol, first_listed_run: run, status, fills: [] }) as never;
  const L2 = { ...L, picks: [pick('INFY', 'open', '2026-11-20'), pick('TCS', 'pending', '2026-11-27'), pick('WIPRO', 'closed', '2026-10-01')] };
  const h = buildHub(L2, { piotroski: { name: 'Piotroski F-score', symbols: [], asOf: null } }, slug as never);
  assert.equal(h.headline, '1 paper entry open, 1 waiting to fill.');
  assert.deepEqual(h.items.map((i) => i.sym), ['TCS', 'INFY'], 'newest first; closed calls are history, not live');
  assert.match(h.bySym.INFY[0].href, /^https:\/\/lockedfree\.askakshay\.com\/call\/INFY-2026-11-20-piotroski\/$/);
  assert.equal(h.bySym.WIPRO, undefined);
  for (const s of [h.headline, ...h.items.map((i) => i.text), ...Object.values(h.bySym).flat().map((x) => x.text)]) assert.doesNotMatch(s, /return|profit|beat|guarantee|buy now/i);
});
