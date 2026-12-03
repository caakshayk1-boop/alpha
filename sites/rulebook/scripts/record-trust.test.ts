import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { closeDisplay, drawdownSummary, missingBookSessions, profitFactorText, reconcileAccount, riskMultipleText } from '../src/lib/record-trust.ts';
import { closeOpenSummary } from '../src/lib/record-trust.ts';
import { emptyLedger, type Ledger, type Pick } from '../../../apps/lockedfree/src/lib/ledger.ts';

const data = new URL('../../../apps/lockedfree/ledger/', import.meta.url);
const read = (file: string) => JSON.parse(readFileSync(new URL(file, data), 'utf8'));
const L: Ledger = read('snapshots/2026-12-01.json');
// Fixed Dec 1 marks: captured from the dated per-symbol price files, not today's rolling cache.
const frozenMarks: Record<string, number> = {"3MINDIA": 28160, "ABB": 7340, "ABBOTINDIA": 27815, "ACE": 1356.8, "ACUTAAS": 4115, "AEROFLEX": 490.85, "AETHER": 1832.9, "AFFLE": 1632, "AHLUCONT": 538.3, "AJANTPHARM": 3339.5, "AKUMS": 778.6, "ANTELOPUS": 814, "ANTHEM": 1037.1, "APARINDS": 14570, "APLAPOLLO": 1587.4, "APOLLOTYRE": 428.25, "ARE&M": 738.05, "ASTRAL": 1257.7, "ASTRAMICRO": 1762, "ATLANTAELE": 1451.6, "AVALON": 1958.5, "BAJAJ-AUTO": 10234, "BALAMINES": 1891, "BANCOINDIA": 701.15, "BDL": 1136, "BEL": 419.55, "BERGEPAINT": 472.2, "BHARTIARTL": 2097.4, "BHARTIHEXA": 1547.3, "BHEL": 446.35, "BLUEJET": 516.6, "BRITANNIA": 5007.6, "BSOFT": 301.05, "CAMS": 733.5, "CARBORUNIV": 1063.5, "CARTRADE": 2503.7, "CASTROLIND": 191.56, "CCAVENUE": 121.84, "CEMPRO": 1317.1, "CENTUM": 4160, "CHENNPETRO": 1288.4, "CIPLA": 1455.6, "CMPDI": 195.45, "COALINDIA": 393.8, "COFORGE": 2082, "COLPAL": 1802, "CONFIPET": 68.04, "CPPLUS": 4272.8, "CRAFTSMAN": 12210, "CUPID": 431.55, "DATAPATTNS": 4420, "DIACABS": 345.1, "DIVISLAB": 12134, "DIXON": 13300, "EBGNG": 519.1, "ENRIN": 3291.9, "FORCEMOT": 21600, "GLAND": 3506.8, "GLENMARK": 2915, "GMRAIRPORT": 100.02, "HBLENGINE": 752.8, "HCLTECH": 1433.6, "HINDCOPPER": 415.2, "HINDPETRO": 383.9, "HYUNDAI": 1980, "INDUSTOWER": 386.45, "INFY": 1176.7, "IOC": 143.59, "IPCALAB": 1734.1, "ITC": 308.25, "JKCEMENT": 5491, "JSLL": 333.4, "KRBL": 409.45, "LAURUSLABS": 2519.3, "MRF": 132945, "NATIONALUM": 306.85, "NAVINFLUOR": 10609, "NAZARA": 386.65, "NMDC": 68.35, "ORIENTHOT": 184.11, "PARAGMILK": 339.35, "PIDILITIND": 1600.1, "PINELABS": 171.39, "PVRINOX": 1650.9, "QPOWER": 1626.8, "SHAILY": 3437.6, "SMLMAH": 4533.4, "TDPOWERSYS": 677.3, "TENNIND": 454.55, "TRANSRAILL": 430.9, "WAAREERTL": 770.65, "WELCORP": 2361.8};
const marks = L.picks.filter(p => p.status === 'open').map(p => ({
  id: p.id, markDay: L.as_of, mark: frozenMarks[p.symbol] ?? null,
}));

