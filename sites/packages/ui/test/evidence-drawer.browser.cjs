/* The Evidence Drawer in a real browser (blueprint §13 checklist, proven on the built Alpha):
   mouse open, a full keyboard-only flow (Tab to the trigger, Enter, Escape, focus returns), the
   deep link restoring its drawer without stealing focus, the mobile full-height sheet, the drawer's
   values matching the page they explain, and — over every built dossier — the invariant that each
   record has exactly one trigger and no unpublished figure has either. Plus SmartMetricCard's §13
   anatomy on its fixture page. Run from anywhere with NODE_PATH pointing to the repo's Playwright
   install; pass the alpha dist dir. Exits non-zero on the first failed check. */
const { existsSync, statSync, readdirSync, readFileSync } = require('node:fs');
const { join } = require('node:path');
const { chromium } = require('playwright');

const dist = process.argv[2];
if (!dist || !existsSync(join(dist, 'index.html'))) { console.error('usage: evidence-drawer.browser.cjs <alpha-dist>'); process.exit(2); }
const ORIGIN = 'https://alpha.test';
let failures = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? '✓' : '✗ FAIL'} ${name}${extra ? ` — ${extra}` : ''}`); if (!ok) failures++; };

async function serve(page) {
  await page.route('**/*', (req) => {
    const u = new URL(req.request().url());
    if (u.origin !== ORIGIN || u.pathname.startsWith('/api/')) return req.fulfill({ status: 503, body: '{}' });
    const file = join(dist, decodeURIComponent(u.pathname), u.pathname.endsWith('/') ? 'index.html' : '');
    return existsSync(file) && statSync(file).isFile() ? req.fulfill({ path: file }) : req.fulfill({ status: 404, body: '' });
  });
}
const unescapeAttr = (s) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

(async () => {
  /* The build-output invariant, over every dossier: records ⇔ triggers, one to one. */
  const companies = readdirSync(join(dist, 'company')).filter((d) => existsSync(join(dist, 'company', d, 'index.html')));
  let scanned = 0, badPages = 0, notPublishedCells = 0;
  for (const slug of companies) {
    const html = readFileSync(join(dist, 'company', slug, 'index.html'), 'utf8');
    const m = html.match(/data-evidence-records="([^"]*)"/);
    if (!m) { badPages++; continue; }
    const records = JSON.parse(unescapeAttr(m[1]));
    const ids = new Set(records.map((r) => r.id));
    const triggers = [...html.matchAll(/data-evidence-open="([^"]+)"/g)].map((x) => x[1]);
    if (triggers.length !== records.length || triggers.some((t) => !ids.has(t))) badPages++;
    notPublishedCells += (html.match(/The screen did not publish this figure/g) || []).length;
    scanned++;
  }
  check(`all ${scanned} dossiers: every evidence record has exactly one trigger, no orphan triggers`, badPages === 0, `${badPages} bad pages`);
  check('dossiers carry not-published figures (the absence case exists in the corpus)', notPublishedCells > 0, `${notPublishedCells} cells`);

  const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await serve(page);
    await page.goto(ORIGIN + '/company/RELIANCE/', { waitUntil: 'load' });
    await page.waitForTimeout(800);

    const root = page.locator('[data-evidence-root]');
    check('the drawer starts hidden', await root.evaluate((el) => el.hidden));
    check('no evidence param at rest', !(await page.evaluate(() => location.search.includes('evidence'))));

    /* Mouse: open the score's evidence. */
    const scoreOnPage = await page.locator('.co-score .kit-ring-n b').first().innerText();
    await page.getByRole('button', { name: 'Explain the score' }).click();
    await page.waitForTimeout(350);
    check('click opens the drawer', await root.evaluate((el) => !el.hidden && el.classList.contains('is-open')));
    check('the drawer title is the claim', (await page.locator('[data-evidence-title]').innerText()).includes('Score'));
    check('focus moved to the title', await page.evaluate(() => document.activeElement?.hasAttribute('data-evidence-title')));
    check('the URL carries the evidence id', await page.evaluate(() => new URLSearchParams(location.search).get('evidence') === 'score'));
    check('the trigger reports itself expanded', await page.getByRole('button', { name: 'Explain the score' }).getAttribute('aria-expanded') === 'true');
    const rowsText = await page.locator('[data-evidence-rows]').innerText();
    check('the drawer’s observed value is the page’s score', rowsText.includes(scoreOnPage.trim()), `page ${scoreOnPage.trim()}`);
    check('the drawer names its source', (await page.locator('[data-evidence-source]').innerText()).includes('Alpha screen'));
    check('the drawer names its data date', (await page.locator('[data-evidence-date]').innerText()).includes('Data date:'));

    /* Escape: closes, URL cleaned, focus returned. */
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
    check('Escape closes the drawer', await root.evaluate((el) => el.hidden));
    check('closing removes the URL param', await page.evaluate(() => !location.search.includes('evidence')));
    check('focus returned to the invoking button', await page.evaluate(() => document.activeElement?.getAttribute('aria-label') === 'Explain the score'));

    /* Keyboard only: Tab to the first Explain trigger, Enter to open, Escape to close. */
    await page.goto(ORIGIN + '/company/RELIANCE/', { waitUntil: 'load' });
    await page.waitForTimeout(500);
    let focusedId = null;
    for (let i = 0; i < 80 && !focusedId; i++) {
      await page.keyboard.press('Tab');
      focusedId = await page.evaluate(() => document.activeElement?.getAttribute('data-evidence-open'));
    }
    check('keyboard: Tab reaches an Explain button', focusedId === 'score', `reached ${focusedId}`);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(350);
    check('keyboard: Enter opens the drawer', await root.evaluate((el) => !el.hidden));
    check('keyboard: the URL carries the opened id', await page.evaluate(() => new URLSearchParams(location.search).get('evidence') === 'score'));
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
    check('keyboard: Escape closes and returns focus to the same button',
      await root.evaluate((el) => el.hidden)
      && await page.evaluate(() => document.activeElement?.getAttribute('data-evidence-open') === 'score'));

    /* Deep links: each drawer restores from its URL, focus is not stolen. */
    for (const [param, word] of [['rsi', 'RSI'], ['fig-pe', 'Price to earnings']]) {
      await page.goto(`${ORIGIN}/company/RELIANCE/?evidence=${param}`, { waitUntil: 'load' });
      await page.waitForTimeout(500);
      check(`deep link ?evidence=${param} restores its drawer`, await root.evaluate((el) => !el.hidden)
        && (await page.locator('[data-evidence-title]').innerText()).includes(word));
      check('a restored drawer does not steal focus', await page.evaluate(() => !document.activeElement?.hasAttribute('data-evidence-title')));
    }

    /* Mobile: the full-height sheet. */
    const mob = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await serve(mob);
    await mob.goto(ORIGIN + '/company/RELIANCE/', { waitUntil: 'load' });
    await mob.waitForTimeout(600);
    await mob.getByRole('button', { name: 'Explain the score' }).click();
    await mob.waitForTimeout(350);
    const box = await mob.locator('.evidence-drawer').boundingBox();
    check('mobile: the drawer is a full-height sheet', !!box && Math.abs(box.height - 844) < 2 && Math.abs(box.width - 390) < 2, box ? `${box.width}×${box.height}` : 'no box');
    const closeBox = await mob.getByRole('button', { name: 'Close evidence' }).boundingBox();
    check('mobile: the Close control is at least 44px tall', !!closeBox && closeBox.height >= 44, closeBox ? `${closeBox.height}` : 'no box');
    await mob.getByRole('button', { name: 'Close evidence' }).click();
    await mob.waitForTimeout(150);
    check('mobile: Close dismisses the sheet', await mob.locator('[data-evidence-root]').evaluate((el) => el.hidden));

    /* SmartMetricCard on its fixture page (a development fixture, present only in fixture builds;
       skip with W33_FIXTURE=0 against a shipping build). */
    if (process.env.W33_FIXTURE === '0' || !existsSync(join(dist, 'evidence-fixture', 'index.html'))) { console.log('— fixture checks skipped (no fixture page in this build)'); }
    else {
    const fix = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await serve(fix);
    await fix.goto(ORIGIN + '/evidence-fixture/', { waitUntil: 'load' });
    await fix.waitForTimeout(600);
    const cards = fix.locator('.metric-card');
    check('fixture: two metric cards render', (await cards.count()) === 2);
    check('fixture: the first card shows label, value, change, as-of and source',
      (await cards.first().innerText()).includes('PRICE TO EARNINGS')
      && (await cards.first().innerText()).includes('10.0')
      && (await cards.first().innerText()).includes('Down 0.4 since the previous screen')
      && (await cards.first().innerText()).includes('As of 4 December 2026'));
    check('fixture: a card without an evidence id renders no controls',
      (await cards.nth(1).locator('button').count()) === 0);
    const whyBox = await fix.getByRole('button', { name: 'Explain Price to earnings' }).boundingBox();
    check('fixture: the Explain target is 44×44', !!whyBox && whyBox.width >= 44 && whyBox.height >= 44, whyBox ? `${whyBox.width}×${whyBox.height}` : 'no box');
    await fix.locator('.metric-card-source').click();
    await fix.waitForTimeout(350);
    check('fixture: the source button opens the drawer', await fix.locator('[data-evidence-root]').evaluate((el) => !el.hidden)
      && (await fix.locator('[data-evidence-title]').innerText()).includes('Price to earnings'));
    }
  } finally { await browser.close(); }
  console.log(failures ? `\n${failures} FAILURE(S)` : '\nALL CHECKS PASSED');
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
