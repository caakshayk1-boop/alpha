// Preflight a whole batch, oldest completed exchange session first. Refuse to write any ledger, snapshot
// or prices if any date lacks its own benchmark, adequate universe coverage or every active paper OHLC.
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { buildCatchUp, emptyLedger, validate, assertAppendOnly, type Bar, type Bars, type Ledger, type RunIn } from '../src/lib/ledger.ts';
import { isSession, covered, nextSession } from '../src/lib/calendar.ts';

const FRESH = 0.85, INR_HALF_PAISE = 0.005;
const DAY_MS = 86_400_000, IST_MS = 19_800_000, SETTLED_MINUTE = 16 * 60 + 30;
type Fallback = { session: string; source: string; symbols: string[] };
export type BarsFile = { benchmark: Record<string, number>; benchmark_symbol?: string; bars: Bars; missing: string[];
  fetched_at: string; fetch_started_at?: string; cash_market_fallback?: Fallback | null; cash_market_fallbacks?: Fallback[] };
type CommittedClose = (symbol: string) => { date: string; c: number } | null;
const active = (p: Ledger['picks'][number]) => p.status === 'open' || p.status === 'pending';
const positive = (p: unknown): p is number => typeof p === 'number' && Number.isFinite(p) && p > 0;
const isoDay = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s + 'T00:00:00Z')) && new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s;
const validBar = (b: Bar | undefined): b is Bar => !!b && [b.o, b.h, b.l, b.c].every(positive)
  && b.l <= Math.min(b.o, b.c) && Math.max(b.o, b.c) <= b.h;
const insist = (test: unknown, reason: string) => { if (!test) throw new Error(reason); };

export function stageLedger(prev: Ledger, raw: BarsFile, runs: RunIn[], nowMs: number, committedClose: CommittedClose) {
  if (raw.benchmark_symbol != null) insist(raw.benchmark_symbol === '^CRSLDX', 'unexpected benchmark; require the Nifty 500 ^CRSLDX');
  const fetchStart = Date.parse(raw.fetch_started_at ?? raw.fetched_at);
  insist(Number.isFinite(fetchStart) && fetchStart <= nowMs, 'bar download timestamp is invalid or in the future');
  // A download that starts before settlement cannot make a forming bar official just by ending after settlement.
  const ist = new Date(fetchStart + IST_MS);
  const cutoff = new Date(ist.getTime() - (ist.getUTCHours() * 60 + ist.getUTCMinutes() < SETTLED_MINUTE ? DAY_MS : 0)).toISOString().slice(0, 10);
  const ended = Object.keys(raw.benchmark).filter((d) => isoDay(d) && d <= cutoff).sort();
  const asOf = ended.at(-1);
  if (!asOf) throw new Error('no completed benchmark bar available');
  insist(covered(asOf), `exchange calendar does not cover benchmark date ${asOf}`);
  insist(isSession(asOf), `benchmark date ${asOf} is not an NSE session`);
  insist(!prev.as_of || (isoDay(prev.as_of) && covered(prev.as_of) && isSession(prev.as_of)), 'previous ledger date is not a covered NSE session');
  insist(!prev.as_of || asOf >= prev.as_of, `as_of ${asOf} is older than the ledger's ${prev.as_of}`);
  // Walk the exchange calendar, not the available dates in the vendor response.
  const plan = [];
  for (let day = prev.as_of && prev.as_of < asOf ? nextSession(prev.as_of) : asOf; day <= asOf; day = nextSession(day)) {
    insist(covered(day) && positive(raw.benchmark[day]), `no exact Nifty 500 benchmark close for ${day}`);
    plan.push(day);
  }
  const benchmark = Object.fromEntries(ended.filter((d) => d <= asOf && positive(raw.benchmark[d])).map((d) => [d, raw.benchmark[d]]));
  // Unknown/malformed OHLC cannot count toward the gate or be used by advance()/markOf().
  const bars = Object.fromEntries(Object.entries(raw.bars).map(([s, series]) =>
    [s, Object.fromEntries(Object.entries(series).filter(([d, b]) => isoDay(d) && d <= asOf && validBar(b)
      && (!covered(d) || isSession(d))))])) as Bars;
  const names = new Set([...Object.keys(raw.bars), ...raw.missing]);
  insist([...names].every((s) => /^[A-Z0-9&_.-]{1,30}$/.test(s) && s !== '.' && s !== '..'), 'invalid cash-market symbol in fetched bars');
  const fallbackDays = raw.cash_market_fallbacks ?? (raw.cash_market_fallback ? [raw.cash_market_fallback] : []);
  const seenFallback = new Set<string>();
  for (const f of fallbackDays) {
    insist(prev.as_of && f.session > prev.as_of && plan.includes(f.session) && !seenFallback.has(f.session)
      && f.source === 'NSE CM-UDiFF Final' && f.symbols.length > 0
      && f.symbols.every((s) => names.has(s) && validBar(bars[s]?.[f.session])), `invalid NSE fallback provenance for ${f.session}`);
    seenFallback.add(f.session);
  }
  if (asOf === prev.as_of && !runs.length) return null;
  for (const d of plan) {
    const count = [...names].filter((s) => validBar(bars[s]?.[d])).length;
    insist(!names.size || count / names.size >= FRESH,
      `only ${count}/${names.size} (${Math.round(100 * count / names.size)}%) requested names have exact OHLC for ${d} (need 85%; fetched ${raw.fetched_at})`);
  }
  for (const r of runs) {
    insist(isoDay(r.run_date) && covered(r.run_date) && isSession(r.run_date) && r.run_date <= asOf
      && (!prev.as_of || r.run_date >= prev.as_of), `weekly run ${r.screen_id} is not eligible for this batch (${r.run_date})`);
  }
  if (prev.as_of && asOf > prev.as_of) {
    const prior = prev.as_of;
    const bad = [...new Set(prev.picks.filter((p) => p.status === 'open').map((p) => p.symbol))].filter((symbol) => {
      const filed = committedClose(symbol), vendorClose = raw.bars[symbol]?.[prior]?.c;
      return !filed || filed.date !== prior || !positive(filed.c) || !positive(vendorClose) || Math.abs(filed.c - vendorClose) > INR_HALF_PAISE;
    });
    insist(!bad.length, `active price basis does not match the committed ${prior} close: ${bad.join(', ')}`);
  }
  const steps = buildCatchUp(prev, {as_of: asOf, built_on: new Date(nowMs).toISOString(), runs, bars, benchmark}, isSession);
  insist(JSON.stringify(steps.map((s) => s.date)) === JSON.stringify(plan), 'catch-up dates differ from completed NSE calendar dates');
  let before = prev;
  for (const s of steps) {
    const applied = s.ledger.runs.slice(before.runs.length).flatMap((r) => r.taken ?? r.passed);
    const required = new Set([...before.picks.filter(active).map((p) => p.symbol), ...applied]);
    const missing = [...required].filter((symbol) => !validBar(bars[symbol]?.[s.date]));
    insist(!missing.length, `active paper entries lack exact OHLC for ${s.date}: ${missing.join(', ')}`);
    const prior = new Map(before.picks.map((p) => [p.id, p]));
    for (const p of s.ledger.picks) {
      const existing = prior.get(p.id);
      insist(!existing || p.fills.slice(existing.fills.length).every((f) => f.date === s.date), `new fill would be backdated at ${p.id}; no ledger written`);
      insist(!!existing || p.fills.every((f) => f.date === s.date), `new weekly fill has no matching staged session at ${p.id}`);
    }
    const problems = [...validate(s.ledger), ...assertAppendOnly(before,s.ledger)];
    insist(!problems.length, `${s.date}: ${problems.join('; ')}`);
    before = s.ledger;
  }
  const next = steps.at(-1)!.ledger;
  const baseDate = next.book_days[0]?.date, baseClose = baseDate ? benchmark[baseDate] : undefined;
  if (!next.benchmark_start && baseDate && positive(baseClose))
    next.benchmark_start = {date:baseDate, close:baseClose, source:`Yahoo ^CRSLDX daily close for ${baseDate}, recorded ${asOf}`};
  return { asOf: asOf, bars, steps, next };
}

