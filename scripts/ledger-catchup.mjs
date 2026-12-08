// ledger-catchup.mjs: start a ledger job again when GitHub skipped its run and the record fell behind its data.
// Why it exists (8 Dec 2026): GitHub drops scheduled runs. On 8 Dec it skipped every LockedFree ledger and edition slot after an
// early 06:13 IST run that came before Yahoo had the 7 Dec bar, so the LockedFree book sat on 4 Dec all day until it was run by hand.
// The jobs are safe to repeat (a run with nothing new writes nothing), so the fix is to look again, often: the ledger-catchup workflow
// runs this every hour, compares each record with the data it should already hold, and dispatches only the jobs that are behind.
// Usage: node --experimental-strip-types scripts/ledger-catchup.mjs [--dry-run]
import { readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { lastFinishedSession } from '../apps/tripwire/src/calendar.ts';

export const REPO = process.env.GITHUB_REPOSITORY || 'caakshayk1-boop/alpha';
/** A job is left alone while a run of it is queued or going, and for this long after its latest run started (it may still be landing). */
export const QUIET_MIN = 50;
/** At most this many catch-up dispatches of one job per UTC day. A job that is still behind after them has a real fault: say so, loudly. */
export const MAX_PER_DAY = 3;
const BOT = 'github-actions[bot]';
const day = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : null);

/** have: the newest day the record holds. want: the newest day it should hold by now (null when that cannot be read). */
export const JOBS = [
  {
    workflow: 'tripwire_ledger.yml', name: 'Tripwire record',
    have: (f) => day(f.tripwire?.days?.at(-1)?.asOf),
    // Tripwire writes down one night per published screen: the record is current when it holds the screen's price date.
    want: ({ screenDate }) => screenDate,
    // record.ts refuses a screen that is not dated the newest finished session (16:00 IST cut-off): after that hour yesterday's
    // screen can no longer be recorded, and the next screen-published event starts the job anyway. Starting it then only fails.
    ready: ({ screenDate, nowMs }) => screenDate === lastFinishedSession(nowMs) || `the screen (${screenDate}) is not the newest finished session (${lastFinishedSession(nowMs)}), so the job would refuse it`,
  },
  {
    workflow: 'lockedfree_edition.yml', name: 'LockedFree edition',
    have: (f) => f.editions.filter((n) => /^\d{4}-\d{2}-\d{2}\.json$/.test(n)).map((n) => n.slice(0, 10)).sort().at(-1) ?? null,
    // The edition is written from the same screen, once per price date.
    want: ({ screenDate }) => screenDate,
  },
  {
    workflow: 'lockedfree_ledger.yml', name: 'LockedFree ledger',
    have: (f) => day(f.lockedfree?.as_of),
    // The ledger marks the book to Yahoo's daily bars, which settle after the close: a session counts from 17:00 IST, the hour the
    // job's own schedule uses (the calendar's 16:00 cut-off, shifted one hour). A run before the bar exists writes nothing, harmlessly.
    want: ({ nowMs }) => lastFinishedSession(nowMs - 3_600_000),
  },
];

/** runs: this workflow's recent runs, newest first: { status, createdAt (ISO), event, actor }. Pure: the clock is passed in. */
export function decide(job, files, { screenDate, nowMs }, runs) {
  const have = job.have(files), want = job.want({ screenDate, nowMs });
  const row = { workflow: job.workflow, name: job.name, have, want };
  if (want == null) return { ...row, action: 'unknown', why: 'the data it should hold could not be read' };
  if (have != null && have >= want) return { ...row, action: 'ok', why: 'current' };
  const ready = job.ready ? job.ready({ screenDate, nowMs }) : true;
  if (ready !== true) return { ...row, action: 'wait', why: ready };
  if (runs.some((r) => r.status !== 'completed')) return { ...row, action: 'wait', why: 'a run is already queued or going' };
  const latest = runs[0];
  if (latest && nowMs - Date.parse(latest.createdAt) < QUIET_MIN * 60_000) return { ...row, action: 'wait', why: `its latest run started under ${QUIET_MIN} minutes ago` };
  const today = new Date(nowMs).toISOString().slice(0, 10);
  const ours = runs.filter((r) => r.event === 'workflow_dispatch' && r.actor === BOT && r.createdAt.slice(0, 10) === today).length;
  if (ours >= MAX_PER_DAY) return { ...row, action: 'capped', why: `still behind after ${ours} catch-up runs today: look at that workflow's latest run` };
  return { ...row, action: 'dispatch', why: have == null ? 'it holds no readable date' : `it holds ${have}, the data is at ${want}` };
}

export const describe = (r) => `${r.action.toUpperCase().padEnd(8)} ${r.name}: holds ${r.have ?? 'nothing readable'}, should hold ${r.want ?? 'unknown'} (${r.why})`;

const readJson = (p) => { try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return null; } };
async function screenDate() {
  for (const base of ['https://alpha.askakshay.com/data', 'https://raw.githubusercontent.com/caakshayk1-boop/trading-dashboard/main/docs']) {
    try {
      const r = await fetch(`${base}/screen.json`, { signal: AbortSignal.timeout(60_000) });
      if (r.ok) { const d = day((await r.json())?.price_date); if (d) return d; }
    } catch { /* try the next source */ }
  }
  return null;
}
function recentRuns(workflow) {
  const out = execFileSync('gh', ['api', `repos/${REPO}/actions/workflows/${workflow}/runs?per_page=30`, '--jq',
    '[.workflow_runs[] | {status, createdAt: .created_at, event, actor: .triggering_actor.login}]'], { encoding: 'utf8' });
  return JSON.parse(out);
}

async function main() {
  const dry = process.argv.includes('--dry-run');
  const files = {
    tripwire: readJson('apps/tripwire/ledger/ledger.json'),
    lockedfree: readJson('apps/lockedfree/ledger/ledger.json'),
    editions: readdirSync('apps/lockedfree/ledger/editions'),
  };
  const ctx = { screenDate: await screenDate(), nowMs: Date.now() };
  const rows = JOBS.map((job) => decide(job, files, ctx, recentRuns(job.workflow)));
  for (const r of rows) {
    console.log(describe(r));
    if (r.action === 'dispatch' && !dry) {
      execFileSync('gh', ['workflow', 'run', r.workflow, '--ref', 'main', '-R', REPO], { stdio: 'inherit' });
      console.log(`         started ${r.workflow}`);
    }
  }
  // A capped job is a real fault (it stays behind with its data present); fail so the run goes red and GitHub notifies the owner.
  if (rows.some((r) => r.action === 'capped')) process.exit(1);
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
