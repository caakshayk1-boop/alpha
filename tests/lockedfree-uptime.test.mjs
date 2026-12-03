import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

// Exercise the deployed shell blocks, not a rewrite of their validation logic. Stub only curl and the current date.
const workflow = readFileSync(new URL('../.github/workflows/lockedfree_uptime.yml', import.meta.url), 'utf8');
function step(name) {
  const block = workflow.split('      - name: ' + name + '\n')[1]?.split('\n      - name: ')[0];
  assert.ok(block);
  const script = block.split('        run: |\n')[1];
  assert.ok(script);
  return script.replace(/^ {10}/gm, '');
}
const freshness = step('Verify public paper ledger freshness');
const gate = step('Verify the signed-out Members gate');
const fixtures = String.raw`
curl() {
  [[ " $* " == *" --max-time 20 "* ]] || return 91
  local last
  for last do :; done
  case "$last" in
    https://lockedfree.askakshay.com/data/freshness.json)
      if [[ $CURL_FAIL == yes ]]; then return 22; fi
      printf '%s' "$PUBLIC_JSON";;
    https://lockedfree.askakshay.com/terminal/)
      [[ " $* " == *" -o /dev/null "* ]] || return 92
      [[ " $* " != *" -L "* && " $* " != *" -f "* && " $* " != *" -fsS "* ]] || return 93
      if [[ $CURL_FAIL == yes ]]; then return 28; fi
      printf '%s' "$GATE_STATUS";;
    *) return 99;;
  esac
}
date() {
  if [[ $* == '-u +%F' ]]; then printf '%s\n' "$TODAY"; else command date "$@"; fi
}
`;
const payload = (asOf, schema = 'rulebook-freshness/1') => ({
  schema, files: [{ id: 'feed', asOf: '2026-12-08' }, { id: 'ledger', asOf }, { id: 'screens', asOf: '2026-11-27' }],
});
const invoke = (script, json, env = {}) => spawnSync('bash',['-e','-c',fixtures + '\n' + script],{
  encoding:'utf8', env: { ...process.env, PUBLIC_JSON: typeof json === 'string' ? json : JSON.stringify(json),
    TODAY:'2026-12-08', GATE_STATUS:'403', CURL_FAIL:'no', ...env },
});
const output = (r) => (r.stdout || '') + (r.stderr || '');

test('uses the paper-ledger mark, not the website feed or weekly date', () => {
  const r = invoke(freshness, payload('2026-12-07'));
  assert.equal(r.status, 0, output(r));
  assert.match(output(r), /Paper ledger mark 2026-12-07 .* 1 calendar days old/);
});

test('keeps four UTC calendar days, but five days or future data fails', () => {
  const boundary = invoke(freshness, payload('2026-12-04'));
  assert.equal(boundary.status, 0, output(boundary));
  for (const d of ['2026-12-03','2026-12-09']) {
    const r = invoke(freshness, payload(d));
    assert.equal(r.status, 1);
    assert.match(output(r), /future or more than four calendar days/);
  }
});

test('fresh feed metadata never substitutes for absent, duplicate or invalid ledger data', () => {
  const invalid = [
    { schema:'rulebook-freshness/1', files:[{id:'feed',asOf:'2026-12-08'}] },
    { schema:'rulebook-freshness/1', files:[{id:'ledger',asOf:'2026-12-08'},{id:'ledger',asOf:'2026-12-08'}] },
    payload(null), payload('8 Dec 2026'), payload('2026-11-31'), payload('2026-12-08','unknown/1'),
    '{"schema":', '<html>access denied</html>',
  ];
  for (const x of invalid) {
    const r = invoke(freshness, x);
    assert.equal(r.status, 1, output(r));
    assert.match(output(r), /could not be verified|not a valid calendar day/);
  }
  const failed = invoke(freshness, payload('2026-12-08'), {CURL_FAIL:'yes'});
  assert.equal(failed.status, 1);
  assert.match(output(failed), /freshness endpoint is unavailable/);
});

test('member denial is checked independently: 403 passes, 200 or 302 fails, timeout is distinct', () => {
  const denied = invoke(gate, {});
  assert.equal(denied.status, 0, output(denied));
  assert.match(output(denied), /expected HTTP 403/);
  for (const GATE_STATUS of ['200','302','500']) {
    const r = invoke(gate, {}, {GATE_STATUS});
    assert.equal(r.status, 1, output(r));
    assert.match(output(r), new RegExp('got ' + GATE_STATUS));
  }
  const failed = invoke(gate, {}, {CURL_FAIL:'yes'});
  assert.equal(failed.status, 1);
  assert.match(output(failed), /gate could not be reached/);
});

test('daily monitor keeps cadence and lets both probes report failures independently', () => {
  assert.match(workflow, /cron: '\*\/30 \* \* \* \*'/);
  assert.equal((workflow.match(/if: \$\{\{ !cancelled\(\) \}\}/g) || []).length, 2);
  assert.doesNotMatch(freshness, /terminal\//);
  assert.doesNotMatch(gate, /freshness\.json/);
});
