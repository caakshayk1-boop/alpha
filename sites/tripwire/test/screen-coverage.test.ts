import test from 'node:test';
import assert from 'node:assert/strict';
import { screenCoverage } from '../src/lib/screen-coverage.ts';
/* Tripwire consumes the family-shared counter in @askakshay/data; these cases pin the contract Tripwire's
   status page, rules and edition views rely on. The partition itself is golden-tested in packages/data. */
test('coverage does not treat an older, later, invalid, missing or stale-flagged row price date as current', () => {
  assert.deepEqual(screenCoverage({as_of:'2026-12-01',rows:[
    {last_date:'2026-12-01'},{last_date:'2026-11-30'},{last_date:'2026-12-02'},
    {last_date:'2026-02-30'},{last_date:null},{last_date:'2026-12-01',stale:true},
  ]}),{asOf:'2026-12-01',total:6,current:1,older:1,newer:1,undated:2,stale:1,behindDay:'2026-11-30'});
});
test('missing headers or empty files do not give a fake row count', () => {
  assert.equal(screenCoverage(null),null);
  assert.equal(screenCoverage({as_of:'2026-12-01',rows:[]}),null);
  assert.equal(screenCoverage({as_of:'2026-02-30',rows:[{last_date:'2026-12-01'}]}),null);
});
