/* Offline browser checks against actual exported Astro HTML for all three sites.
   Run from anywhere with NODE_PATH pointing to the repo's Playwright install. */
const assert = require('node:assert/strict');
const { existsSync, readdirSync, readFileSync, statSync } = require('node:fs');
const { join, resolve, relative } = require('node:path');
const { chromium } = require('playwright');

/* Each site's home (/) became a tabbed app on 7 Dec 2026, with no long scroll and no back-to-top control; the page that was the
   home stands at /overview/ with the shell and its control, so the checks follow it there and leave the app home out. */
const HOME = '/overview/';
// 21 Dec 2026: Alpha's /overview/, /markets/ and /map/ went to Radar; its long page with the control is the screen.
const homeOf = (site) => (site === 'alpha' ? '/screen/' : HOME);
const cases = {
  alpha: ['/screen/', '/compare/', '/research/', '/reads/', '/desk/', '/tools/', '/404.html', '@company', '@reads/study', '@reads/spotlight'],
  tripwire: [HOME, '/rules/', '/record/', '/book/', '/desk/', '/edition/', '/status/', '/privacy/', '/404.html', '@edition'],
  rulebook: [HOME, '/calls/', '/screens/', '/record/', '/practice/', '/plan/', '/terminal/', '/editions/', '/gate/', '/404.html', '@call', '@editions/week'],
};
const requested = process.argv.slice(2);
const sites = requested.length ? requested : Object.keys(cases);
const allHTML = (dir) => readdirSync(dir).flatMap((name) => {
  const p = join(dir, name);
  return statSync(p).isDirectory() ? allHTML(p) : name.endsWith('.html') ? [p] : [];
});
const outputPath = process.env.SITES_DIST_ROOT ?? resolve(__dirname, '../../../');
const percent = '[data-scroll-progress-value]';

function inventory(dist, site) {
  const pages = allHTML(dist).filter(path => path !== join(dist, 'index.html') && readFileSync(path, 'utf8').includes('data-site="' + site + '"'));
  assert.ok(pages.length >= 8, site + ' normal and generated HTML pages');
  for (const path of pages) {
    const raw = readFileSync(path, 'utf8');
    assert.equal([...raw.matchAll(/<button[^>]*data-scroll-progress(?:[\s=>])/g)].length, 1, path);
    assert.match(raw, /<button[^>]*\bhidden\b[^>]*aria-label="Back to top"/, path);
  }
  const urls = pages.map(p => '/' + relative(dist, p).replace(/(^|\/)index\.html$/, '$1'));
  return [...new Set(cases[site].map(p => p.startsWith('@') ? urls.find(u => u.startsWith('/' + p.slice(1) + '/') && u.split('/').filter(Boolean).length > p.slice(1).split('/').length) : p).filter(Boolean))];
}

async function route(page, site, dist) {
  const origin = 'https://' + site + '.test';
  await page.route('**/*', (req) => {
    const u = new URL(req.request().url());
    if (u.origin !== origin || u.pathname.startsWith('/api/')) return req.fulfill({ status: 503, body: '{}' });
    const file = join(dist, decodeURIComponent(u.pathname), u.pathname.endsWith('/') ? 'index.html' : '');
    return existsSync(file) && statSync(file).isFile() ? req.fulfill({ path: file }) : req.fulfill({ status: 404 });
  });
  return origin;
}