function main() {
  const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'ledger');
  const read = <T>(f: string): T | null => existsSync(join(dir,f)) ? JSON.parse(readFileSync(join(dir,f),'utf8')) : null;
  const prev = read<Ledger>('ledger.json') ?? emptyLedger();
  const raw = read<BarsFile>('bars.json');
  if (!raw) throw new Error('ledger/bars.json is missing; run tools/fetch_bars.py first');
  const runsDir = join(dir,'runs'), seen = new Set(prev.runs.map((r) => `${r.screen_id}|${r.run_date}`));
  const runs = existsSync(runsDir) ? readdirSync(runsDir).filter((f) => f.endsWith('.json'))
    .map((f) => read<RunIn>(`runs/${f}`)! as RunIn).filter((r) => !seen.has(`${r.screen_id}|${r.run_date}`)) : [];
  const staged = stageLedger(prev,raw,runs,Date.now(), (symbol) => read<{date:string;c:number}[]>(`prices/${symbol}.json`)?.at(-1) ?? null);
  if (!staged) { console.log(`No new completed benchmark session: ledger remains ${prev.as_of}`); return; }
  const { asOf, bars, steps, next } = staged;
  const snapshots = steps.filter((s) => s.date !== prev.as_of);
  for (const s of snapshots) insist(!existsSync(join(dir,'snapshots',`${s.date}.json`)), `existing snapshot would be overwritten: ${s.date}`);
  if (steps.length > 1) console.log(`caught up ${steps.length} completed sessions: ${steps.map((s) => s.date).join(', ')}`);
  writeFileSync(join(dir,'ledger.json'), JSON.stringify(next,null,1) + '\n');
  mkdirSync(join(dir,'snapshots'), {recursive:true});
  for (const s of snapshots) writeFileSync(join(dir,'snapshots',`${s.date}.json`), JSON.stringify(s.ledger) + '\n');
  const marks: Record<string,number> = {};
  mkdirSync(join(dir,'prices'),{recursive:true});
  for (const [sym,b] of Object.entries(bars)) {
    const ds = Object.keys(b).sort(); if (!ds.length) continue;
    if (b[asOf]) marks[sym] = b[asOf].c; // never file a stale value as a current mark
    writeFileSync(join(dir,'prices',`${sym}.json`),JSON.stringify(ds.map((x) => ({date:x,c:b[x].c}))));
  }
  writeFileSync(join(dir,'marks.json'),JSON.stringify(marks));
  console.log(`ledger as of ${asOf}: ${next.picks.length} picks, ${next.book_days.length} book days, ${runs.length} new runs`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main(); }
  catch (e) { console.error('LEDGER NOT WRITTEN: ' + (e instanceof Error ? e.message : String(e))); process.exit(1); }
}
