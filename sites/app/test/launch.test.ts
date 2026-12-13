/* Launch prep (Phase A2): the price ladder's arithmetic, when the pricing page is built, and the launch switches staying off. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { yearlyPerMonth, yearlySaving, pricingBuilt, canCharge, ladder } from '../src/lib/launch.ts';
import { ROUTES } from '../src/lib/telemetry.ts';

const cfg = JSON.parse(readFileSync(new URL('../../../configs/app.json', import.meta.url), 'utf8'));

test('a yearly price reads as a monthly figure and a saving against twelve months', () => {
  assert.equal(yearlyPerMonth(1999), 167);
  assert.equal(yearlySaving(249, 1999), 33);
  assert.equal(yearlySaving(249, 2988), 0);
});
test('the ladder comes from the config: Free, then Pro at ₹249 a month or ₹1,999 a year, marked proposed', () => {
  const l = ladder(cfg.pricing);
  assert.deepEqual(l.map((p) => p.id), ['free', 'pro']);
  assert.equal(l[0].monthly, 0);
  assert.equal(l[1].monthly, 249);
  assert.equal(l[1].yearly, 1999);
  assert.equal(l[1].status, 'proposed');
  assert.ok(l.every((p) => p.includes.length > 0));
});
test('the pricing page is built only with its switch on, or in the separate draft build', () => {
  const off = { public: false, payments: false, pricing_page: false };
  assert.equal(pricingBuilt(off, {}), false);
  assert.equal(pricingBuilt(off, { SITOUT_PRICING_DRAFT: '1' }), true);
  assert.equal(pricingBuilt(off, { SITOUT_PRICING_DRAFT: 'yes' }), false);
  assert.equal(pricingBuilt({ ...off, pricing_page: true }, {}), true);
});
test('charging needs every switch on at once, so no single switch can start it', () => {
  assert.equal(canCharge({ public: false, payments: true, pricing_page: true }), false);
  assert.equal(canCharge({ public: true, payments: false, pricing_page: true }), false);
  assert.equal(canCharge({ public: true, payments: true, pricing_page: false }), false);
  assert.equal(canCharge({ public: true, payments: true, pricing_page: true }), true);
});
test('launch switches are off in this build (flipping one is the owner\'s act, and changes this test)', () => {
  assert.equal(cfg.flags.public, false);
  assert.equal(cfg.flags.payments, false);
  assert.equal(cfg.flags.pricing_page, false);
});
test('the counts know the two new screens', () => {
  assert.ok(ROUTES.includes('/welcome/'));
  assert.ok(ROUTES.includes('/pricing/'));
});
