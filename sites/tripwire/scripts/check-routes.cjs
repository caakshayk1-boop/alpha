// The new Tripwire's browser checks (2 Dec 2026), replacing the old single-page app's suites: every page at 320, 390, 768 and 1280 px loads
// with no page error, one h1 and no sideways scroll; old hash links (#/signals, #/c/TCS, …) land on the right page; the Desk reads saved
// state, checks watch rules, downloads a backup and restores it, keeping the previous copy. Serves sites/tripwire/dist offline.
const { chromium } = require('playwright'); const assert = require('node:assert/strict'); const fs = require('node:fs'); const path = require('node:path');
const DIST = path.join(__dirname, '..', 'dist'); const base = 'https://tripwire.test';
(async () => {
  const b = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  try {
    const c = await b.newContext({ reducedMotion: 'reduce', serviceWorkers: 'block', acceptDownloads: true });
    let benchmarkFixture = null, quoteFixture = null;
    await c.route(`${base}/**`, (r) => { const url = new URL(r.request().url()); if (url.pathname === '/api/chart' && url.searchParams.get('s') === 'NIFTY50' && benchmarkFixture) return r.fulfill({ json: benchmarkFixture }); const p = decodeURIComponent(url.pathname); if (p === '/api/intraday' && quoteFixture) return r.fulfill({ json: { quotes: quoteFixture } }); if (p.startsWith('/api/')) return r.fulfill({ status: 503, body: '{}' });
      if (p === '/data/screen.json' && !fs.existsSync(path.join(DIST, p))) return r.fulfill({ json: { rows: [{ sym: 'TCS', last_date: '2026-11-30', price: 3200, rsi: 55 }] } });
      const f = path.join(DIST, p, p.endsWith('/') ? 'index.html' : ''); return fs.existsSync(f) ? r.fulfill({ path: f }) : r.fulfill({ status: 404, path: path.join(DIST, '404.html') }); });
    const pg = await c.newPage(); pg.setDefaultTimeout(8000); const errors = []; pg.on('pageerror', (e) => errors.push(e.message));
    // Prime native-picker interception before the keyboard gesture; first-use subscription races the dialog in headless Chromium.
    pg.on('filechooser', () => {});
    const pages = ['/', '/rules/', '/book/', '/record/', '/edition/', '/terminal/', '/desk/', '/method/', '/status/', '/privacy/', '/terms/'];
    const wide = [];
    for (const w of [320, 390, 768, 1280]) { await pg.setViewportSize({ width: w, height: 800 }); for (const p of pages) { await pg.goto(base + p); assert.equal(await pg.locator('main h1').count(), 1, p); const sw = await pg.evaluate(() => document.documentElement.scrollWidth); if (sw > w + 1) wide.push([w, p, sw]); } }
    // Today leads with the dated work queue, not the old "fired" cover. Keep the four
    // ledger groups independently checked so a quiet group cannot look like missing data.
    await pg.goto(base + '/');
    const cover = pg.locator('.tw-cover');
    const noEdition = await cover.getByText('No published night available', { exact: true }).count();
    if (noEdition) {
      assert.equal(await cover.locator('h1').innerText(), 'Nightly rules lab');
      assert.match(await cover.innerText(), /No edition is available yet[\s\S]*No night recorded yet/);
      assert.equal(await pg.locator('section[aria-labelledby="q-h"]').count(), 0);
    } else {
      const queue = pg.locator('section[aria-labelledby="q-h"]');
      assert.match(await cover.locator('.t-label').innerText(), /^Today · the queue for the close of /);
      assert.match(await cover.locator('.t-standfirst').innerText(), /Paper only\./);
      const groups = [
        ['Closed at this close', /Nothing closed at this close/],
        ['Taken tonight', /No observation was taken tonight/],
        ['Passed over, with reasons', /Nothing was passed over tonight/],
        ['Due at the next session', /Nothing is due at the next session/],
      ];
      assert.equal(await queue.locator('.q-group').count(), groups.length);
      for (const [name, empty] of groups) {
        const group = queue.getByRole('region', { name, exact: true });
        assert.equal(await group.count(), 1, name);
        const items = await group.locator('.q-item').count();
        assert.equal(await group.locator('.q-count').getAttribute('aria-label'), `${items} items`, name);
        assert.match(await group.locator('footer').innerText(), /Source: the nightly ledger[\s\S]*Close of /, name);
        if (items) assert.equal(await group.locator('.q-empty').count(), 0, name);
        else assert.match(await group.locator('.q-empty').innerText(), empty, name);
      }
      const due = await queue.getByRole('region', { name: 'Due at the next session', exact: true }).locator('.q-item').count();
      assert.equal(await cover.locator('h1').innerText(), due ? 'The night’s queue' : 'The night’s queue, settled');
    }
    assert.equal(await pg.locator('a[href*="alpha.askakshay"], a[href*="lockedfree.askakshay"]').count(), 0, 'Tripwire links to no other askakshay site');
    assert.equal(await pg.locator('#evidence-home').innerText(), 'What the evidence says');
    assert.equal(await pg.locator('a[href="/method/#evidence"]').count(), 1);
    const observations = pg.locator('section[aria-labelledby="en-h"]');
    assert.match(await observations.innerText(), /An observation is not an entry/);
    assert.match(await observations.innerText(), /It does not create a paper position or an alert/);
    if (noEdition) assert.equal(await observations.getByText('No edition is available yet.', { exact: true }).count(), 1);
    else if (!(await observations.locator('.picks li').count())) {
      assert.match(await observations.innerText(), /No rule observations at this recorded close[\s\S]*A recorded zero is not a missing edition/);
    }
    assert.match(await pg.locator('main').innerText(), /Closed book · historical net/);
    assert.equal(await pg.locator('#board details').getAttribute('open'), null);
    await pg.locator('#board summary').click();
    assert.notEqual(await pg.locator('#board details').getAttribute('open'), null);
    assert.equal(await pg.locator('#board th', { hasText: 'Observed' }).count(), 1);
    // Guard the reported overlap at medium desktop and narrow touch layouts,
    // including a representative long delayed timestamp even when the feed is offline.
    for (const w of [320, 390, 1024, 1280, 1440]) {
      await pg.setViewportSize({ width: w, height: 800 });
      const bounds = await pg.locator('.picks li').evaluateAll((nodes) => nodes.map((row) => {
        const quote = row.querySelector('[data-delayed-price]');
        quote.hidden = false;
        quote.querySelector('[data-quote-figure]').textContent = '₹1,25,987.55';
        quote.querySelector('[data-quote-at]').textContent = 'Delayed · 3 December 2026, 15:27 IST';
        const whole = row.getBoundingClientRect();
        const parts = ['.candidate-head','.candidate-rules','.candidate-prices','.candidate-quote','.candidate-actions']
          .map(s => row.querySelector(s).getBoundingClientRect());
        return parts.every((r,i) => r.width > 0 && r.left >= whole.left && r.right <= whole.right + 1
          && (!i || r.top >= parts[i-1].bottom - 1)) && row.scrollWidth <= row.clientWidth + 1;
      }));
      if (bounds.length) assert.ok(bounds.every(Boolean), 'candidate overlap at ' + w);
    }
    await pg.goto(base + '/edition/');
    assert.match(await pg.locator('main').innerText(), /rule observations written[\s\S]*accepted by the paper book/);
    assert.equal(await pg.locator('footer a[href="/data"], footer a[href="/data/"]').count(), 0);
    await pg.goto(base + '/book/');
    const peer = pg.locator('[data-book-quote][data-book-mark]:not([data-book-mark=""])').first();
    if (await peer.count()) {
      const { bookMark, bookQuote } = await peer.evaluate((e) => ({ ...e.dataset }));
      // An ordinary session strictly after this mark in the fixture calendar.
      const closedAt = new Date(bookMark + 'T11:00:00Z');
      const holidays = new Set(['2026-12-25','2026-11-24','2026-11-10','2026-10-20','2026-10-02']);
      do { closedAt.setUTCDate(closedAt.getUTCDate() + 1); }
      while ([0,6].includes(closedAt.getUTCDay()) || holidays.has(closedAt.toISOString().slice(0, 10)));
      const mark = await peer.locator('.book-ledger-mark').innerText();
      const sort = await peer.getAttribute('data-pos-sort');
      const row = peer.locator('..');
      const net = await row.locator('[data-tw-net]').innerText();
      const total = await pg.locator('[data-paper-pnl-value]').innerText();
      await pg.clock.setFixedTime(closedAt);
      quoteFixture = { [bookQuote]: { px: 9999, prev: 9000, pt: Math.floor(closedAt.getTime() / 1000) - 70 * 60 } };
      await pg.reload();
      await peer.locator('[data-quote-at]', { hasText: 'Last trade, unofficial' }).waitFor();
      assert.equal(await peer.locator('[data-quote-figure]').getAttribute('data-pos-last-move'), 'up');
      assert.equal(await peer.locator('.book-ledger-mark').innerText(), mark);
      assert.equal(await peer.getAttribute('data-pos-sort'), sort);
      assert.equal(await row.locator('[data-tw-net]').innerText(), net);
      assert.equal(await pg.locator('[data-paper-pnl-value]').innerText(), total);
      assert.equal(await pg.locator('[data-paper-estimate-value]').count(), 0);
      quoteFixture = null;
      await pg.reload();
      assert.equal(await peer.locator('[data-delayed-price]').isVisible(), false);
      assert.equal(await pg.locator('[data-paper-pnl-value]').innerText(), total);
      await pg.clock.setFixedTime(new Date());
    }
    // the Record: same-page navigation, four selected-book scorecards and distinct historical/live figures
    for (const width of [390, 1280]) {
      await pg.setViewportSize({ width, height: 800 });
      await pg.goto(base + '/record/');
      for (const anchor of ['#lines', '#closed']) {
        await pg.locator(`.toc a[href="${anchor}"]`).click();
        await pg.waitForURL((u) => u.hash === anchor);
        await pg.waitForFunction((id) => document.querySelector(id).getBoundingClientRect().top
          >= document.querySelector('.hdr').getBoundingClientRect().bottom + 8, anchor);
      }
    }
    assert.deepEqual(await pg.locator('[data-engine-card]').evaluateAll((els) => els.map((el) => el.dataset.engineCard).sort()), ['ALL', 'MOM', 'QLT', 'ST']);
    assert.equal(await pg.locator('.paper-pnl').count(), 1);
    assert.match(await pg.locator('[data-engine-card="ALL"]').innerText(), /Closed · net[\s\S]+qualifying closes/);
    const historicalRate = pg.getByRole('listitem').filter({ hasText: 'Win rate · current rules' });
    const count = (await historicalRate.locator('small').innerText()).match(/(\d+) qualifying closes · minimum (\d+)/);
    assert.ok(count);
    if (Number(count[1]) < Number(count[2])) assert.equal(await historicalRate.locator('b').innerText(), 'Withheld');
    assert.match(await pg.locator('section[aria-labelledby="closed"]').innerText(), /archived swing gate/);
    // Record benchmark: a failed index request remains explicitly unavailable, then the exact
    // actual entry and exit dates from a closed row must resolve on a phone without widening the page.
    await pg.setViewportSize({ width: 390, height: 800 });
    const benchCells = pg.locator('[data-record-benchmark]');
    if (await benchCells.count()) {
      await pg.locator('[data-record-benchmark-status]', { hasText: 'matching index sessions are unavailable' }).waitFor();
      assert.equal(await benchCells.first().textContent(), 'Unavailable');
      const { entryDay, exitDay } = await benchCells.first().evaluate((cell) => ({ ...cell.dataset }));
      const days = [...new Set([entryDay, exitDay])].sort();
      await pg.clock.setFixedTime(new Date(exitDay + 'T12:00:00Z'));
      benchmarkFixture = {
        ok: true, sym: 'NIFTY50', source: 'Yahoo Finance (^NSEI)', interval: '1d',
        t: days.map((d) => Date.parse(d + 'T09:15:00+05:30') / 1000),
        o: days.map(() => 10000), c: days.map(() => 10500),
      };
      await pg.reload();
      await pg.locator('[data-record-benchmark-status]', { hasText: 'Available for' }).waitFor();
      assert.equal(await benchCells.first().textContent(), '+5.00%');
      assert.equal(await pg.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
      assert.ok(await pg.locator('section[aria-labelledby="closed"] .table-box').evaluate((e) => e.scrollWidth > e.clientWidth));
      benchmarkFixture = null;
      await pg.clock.setFixedTime(new Date());
    }
    // old hash links
    for (const [h, to] of [['#/signals', '/book/'], ['#/glass', '/record/'], ['#/edition', '/edition/'], ['#/desk', '/desk/'], ['#/methodology', '/method/'], ['#/c/TCS', '/'], ['#/discover', '/']]) { await pg.goto('about:blank'); await pg.goto(`${base}/${h}`); await pg.waitForURL((u) => u.pathname === to && !u.hash.startsWith('#/')); }
    // First-use path: follow a real observation at phone width, persist, export, remove, and restore.
    await pg.setViewportSize({ width: 390, height: 800 });
    await pg.goto(base + '/');
    const first = pg.locator('.picks [data-desk-follow]').first();
    if (await first.count()) {
      const sym = await first.getAttribute('data-desk-follow');
      await first.focus(); await pg.keyboard.press('Enter');
      await pg.locator('[data-follow-message]', { hasText: 'followed on this device' }).waitFor();
      assert.equal(await first.getAttribute('aria-pressed'), 'true');
      await pg.reload();
      await pg.waitForFunction((symbol) => [...document.querySelectorAll('[data-desk-follow]')]
        .filter(b => b.dataset.deskFollow === symbol).every(b => b.getAttribute('aria-pressed') === 'true'), sym);
      await pg.goto(base + '/desk/');
      const btn = pg.locator('#desk-follow button').first();
      await btn.waitFor();
      assert.equal(await btn.getAttribute('data-desk-follow'), sym);
      assert.equal(await pg.locator('#desk-first-backup').isVisible(), true);
      const gotBackup = pg.waitForEvent('download');
      await pg.locator('#desk-backup').click();
      const downloaded = await (await gotBackup).path();
      assert.deepEqual(JSON.parse(fs.readFileSync(downloaded, 'utf8')).follows, [sym]);
      await btn.click();
      await pg.locator('[data-follow-message]', { hasText: 'removed' }).waitFor();
      assert.equal(await pg.evaluate(() => document.activeElement.id), 'f-h');
      await pg.locator('#desk-restore').setInputFiles(downloaded);
      await pg.locator('#desk-msg', { hasText: 'Restored' }).waitFor();
      await btn.waitFor();
      assert.equal(await btn.getAttribute('aria-pressed'), 'true');
      assert.equal(await pg.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
      await pg.evaluate(() => { localStorage.removeItem('tripwire:v1'); localStorage.removeItem('tripwire:v1:earlier'); });
    }
    // the Desk: reads saved state, checks a watch rule against the published screen, backs up and restores
    await pg.goto(base + '/desk/');
    await pg.locator('#desk-sum', { hasText: 'Nothing is saved on this device yet' }).waitFor();
    assert.match(await pg.locator('.desk-trust').innerText(), /No account and no sync/);
    assert.equal(await pg.locator('.desk-actions button').count(), 2);
    await pg.locator('.desk-welcome').waitFor({state:'visible'});
    assert.equal(await pg.locator('.desk-workspace').isVisible(), false);
    await pg.evaluate(() => localStorage.setItem('tripwire:v1', JSON.stringify({ v: 1, follows: ['TCS', 'INFY'], watchRules: [{ id: 'w1', sym: 'TCS', kind: 'price-above', level: 1, created: '2026-11-01' }], entries: [], plans: [], paper: [] })));
    await pg.reload(); await pg.locator('#desk-follow b', { hasText: 'INFY' }).waitFor(); await pg.locator('#desk-watch small').first().waitFor();
    assert.match(await pg.locator('#desk-sum').innerText(), /2 followed, 1 watch rule/);
    const dl = pg.waitForEvent('download'); await pg.locator('#desk-backup').click(); const file = await (await dl).path(); const saved = JSON.parse(fs.readFileSync(file, 'utf8')); assert.equal(saved.app, 'tripwire'); assert.deepEqual(saved.follows, ['TCS', 'INFY']);
    await pg.evaluate(() => localStorage.setItem('tripwire:v1', JSON.stringify({ v: 1, follows: ['WIPRO'], entries: [], plans: [] })));
    await pg.locator('#desk-backup').focus(); await pg.keyboard.press('Shift+Tab');
    assert.equal(await pg.evaluate(() => document.activeElement.id), 'desk-open-restore');
    assert.equal(await pg.locator('#desk-open-restore').evaluate((el) => getComputedStyle(el).outlineStyle), 'solid');
    const choose = pg.waitForEvent('filechooser'); await pg.keyboard.press('Enter'); await (await choose).setFiles(file);
    await pg.locator('#desk-msg', { hasText: 'Restored' }).waitFor();
    assert.deepEqual(await pg.evaluate(() => JSON.parse(localStorage.getItem('tripwire:v1')).follows), ['TCS', 'INFY']);
    assert.deepEqual(await pg.evaluate(() => JSON.parse(localStorage.getItem('tripwire:v1:earlier')).follows), ['WIPRO']);
    const active = await pg.evaluate(() => localStorage.getItem('tripwire:v1'));
    const earlier = await pg.evaluate(() => localStorage.getItem('tripwire:v1:earlier'));
    for (const bad of [{ app: 'tripwire', v: 1, follows: { symbol: 'TCS' } }, { app: 'tripwire', v: 2, follows: [], entries: [], plans: [] }]) {
      await pg.locator('#desk-restore').setInputFiles({ name: 'invalid-backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(bad)) });
      await pg.locator('#desk-msg', { hasText: 'Nothing was changed.' }).waitFor();
      assert.equal(await pg.evaluate(() => localStorage.getItem('tripwire:v1')), active);
      assert.equal(await pg.evaluate(() => localStorage.getItem('tripwire:v1:earlier')), earlier);
    }
    await pg.evaluate(() => {
      const set = Storage.prototype.setItem;
      Storage.prototype.setItem = function(key, value) {
        if (key === 'tripwire:v1') throw new DOMException('Fixture storage failure', 'QuotaExceededError');
        return set.call(this, key, value);
      };
    });
    const replacement = { app: 'tripwire', v: 1, follows: ['NEWSYM'], entries: [], plans: [] };
    await pg.locator('#desk-restore').setInputFiles({ name: 'write-failure-test.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(replacement)) });
    await pg.locator('#desk-msg', { hasText: 'Your existing Desk was not changed.' }).waitFor();
    assert.equal(await pg.evaluate(() => localStorage.getItem('tripwire:v1')), active);
    assert.equal(await pg.evaluate(() => localStorage.getItem('tripwire:v1:earlier')), earlier);
    console.log({ wide, errors }); assert.equal(wide.length, 0); assert.equal(errors.length, 0);
    console.log('tripwire routes: all pages at four widths, old links, the Desk round trip: passed');
  } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exitCode = 1; });
