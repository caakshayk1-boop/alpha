// Builds tonight's ledger: previous ledger.json + bars.json + any run files -> next ledger.json, if and only if every gate passes.
// Gates: schema valid, history append-only, as_of is the latest session the benchmark traded, >= 85% of requested names have a bar for as_of.
// A failing night writes nothing and exits 1 (the workflow goes red); the site keeps serving the last good file. Also writes ledger/snapshots/<as_of>.json.
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { buildCatchUp, emptyLedger, validate, assertAppendOnly, type Ledger, type RunIn } from '../src/lib/ledger.ts';
import { isSession, covered, formingSession, prevSession } from '../src/lib/calendar.ts';
const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'ledger');
const read = <T,>(f: string): T | null => (existsSync(join(dir, f)) ? JSON.parse(readFileSync(join(dir, f), 'utf8')) : null);
const fail = (m: string): never => { console.error('LEDGER NOT WRITTEN: ' + m); process.exit(1); };

const prev = read<Ledger>('ledger.json') ?? emptyLedger();
const raw = read<{ benchmark: Record<string, number>; bars: Record<string, Record<string, { o: number; h: number; l: number; c: number }>>; missing: string[]; fetched_at: string; cash_market_fallback?: null | { session: string; source: string; symbols: string[] } }>('bars.json');
if (!raw) fail('ledger/bars.json is missing; run tools/fetch_bars.py first');
// a bar for a session still trading is not a close: drop it (and every name's bar for that day) before anything is recorded
const forming = formingSession(Date.now());
if (forming && raw!.benchmark[forming] !== undefined) { console.log(`dropping ${forming}: its bars are still forming (before 16:30 IST)`); delete raw!.benchmark[forming]; for (const b of Object.values(raw!.bars)) delete b[forming]; }
const asOf = Object.keys(raw!.benchmark).sort().pop()!;
if (!covered(asOf)) fail(`the exchange calendar does not cover ${asOf}; refresh src/lib/calendar.ts`);
if (!isSession(asOf)) fail(`${asOf} is not an NSE session by our calendar but the benchmark traded: check the calendar`);
const fallback = raw!.cash_market_fallback;
if (fallback && (fallback.session !== asOf || !prev.as_of || prevSession(asOf) !== prev.as_of)) {
  fail('NSE fallback requires the immediately following completed exchange session');
}
if (fallback) {
  const missingOpen = [...new Set(prev.picks.filter((p) =>
    (p.status === 'open' || p.status === 'pending') && !raw!.bars[p.symbol]?.[asOf]).map((p) => p.symbol))];
  if (missingOpen.length) fail(`NSE fallback could not verify every active paper position for ${asOf}: ${missingOpen.join(', ')}`);
}
if (prev.as_of && asOf < prev.as_of) fail(`as_of ${asOf} is older than the ledger's ${prev.as_of}`);
const runsDir = join(dir, 'runs'); const seen = new Set(prev.runs.map((r) => `${r.screen_id}|${r.run_date}`));
const runs: RunIn[] = existsSync(runsDir) ? readdirSync(runsDir).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(join(runsDir, f), 'utf8')) as RunIn).filter((r) => !seen.has(`${r.screen_id}|${r.run_date}`)) : [];
const asked = Object.keys(raw!.bars).length + raw!.missing.length;
if (asked > 0) { const fresh = Object.values(raw!.bars).filter((b) => b[asOf]).length / asked; if (fresh < 0.85) { const by: Record<string, number> = {}; for (const b of Object.values(raw!.bars)) for (const d of Object.keys(b)) if (d >= asOf.slice(0, 8) + '01') by[d] = (by[d] ?? 0) + 1;   // 24 Nov 2026: say WHICH days the names do have, so a half-settled day reads as one
    const shown = Object.entries(by).sort().slice(-4).map(([d, n]) => `${d}: ${n}`).join(', '); fail(`only ${(fresh * 100).toFixed(0)}% of requested names have a bar for ${asOf} (need 85%). Names with a bar, latest days: ${shown}; fetched ${raw!.fetched_at}`); } }
// 27 Nov 2026: record every session this night finds unrecorded, oldest first (see sessionsToRecord). A normal night records one; a night after a late benchmark records two or more.
const steps = buildCatchUp(prev, { as_of: asOf, built_on: new Date().toISOString(), runs, bars: raw!.bars, benchmark: raw!.benchmark }, isSession);
const next = steps[steps.length - 1].ledger;
if (steps.length > 1) console.log(`catching up ${steps.length} sessions: ${steps.map((s) => s.date).join(', ')}`);
// The benchmark's close on the record's first book day: stored once, beside (not inside) the append-only book days. The fetch step downloads a year of benchmark closes, so the first day's close is available whenever the first night's build missed it.
const day0 = next.book_days[0]?.date, close0 = day0 ? raw!.benchmark[day0] : undefined;
if (!next.benchmark_start && day0 && typeof close0 === 'number' && close0 > 0) next.benchmark_start = { date: day0, close: close0, source: `Yahoo ^CRSLDX daily close for ${day0}, recorded ${asOf}` };
// every step must be valid and append-only on its own, so a bad middle day cannot hide behind a good last one
const problems: string[] = []; { let before = prev; for (const s of steps) { problems.push(...validate(s.ledger).map((m) => `${s.date}: ${m}`), ...assertAppendOnly(before, s.ledger).map((m) => `${s.date}: ${m}`)); before = s.ledger; } }
if (problems.length) fail(problems.join('; '));
writeFileSync(join(dir, 'ledger.json'), JSON.stringify(next, null, 1) + '\n');
mkdirSync(join(dir, 'snapshots'), { recursive: true });
for (const s of steps) writeFileSync(join(dir, 'snapshots', `${s.date}.json`), JSON.stringify(s.ledger) + '\n');   // one file per recorded day
// marks for open/pending picks and one-year closes for names on the pages (stock charts); a missing name simply has no file
const marks: Record<string, number> = {}; mkdirSync(join(dir, 'prices'), { recursive: true });
for (const [sym, b] of Object.entries(raw!.bars)) { const ds = Object.keys(b).filter((x) => x <= asOf).sort(); if (!ds.length) continue; marks[sym] = b[ds.at(-1)!].c; writeFileSync(join(dir, 'prices', `${sym}.json`), JSON.stringify(ds.map((x) => ({ date: x, c: b[x].c })))); }
writeFileSync(join(dir, 'marks.json'), JSON.stringify(marks));
console.log(`ledger as of ${asOf}: ${next.picks.length} picks, ${next.book_days.length} book days, ${runs.length} new runs`);
