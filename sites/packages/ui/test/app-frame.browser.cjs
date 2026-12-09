/* The app frame on every page (9 Dec 2026). Opens EVERY built page of Alpha, Tripwire and LockedFree (the homes are the
   apps themselves and are skipped) at a phone width and a desktop width, offline, with every API answering 503, and checks:
   the page answers 200; the frame stands (the bottom tab bar and More button on a phone, the app rail on a desktop); at
   most one tab is lit; nothing is wider than the screen; no script throws. Replaces neon-family.browser.cjs, whose
   Red Edition look (the red cover, the Terminal mode toggle) no longer exists on any page.
   Options: SITES=alpha,tripwire (default all three); SHOTS=<dir> saves a first-screen screenshot of each page named by
   SHOT_PAGES (a file listing "site path" per line) or, without it, of none.
   Run from the repo root:  NODE_PATH="$PWD/node_modules" node sites/packages/ui/test/app-frame.browser.cjs */
const assert = require('node:assert/strict');
const { existsSync, readFileSync, readdirSync, statSync, mkdirSync } = require('node:fs');
const { join, resolve, relative } = require('node:path');
const { chromium } = require('playwright');

const root = resolve(__dirname, '../../../');
const SITES = (process.env.SITES ?? 'alpha,tripwire,rulebook').split(',');
const WIDTHS = [390, 1280];
const shots = process.env.SHOTS;
const wanted = new Set(process.env.SHOT_PAGES && existsSync(process.env.SHOT_PAGES)
  ? readFileSync(process.env.SHOT_PAGES, 'utf8').split('\n').filter(Boolean) : []);
if (shots) mkdirSync(shots, { recursive: true });

function pages(dist, site) {
  const out = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (name === 'index.html') {
        const html = readFileSync(p, 'utf8');
        /* only real pages of this site that wear the Shell (forwarding stubs and the app home carry no .app frame) */
        if (html.includes(`data-site="${site}"`) && html.includes('class="app"')) out.push('/' + relative(dist, dir) + (dir === dist ? '' : '/'));
      }
    }
  };
  walk(dist);
  return out.map((u) => u.replace(/^\/+/, '/')).sort();
}

async function check(context, site, dist, path, width) {
  const origin = `https://${site}.test`;
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/*', (route) => {
    const u = new URL(route.request().url());
    if (u.origin !== origin || u.pathname.startsWith('/api/')) return route.fulfill({ status: 503, body: '{}' });
    const f = join(dist, decodeURIComponent(u.pathname), u.pathname.endsWith('/') ? 'index.html' : '');
    return existsSync(f) && statSync(f).isFile() ? route.fulfill({ path: f }) : route.fulfill({ status: 404 });
  });
  const problems = [];
  try {
    const res = await page.goto(origin + path, { waitUntil: 'load', timeout: 30000 });
    if (res?.status() !== 200) problems.push(`status ${res?.status()}`);
    await page.waitForTimeout(250);
    const m = await page.evaluate(() => {
      const vis = (s) => { const el = document.querySelector(s); if (!el) return false; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
      const wide = [...document.querySelectorAll('body *')].filter((el) => { const r = el.getBoundingClientRect(); return r.right > innerWidth + 1 && r.width > 0 && getComputedStyle(el).position !== 'fixed'; })
        .filter((el) => !el.closest('[data-ticker-items],[data-ticker-preview],[data-tape-track],.tbl-scroll,.table-scroll,[data-scroll-x],pre,.app-more,dialog'));
      return {
        overflow: document.documentElement.scrollWidth - innerWidth,
        widest: wide.slice(0, 3).map((el) => `${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : ''}`),
        bar: vis('.tabbar-m'), more: vis('.app-more-btn'), rail: vis('.app-rail'),
        tabs: document.querySelectorAll('.app-rail .app-tab').length,
        lit: document.querySelectorAll('.tabbar-m [aria-current]').length,
      };
    });
    if (m.overflow > 1) problems.push(`page is ${m.overflow}px wider than the screen (${m.widest.join(', ') || 'no element found'})`);
    if (width < 821 && !(m.bar && m.more)) problems.push('phone frame missing (tab bar or More button)');
    if (width >= 821 && !(m.rail && m.tabs >= 4)) problems.push('desktop rail missing');
    if (m.lit > 1) problems.push(`${m.lit} tabs lit`);
    if (errors.length) problems.push(`script errors: ${[...new Set(errors)].slice(0, 2).join(' | ').slice(0, 200)}`);
    if (shots && wanted.has(`${site} ${path}`)) {
      await page.screenshot({ path: join(shots, `${site}${path.replace(/\//g, '_') || '_'}${width}.png`) });
    }
  } catch (e) { problems.push(String(e.message).split('\n')[0]); }
  await page.close();
  return problems;
}

(async () => {
  const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  const failures = [];
  let count = 0;
  try {
    for (const site of SITES) {
      const dist = join(root, site, 'dist');
      assert.ok(existsSync(dist), `${site}: build first (${dist})`);
      const list = pages(dist, site);
      for (const width of WIDTHS) {
        const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: 'block', locale: 'en-IN' });
        const queue = [...list];
        await Promise.all(Array.from({ length: 6 }, async () => {
          while (queue.length) {
            const path = queue.shift();
            const problems = await check(context, site, dist, path, width);
            count++;
            if (problems.length) failures.push(`${site} ${path} @${width}: ${problems.join('; ')}`);
          }
        }));
        await context.close();
        console.log(`${site} @${width}: ${list.length} pages checked`);
      }
    }
  } finally { await browser.close(); }
  if (failures.length) { console.log(`\n${failures.length} problem(s):\n` + failures.join('\n')); process.exit(1); }
  console.log(`app-frame.browser: ${count} page views, all frames in place, no overflow, no script errors`);
})().catch((e) => { console.error(e); process.exit(1); });
