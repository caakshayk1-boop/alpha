import test from 'node:test';
import assert from 'node:assert/strict';
import { CBUAE_USD_AED_POLICY_MIDPOINT, ecbTickerRows, parseEcbReferenceXml } from '../worker/market-ticker-fx.mjs';

const xml = '<?xml version="1.0"?><gesmes:Envelope xmlns="http://www.ecb.int/vocabulary/2002-08-01/eurofxref"><Cube>'
  + '<Cube time="2026-12-02"><Cube currency="USD" rate="1.0856"/><Cube rate="100.949" currency="INR"/><Cube currency="IDR" rate="19988.12"/><Cube currency="MYR" rate="4.5194"/><Cube currency="JPY" rate="180"/></Cube>'
  + "<Cube time='2026-12-01'><Cube currency='USD' rate='1.0907'/><Cube currency='INR' rate='100.8933'/><Cube currency='IDR' rate='20026.07'/><Cube currency='MYR' rate='4.5079'/></Cube>"
  + '</Cube></gesmes:Envelope>';
const rows = parseEcbReferenceXml(xml);
const byKey = Object.fromEntries(ecbTickerRows(rows).map((x) => [x.key, x]));
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-10, [actual, expected]);

test('parses exchange-published working-day rows verbatim, no inferred AED quote', () => {
  assert.deepEqual(rows, [
    { asOf: '2026-12-02', rates: { USD: 1.0856, INR: 100.949, IDR: 19988.12, MYR: 4.5194 } },
    { asOf: '2026-12-01', rates: { USD: 1.0907, INR: 100.8933, IDR: 20026.07, MYR: 4.5079 } },
  ]);
});

test('six orientations and comparison use quote per base and two aligned ECB dates', () => {
  const v = { USDINR: 100.949 / 1.0856, MYRINR: 100.949 / 4.5194, USDIDR: 19988.12 / 1.0856,
    AEDINR: 100.949 / 1.0856 / 3.6725, INRIDR: 19988.12 / 100.949, MYRIDR: 19988.12 / 4.5194 };
  assert.deepEqual(Object.keys(byKey), Object.keys(v));
  for (const [k, n] of Object.entries(v)) {
    near(byKey[k].value, n);
    assert.equal(byKey[k].asOf, '2026-12-02');
    assert.equal(byKey[k].previousAsOf, '2026-12-01');
    assert.equal(byKey[k].unit, byKey[k].quote + ' per ' + byKey[k].base);
  }
  near(byKey.USDINR.changePct, ((100.949 / 1.0856) / (100.8933 / 1.0907) - 1) * 100);
  assert.equal(byKey.USDIDR.basis, 'ecb-derived-reference');
});

test('AED is optional and explicitly a policy midpoint cross, never source spot', () => {
  near(CBUAE_USD_AED_POLICY_MIDPOINT, 3.6725);
  assert.equal(byKey.AEDINR.basis, 'ecb-cbuae-policy-cross');
  assert.match(byKey.AEDINR.source, /USD peg midpoint/);
  assert.match(byKey.AEDINR.policySourceUrl, /centralbank\.ae/);
  assert.ok(!ecbTickerRows(rows,{ includeAed: false }).some((x) => x.key === 'AEDINR'));
});

test('does not carry a missing current leg from a past date or fabricate a missing comparison', () => {
  let incomplete = [
    { asOf: '2026-12-02', rates: { INR: 100.949, MYR: 4.5194, IDR: 0 } },
    rows[1],
  ];
  assert.deepEqual(ecbTickerRows(incomplete).map((x) => x.key), ['MYRINR']);
  incomplete = [rows[0], { asOf: '2026-12-01', rates: { INR: 100.8933, IDR: Infinity } }];
  const out = ecbTickerRows(incomplete);
  assert.equal(out.length, 6);
  assert.ok(out.every((x) => x.previous === null && x.previousAsOf === null && x.changePct === null));
});

test('XML fails closed on non-ECB markup, entity declarations, invalid or duplicate rates', () => {
  assert.deepEqual(parseEcbReferenceXml('<html><Cube time="2026-12-02"/></html>'), []);
  assert.deepEqual(parseEcbReferenceXml('<!DOCTYPE x [<!ENTITY ext SYSTEM "file:///etc/passwd">]>' + xml), []);
  const invalid = xml.replace('rate="1.0856"', 'rate="-1"').replace('rate="4.5194"/>','rate="4.5194"/><Cube currency="MYR" rate="4.6000"/>');
  const current = parseEcbReferenceXml(invalid)[0];
  assert.equal(current.rates.USD, undefined);
  assert.equal(current.rates.MYR, undefined);
  assert.equal(current.rates.INR, 100.949);
});

test('old publication dates stay explicit; excludes future or ambiguous dates without substitute values', () => {
  assert.deepEqual(ecbTickerRows([rows[0], rows[0], rows[1]]), []);
  assert.ok(ecbTickerRows([rows[0], rows[1], rows[1]]).every((x) => x.previous === null));
  const past = ecbTickerRows(rows, { maxAsOf: '2026-12-01' });
  assert.ok(past.length && past.every((x) => x.asOf === '2026-12-01' && x.previousAsOf === null));
  assert.deepEqual(ecbTickerRows(rows, { maxAsOf: '2026-11-31' }), []);
});
