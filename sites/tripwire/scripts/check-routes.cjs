// The new Tripwire's browser checks (2 Dec 2026), replacing the old single-page app's suites: every page at 320, 390, 768 and 1280 px loads
// with no page error, one h1 and no sideways scroll; old hash links (#/signals, #/c/TCS, …) land on the right page; the Desk reads saved
// state, checks watch rules, downloads a backup and restores it, keeping the previous copy. Serves sites/tripwire/dist offline.
const { chromium } = require('playwright'); const assert = require('node:assert/strict'); const fs = require('node:fs'); const path = require('node:path');
const DIST = path.join(__dirname, '..', 'dist'); const base = 'https://tripwire.test';
(async () => {
  const b = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  try {
    const c = await b.newContext({ reducedMotion: 'reduce', serviceWorkers: 'block', acceptDownloads: true });
    let quoteFixture = null;
    let appFixture = null;
    await c.route(`${base}/**`, (r) => { const url = new URL(r.request().url()); const p = decodeURIComponent(url.pathname); if (appFixture?.[p]) return r.fulfill({ json: appFixture[p] }); if (p === '/api/intraday' && quoteFixture) return r.fulfill({ json: { quotes: quoteFixture } }); if (p.startsWith('/api/')) return r.fulfill({ status: 503, body: '{}' });
      if (p === '/data/screen.json' && !fs.existsSync(path.join(DIST, p))) return r.fulfill({ json: { rows: [{ sym: 'TCS', last_date: '2026-11-30', price: 3200, rsi: 55 }] } });
      const f = path.join(DIST, p, p.endsWith('/') ? 'index.html' : ''); return fs.existsSync(f) ? r.fulfill({ path: f }) : r.fulfill({ status: 404, path: path.join(DIST, '404.html') }); });
    const pg = await c.newPage(); pg.setDefaultTimeout(8000); const errors = []; pg.on('pageerror', (e) => errors.push(e.message));
    // Prime native-picker interception before the keyboard gesture; first-use subscription races the dialog in headless Chromium.
    pg.on('filechooser', () => {});
    const pages = ['/', '/overview/', '/rules/', '/book/', '/record/', '/edition/', '/desk/', '/method/', '/status/', '/privacy/', '/terms/'];
    const wide = [];
    for (const w of [320, 390, 768, 1280]) { await pg.setViewportSize({ width: w, height: 800 }); for (const p of pages) { await pg.goto(base + p); assert.equal(await pg.locator('main h1').count(), 1, p); const sw = await pg.evaluate(() => document.documentElement.scrollWidth); if (sw > w + 1) wide.push([w, p, sw]); } }
    // Review pictures for a pull request (12 Dec 2026): with SHOTS_DIR set, every page at phone and desktop width, saved for
    // the workflow to upload. Nothing is asserted here; the checks above and below decide the run.
    if (process.env.SHOTS_DIR) {
      fs.mkdirSync(process.env.SHOTS_DIR, { recursive: true });
      const sp = await c.newPage(); sp.setDefaultTimeout(8000);
      const all = ['/', '/overview/', '/edition/', '/engines/', '/rules/', '/book/', '/record/', '/guardrails/', '/guardrails/start/', '/guardrails/review/', '/desk/', '/method/', '/status/', '/privacy/', '/terms/'];
      for (const w of [390, 1280]) {
        await sp.setViewportSize({ width: w, height: w === 390 ? 844 : 900 });
        for (const p of all) {
          await sp.goto(base + p); await sp.waitForTimeout(300);
          const name = (p === '/' ? 'home' : p.replace(/^\/|\/$/g, '').replace(/\//g, '-')) + `-${w}.png`;
          await sp.screenshot({ path: path.join(process.env.SHOTS_DIR, name), fullPage: false });
          await sp.screenshot({ path: path.join(process.env.SHOTS_DIR, name.replace('.png', '-full.png')), fullPage: true });
        }
      }
      await sp.close();
    }
    // The app home (7 Dec 2026): the new Alpha's shape over the same ledger — the closed book's net R, the four tabs,
    // a sheet per name, and still no link to another askakshay site. At phone width, where the tab bar stands.
    await pg.setViewportSize({ width: 390, height: 800 });
    await pg.goto(base + '/');
    await pg.locator('nav.tabbar-m button').first().waitFor();
    await pg.waitForFunction(() => !document.querySelector('astro-island')?.hasAttribute('ssr'));
    // 20 Dec 2026, the night console: five tabs. 29 Dec 2026: the book's figure first (with the closed record in R as its first
    // tile), then the night's line and its five counts.
    assert.equal(await pg.locator('nav.tabbar-m button').count(), 5);
    assert.match(await pg.locator('.hub-view > section').first().innerText(), /The book[\s\S]*Closed record/i);
    // 31 Dec 2026: four counts; the open count left this strip (the book card and Needs a look both give it).
    assert.match(await pg.locator('.tw-night').innerText(), /Rules ran[\s\S]*skipped[\s\S]*due/i);
    assert.match(await pg.locator('.tw-rec').first().innerText(), /Closed record[\s\S]*R[\s\S]*closes/i);
    // During the closing auction the same strip reads "Closing auction: published close marks…" instead; accept either.
    assert.match(await pg.getByText(/Some delayed quotes could not be checked|Closing auction: published close marks/).first().innerText(), /published close/);
    await pg.locator('nav.tabbar-m button', { hasText: 'Record' }).click();
    await pg.getByRole('combobox', { name: /Result/ }).selectOption('loss');
    const lossRows = pg.locator('.hub-view .closed .r-chip');
    for (const label of await lossRows.allTextContents()) assert.match(label, /^−/);
    const exportCsv = await pg.getByRole('button', { name: 'Download filtered CSV' }).isEnabled();
    if (exportCsv) {
      const dl = pg.waitForEvent('download');
      await pg.getByRole('button', { name: 'Download filtered CSV' }).click();
      const saved = await dl;
      assert.equal(saved.suggestedFilename(), 'tripwire-paper-closes.csv');
      assert.match(fs.readFileSync(await saved.path(), 'utf8'), /^symbol,rule,exit_date,modelled_net_R,record_type/);
    }
    await pg.locator('nav.tabbar-m button', { hasText: 'Book' }).click();
    assert.match(await pg.locator('h1').innerText(), /The book/i);
    const row = pg.locator('.twx-wires .twx-row').first();
    if (await row.count()) { await row.click(); await pg.locator('.sheet[role="dialog"]').waitFor(); await pg.keyboard.press('Escape'); await pg.locator('.sheet[role="dialog"]').waitFor({ state: 'detached' }); }
    assert.equal(await pg.locator('a[href*="alpha.askakshay"], a[href*="lockedfree.askakshay"]').count(), 0, 'the app links to no other askakshay site');
    assert.deepEqual(errors, [], 'the app throws nothing');
    const ledger = JSON.parse(fs.readFileSync(path.join(__dirname, '../../../apps/tripwire/ledger/ledger.json'), 'utf8'));
    const next = new Date(Date.parse(ledger.days.at(-1).asOf + 'T00:00:00Z') + 86400000 * 2).toISOString().slice(0, 10);
    appFixture = {
      '/api/ledger': { ok: true, asOf: next },
    };
    await pg.goto(base + '/');
    await pg.getByText('Newer edition published', { exact: false }).waitFor();
    // 21 Dec 2026: the swing gate is not on Today (it never switches Tripwire's rules); /overview/ keeps it as context.
    assert.equal(await pg.locator('#h-gate').count(), 0, 'Today carries no swing gate card');
    assert.match(await pg.locator('.tw-night').innerText(), /this page’s figures still use/);
    appFixture = null;
    // the control room (4 Dec 2026, replacing the retired cover checks; at /overview/ since 7 Dec 2026): the status line states the gate, the wall holds the
    // three engines with their chips, the queue hero carries the ring, and the book strip keeps the closed book's historical net
    await pg.setViewportSize({ width: 1280, height: 800 });
    await pg.goto(base + '/overview/');
    // 12 Dec 2026: the night-band cover gave way to the app's page head; the page is named for what it holds.
    assert.match(await pg.locator('h1').innerText(), /Tonight's queue/i);
    assert.match(await pg.locator('.tw-eyebrow').innerText(), /control room/i);
    // 28 Dec 2026: Short-Term retired, so the wall holds the two running engines.
    assert.equal(await pg.locator('[data-wall-card]').count(), 2);
    assert.deepEqual(await pg.locator('[data-wall-card]').evaluateAll((els) => els.map((el) => el.dataset.wallCard).sort()), ['MOM', 'QLT']);
    // AOTP-Clean Wave 2 (6 Dec 2026): the status line's panel is restructured into the hero's
    // gate ring (ledger S2/R6) — the chip and the gate sentence stand in the hero's gate line,
    // under the same data-gate-region hooks gate-live.ts restates.
    // Flagship cover (w55, 6 Dec 2026): the gate line stands at its rank below the book, with
    // the Barometer as its evidence — the same hooks, the same sentence, a new place on the
    // page; the gate's state word rides the persistent strip under the cover.
    assert.equal(await pg.locator('.hero-gate .chip').count(), 1);
    assert.match(await pg.locator('.hero-gate').innerText(), /Market gate (on|off)/i);
    assert.match(await pg.locator('.ring-num').innerText(), /of|—/);
    assert.equal(await pg.locator('.queue .q-group').count(), 4);
    assert.equal(await pg.locator('a[href*="alpha.askakshay"], a[href*="lockedfree.askakshay"]').count(), 0, 'Tripwire links to no other askakshay site');
    assert.match(await pg.locator('main').innerText(), /Closed book · historical net/i);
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
    // the Record: same-page navigation, three selected-book scorecards and distinct historical/live figures
    for (const width of [390, 1280]) {
      await pg.setViewportSize({ width, height: 800 });
      await pg.goto(base + '/record/');
      for (const anchor of ['#lines', '#closed']) {
        // 2 Jan 2027: a phone reads this page one tab at a time, so the list of contents gives way to the tab bar there.
        if (width <= 760) {
          const tab = await pg.locator(anchor).evaluate((e) => e.closest('[data-ptab]').dataset.ptab);
          await pg.locator(`[data-ptab-go="${tab}"]`).click();
          await pg.locator(anchor).waitFor({ state: 'visible' });
          assert.equal(await pg.locator('.toc').isVisible(), false);
          assert.equal(await pg.locator(`[data-ptab]:not([data-ptab="${tab}"]):visible`).count(), 0, 'one tab at a time');
          continue;
        }
        await pg.locator(`.toc a[href="${anchor}"]`).click();
        await pg.waitForURL((u) => u.hash === anchor);
        await pg.waitForFunction((id) => document.querySelector(id).getBoundingClientRect().top
          >= document.querySelector('.cmd').getBoundingClientRect().bottom + 8, anchor);
      }
    }
    assert.deepEqual(await pg.locator('[data-engine-card]').evaluateAll((els) => els.map((el) => el.dataset.engineCard).sort()), ['ALL', 'MOM', 'QLT']);   // Short-Term retired 28 Dec 2026
    assert.equal(await pg.locator('.paper-pnl').count(), 1);
    // The ALL statement's contract (Console rebuild, 5 Dec 2026): the folded SmartCard head carries the
    // book's net and close count with the win-rate state; the body carries the statement itself — the
    // Closed · net row and the qualifying-basis sentence. No count is frozen here: the head's state is
    // asserted against the body's own basis sentence (withheld below the minimum, a rate at or above
    // it), so a ledger advance cannot stale this check the way the pre-rebuild visible-text match did
    // (the folded body is not in the head's innerText, and the old regex read only that).
    const allCard = pg.locator('[data-engine-card="ALL"]');
    const headText = await allCard.locator('summary').innerText();
    assert.match(headText, /[\d.]+R net · \d+ closes?/);
    await allCard.locator('summary').click();
    const bodyText = await allCard.innerText();
    assert.match(bodyText, /Closed · net[\s\S]+qualifying closes/);
    const basisNeeded = bodyText.match(/(\d+) of (\d+) qualifying closes needed/);
    if (basisNeeded) {
      assert.ok(Number(basisNeeded[1]) < Number(basisNeeded[2]), 'withheld basis states its own shortfall');
      assert.match(headText, /Win rate withheld/);
      assert.match(bodyText, /Win rate · current rules[\s\S]+?Withheld/);
    } else {
      assert.match(bodyText, /\d+ qualifying closes\./);
      assert.match(headText, /Win rate [\d.]+%/);
    }
    const historicalRate = pg.getByRole('listitem').filter({ hasText: 'Win rate · current rules' });
    const count = (await historicalRate.locator('small').innerText()).match(/(\d+) qualifying closes · minimum (\d+)/);
    assert.ok(count);
    if (Number(count[1]) < Number(count[2])) assert.equal(await historicalRate.locator('b').innerText(), 'Withheld');
    assert.match(await pg.locator('section[aria-labelledby="closed"]').innerText(), /archived swing gate/);
    // The closed table carries no benchmark column (removed 4 Dec 2026: it could only ever render
    // "Unavailable" in the filed record, and no filed index series exists to populate it at build time).
    assert.equal(await pg.locator('[data-record-benchmark]').count(), 0);
    // old hash links
    for (const [h, to] of [['#/signals', '/book/'], ['#/glass', '/record/'], ['#/edition', '/edition/'], ['#/desk', '/desk/'], ['#/methodology', '/method/'], ['#/c/TCS', '/'], ['#/discover', '/']]) { await pg.goto('about:blank'); await pg.goto(`${base}/${h}`); await pg.waitForURL((u) => u.pathname === to && !u.hash.startsWith('#/')); }
    // First-use path: follow a real observation at phone width, persist, export, remove, and restore.
    await pg.setViewportSize({ width: 390, height: 800 });
    await pg.goto(base + '/overview/');
    const first = pg.locator('main [data-desk-follow]').first();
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
    await pg.locator('.desk[data-desk-state="empty"]').waitFor();
    assert.equal(await pg.locator('#desk-sum').isVisible(), false, 'an empty Desk says so once, in the welcome panel');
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
