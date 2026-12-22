import {test} from 'node:test';
import assert from 'node:assert/strict';
import {quoteClock, quoteChannel, selectQuotes, siteQuotes, glowPrice, clearPriceGlow, PRICE_PULSE_MS, EQUITY_REFRESH_MS, PAPER_QUOTE_REFRESH_MS} from '../src/nse-quotes.mjs';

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

test('Rulebook splits a large list into small upstream requests without changing Tripwire batching', async () => {
  const previous = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async url => {
    const args = new URL(url, 'https://test.invalid');
    const symbols = args.searchParams.get('s').split(',');
    calls.push([args.pathname, symbols]);
    return {ok: true, json: async () => ({ quotes: Object.fromEntries(symbols.map(s => [s, {px:102, prev:100, t:123, pt:124}])) })};
  };
  try {
    const symbols = Array.from({length:23}, (_,i) => 'SYM' + i);
    const result = await siteQuotes('rulebook', [...symbols, symbols[0], 'bad symbol']);
    assert.deepEqual(calls.map(([p, batch]) => [p,batch.length]), [['/api/quotes',8], ['/api/quotes',8], ['/api/quotes',7]]);
    assert.deepEqual(result.map(([s]) => s), [...symbols].sort());
    assert.deepEqual(result[0][1], [102,100,124]);
    calls.length = 0;
    assert.equal((await siteQuotes('tripwire', symbols)).length, 23);
    assert.deepEqual(calls.map(([p, batch]) => [p,batch.length]), [['/api/intraday',23]]);
  } finally {
    globalThis.fetch = previous;
  }
});

test('visible equity and paper books poll more often, but flash only real comparable changes', () => {
  const saved = globalThis.window;
  let timer = null, reduced = false;
  globalThis.window = {
    matchMedia: () => ({matches: reduced}),
    setTimeout: (fn,ms) => { timer = {fn,ms}; return 1; },
    clearTimeout: () => { timer = null; }
  };
  try {
    const el = {dataset: {}, classList:new Set(), get offsetWidth() { throw Error('quote pulse forced a layout read'); }};
    assert.equal(EQUITY_REFRESH_MS,12_000);
    assert.equal(PAPER_QUOTE_REFRESH_MS,12_000);
    glowPrice(el,null,10);
    glowPrice(el,10,10);
    assert.equal(el.dataset.dir,undefined);
    glowPrice(el,10,11);
    assert.equal(el.dataset.dir,'up');
    assert.ok(el.classList.has('glow'));
    assert.equal(timer.ms,PRICE_PULSE_MS);
    assert.equal(timer.ms,1040);
    const pulse = timer;
    glowPrice(el,11,12);
    assert.equal(timer,pulse,'a second gain must not restart the pulse');
    glowPrice(el,12,10);
    assert.equal(el.dataset.dir,'down','use the latest tick direction within the same pulse');
    assert.equal(timer,pulse);
    glowPrice(el,10,10);
    assert.equal(timer,pulse,'an unchanged tick must not schedule a pulse or snap off the last real move');
    timer.fn();
    assert.equal(el.dataset.dir,undefined);
    glowPrice(el,11,10);
    assert.equal(el.dataset.dir,'down');
    const cancelled = timer;
    glowPrice(el,10,null);
    assert.equal(el.dataset.dir,undefined,'withdraw the stale or missing mark and its active tint');
    glowPrice(el,10,12);
    cancelled.fn();
    assert.equal(el.dataset.dir,'up','an old cleanup cannot clear a newer pulse');
    reduced = true;
    glowPrice(el,12,11);
    assert.equal(el.dataset.dir,undefined);
    assert.equal(timer,null);
    clearPriceGlow(el);
  } finally {
    if (saved === undefined) delete globalThis.window;
    else globalThis.window=saved;
  }
});

test('paper-only close preview accepts recent last trades, never a midday or old-session quote', () => {
  const day = '2026-12-02';
  const raw = [quote('A',day,'15:29',120), quote('A',day,'15:25',111),
    quote('MID',day,'13:55'), quote('OLD','2026-12-01','15:29'), quote('LATE',day,'15:31')];
  const eligible = selectQuotes(raw,m(day,'16:42'),{closePreview:true});
  assert.deepEqual([...eligible.keys()], ['A']);
  assert.equal(eligible.get('A').px, 120, 'out-of-order batch cannot move the mark backwards');
  assert.equal(selectQuotes(raw,m(day,'16:42')).size,0);
  assert.equal(selectQuotes(raw,m('2026-12-03','09:05'),{closePreview:true}).get('A').px,120);
  assert.equal(selectQuotes(raw,m('2026-12-03','09:35'),{closePreview:true}).size,0);
});

