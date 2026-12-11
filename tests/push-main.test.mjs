// scripts/push-main.sh: a nightly job whose push loses the race to another job must still save its commit,
// even with other files left modified in its checkout (11 Dec 2026: the Tripwire ledger was lost that way).
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const script = new URL('../scripts/push-main.sh', import.meta.url).pathname;
const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' } });

function setup() {
  const root = mkdtempSync(join(tmpdir(), 'push-main-'));
  const bare = join(root, 'origin.git'), a = join(root, 'a'), b = join(root, 'b');
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', bare]);
  execFileSync('git', ['clone', '-q', bare, a]);
  writeFileSync(join(a, 'ledger.json'), '1\n'); writeFileSync(join(a, 'edition.json'), '1\n'); writeFileSync(join(a, 'scratch.txt'), '0\n');
  git(a, 'add', '.'); git(a, 'commit', '-qm', 'base'); git(a, 'push', '-q', 'origin', 'HEAD:main');
  execFileSync('git', ['clone', '-q', bare, b]);
  return { bare, a, b };
}

test('a job that lost the race rebases with its other files modified and pushes', () => {
  const { a, b } = setup();
  // Job B (the edition) pushes first.
  writeFileSync(join(b, 'edition.json'), '2\n'); git(b, 'commit', '-qam', 'edition'); git(b, 'push', '-q', 'origin', 'HEAD:main');
  // Job A (the ledger) commits its file but leaves another tracked file modified, as the ledger job does.
  writeFileSync(join(a, 'ledger.json'), '2\n'); git(a, 'add', 'ledger.json'); git(a, 'commit', '-qm', 'ledger');
  writeFileSync(join(a, 'scratch.txt'), 'left modified\n');
  // The old retry fails exactly as the 11 Dec run did.
  assert.notEqual(spawnSync('git', ['pull', '--rebase', 'origin', 'main'], { cwd: a }).status, 0);
  const r = spawnSync('bash', [script, 'main'], { cwd: a, encoding: 'utf8', env: { ...process.env, GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' } });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const log = git(a, 'log', '--format=%s', 'origin/main');
  assert.match(log, /^ledger\nedition\nbase/);
  assert.equal(readFileSync(join(a, 'scratch.txt'), 'utf8'), 'left modified\n');
});

test('a push with nothing in the way goes through first time', () => {
  const { a } = setup();
  writeFileSync(join(a, 'ledger.json'), '3\n'); git(a, 'commit', '-qam', 'ledger');
  const r = spawnSync('bash', [script, 'main'], { cwd: a, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.match(git(a, 'log', '-1', '--format=%s', 'origin/main'), /^ledger/);
});

test('a real conflict fails loudly and leaves no rebase in progress', () => {
  const { a, b } = setup();
  writeFileSync(join(b, 'ledger.json'), 'theirs\n'); git(b, 'commit', '-qam', 'theirs'); git(b, 'push', '-q', 'origin', 'HEAD:main');
  writeFileSync(join(a, 'ledger.json'), 'ours\n'); git(a, 'commit', '-qam', 'ours');
  const r = spawnSync('bash', [script, 'main'], { cwd: a, encoding: 'utf8' });
  assert.notEqual(r.status, 0);
  assert.match(r.stdout, /rebase onto main failed/);
  assert.equal(spawnSync('git', ['rev-parse', '--verify', '-q', 'REBASE_HEAD'], { cwd: a }).status === 0, false);
});
