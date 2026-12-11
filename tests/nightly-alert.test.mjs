// scripts/nightly-alert.mjs: the first failed nightly run on main opens an issue, the next success closes it, and nothing else alerts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decide, title, body } from '../scripts/nightly-alert.mjs';

const run = (o) => ({ conclusion: 'failure', event: 'schedule', branch: 'main', ...o });

test('a failed, timed-out or unstartable scheduled run on main opens (or comments on) the issue', () => {
  for (const c of ['failure', 'timed_out', 'startup_failure']) assert.equal(decide(run({ conclusion: c }), null), 'open', c);
  for (const ev of ['workflow_dispatch', 'repository_dispatch', 'workflow_run', 'push']) assert.equal(decide(run({ event: ev }), 7), 'open', ev);
});
test('the next success closes an open issue, and a success with none open does nothing', () => {
  assert.equal(decide(run({ conclusion: 'success' }), 12), 'close');
  assert.equal(decide(run({ conclusion: 'success' }), null), 'skip');
});
test('pull requests, other branches, cancelled and skipped runs never alert', () => {
  assert.equal(decide(run({ event: 'pull_request' }), null), 'skip');
  assert.equal(decide(run({ branch: 'feat/x' }), null), 'skip');
  for (const c of ['cancelled', 'skipped', 'neutral', 'action_required']) assert.equal(decide(run({ conclusion: c }), 3), 'skip', c);
});
test('one title per job, and the body links the run', () => {
  assert.equal(title('tripwire-ledger'), 'Nightly job failed: tripwire-ledger');
  const b = body({ name: 'engines', conclusion: 'failure', event: 'schedule', url: 'https://github.com/o/r/actions/runs/1', sha: 'abcdef1234' });
  assert.ok(b.includes('https://github.com/o/r/actions/runs/1') && b.includes('abcdef1') && b.includes('closes itself'));
});
test('the workflow watches every nightly job by its exact name', () => {
  const wf = readFileSync(new URL('../.github/workflows/nightly-alert.yml', import.meta.url), 'utf8');
  const listed = wf.match(/workflows: \[([^\]]+)\]/)[1].split(',').map((s) => s.trim());
  const dir = new URL('../.github/workflows/', import.meta.url);
  const names = new Set(['tripwire_ledger', 'tripwire_news', 'tripwire', 'lockedfree_edition', 'lockedfree', 'deploy', 'engines', 'engines_v3', 'brief', 'backup', 'ledger-catchup', 'smoke']
    .map((f) => readFileSync(new URL(`${f}.yml`, dir), 'utf8').match(/^name: (.+)$/m)[1].trim()));
  assert.deepEqual(new Set(listed), names);
  assert.ok(!listed.includes('nightly-alert'), 'never watches itself');
});
