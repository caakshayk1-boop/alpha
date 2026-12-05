// screens.ts holds the four screens' DEFINITIONS and the shared result types — not engines. The v1 statement-based engines that
// used to be tested here (Piotroski at 8 of 9, Magic top 15, QM 15%/top-fifth, Conservative 0.5/15%) were retired on 5 Dec 2026
// (audit F1): production runs feedscreens.ts at the ADR-015 thresholds, and its suite (feedscreens.test.ts) certifies those rules.
// What this suite certifies now: the definitions the site prints are byte-identical to the published ones, and no v1 engine is
// reachable from this module ever again.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as screens from '../src/lib/screens.ts';
import { SCREENS, PIOTROSKI, MAGIC, QUALITY_MOMENTUM, CONSERVATIVE } from '../src/lib/screens.ts';

test('the four screen definitions are the published ones: id, name, version and short, byte-identical, in order', () => {
  assert.deepEqual(SCREENS.map((s) => [s.id, s.name, s.version, s.short]), [
    ['piotroski', 'Piotroski F-Score', 2, 'Nine yes/no tests of improving financial health. All nine must pass, on a liquid stock in an uptrend.'],
    ['magic-formula', 'Magic Formula', 2, 'Cheap and productive: ranks large, liquid stocks by earnings yield plus return on capital. The best 10 pass.'],
    ['quality-momentum', 'Quality + Momentum', 2, 'High-return, fast-growing companies whose price is already in the top tenth for momentum. All five rules must hold.'],
    ['conservative-quality', 'Conservative Quality', 2, 'Almost no debt, three years of 30%+ returns, profit fully backed by cash. Often very few names, sometimes none.'],
  ]);
  assert.deepEqual(SCREENS, [PIOTROSKI, MAGIC, QUALITY_MOMENTUM, CONSERVATIVE]);
});
test('no definition carries a run function, and the module exports no statement-based engine (F1: v1 cannot be applied under v2 labels)', () => {
  for (const s of SCREENS) assert.equal((s as unknown as Record<string, unknown>).run, undefined, s.id);
  for (const k of ['piotroski', 'magic', 'qualityMomentum', 'conservative', 'roce', 'capEmployed']) assert.equal((screens as Record<string, unknown>)[k], undefined, k);
});
