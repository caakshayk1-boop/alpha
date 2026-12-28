/** Build-time reads for the new Tripwire. The ledger is the nightly file the ledger job writes (apps/tripwire/ledger/ledger.json); every
 *  figure is computed by Tripwire's own modules (planAutoBook, buildLedgerView, scoreboard, sitOutLog), imported unchanged. */
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { applyCorrections, voidOutcomes, withoutRetired, type Correction, type Ledger } from '@tw/ledger.ts';
import { planAutoBook } from '@tw/autobook.ts';
import { buildLedgerView } from '@tw/ledgerview.ts';
import { openMarkCoverage } from './book-provenance.ts';
import { scoreboard, sitOutLog } from '@tw/glassbook.ts';
const APP = process.env.TRIPWIRE_APP ?? '';
const read = <T,>(rel: string): T | null => { const p = APP + rel; return existsSync(p) ? (JSON.parse(readFileSync(p, 'utf8')) as T) : null; };
let cache: ReturnType<typeof build> | null = null;
function build() {
  const raw = read<Ledger>('ledger/ledger.json');
  if (!raw) throw new Error('apps/tripwire/ledger/ledger.json is missing');
  const corrections = read<Correction[]>('ledger/corrections.json');
  // Retired engines out of view on every page (28 Dec 2026); the stored file and the /data download keep the full record.
  const L = withoutRetired(voidOutcomes(applyCorrections(raw, corrections ?? [])));
  const plan = planAutoBook(L), lv = buildLedgerView(L, plan), sb = scoreboard(L, plan, lv), so = sitOutLog(L, plan);
  return { L, plan, lv, sb, so, corrections, markCoverage: openMarkCoverage(L, lv) };
}
export const tw = () => (cache ??= build());
export const lastDay = () => tw().L.days.at(-1) ?? null;
/** The swing feed (repo public/signals.json), for the market gate and its history. Null when absent: missing stays missing. */
export const signals = () => read<{ gate?: { date: string; on: boolean; checks: { rule: string; ok: boolean; value: string }[]; passed: number }; gate_history?: { d: string; on: boolean }[]; data_through?: string; generated?: string }>('../../public/signals.json');
/** The published back-test (apps/tripwire/research/results/engines_backtest.json) and the screen's dates (repo public/universe.json). */
export const backtest = () => read<any>('research/results/engines_backtest.json');
export const universe = () => read<{ as_of?: string; built_at?: string; count?: number; rows?: [symbol: string, sector: string, company: string][] }>('../../public/universe.json');

/** Read the same screen artifact copied to /data/screen.json, not a different summary of the feed. */
export const screenForStatus = () => read<{ as_of?: string; rows?: { last_date?: string | null }[] }>('dist/data/screen.json');
