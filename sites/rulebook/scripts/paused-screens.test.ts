import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { pausedScreens } from '../src/lib/paused-screens.ts';
const stored = JSON.parse(readFileSync(new URL('../../../apps/lockedfree/ledger/ledger.json', import.meta.url), 'utf8'));
test('the paused screen is stated with the trades and the result the ledger filed for it', () => {
  const [m] = pausedScreens(stored), rows = stored.picks.filter((p: any) => p.screen_id === 'magic-formula' && p.status === 'closed');
  assert.equal(m.name, 'Magic Formula'); assert.equal(m.on, '2026-12-28'); assert.equal(m.closed, rows.length);
  const cash = rows.flatMap((p: any) => p.fills).reduce((n: number, f: any) => n + (f.side === 'sell' ? 1 : -1) * f.qty * f.price - f.charges.reduce((c: number, x: any) => c + x.amount, 0), 0);
  assert.ok(Math.abs(cash - m.net) < 5, `fills give ${cash}, filed ${m.net}`);
});
