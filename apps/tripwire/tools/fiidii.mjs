// Read NSE's provisional FII/DII cash figures. Keep the last good history if
// neither official source publishes a valid pair for the required session.
// Usage: node --experimental-strip-types apps/tripwire/tools/fiidii.mjs
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { covered, lastFinishedSession } from '../src/calendar.ts';
import { mergeFlows, parseNse, validFile } from '../src/fiidii.ts';

const FILE = new URL('../ledger/fiidii.json', import.meta.url);
const TMP = new URL('../ledger/fiidii.json.tmp', import.meta.url);
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0 Safari/537.36';
const HOSTS = ['https://www.nseindia.com', 'https://www.nseindia.in'];
const PATH = '/api/fiidiiTradeReact';
const REPORT = '/reports/fii-dii';

const balances = (d) => [d.fii, d.dii].every((s) => Math.abs(s.buy - s.sell - s.net) <= 0.031);

/** Try direct, official sources with a shared time budget. Dates are from the exchange, not the request clock. */
export async function collectFiidii({ now = Date.now(), fetcher = fetch, budgetMs = 20_000, perHostMs = 9_000 } = {}) {
  const expected = lastFinishedSession(now);
  if (!covered(expected)) return { expected, day: null, issues: ['NSE cash-session calendar is not verified for the expected date'] };
  const start = Date.now(), issues = [];
  for (const host of HOSTS) {
    const available = Math.min(perHostMs, budgetMs - (Date.now() - start));
    if (available <= 0) break;
    const signal = AbortSignal.timeout(available);
    try {
      const reply = await fetcher(host + PATH, {
        headers: { 'user-agent': UA, accept: 'application/json', referer: host + REPORT },
        redirect: 'error', signal,
      });
      if (!reply.ok) throw new Error(`HTTP ${reply.status}`);
      const parsed = parseNse(await reply.json());
      if (!parsed || !balances(parsed)) throw new Error('invalid or unreconciled FII/FPI and DII pair');
      if (parsed.date !== expected) {
        issues.push(`${host}: published ${parsed.date}; needs ${expected}`);
        continue;
      }
      return { expected, day: parsed, source: host + PATH, issues };
    } catch (error) { issues.push(`${host}: ${error?.message ?? error}`); }
  }
  return { expected, day: null, issues };
}

export function nextFile(old, result, updated) {
  if (!result.day || result.day.date !== result.expected) return null;
  if (old && !validFile(old)) throw new Error('existing history is invalid; refusing to replace it');
  const existing = old?.rows.find((r) => r.date === result.day.date);
  if (existing && ['fii', 'dii'].every((k) => ['buy', 'sell', 'net'].every((f) => existing[k][f] === result.day[k][f]))) return null;
  if (old?.rows.some((r) => r.date > result.day.date)) throw new Error('existing history is newer; refusing to overwrite it');
  return { ...mergeFlows(old, result.day, updated),
    source: 'NSE fiidiiTradeReact (provisional)', latestSource: result.source };
}

async function run() {
  const result = await collectFiidii();
  if (!result.day) {
    console.error(`fiidii: not updated for ${result.expected} (${result.issues.join('; ')}). The last good file is kept.`);
    if (process.env.GITHUB_ACTIONS) console.error('::warning title=NSE FII/DII not refreshed::The expected exchange-date pair was not available. Check the dated attempts in this step.');
    return 1;
  }
  try {
    const old = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : null;
    if (old === null && existsSync(FILE)) throw new Error('existing history is null; refusing to replace it');
    const out = nextFile(old, result, new Date().toISOString());
    if (!out) { console.log(`fiidii: ${result.day.date} already recorded; archive unchanged`); return 0; }
    writeFileSync(TMP, JSON.stringify(out, null, 1));
    renameSync(TMP, FILE);
    console.log(`fiidii: ${result.day.date} FII ${result.day.fii.net} cr, DII ${result.day.dii.net} cr from ${result.source}; ${out.rows.length} day(s) stored`);
    return 0;
  } catch (error) { console.error(`fiidii: not updated (${error?.message ?? error}). The last good file is kept.`); return 1; }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) process.exitCode = await run();
