import { test } from 'node:test';
import assert from 'node:assert/strict';
// worker.js imports cloudflare:workers, which Node does not have; the pure helpers are tested by loading the file with that import stubbed.
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../worker.js', import.meta.url), 'utf8').replace("from '../../worker/market-ticker.mjs'", `from '${new URL('../../../worker/market-ticker.mjs', import.meta.url).href}'`).replace("from './members.js'", `from '${new URL('../members.js', import.meta.url).href}'`).replace("import { DurableObject } from 'cloudflare:workers';", 'class DurableObject {}').replace(/export default \{[\s\S]*$/, '').replace(/export class Subscribers[\s\S]*?\n\}\n/, '');
const mod = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));
test('yahooSymbol: NSE equities get .NS, known indices map, anything odd is refused', () => { assert.equal(mod.yahooSymbol('TCS'), 'TCS.NS'); assert.equal(mod.yahooSymbol('M&M'), 'M&M.NS'); assert.equal(mod.yahooSymbol('NIFTY'), '^NSEI'); assert.equal(mod.yahooSymbol('../x'), null); assert.equal(mod.yahooSymbol('a b'), null); assert.equal(mod.yahooSymbol('lower'), null); });
test('parseQuote: reads price, previous close and time; a missing price is null, never zero', () => {
  const q = mod.parseQuote({ chart: { result: [{ meta: { regularMarketPrice: 101.5, chartPreviousClose: 100, regularMarketTime: 1763450000, regularMarketDayHigh: 102, regularMarketDayLow: 99 } }] } }); assert.deepEqual(q, { px: 101.5, prev: 100, t: 1763450000, hi: 102, lo: 99 });
  assert.equal(mod.parseQuote({ chart: { result: [{ meta: {} }] } }), null); assert.equal(mod.parseQuote({}), null); assert.equal(mod.parseQuote({ chart: { result: [{ meta: { regularMarketPrice: 'x' } }] } }), null);
});
test('parseChart: India dates, gaps dropped not filled', () => {
  const p = mod.parseChart({ chart: { result: [{ timestamp: [1763339400, 1763425800, 1763512200, 1763598600], indicators: { quote: [{ open: [99, 100, 101, null], high: [103, 104, 105, 106], low: [98, 99, 100, 101], close: [100.123, null, 102, 103] }] } }] } }); assert.equal(p.length, 2); assert.deepEqual(p[0], { t: p[0].t, o: 99, h: 103, l: 98, c: 100.12, v: null }); assert.match(p[0].t, /^\d{4}-\d{2}-\d{2}$/); assert.deepEqual(mod.parseChart({}), []);
});
test('sector index symbols for the home board map to Yahoo tickers; unknown or malformed symbols are refused', () => {
  assert.equal(mod.yahooSymbol('NIFTYAUTO'), '^CNXAUTO'); assert.equal(mod.yahooSymbol('NIFTYREALTY'), '^CNXREALTY'); assert.equal(mod.yahooSymbol('INFY'), 'INFY.NS'); assert.equal(mod.yahooSymbol('bad symbol'), null);
});

test('Rulebook\'s stock pages and screener moved to Alpha: permanent redirects, symbols checked (30 Nov 2026)', async () => {
  const src2 = readFileSync(new URL('../worker.js', import.meta.url), 'utf8').replace("from '../../worker/market-ticker.mjs'", `from '${new URL('../../../worker/market-ticker.mjs', import.meta.url).href}'`).replace("from './members.js'", `from '${new URL('../members.js', import.meta.url).href}'`).replace("import { DurableObject } from 'cloudflare:workers';", 'class DurableObject {}');
  const w = (await import('data:text/javascript;base64,' + Buffer.from(src2).toString('base64'))).default;
  const env = { ASSETS: { fetch: async () => new Response('asset') } };
  const go = async (p: string) => { const r = await w.fetch(new Request(`https://lockedfree.askakshay.com${p}`), env); return [r.status, r.headers.get('location')]; };
  assert.deepEqual(await go('/stock/TCS/'), [301, 'https://alpha.askakshay.com/company/TCS/']);
  assert.deepEqual(await go('/stock/M%26M/'), [301, 'https://alpha.askakshay.com/company/M_M/']);
  assert.deepEqual(await go('/stock/%3Cscript%3E/'), [301, 'https://alpha.askakshay.com/screen/'], 'anything that is not a symbol goes to the screen');
  assert.deepEqual(await go('/screener/?sector=Technology'), [301, 'https://alpha.askakshay.com/screen/?sector=Technology']);
  assert.deepEqual(await go('/screener/'), [301, 'https://alpha.askakshay.com/screen/']);
});