(async () => {
  const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  try {
    for (const site of sites) {
      const dist = resolve(outputPath, site, 'dist'), paths = inventory(dist, site);
      // 23 Dec 2026 (owner: nothing sits on top of the page): below 1200px there is no empty margin for the control, so it stays away.
      for (const width of [390, 820]) {
        const page = await browser.newPage({ viewport: { width, height: 850 }, reducedMotion: 'reduce', serviceWorkers: 'block' }), origin = await route(page, site, dist);
        await page.goto(origin + homeOf(site));
        await page.evaluate(() => { const tower = document.createElement('div'); tower.style.height = '1400px'; document.querySelector('main').append(tower); const s = document.querySelector('.app > .stage'), root = s && s.scrollHeight > s.clientHeight ? s : document.scrollingElement; root.scrollTop = (root.scrollHeight - root.clientHeight) / 2; });
        await page.waitForFunction(sel => Number(document.querySelector(sel).textContent.replace('%', '')) >= 40, percent);
        assert.equal(await page.locator('[data-scroll-progress]').isVisible(), false, site + ' control covers nothing at ' + width);
        await page.close();
      }
      for (const width of [1200, 1440, 1280]) {
        const reduced = width !== 1280;
        const page = await browser.newPage({ viewport: { width, height: 850 }, locale: 'en-IN', reducedMotion: reduced ? 'reduce' : 'no-preference', hasTouch: width === 1440, serviceWorkers: 'block' });
        page.setDefaultTimeout(7000);
        const errors = [];
        page.on('pageerror', e => errors.push(e.message));
        const origin = await route(page, site, dist);
        const widget = page.locator('[data-scroll-progress]');
        for (const path of (width === 1200 ? paths : [homeOf(site)])) {
          assert.equal((await page.goto(origin + path)).status(), 200, site + path);
          assert.equal(await widget.count(), 1, site + path);
          assert.equal(await widget.isVisible(), false, site + path + ' top hidden');
        }
        await page.goto(origin + homeOf(site));
        await page.evaluate(() => {
          const main = document.querySelector('main');
          const tower = document.createElement('div');
          tower.id = 'qa-scroll-spacer';
          tower.style.height = '1400px';
          main.append(tower);
          // 17 Dec 2026: the stationary app frame scrolls the page inside .app > .stage, not the window. The control follows whichever
          // one scrolls (scroll-progress.mjs), so the check drives the same one: qaRoot() is the stage when it scrolls, else the document.
          window.qaRoot = () => { const s = document.querySelector('.app > .stage'); return s && s.scrollHeight > s.clientHeight ? s : document.scrollingElement; };
          for (const target of [window, document.querySelector('.app > .stage')].filter(Boolean)) {
            const real = target.scrollTo.bind(target);
            target.scrollTo = (...args) => { window.qaScrollMode = args[0]?.behavior; real(...args); };
          }
          const root = window.qaRoot();
          root.scrollTop = (root.scrollHeight - root.clientHeight) / 2;
        });
        await widget.waitFor();
        await page.waitForFunction(sel => Number(document.querySelector(sel).textContent.replace('%', '')) >= 40, percent);
        let box = await widget.boundingBox();
        assert.ok(box.width >= 44 && box.height >= 44 && width - box.x - box.width >= 11);
        assert.ok(850 - box.y - box.height >= 11);
        const header = await page.locator('.hdr, .cmd').first().boundingBox(); // Alpha's command bar plays the header's part since the hub redesign
        assert.ok(box.y >= header.y + header.height + 12, 'corner never overlaps header tools');
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        assert.ok(await widget.locator('[data-scroll-progress-meter]').getAttribute('stroke-dasharray'));

        await page.evaluate(() => {
          const el = document.createElement('div'); el.id = 'qa-dock'; el.style.cssText = 'position:fixed;bottom:0;left:0;width:100%;height:64px';
          document.body.append(el); document.documentElement.style.setProperty('--scroll-progress-dock', '64px');
        });
        box = await widget.boundingBox();
        assert.ok(box.y + box.height < (await page.locator('#qa-dock').boundingBox()).y, 'mobile dock reserve is respected');
        await page.evaluate(() => {
          document.getElementById('qa-dock').remove();
          document.documentElement.style.removeProperty('--scroll-progress-dock');
          const root = window.qaRoot(); root.scrollTop = root.scrollHeight;
        });
        await page.waitForFunction(sel => document.querySelector(sel).textContent === '100%', percent);
        await page.evaluate(() => { document.getElementById('qa-scroll-spacer').style.height = '2600px'; });
        console.log('scroll progress check:', site, width, await page.evaluate(() => { const r = window.qaRoot(); const m = document.querySelector('main'); return [r.className || r.tagName, r.scrollTop, r.scrollHeight, r.clientHeight, m?.closest('.stage') ? 'main in stage' : 'main outside stage'].join(' '); }));
        await page.waitForFunction(sel => document.querySelector(sel).textContent !== '100%', percent);
        if (width === 1440) {
          box = await widget.boundingBox();
          await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
        } else {
          await page.locator('footer a').last().evaluate(el => el.focus({ preventScroll: true }));
          // Re-scoped (Phase 4E, 6 Dec 2026): the family tab bar now sits after the footer in
          // DOM order (Alpha's IA regroup put Today/Explore/Workspace/Review/Pro there), so
          // one Tab from the footer's last link crosses the tab bar before the control. The
          // guard this assert was written for — the control is reachable by keyboard alone,
          // in tab order, after the page's own content — is unchanged: walk Tab (bounded)
          // until the control takes focus, and fail if it is never reached.
          let reached = false;
          for (let i = 0; i < 12 && !reached; i++) {
            await page.keyboard.press('Tab');
            reached = await widget.evaluate(el => el === document.activeElement);
          }
          assert.equal(reached, true, site + ' back-to-top control is keyboard-reachable after the footer');
          await page.keyboard.press('Enter');
        }
        await page.waitForFunction(() => window.qaRoot().scrollTop <= 1);
        await widget.waitFor({ state: 'hidden' });
        assert.equal(await page.evaluate(() => document.activeElement === document.querySelector('main h1')), true);
        assert.equal(await page.evaluate(() => window.qaScrollMode), reduced ? 'instant' : 'smooth');

        // Dynamic shrink into a genuinely non-scrolling document.
        await page.evaluate(() => {
          const control = document.querySelector('[data-scroll-progress]');
          document.querySelector('main').replaceChildren();
          document.body.replaceChildren(control);
        });
        await page.waitForFunction(() => document.scrollingElement.scrollHeight <= document.scrollingElement.clientHeight + 1);
        await widget.waitFor({ state: 'hidden' });
        assert.deepEqual(errors, [], site + ' errors at ' + width);
        await page.close();
      }
      console.log('scroll progress:', site, paths.length, 'route families, 1200/1280/1440, away below that, dynamic resize, keyboard/touch and safe dock passed');
    }
  } finally { await browser.close(); }
})().catch((err) => { console.error(err); process.exitCode = 1; });
