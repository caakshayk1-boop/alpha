import {test} from 'node:test';
import assert from 'node:assert/strict';
import {quoteClock, selectQuotes} from '../src/nse-quotes.mjs';

const m = (day, hhmm) => Date.parse(day + 'T' + hhmm + ':00+05:30');
const quote = (sym, day, time, px = 102, prev = 100) => [sym, [px, prev, m(day, time) / 1000]];

test('previous session never enters current-session coverage even when the published snapshot is older', () => {
  const raw = Array.from({length:61}, (_,i) => quote('OLD' + i, '2026-12-02', '15:29'));
  raw.push(quote('TODAY', '2026-12-03', '09:58'), quote('FUTURE', '2026-12-03', '10:01'));
  const eligible = selectQuotes(raw, m('2026-12-03', '10:00'));
  assert.deepEqual([...eligible.keys()], ['TODAY']);
  assert.equal(eligible.get('TODAY').px, 102);
});
test('pre-open, holidays and weekends do not publish continuous marks', () => {
  for (const [day,time] of [['2026-12-03','09:14'], ['2026-12-25','10:00'], ['2026-12-05','10:00']]) {
    assert.equal(quoteClock(m(day,time)).phase, 'closed');
    assert.equal(selectQuotes([quote('A', day, '09:15')], m(day,time)).size, 0);
  }
  assert.equal(selectQuotes([quote('A','2026-12-03','09:14')], m('2026-12-03','09:15')).size, 0);
});
test('the opening and closing boundaries are explicit; auction is never continuous trading', () => {
  const day = '2026-12-07';
  for (const [time,phase] of [['09:15','continuous'], ['15:29','continuous'], ['15:30','auction'], ['15:44','auction'], ['15:45','closed']])
    assert.equal(quoteClock(m(day,time)).phase, phase);
  assert.equal(quoteClock(m('2026-12-04','15:30')).phase, 'closed');
  assert.equal(selectQuotes([quote('A',day,'15:29')], m(day,'15:45')).size, 0);
});
test('invalid prices are absent; a valid trade without a prior close does not invent a day change', () => {
  const day = '2026-12-03';
  const res = selectQuotes([quote('BAD',day,'09:22',0), quote('OK',day,'09:22',120,null)],m(day,'09:45'));
  assert.equal(res.has('BAD'),false);
  assert.deepEqual(res.get('OK'),{px:120, t:m(day,'09:22') / 1000, prev:null,pct:null});
});
