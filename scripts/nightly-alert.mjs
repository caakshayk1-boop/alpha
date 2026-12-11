// Alert on the first failed nightly job (11 Dec 2026). The Swing engines failed silently on 10 Dec and the Tripwire ledger push was
// lost on 11 Dec; nobody heard until the sites were checked by hand. .github/workflows/nightly-alert.yml runs this after each listed
// job finishes on main. A failure opens one issue per job ("Nightly job failed: <name>"), and GitHub emails the repository owner about
// new issues and comments. A later failure comments on the same issue, and the next success closes it, so an open issue always means
// the job is broken right now. Needs only the run's own GITHUB_TOKEN with issues: write; no extra secret.
import { execFileSync } from 'node:child_process';

export const PREFIX = 'Nightly job failed: ';
const ALERT_EVENTS = new Set(['schedule', 'workflow_dispatch', 'repository_dispatch', 'workflow_run', 'push']);
const BROKEN = new Set(['failure', 'timed_out', 'startup_failure']);

/** What to do for one finished run: 'open' (or comment), 'close', or 'skip'. Pull-request runs and cancelled or skipped runs never alert. */
export function decide({ conclusion, event, branch }, openIssue) {
  if (!ALERT_EVENTS.has(event) || branch !== 'main') return 'skip';
  if (BROKEN.has(conclusion)) return 'open';
  if (conclusion === 'success' && openIssue) return 'close';
  return 'skip';
}

export const title = (name) => PREFIX + name;

export function body(run) {
  return [`**${run.name}** ended \`${run.conclusion}\` on main.`, '',
    `- Run: ${run.url}`, `- Started by: ${run.event}`, `- Commit: ${run.sha.slice(0, 7)}`, '',
    'The sites keep serving their last good build. This issue closes itself when the next run of this job succeeds.'].join('\n');
}

function gh(...a) { return execFileSync('gh', a, { encoding: 'utf8' }).trim(); }

function main() {
  const e = process.env, repo = e.GITHUB_REPOSITORY;
  const run = { name: e.RUN_NAME, conclusion: e.RUN_CONCLUSION, event: e.RUN_EVENT, branch: e.RUN_BRANCH, url: e.RUN_URL, sha: e.RUN_SHA ?? '' };
  const t = title(run.name);
  const found = JSON.parse(gh('issue', 'list', '-R', repo, '--state', 'open', '--search', `"${t}" in:title`, '--json', 'number,title'));
  const issue = found.find((i) => i.title === t)?.number ?? null;
  const act = decide(run, issue);
  console.log(`${run.name}: ${run.conclusion} (${run.event} on ${run.branch}) -> ${act}${issue ? ` #${issue}` : ''}`);
  if (act === 'open') {
    if (issue) gh('issue', 'comment', String(issue), '-R', repo, '--body', body(run));
    else gh('issue', 'create', '-R', repo, '--title', t, '--body', body(run));
  } else if (act === 'close') {
    gh('issue', 'close', String(issue), '-R', repo, '--comment', `Fixed: the next run succeeded. ${run.url}`);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) main();