test('Dec 1 stored fills and dated marks tie exactly to the filed account', () => {
  const out = reconcileAccount(L, marks)!;
  assert.deepEqual([out.cash, out.openCost, out.markedValue, out.equity], [2407695.96, 7563741.45, 7689134.3, 10096830.26]);
  assert.deepEqual([out.bookedNet, out.openNet, out.filedEquity], [-19590.29, 116420.55, 10096830.26]);
  assert.deepEqual([out.status, out.covered, out.diff], ['tied', 23, 0]);
});
test('missing same-date marks withhold marked equity, and a one-rupee gap is never called tied', () => {
  const stale = marks.map((m, i) => i ? m : { ...m, markDay: '2026-11-30' });
  const out = reconcileAccount(L, stale)!;
  assert.deepEqual([out.status, out.covered, out.equity, out.markedValue], ['missing', 22, null, null]);
  const changed = structuredClone(L);
  changed.book_days.find(x => x.date === changed.as_of && x.screen_id === 'all')!.realised += 1;
  assert.equal(reconcileAccount(changed, marks)!.status, 'review');
  assert.equal(reconcileAccount(emptyLedger(), []), null);
});
test('drawdown and profit factor distinguish latest, deepest and tiny positive values', () => {
  assert.deepEqual(missingBookSessions(L), ['2026-11-19']);
  assert.deepEqual(drawdownSummary(L), { latestDate: '2026-12-01', currentPp: 0, worstPp: -1.2546646, worstRupees: -125466.46 });
  const closed = L.picks.filter(p => p.status === 'closed').map(closeDisplay);
  assert.equal(profitFactorText(closed.map(p => p!.net)), '<0.01×');
  assert.equal(profitFactorText([-1]), '0.00×');
  assert.equal(profitFactorText([1]), 'No losses yet');
  assert.equal(riskMultipleText(closed.find(p => p!.net > 0)!.r), '+<0.01 R');
});
test('Record uses weighted prices across all fills and as-filed charges', () => {
  const p = { stop: 90, fills: [
    { date: '2026-11-17', side: 'buy', qty: 10, price: 100, charges: [{ kind: 'fee', amount: 7 }] },
    { date: '2026-11-19', side: 'sell', qty: 2, price: 120, charges: [{ kind: 'fee', amount: 3 }] },
    { date: '2026-11-20', side: 'sell', qty: 8, price: 100, charges: [{ kind: 'fee', amount: 5 }] },
  ] } as Pick;
  const out = closeDisplay(p)!;
  assert.deepEqual([out.avgBuy, out.avgSell, out.lastDay, out.net, out.r], [100, 104, '2026-11-20', 25, 0.25]);
  assert.equal(closeDisplay({ ...p, fills: p.fills.slice(0, 2) }), null);
});

test('open P&L needs one verified ledger session for the complete cohort', () => {
  const a = { day: '2026-12-02', value: 42.64 };
  const b = { day: '2026-12-02', value: -11.10 };
  let result = closeOpenSummary('2026-12-02', [a, b]);
  assert.equal(result.measured, 2);
  assert.equal(result.value, 31.54);
  result = closeOpenSummary('2026-12-02', [a, { ...b, day: '2026-12-01' }]);
  assert.equal(result.count, 2);
  assert.equal(result.measured, 1);
  assert.equal(result.value, null);
  assert.equal(closeOpenSummary('2026-12-02', [a, { ...b, day: '2026-12-03' }]).value, null);
  assert.equal(closeOpenSummary('2026-12-02', [a, { ...b, day: null }]).value, null);
  assert.equal(closeOpenSummary(null, [{ ...a, day: null }]).value, null);
  assert.equal(closeOpenSummary('2026-12-02', []).value, null);
});