test('live channel survives partial and failed batches, rejects backward prints, expires and rolls over', async () => {
  const before = { now:Date.now, window:globalThis.window, document:globalThis.document };
  const day = '2026-12-03', next = '2026-12-04';
  const start = m(day,'10:05');
  let now = start, timer, state, requests = 0;
  const captures = [
    [quote('TCS', day, '10:04', 105), quote('INFY', day, '10:01', 211)],
    [quote('TCS', day, '10:03', 101)], // missing second half and a stale cached first half
    [],                                // both shard helpers return null
    new Error('poll failed'),
    [quote('TCS', day, '10:04', 999), quote('INFY', day, '10:06', 214)], // conflicting repeat, real newer print
    [quote('TCS', day, '15:29', 108)],
    [quote('TCS', day, '15:29', 108), quote('INFY', next, '09:15', 220)],
  ];
  const marks = () => [...state.quotes].map(([sym,q])=>[sym,q.px,q.t]);
  Date.now = () => now;
  globalThis.window = {setInterval(fn, ms) { assert.equal(ms,3000); timer=fn;return 1; }, clearInterval() {}};
  const doc = globalThis.document = {visibilityState:'visible',addEventListener() {},removeEventListener() {}};
  let stop;
  try {
    stop = quoteChannel(async () => {
      const answer=captures[requests++];
      if (answer instanceof Error) throw answer;
      assert.ok(answer, 'unexpected extra poll');
      return answer;
    }, EQUITY_REFRESH_MS)(s => { state=s; });
    await new Promise(setImmediate);
    const initial=marks();
    assert.deepEqual(initial.map(x=>x[0]),['TCS','INFY']);
    const to=async(t)=>{now=t;await timer();};
    for (const elapsed of [30_000,60_000,90_000]) {
      await to(start+elapsed);
      assert.deepEqual(marks(),initial,'partial, empty and failed polls keep validated independent prints');
      assert.equal(state.fresh,true);
    }
    await to(start+120_000);
    assert.deepEqual(marks().map(x=>x.slice(0,2)),[['TCS',105],['INFY',214]]);
    assert.equal(state.at,m(day,'10:06')/1000);
    doc.visibilityState='hidden';
    await to(m(day,'10:34')+1);
    assert.deepEqual(marks().map(x=>x[0]),['INFY']);
    await to(m(day,'10:36')+1);
    assert.equal(state.quotes.size,0);
    assert.equal(state.fresh,false);
    assert.equal(state.at,null);
    assert.equal(requests,5,'expiry did not trigger any poll in a hidden tab');
    doc.visibilityState='visible';
    await to(m(day,'15:29'));
    assert.deepEqual(marks().map(x=>x[0]),['TCS']);
    await to(m(day,'15:30'));
    assert.equal(state.phase,'closed');
    assert.equal(state.quotes.size,0,'normal mode must never paint after-hours context');
    assert.equal(requests,6);
    await to(m(next,'09:16'));
    assert.equal(state.markSession,next);
    assert.deepEqual(marks().map(x=>x[0]),['INFY'],'no same-symbol trade can carry across the session');
    assert.equal(requests,7);
  } finally {
    stop?.();
    Date.now=before.now;
    for (const key of ['window','document']) if (before[key]===undefined) delete globalThis[key]; else globalThis[key]=before[key];
  }
});

test('foreground polling, recovery and manual checks respect visibility, deduplicate and report true trade times', async t => {
  const saved = {window: globalThis.window, document: globalThis.document, now: Date.now};
  const start = m('2026-12-22','10:00');
  let clock = start, timer, calls = 0, state, resolve;
  Date.now = () => clock;
  const win = globalThis.window = Object.assign(new EventTarget(), {setInterval(fn){ timer = fn; },clearInterval(){}});
  const doc = globalThis.document = Object.assign(new EventTarget(), {visibilityState:'visible'});
  t.after(() => { Date.now = saved.now; globalThis.window = saved.window; globalThis.document = saved.document; });
  const stop = quoteChannel(() => { calls++; return new Promise(done => { resolve = done; }); }, EQUITY_REFRESH_MS)(s => { state = s; });
  const flush = () => new Promise(setImmediate);
  resolve([['TCS',[135,130,start/1000]]]); await flush();
  clock += 9000; await timer(); assert.equal(calls, 1);
  clock += 3000; const request = timer();
  win.dispatchEvent(new Event('focus')); await timer();
  assert.equal(calls, 2);
  resolve([]); await request;
  assert.equal(state.checkedAt, clock);
  assert.equal(state.received, 0);
  assert.equal(state.at, start/1000);
  assert.equal(state.quotes.get('TCS').px,135);
  doc.visibilityState='hidden';clock+=3000; win.dispatchEvent(new Event('online')); await timer();
  assert.equal(calls, 2);
  doc.visibilityState='visible';doc.dispatchEvent(new Event('visibilitychange'));
  assert.equal(calls, 3);
  resolve([['TCS',[136,130,clock/1000]]]); await flush();
  assert.equal(state.quotes.get('TCS').px,136);
  assert.equal(state.received, 1);
  clock+=2500;win.dispatchEvent(new Event('online'));assert.equal(calls,4);
  resolve([]);await flush();
  win.dispatchEvent(new Event('askakshay:refresh-prices'));assert.equal(calls,5);
  stop();resolve([['TCS',[200,130,clock/1000]]]);await flush();
  assert.equal(state.quotes.get('TCS').px,136);
  clock+=3000;win.dispatchEvent(new Event('pageshow'));assert.equal(calls,5);
});
