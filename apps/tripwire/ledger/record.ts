// The nightly job, in two steps around a Python fetch (bars.py, through yfinance: a raw request to Yahoo from a CI runner is refused).
//   record    run the three engines on the latest published screen, write down every pick once per data day, list the symbols still needed
//   evaluate  replay every unfinished pick against the fetched daily bars and the Nifty, then ASSERT (src/ledgerchecks.ts) that the outcome stage reached the same session
//             as the pick stage, that no open position is marked older than the last completed NSE session, and that no closed outcome contradicts its bars
// Writes apps/tripwire/ledger/ledger.json. `evaluate` exits non-zero when it could not get most of the prices it needed, so a blind night
// turns the workflow red instead of passing quietly.
// Usage: node apps/tripwire/build.mjs && node --experimental-strip-types apps/tripwire/ledger/record.ts record
//        python apps/tripwire/ledger/bars.py && node --experimental-strip-types apps/tripwire/ledger/record.ts evaluate
import { existsSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { entryProofHash, entryProofPayload } from '../src/entryproof.ts';
import { engineDef, type Q } from '../src/quant.ts';
import { applyCorrections, completedLedgerBars, emptyLedger, evaluateLedger, fillRNet, intendedOpen, mirrorShadowPicks, needsReplay, record, stampGateOn, summarizeLedger, validEntryReceipt, ENTRY_PROOF_FROM, type Correction, type Day, type EntryReceipt, type Ledger } from '../src/ledger.ts';
import type { Bar } from '../src/tracker.ts';
import { formatViolations, runChecks } from '../src/ledgerchecks.ts';
import { lastFinishedSession } from '../src/calendar.ts';
import { alertLine, alertsNow, inputFromOutcome } from '../src/alerts.ts';
import { runSignalEngines } from '../src/signalengine.ts';
import { entryBlocks } from '../src/entryfilter.ts';
import { DEFAULT_AGREEMENT } from '../src/agreement.ts';
import { planAutoBook } from '../src/autobook.ts';
import { appendSnapshot, snapshotOf, type SnapFile } from '../src/booksnap.ts';

const here = (f: string) => new URL(f, import.meta.url);
const mode = process.argv[2];
const now = new Date().toISOString();
const signals = (() => { try { return JSON.parse(readFileSync(here('../dist/data/signals.json'), 'utf8')) as { cost_round_trip_pct?: number; data_through?: string; gate?: { on: boolean }; gate_history?: { d: string; on: boolean }[] }; } catch { return null; } })();
const cost = signals?.cost_round_trip_pct ?? 0.25;
let ledger: Ledger = existsSync(here('./ledger.json')) ? JSON.parse(readFileSync(here('./ledger.json'), 'utf8')) : emptyLedger(now, cost);
const fixes: Correction[] = existsSync(here('./corrections.json')) ? JSON.parse(readFileSync(here('./corrections.json'), 'utf8')) : [];
ledger = applyCorrections(ledger, fixes);
// needsReplay also covers a pick wrongly skipped as missed: without its bars the replay leaves it skipped (12 Dec 2026, #286).
const unfinished = () => [...new Set(ledger.picks.filter((p) => needsReplay(ledger, p, now)).map((p) => p.sym))];
const write = () => writeFileSync(here('./ledger.json'), JSON.stringify(ledger));
const writeNeed = () => writeFileSync(here('./need.json'), JSON.stringify({ symbols: unfinished(), expect: lastFinishedSession(Date.parse(now)) }));
const receiptPath = here('./entry-receipt-input.json');
const hash = (s: Buffer | string) => createHash('sha256').update(s).digest('hex');
const payload = (d: Day) => entryProofPayload(ledger, d);

if (mode === 'record') {
  if (existsSync(receiptPath)) unlinkSync(receiptPath);
  const screenBytes = readFileSync(here('../dist/data/screen.json'));
  const screen = JSON.parse(screenBytes.toString('utf8')) as { as_of: string; rows: Q[] };
  const expected = lastFinishedSession(Date.parse(now));
  if (screen.as_of !== expected || !screen.rows.length) throw new Error(`Refusing to record an incomplete night: need ${expected}, got ${screen.as_of} (${screen.rows.length} rows)`);
  const held = new Set(planAutoBook(ledger).taken.filter((p) => !ledger.outcomes[p.pick.id]?.final).map((p) => p.pick.sym));
  // Item 0r Fix 1: tonight's entry blocks, read off the ledger's own history before the night is written.
  const blocks = entryBlocks(ledger, screen.as_of);
  // A retired engine writes nothing new (Short-Term, 28 Dec 2026). Its run is still computed, last in priority, so dropping it changes no other engine's list.
  const runs = runSignalEngines(screen.rows, screen.as_of, lastFinishedSession(Date.parse(now)), DEFAULT_AGREEMENT, held, blocks).runs.filter((r) => !engineDef(r.id).retired);
  const codeSha = process.env.GITHUB_SHA ?? '';
  // Item 0r Fix 5: tonight's gate state from the same published feed the cost comes from — the history's own entry
  // for the data day, or the feed's current gate when the feed is stamped with that day. Absent both, no stamp.
  const gateHistory = signals?.gate_history ?? [];
  const gateTonight = gateHistory.find((h) => h.d === screen.as_of)?.on ?? (signals?.data_through === screen.as_of ? signals?.gate?.on : undefined);
  const rec = record(ledger, runs, screen.as_of, new Date().toISOString(), /^[a-f0-9]{40}$/.test(codeSha) ? { screenSha256: hash(screenBytes), codeSha } : undefined, gateTonight);
  ledger = mirrorShadowPicks(stampGateOn(rec.ledger, gateHistory), screen.as_of);   // gateOn backfill, then item 0r Fix 4: tonight's ST picks gain their ST-TRAIL shadow twins — before the entry-proof payload below is computed, so the seal covers them
  const saved = ledger.days.find((d) => d.asOf === screen.as_of);
  const intended = intendedOpen(screen.as_of);
  if (saved?.entryInput && !saved.entryReceipt && screen.as_of >= ENTRY_PROOF_FROM && intended && Date.now() < intended.ms && ledger.picks.some((p) => p.asOf === saved.asOf)) writeFileSync(receiptPath, payload(saved));
  console.log(rec.skipped ? `not recorded: ${rec.skipped} (data through ${screen.as_of})` : `recorded ${rec.added} picks for ${screen.as_of}`);
  write();
  writeNeed();   // `expect`: the newest session whose bar bars.py should be able to return
  console.log(`${unfinished().length} symbols still need prices`);
} else if (mode === 'seal') {
  const selected = readFileSync(receiptPath, 'utf8');
  const parsed = JSON.parse(selected) as { asOf?: string };
  const saved = ledger.days.find((d) => d.asOf === parsed.asOf);
  const artifactId = Number(process.env.ENTRY_ARTIFACT_ID), digest = process.env.ENTRY_ARTIFACT_DIGEST ?? '';
  const artifact = JSON.parse(process.env.ENTRY_ARTIFACT_METADATA ?? '{}') as {
    id?: number; name?: string; digest?: string; expired?: boolean; created_at?: string; updated_at?: string; workflow_run?: { id?: number };
  };
  // The upload step must have completed, its server receipt must match the current run/digest, and its local payload must still match the exact saved picks.
  if (!saved || saved.entryReceipt || selected !== payload(saved) || artifact.id !== artifactId || artifact.expired !== false
      || artifact.workflow_run?.id !== Number(process.env.GITHUB_RUN_ID) || artifact.name !== `tripwire-entry-proof-${process.env.GITHUB_RUN_ID}-${process.env.GITHUB_RUN_ATTEMPT}` || artifact.digest !== `sha256:${digest}`
      || !Number.isFinite(Date.parse(artifact.created_at ?? '')) || !Number.isFinite(Date.parse(artifact.updated_at ?? ''))) {
    throw new Error('Entry proof is absent or does not match this run and the exact saved selections. No fill permitted.');
  }
  const sealedAt = new Date(Math.max(Date.now(), Date.parse(artifact.created_at!), Date.parse(artifact.updated_at!))).toISOString();
  const receipt: EntryReceipt = { artifactId, sealedAt, payloadSha256: hash(selected), artifactSha256: digest };
  if (receipt.payloadSha256 !== entryProofHash(selected)) throw new Error('The receipt hash implementations disagree; no entry permitted.');
  if (!validEntryReceipt(saved, receipt)) throw new Error('Selection could not be verified before the intended opening. Research only.');
  ledger = { ...ledger, updated: sealedAt, days: ledger.days.map((d) => d.asOf === saved.asOf ? { ...d, entryReceipt: receipt } : d) };
  write();
  writeNeed();
  console.log(`Pre-open selection receipt verified for ${saved.asOf}: GitHub artifact ${artifactId}.`);
} else if (mode === 'evaluate') {
  const need = unfinished();
  const raw = existsSync(here('./bars.json')) ? (JSON.parse(readFileSync(here('./bars.json'), 'utf8')).bars as Record<string, { t: number[]; o: number[]; h: number[]; l: number[]; c: number[]; forming: boolean } | null>) : {};
  const toBars = (b: NonNullable<(typeof raw)[string]>): Bar[] => completedLedgerBars(b.t.map((t, i) => ({ t, o: b.o[i], h: b.h[i], l: b.l[i], c: b.c[i], forming: b.forming && i === b.t.length - 1 })), Date.parse(now));
  const got: Record<string, Bar[] | null> = {}; for (const s of need) got[s] = raw[s] ? toBars(raw[s]!) : null;
  const nifty = raw['^NSEI'] ? toBars(raw['^NSEI']!) : null;
  ledger = fillRNet(evaluateLedger(ledger, got, nifty, now));   // item 0r Fix 5: old final outcomes gain rNet as a writer step, outside the replay's no-bars contract
  writeFileSync(here('./ledger.json'), JSON.stringify(ledger));
  const s = summarizeLedger(ledger).all; const ok = need.filter((x) => got[x]).length;
  console.log(`bars for ${ok} of ${need.length} symbols; nifty ${nifty ? 'ok' : 'MISSING'}; ledger: ${ledger.days.length} days, ${s.picks} picks, ${s.closed} closed, ${s.open} open, ${s.skipped} skipped, ${s.pending} pending`);
  if (need.length && (ok < need.length / 2 || !nifty)) { console.error('FAIL: most price data could not be fetched; outcomes were left as they were'); process.exit(1); }
  const faults = runChecks(ledger, got, Date.parse(now));
  if (faults.length) { for (const line of formatViolations(faults)) console.error(line); console.error(`FAIL: ${faults.length} ledger assertion${faults.length === 1 ? '' : 's'} failed (the ledger was written; the next run re-replays every unfinished pick)`); process.exit(1); }
  console.log(`ledger assertions: ok (picks and outcomes both reach ${lastFinishedSession(Date.parse(now))})`);
  // 18 Nov 2026 (6.0): the daily book snapshot, written ONLY here, after the assertions passed, so a blind or half-marked night never enters the history. Write-once per day (src/booksnap.ts).
  const snap = snapshotOf(ledger);
  if (snap) { const prev: SnapFile | null = existsSync(here('./book-snapshots.json')) ? JSON.parse(readFileSync(here('./book-snapshots.json'), 'utf8')) : null; const r = appendSnapshot(prev, snap, now);
    if (r.added) writeFileSync(here('./book-snapshots.json'), JSON.stringify(r.file)); console.log(r.added ? `book snapshot written for ${snap.day}: ${snap.open} open, ${snap.openR}R open, ${snap.closed} closed, ${snap.closedR}R closed` : `book snapshot for ${snap.day} already written; left as it was`); }
  // targets that filled in the last completed session, in the log (a list; nothing is sent anywhere)
  const hits = alertsNow(ledger.picks.filter((p) => !ledger.voided?.[p.id]).map((p) => inputFromOutcome(p, ledger.outcomes[p.id])), Date.parse(now));
  console.log(hits.length ? hits.map((a) => `TARGET HIT: ${alertLine(a)}`).join('\n') : 'no target filled in the last completed session');
} else { console.error('usage: record.ts record | seal | evaluate'); process.exit(2); }
