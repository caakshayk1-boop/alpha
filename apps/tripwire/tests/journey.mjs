// Browser journeys against the served build (default http://localhost:8801). Prints PASS/FAIL per step and exits 1 on any FAIL.
// Usage: node apps/tripwire/tests/journey.mjs [baseUrl] [shotDir]
import { chromium } from 'playwright';
import { launchChromium } from '../tools/launch.mjs';
import { readFileSync } from 'node:fs';
import { mkdirSync } from 'node:fs';
import { mockTick } from './tickmock.mjs';
import { mockLab } from './labmock.mjs';
import { mockNews } from './newsmock.mjs';
import { nextSession, isTradingDay } from '../src/calendar.ts';
const base = process.argv[2] ?? 'http://localhost:8801';
const shots = process.argv[3];
if (shots) mkdirSync(shots, { recursive: true });
let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fails++; };
const b = await launchChromium();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, acceptDownloads: true, permissions: [] });
if (process.env.JOURNEY_AT) await ctx.clock.install({ time: new Date(process.env.JOURNEY_AT) });
let now0 = Math.floor(Date.now() / 1000);
const quote = (prev, px) => ({ t: Array.from({ length: 30 }, (_, i) => now0 - (30 - i) * 300), c: Array.from({ length: 30 }, (_, i) => prev + (px - prev) * (i / 29) + Math.sin(i) * 0.1 * prev * 0.01), px, pt: now0 + 900, prev, live: true });
const mq = (prev, px) => quote(prev, px);
// the suites run on a FROZEN copy of the published screen (see fixtures.mjs); the breadth mock must name the day the served screen is for, or the page rightly treats it as another day's
const SCREEN_JSON = readFileSync(new URL('./fixtures/screen-2026-10-26.json', import.meta.url), 'utf8'); const SCREEN_DAY = JSON.parse(SCREEN_JSON).as_of;
await ctx.route('**/data/screen.json', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: SCREEN_JSON }));
const T = await mockTick(ctx, { pulse: { NIFTY: quote(24000, 24120), BANKNIFTY: quote(52000, 51800), VIX: quote(14, 14.6) }, macro: { GOLD: mq(2600, 2650.5), SILVER: mq(30, 31.2), BRENT: mq(80, 79.1), WTI: mq(76, 75.2), USDINR: mq(88.2, 88.5), MYRINR: mq(20.1, 20.2), USDMYR: mq(4.4, 4.38), BTC: mq(67000, 68000) }, breadth: { ok: true, t: Date.now(), as_of: SCREEN_DAY, n: 100, up: 40, mixed: 40, down: 20, sectors: [{ k: 'Industrials', n: 202, up: 60, down: 10 }, { k: 'Consumer Cyclical', n: 155, up: 35, down: 40 }, { k: 'Financial Services', n: 130, up: 45, down: 20 }], repriced: 12, near: 30 } });
await ctx.route('**/api/rsi*', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, schema: 'tripwire-rsi/1', as_of: '2026-10-23', order: ['daily', 'weekly', 'monthly'], rows: { TCS: [55, 61, 66], INFY: [48, 52, null] } }) }));
await ctx.route('**/api/snapshots*', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":false,"error":"the first book snapshot has not been written yet"}' }));
await ctx.route('**/api/factors*', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, schema: 'tripwire-factors/1', as_of: '2026-10-23', universe: 700, rows: { TCS: { mom12_1: 80, smooth_fip: 70, eff_ratio60: 20, resid_mom: 55, max5: 90, overnight60: 10 } }, study: { mom12_1: { adopt: false, kind: 'common baseline' }, smooth_fip: { adopt: false, kind: 'candidate' }, eff_ratio60: { adopt: false, kind: 'candidate' }, resid_mom: { adopt: false, kind: 'candidate' }, max5: { adopt: false, kind: 'candidate' }, overnight60: { adopt: false, kind: 'candidate' } } }) }));

const nowS = Math.floor(Date.now() / 1000);
const newsCtl = await mockNews(ctx);   // version, snapshot and live-query endpoints (newsmock.mjs)
await ctx.route('**/api/fiidii*', (r) => r.fulfill({ status: 404, contentType: 'application/json', body: '{"ok":false,"error":"the first nightly FII/DII run has not happened yet"}' }));
await ctx.route('**/api/ledger*', (r) => r.fulfill({ status: 404, contentType: 'application/json', body: '{"ok":false,"error":"the first nightly run has not happened yet"}' }));

let pg = await ctx.newPage();
const errs = []; pg.on('pageerror', (e) => errs.push(String(e).slice(0, 160))); pg.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 160)); });
const bad = []; pg.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('/api/bars') && !r.url().includes('/api/tick') && !r.url().includes('/api/breadth') && !r.url().includes('/api/chart') && !r.url().includes('/api/ledger') && !r.url().includes('/api/fiidii')) bad.push(r.status() + ' ' + r.url()); });
const shot = async (n) => { if (shots) await pg.screenshot({ path: `${shots}/${n}.png`, fullPage: false }); };
const text = async () => { await pg.waitForFunction(() => !document.querySelector('.routewait'), null, { timeout: 15000 }).catch(() => {}); return pg.locator('body').innerText(); };   // screens load as separate files: wait out the placeholder

await pg.goto(base + '/', { waitUntil: 'load' });
await pg.waitForSelector('.welcome h1', { timeout: 15000 }).catch(() => {}); ok(await pg.locator('.welcome h1').isVisible(), 'first run shows the welcome screen');
await shot('00-welcome');
await pg.getByRole('button', { name: 'Explore markets' }).click(); await pg.goto(base + '/#/today');
await pg.waitForSelector('nav.tabs');
ok((await pg.locator('nav.tabs a').allTextContents()).map((s) => s.trim()).join('|') === 'Today|Research|Book|Menu', 'four destinations: Today, Research, Book, Menu (11 Nov 2026 redesign)');
await pg.waitForSelector('.mkt-tiles', { timeout: 15000 });   // 27 Oct 2026: Today's market card became the brief; the trend map moved to #/markets
await pg.waitForTimeout(600); await shot('01-today');
// 11 Nov 2026 (revamp v2): the data day is said once on Today, in the collapsed Data status line at the foot (was a line in the brief)
await pg.waitForSelector('.mkt-data:not([data-fresh="loading"])', { timeout: 15000 }).catch(() => {});
ok(/Data through/.test(await pg.locator('.mkt-data').textContent()), 'Today states the data date (the Market now basis line; the Data status accordion moved to Info)');
await pg.waitForSelector('.mkt-tiles .mt b');
ok((await pg.locator('.mkt-tiles a[href="#/markets"]').count()) === 6 && /24,120/.test(await text()) && /Nifty 50/i.test(await text()) && /Bank Nifty/.test(await text()) && /India VIX/.test(await text()), 'Today shows the Nifty, Bank Nifty and VIX in the brief, each opening the Markets page (v6: six tiles, with gold, Brent and the rupee)');
await pg.locator('.mkt-tiles a').first().click(); await pg.waitForSelector('.mk-tiles a[href*="tradingview.com"]');
/* 12 Nov 2026 (revamp v3): the Nifty 50 is the day chart above; the Indices card lists Bank Nifty and India VIX. */
ok(await pg.locator('.mk-tiles a[target=_blank][rel*=noopener]').count() === 3 && (await pg.locator('.mk-tiles a[href*="tradingview.com"]').count()) === 3, 'the Markets page has a tile each for the Nifty 50, Bank Nifty and India VIX (v6); outbound links open in a new tab without handing over the window');
await pg.waitForSelector('.rangebar', { timeout: 15000 }); ok(await pg.locator('.rangebar').count() === 1 && /in an uptrend/.test(await text()), 'the Markets page carries the trend map');
await pg.waitForFunction(() => /\$2,650\.50/.test(document.body.innerText), null, { timeout: 15000 });
ok(await pg.locator('a.tile[href^="#/m/"]').count() === 8 && /Gold/i.test(await text()) && /\$2,650\.50/.test(await text()) && /88\.50/.test(await text()) && /RM4\.3800/.test(await text()), 'the Markets page shows gold, silver, Brent, WTI, USD/INR, MYR/INR, USD/MYR and Bitcoin with live prices');
await pg.goBack(); await pg.waitForSelector('.mkt-tiles');
// 11 Nov 2026 (revamp v2): the session is said once, in the market brief (on a phone; the top bar says it on a wider screen), no longer as a second line under the page title
ok(/Open|closed|Pre-open|No live|holiday/i.test(await pg.locator('[data-session]').textContent()) && await pg.locator('header.bar .sub').count() === 0, 'Today states the trading session once');
// 11 Nov 2026 (revamp v2): the breadth is the gauge (its label reads the three shares); the sentence beside it says whether breadth agrees with the index
ok(await pg.locator('.rangebar').count() === 0 && /liquid stocks, \d+% are in an uptrend/.test(await pg.locator('[data-breadth] [role=img]').getAttribute('aria-label')), 'Today gives the breadth in one compact meter; the trend map itself is on the Markets page');
ok(!/market gate|conditions pass|What is not met/i.test(await text()), 'Today shows no gate or engine-selection wording');
ok(/Gold \$2,650\.50/.test(await pg.locator('[data-tile=GOLD]').innerText().then((s) => s.replace(/\s+/g, ' '))) && /Brent/.test(await pg.locator('[data-tile=BRENT]').innerText()) && /USD/.test(await pg.locator('[data-tile=USDINR]').innerText()), 'Today keeps gold, Brent and the rupee as tiles in the Market now strip');
ok(/Start with one company/.test(await text()) && !/Market news|What matters now|Paper entries from the close/.test(await text()), 'a new user\'s Today is the setup card and the brief: no news, picks or book until they have something of their own');
await pg.goto(base + '/#/c/HDFCBANK'); await pg.waitForSelector('.fab-row'); await pg.locator('.fab-row button[aria-pressed]').click(); await pg.waitForTimeout(300);   // one explicit follow makes this a returning user
await pg.goto(base + '/#/today'); await pg.waitForSelector('.mkt-tiles');
await pg.waitForSelector('.nw-row'); ok(/Market news/.test(await text()) && /RBI keeps repo rate unchanged/.test(await text()) && !/Sensex ends higher/.test(await text()) && /Checked (?:\w{3} \d{1,2} \w{3} )?\d\d:\d\d IST/.test(await text()) && /Policy|Results/.test(await pg.locator('.nw-row').first().innerText()), 'Today shows What matters now with verified events, their tags, and when the news was last checked (IST)');
ok(!/delayed/i.test(await text()), 'no price on Today is described as delayed');
// 13 Nov 2026 (v6 home): "How to read these picks" moved to the Info section; Today keeps the one-line caveat and the rule version
ok(!(await pg.getByText('How to read these picks').count()) && await pg.locator('a[href="#/info"]').count() >= 1, 'Today carries a link to About these numbers (Info) and no long picks explainer');
ok(/Paper entries from the close of/i.test(await text()) && /rule version elig-\d/i.test(await text()) && (await pg.locator('.pickrow').count()) === 3, 'Today ranks the night\'s picks, three first (11 Nov 2026: was five; All picks opens Book), each with its status (no duplicate buttons: the auto book takes them)');
T.stock = () => quote(100, 102); await pg.waitForTimeout(3100); await pg.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));   // the market may be shut by the real clock: coming back to the page asks once more
await pg.waitForSelector('.pickrow svg', { timeout: 20000 }); T.stock = null;
ok(true, 'each pick draws its own live line once its quotes arrive');
await pg.locator('a[href="#/markets"]').first().click(); await pg.waitForSelector('.trendmap');   // the live trend map is on the Markets page since 27 Oct 2026
const mapSaid = async () => (await pg.locator('.dot-live').count()) > 0 || /(live · fetched|last prices|close of (Mon|Tue|Wed|Thu|Fri|Sat|Sun))/.test(await text());   // 1 Nov 2026: shut market = "last prices"; open = the live dot
for (let k = 0; k < 6 && !(await mapSaid()); k++) { await pg.waitForFunction(() => document.querySelector('.dot-live') || /(live · fetched|last prices|close of (Mon|Tue|Wed|Thu|Fri|Sat|Sun))/.test(document.body.innerText), null, { timeout: 5000 }).catch(() => {}); await pg.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); }   // a slow runner may need the page to ask again
await pg.waitForFunction(() => document.querySelector('.dot-live') || /(live · fetched|last prices|close of (Mon|Tue|Wed|Thu|Fri|Sat|Sun))/.test(document.body.innerText), null, { timeout: 10000 });
ok(/live ·/i.test(await text()) || /(live · fetched|last prices|close of (Mon|Tue|Wed|Thu|Fri|Sat|Sun))/i.test(await text()), 'the trend map (Markets page) says which it is, live inside the session or last prices outside it, with how many names were re-priced');
await pg.goBack(); await pg.waitForSelector('.mkt-tiles');
ok((await pg.locator('.livebadge').count()) === 1, 'Today states LIVE once, not once per widget');
// 11 Nov 2026 (revamp v2): "Your names" is now the one board for followed companies (this reader follows one), so its heading is expected; the empty-state and ticker checks stand
ok(!/Weakest sectors|You follow nothing yet/.test(await text()) && (await pg.locator('.tape').count()) === 0 && (await pg.locator('[data-board-row]').count()) === 1, 'Today carries no empty-state cards and no duplicate ticker; the followed name is one board row');
ok((await pg.locator('section.nw .nw-list > .nw-row').count()) <= 3, 'the market news on Today is at most three lines, then All news (11 Nov 2026: was five)');
await pg.locator('a[href="#/markets"]').first().click(); await pg.waitForSelector('[data-sectorheat] .sh-cell', { timeout: 15000 }); await pg.locator('[data-sectorheat] .sh-cell').first().click(); await pg.locator('a.sh-discover').click(); await pg.waitForSelector('input.field[type=search]'); await pg.waitForTimeout(300);
ok(/Filters · 1/.test(await text()) && (await pg.locator('.li .tag').count()) > 0, 'a sector on the Markets heat map opens Discover already filtered');
await pg.locator('nav.tabs a[href="#/today"]').click(); await pg.waitForSelector('.mkt-tiles');

// the published risk grade must be a word everywhere: code that compares it with 'HIGH' gets a number backwards (a real bug, 26 Oct 2026)
const scr = JSON.parse(SCREEN_JSON);
const grades = scr.rows.reduce((a, r) => { a[String(r.risk_lvl)] = (a[String(r.risk_lvl)] ?? 0) + 1; return a; }, {});
ok(Object.keys(grades).every((g) => ['LOW', 'MEDIUM', 'HIGH', 'undefined'].includes(g)) && grades.LOW > 0 && grades.MEDIUM > 0 && grades.HIGH > 0, `every risk grade is LOW, MEDIUM or HIGH (${JSON.stringify(grades)})`);

// Discover → follow → compare → research
await pg.locator('nav.tabs a[href="#/discover"]').click(); await pg.evaluate(() => { location.hash = '#/discover'; });   // the tab returns to the last Discover screen (the trend-map link above); this journey starts from a fresh one
await pg.waitForSelector('input.field[type=search]'); await pg.waitForSelector('.li'); await pg.locator('.adv summary').click();
const fs = await pg.evaluate(() => ({ field: parseFloat(getComputedStyle(document.querySelector('input.field')).fontSize), body: parseFloat(getComputedStyle(document.body).fontSize), touch: getComputedStyle(document.querySelector('button')).touchAction, vp: document.querySelector('meta[name=viewport]').content }));
ok(fs.field >= 16, `text fields are 16px or more, so iPhone Safari does not zoom the page in on focus (${fs.field}px)`);
ok(fs.body <= 15.2 && fs.body >= 13 && fs.touch === 'manipulation', `readable type (${fs.body}px) and no double-tap zoom on controls`);
ok(!/maximum-scale|user-scalable=no/.test(fs.vp), 'pinch zoom stays available (accessibility)');
await pg.getByRole('button', { name: 'Uptrend', exact: true }).click(); await pg.waitForTimeout(250);
const rowsUp = await pg.locator('.li').count(), tagsUp = await pg.locator('.li .tag', { hasText: 'Uptrend' }).count();
ok(rowsUp > 5 && rowsUp === tagsUp, `the Uptrend filter keeps only uptrends and every row is tagged (${rowsUp} rows)`);
await pg.getByRole('button', { name: 'Downtrend', exact: true }).click(); await pg.waitForTimeout(250);
ok(await pg.locator('.li .tag', { hasText: 'Uptrend' }).count() === 0 && await pg.locator('.li .tag', { hasText: 'Downtrend' }).count() > 0, 'the Downtrend filter shows downtrends only');
await pg.getByRole('button', { name: 'Downtrend', exact: true }).click();
await pg.getByLabel('Search companies').fill('tata consultancy');
await pg.waitForTimeout(200);
ok((await pg.locator('.li .sym').first().innerText()).startsWith('TCS'), 'Discover search finds TCS by name');
await shot('02-discover');
// the Strategy Lab: a rule, a test on ten years of closes, a verdict that gets harder with every different rule tried
const saved = await pg.evaluate(() => localStorage.getItem('tripwire:v1')); const lctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }); await lctx.addInitScript((v) => { if (v) localStorage.setItem('tripwire:v1', v); }, saved); await mockLab(lctx);   // the service worker would answer /data/ itself, past the mock
const lp = await lctx.newPage(); const pgMain = pg; pg = lp;
await pg.goto(base + '/#/lab'); await pg.reload(); await pg.getByRole('button', { name: 'Run the test' }).waitFor({ timeout: 20000 });
ok(/Strategy Lab/.test(await text()) && /closes only/.test(await text()), 'the Lab opens on a price history and says it is closes only');
await pg.getByRole('button', { name: 'Run the test' }).click(); await pg.locator('.verdict .word2').waitFor({ timeout: 60000 });
const w1 = (await pg.locator('.verdict .word2').innerText()).toLowerCase();
ok(['supported', 'beats random selections, not holding', 'worked then stopped', 'not supported', 'too few trades'].includes(w1) && /Different rules tried on this device: 1/.test(await text()) && /The t needed is 2/.test(await text()), 'a run ends in one of five plain verdicts and counts the rule as the first tried');
ok(await pg.locator('.stbl tbody tr').count() === 4 && /Random selections/.test(await text()) && await pg.locator('.chart svg path').count() >= 2, 'the result shows all, before and since 2023 side by side, and the book against holding every name equally');
await pg.getByRole('button', { name: 'Run the test' }).click(); await pg.getByRole('button', { name: /Testing/ }).waitFor({ timeout: 5000 }).catch(() => {}); await pg.getByRole('button', { name: 'Run the test' }).waitFor({ timeout: 60000 });
ok(/Different rules tried on this device: 1/.test(await text()), 'the same rule again is not a new variant');
await pg.getByRole('group', { name: 'Stop distance' }).getByRole('button', { name: '5', exact: true }).click(); await pg.getByRole('button', { name: 'Run the test' }).click(); await pg.locator('.verdict .word2').waitFor({ timeout: 60000 });
ok(/Different rules tried on this device: 2/.test(await text()), 'a changed rule is a second variant and the bar is told'); if (!/tried on this device: 2/.test(await text())) console.log((await text()).match(/Different rules tried[^.]*\./)?.[0]);
await pg.getByRole('button', { name: /^\+ Condition$/ }).click(); await pg.locator('#c-m').selectOption('rsi'); await pg.getByRole('radio', { name: 'At most' }).click(); await pg.locator('#c-v').fill('45'); await pg.getByRole('button', { name: 'Add', exact: true }).click();
ok(await pg.getByRole('button', { name: /Remove condition: RSI ≤ 45/ }).count() === 1, 'the Lab takes a condition built with the same sheet as Discover');
// the Data screen: pipeline health by the calendar, the eligibility version and the three resolved discrepancies, the runs and what changed in them
await pg.goto(base + '/#/data'); await pg.reload(); await pg.getByText('Pipeline health').first().waitFor({ timeout: 15000 }); await pg.locator('details.fold').evaluateAll((d) => d.forEach((x) => { x.open = true; }));
ok(/Published screen/.test(await text()) && /Forward ledger, last night recorded/.test(await text()) && /Live quotes/.test(await text()) && /NSE holiday calendar/.test(await text()), 'the Data screen shows each pipeline stage against the exchange calendar');
ok(/The eligibility rule, by version/i.test(await text()) && /elig-[12]/.test(await text()) && /Three gaps between the written spec and the code/i.test(await text()), 'the Data screen names the rule version in force and how D1 to D3 were resolved');
ok(/Back-test runs, and why a result changed/i.test(await text()), 'the Data screen lists the study runs and why they changed');
await pg.goto(base + '/#/ops'); await pg.reload(); await pg.getByText('News checks').first().waitFor({ timeout: 15000 });
ok(/Accounts and sign-in/i.test(await text()) && /Not set up/i.test(await text()) && /Not built/i.test(await text()) && /Services/.test(await text()) && !/\bWorking\b/.test(await text()), 'Operations lists each service with its evidence, as checked, not set up or not built, and nothing is called Working');
ok(!/coming soon/i.test(await text()), 'no service is described as coming soon');
pg = pgMain; await lctx.close();
// the range builder: any figure, an exact value or a range, with the picture and a live count
await pg.locator('.adv').evaluate(el => { el.open = true; }); await pg.getByRole('button', { name: /^\+ Condition$/ }).click();
await pg.locator('#c-m').selectOption('rsi'); await pg.getByRole('radio', { name: 'Around' }).click();
await pg.locator('#c-v').fill('47'); await pg.locator('#c-v2').fill('1.5');
ok(/of \d+ companies match/.test(await pg.locator('p[role=status]').last().innerText()), 'the condition sheet counts the matches live');
await pg.getByRole('button', { name: 'Add', exact: true }).click();
ok(await pg.getByRole('button', { name: /Remove condition: RSI ≥ 45\.5/ }).count() === 1 && await pg.getByRole('button', { name: /Remove condition: RSI ≤ 48\.5/ }).count() === 1, 'RSI around 47 plus or minus 1.5 becomes two removable conditions');
await pg.getByRole('button', { name: /Remove condition: RSI ≥ 45\.5/ }).click(); await pg.getByRole('button', { name: /Remove condition: RSI ≤ 48\.5/ }).click();
await pg.getByRole('button', { name: /^Follow Tata Consultancy/ }).first().click();
ok(/Following TCS/.test(await text()), 'follow gives a clear confirmation');
ok(await pg.getByRole('button', { name: /^Unfollow Tata/ }).first().isVisible(), 'follow state is reflected on the control');
await pg.getByLabel('Search companies').fill('');
await pg.getByRole('button', { name: /^Add to comparison: INFY/ }).first().click().catch(() => {});
await pg.getByLabel('Search companies').fill('infosys'); await pg.waitForTimeout(150);
await pg.getByRole('button', { name: /^Add to comparison: INFY/ }).first().click();
await pg.getByLabel('Search companies').fill('tata consultancy'); await pg.waitForTimeout(150);
await pg.getByRole('button', { name: /^Add to comparison: TCS/ }).first().click();
await pg.getByRole('button', { name: /Compare 2/ }).click();
await pg.waitForSelector('.cmp table.tbl'); await pg.waitForTimeout(500);
ok((await pg.locator('th.s').allInnerTexts()).join('|').replace(/\s+/g, '') .includes('INFY') , 'compare shows both companies as column headings');
await shot('03-compare');
await pg.getByRole('button', { name: 'Save comparison' }).click();
ok(/Comparison saved/.test(await text()), 'comparison can be saved');
await pg.getByRole('button', { name: 'Valuation' }).click();
ok(/PE \(trailing\)/.test(await text()), 'compare switches to the valuation view');

await pg.goto(base + '/#/c/TCS'); await pg.waitForSelector('[data-glance]', { timeout: 15000 })/* 12 Nov 2026: the 52-week meter is inside the closed 'Trend and range' disclosure; the At a glance grid carries the range now */; await pg.waitForTimeout(500); await shot('04-company');
const t = await text();
// 1 Nov 2026 (charts work): the company page is split into Overview / Financials / Ownership / Risks / Thesis, so each check below opens the section that now holds it
const tab = (n) => pg.getByRole('tab', { name: n, exact: true }).click();
await pg.getByText('Trend and range', { exact: true }).click();   /* 12 Nov 2026: 'Why this trend' is now the closed 'Trend and range' disclosure */   // the four-rule calculation now sits behind this control, not in the overview
ok(/(Uptrend|Downtrend|Sideways)/.test(t) && /50-day/.test(await text()), 'the company page tags its trend and, behind "Why this trend", shows the averages behind it');
ok(/Seasonality/i.test(await text()), 'the company page carries seasonality (Overview)');
await tab('Ownership'); ok(/Who owns it/i.test(await text()), 'the Ownership section carries who owns it');
await tab('Risks'); { const tr = await text(); ok(/Case and countercase/i.test(tr) && /Countercase/i.test(tr), 'the Risks section has the case and countercase'); ok(/Risk map/i.test(tr), 'the Risks section carries a risk map'); }
await pg.waitForSelector('text=Indicator fingerprint', { timeout: 10000 });
await pg.locator('summary', { hasText: 'Indicator fingerprint' }).click();
ok(/did not pass the study/.test(await text()) && /description, not as a signal/.test(await text()), 'the indicator fingerprint says which indicators failed the study');
ok((await pg.locator('a[href*="tradingview.com/chart"]').count()) >= 2, 'the company page links to TradingView');
ok(!/Not a live quote|delayed/i.test(t) && /Live price not available|Live|Last price/.test(t), 'the company price does not call itself delayed or not live: it is live, or says a live price is not available');
await tab('Overview'); await pg.locator('details[data-fold=news] > summary').click(); await pg.waitForSelector('.nw-company');   /* 12 Nov 2026: News is a closed disclosure on the Overview */ ok(/Checked (?:\w{3} \d{1,2} \w{3} )?\d\d:\d\d/.test(await text()), 'the company page carries its own news');
ok(/Close of /.test(t), 'company price carries its date');   // t was read before the tab changes, and the header is on every tab
// a live quote from today replaces the published close, and says when it printed
T.stock = (s) => (s === 'TCS' ? quote(2500, 2600) : null);
await pg.reload(); await pg.waitForSelector('text=/(Live|Last price|Last traded) · \\d\\d:\\d\\d IST/', { timeout: 40000 }); await pg.waitForTimeout(500);
// 1 Nov 2026: outside the NSE session the same print is Last traded and its change is the last session's
ok(/₹2,600\.00/.test(await text()) && /\+4\.0% (today|last session)/.test(await text()), 'a live quote replaces the published close on the company page, with its time and the day\'s change');
T.stock = null;
// GCSL, the name that exposed it: a live print beyond the published 52-week high must move the high, and a financial-sector name must not show a margin the page says it withholds
T.stock = (s) => (s === 'GCSL' ? quote(726, 100000) : null);
await pg.goto(base + '/#/c/GCSL'); await pg.reload(); await pg.waitForSelector('text=/(Live|Last price|Last traded) · \\d\\d:\\d\\d IST/', { timeout: 40000 }); await pg.waitForTimeout(400);
{ const ov = await text(); await tab('Financials'); ok(/a new 52-week high/i.test(ov) && /· (live|last traded)/.test(ov) && /at the (live|last traded) price/.test(await text()), 'GCSL: a live print above the published 52-week high reads as a new high, with the multiples worked out at that price'); }   // the range is on Overview, the PE on Financials since 1 Nov 2026
ok(!/Net margin/.test(await text()) && /withheld for this company/.test(await text()), 'GCSL: the page that says margins are withheld for a financial-sector name does not print one');
T.stock = null;

// price chart: ten years of mocked daily closes
const series = () => { const t = [], c = []; let d = Date.UTC(2014, 0, 1, 4) / 1000, px = 100; for (let i = 0; i < 4300; i++) { d += 86400; const wd = new Date(d * 1000).getUTCDay(); if (wd === 0 || wd === 6) continue; px *= 1 + 0.0004 + Math.sin(i / 17) * 0.004; t.push(d); c.push(Math.round(px * 100) / 100); } const n = c.map((_, i) => (i % 40 === 5 ? null : Math.round(10000 * (1 + i * 0.0003) * 100) / 100)); return { ok: true, sym: 'TCS', t, c, n }; };
const feedBody = JSON.stringify(series());
await pg.route('**/api/chart*', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: feedBody }));
await pg.goto(base + '/#/c/TCS'); await pg.reload(); await pg.waitForSelector('.chart-plot svg path.c-line', { timeout: 15000 });
// 1 Nov 2026: a new reader starts on one year, stock against the Nifty 50 (a saved choice wins), instead of ten years of price
ok(/Last year/i.test(await text()) && /against the Nifty/i.test(await text()) && /Relative to the Nifty 50/.test(await text()), 'chart opens on one year against the Nifty and separates the absolute change from the relative one');
await pg.getByRole('radio', { name: /^price$/i }).click(); await pg.getByRole('radio', { name: '10Y', exact: true }).click();
ok(/Last 10 years/i.test(await text()) && /a year/.test(await text()), 'ten years states the period return and the yearly rate');
// 2 Nov 2026: interval, style, scale and the overlays are in the Chart options bottom sheet; it is modal, so it is closed again before the range or the chart is touched
const opts = async () => { await pg.getByRole('button', { name: /^Chart options/ }).click(); await pg.waitForSelector('.sheet'); };
const closeOpts = async () => { await pg.keyboard.press('Escape'); await pg.waitForSelector('.sheet', { state: 'detached' }); };
const d0 = await pg.locator('.chart-plot path.c-line').getAttribute('d');
await pg.getByRole('radio', { name: /^max$/i }).click();
ok(/Since listing in this data/i.test(await text()), 'Max shows everything held and says it starts at listing');
await pg.getByRole('radio', { name: '1Y', exact: true }).click();
ok(/Last year/i.test(await text()) && (await pg.locator('.chart-plot path.c-line').getAttribute('d')) !== d0, 'switching range redraws the line');
await pg.getByRole('radio', { name: '5Y', exact: true }).click();
await opts(); await pg.getByRole('checkbox', { name: /50 and 200-day averages/ }).check(); await pg.getByRole('checkbox', { name: /Drawdown from the running peak/ }).check(); await closeOpts();
ok(await pg.locator('.chart-plot path.c-ma').count() === 2 && /Drawdown from the running peak/i.test(await pg.locator('.chart').innerText()) && /50-day/.test(await pg.locator('.chart').innerText()), 'the chart can overlay the 50 and 200-day averages and a drawdown panel, with a key');
await opts(); await pg.getByRole('checkbox', { name: /50 and 200-day averages/ }).uncheck(); await pg.getByRole('checkbox', { name: /Drawdown from the running peak/ }).uncheck(); await closeOpts();
ok(await pg.locator('.chart-plot path.c-ma').count() === 0, 'the overlays switch off again');
const daily = await pg.locator('.chart-plot path.c-line').getAttribute('d');
await opts(); await pg.getByRole('radio', { name: 'Monthly' }).click(); await closeOpts();
ok((await pg.locator('.chart-plot path.c-line').getAttribute('d')) !== daily && /[A-Z][a-z]{2} 20\d\d/.test(await pg.locator('.chart').innerText()), 'monthly view uses month-end closes and month labels');
await opts(); await pg.getByRole('radio', { name: 'Log' }).click();
ok(await pg.getByRole('radio', { name: 'Log' }).getAttribute('aria-checked') === 'true', 'log scale can be switched on'); await closeOpts();
await pg.getByRole('radio', { name: 'vs Nifty' }).click();
// 2 Nov 2026: the figures row says "Relative to the Nifty 50" (the "Last year · against the Nifty" caption was dropped to give the plot the first screen; the window is in the title row and the takeaway)
ok(/relative to the Nifty/i.test(await pg.locator('.chart-head').innerText()) && /pts/.test(await pg.locator('.chart-head').innerText()) && await pg.locator('.chart-plot path.c-line').count() === 2, 'vs Nifty draws two lines and states the gap in points');
ok(/indexed to 100/.test(await pg.locator('.chart').innerText()) && /Nifty 50/.test(await pg.locator('.chart').innerText()), 'the comparison is labelled and indexed');
await pg.locator('.chart-plot').scrollIntoViewIfNeeded(); const bx = await pg.locator('.chart-plot').boundingBox(); await pg.mouse.move(bx.x + bx.width * 0.4, bx.y + bx.height / 2); await pg.waitForTimeout(150);
ok(/Nifty/.test(await pg.locator('.chart-head').innerText()) && await pg.locator('.c-dot').count() === 2, 'scrubbing in compare mode reads both lines');
await pg.getByRole('radio', { name: /^price$/i }).click();
await pg.locator('.chart-plot').scrollIntoViewIfNeeded();
const box = await pg.locator('.chart-plot').boundingBox();
await pg.mouse.move(box.x + box.width * 0.5, box.y + box.height / 2); await pg.waitForTimeout(150);
const mid = await pg.locator('.chart-head').innerText();
ok(/From window start/.test(mid) && await pg.locator('.c-dot').count() === 1, 'hovering reads out the date, price and move since the start');
await pg.locator('.chart-plot').focus(); await pg.keyboard.press('Home');
const homeTxt = await pg.locator('.chart-head').innerText(); await pg.keyboard.press('ArrowRight'); await pg.keyboard.press('ArrowRight');
ok(homeTxt !== (await pg.locator('.chart-head').innerText()) && Number(await pg.locator('.chart-plot').getAttribute('aria-valuenow')) === 2, 'the arrow keys move along the line');
await shot('04b-chart');
// an instrument's own page: its chart, no Nifty line, and the scale explained
await pg.goto(base + '/#/m/GOLD'); await pg.waitForSelector('.chart-plot svg path.c-line', { timeout: 15000 }); await pg.waitForFunction(() => /\$2,650\.50/.test(document.body.innerText), null, { timeout: 15000 });
await pg.getByText(/About this chart|Notes, scale and source/).first().click();   // 13 Nov 2026: a phone folds the chart's notes into one disclosure
ok(/Gold/i.test(await pg.locator('h1').innerText()) && await pg.getByRole('radio', { name: 'vs Nifty' }).count() === 0 && /Linear scale/.test(await text()) && /\$2,650\.50/.test(await text()), 'the gold page shows its live price and chart without a Nifty line, and explains the scale');
await opts(); await pg.getByRole('radio', { name: 'Log' }).click(); await closeOpts(); ok(/Log scale: equal steps are equal percentage moves/.test(await text()), 'switching to Log explains what Log does');
ok((await pg.locator('a[href*="tradingview.com"][href*="GOLD"]').count()) >= 1, 'the instrument links to its TradingView chart');
// compare starting from a single company: it asks for the second one instead of dead-ending
// Compare pairs a followed company with another followed one when there is one, so this step starts from a single follow
await pg.evaluate(() => { const k = 'tripwire:v1'; const st = JSON.parse(localStorage.getItem(k) || '{}'); st.follows = ['TCS']; localStorage.setItem(k, JSON.stringify(st)); });
await pg.goto(base + '/#/c/TCS'); await pg.reload(); await pg.waitForSelector('.fab-row'); await pg.locator('.fab-row').getByRole('button', { name: /Compare/ }).click();
await pg.waitForSelector('#cmp-add'); ok(/Compare TCS with/.test(await text()), 'Compare from a company page asks which company to put beside it');
await pg.locator('#cmp-add').fill('infosys'); await pg.locator('.pick-row', { hasText: 'INFY' }).first().click();
await pg.waitForSelector('.cmp table.tbl'); await pg.waitForSelector('.cchart svg path');
ok(await pg.locator('.cchip').count() === 2 && await pg.locator('.cchart svg path').count() >= 2 && /indexed to 100/.test(await text()), 'the comparison draws both stocks on one indexed chart with a table beneath');
await pg.getByRole('button', { name: 'Remove INFY from the comparison' }).click(); await pg.waitForSelector('text=Add one more to compare with TCS'); ok(true, 'a name can be removed from the comparison');
await pg.unroute('**/api/chart*'); await pg.route('**/api/chart*', (r) => r.fulfill({ status: 502, contentType: 'application/json', body: '{"ok":false}' }));
await pg.goto(base + '/#/c/TCS'); await pg.reload(); await pg.waitForSelector('text=Nothing is drawn in its place', { timeout: 15000 });
ok(await pg.locator('.chart-plot').count() === 0, 'a failed price service draws nothing rather than a guess');
await pg.unroute('**/api/chart*');

// paper plan
await pg.getByRole('button', { name: /Paper plan/ }).click();
await pg.waitForSelector('[role=dialog]');
await pg.getByLabel(/^Stop/).fill('999999');
ok(/stop below the entry/i.test(await text()), 'planner refuses a stop above a long entry');
const entry = Number(await pg.getByLabel(/^Entry/).inputValue());
await pg.getByLabel(/^Stop/).fill(String(Math.round(entry * 0.95)));
await pg.waitForSelector('text=Planned risk'); await shot('05-planner');
ok(/Sized by/.test(await text()), 'planner reports which limit bound the quantity');
await pg.getByRole('button', { name: 'Save plan' }).click();
await pg.waitForURL(/desk\?v=plans/); await pg.waitForSelector("text=Saved plan", { timeout: 5000 }).catch(() => {});   // 12 Nov 2026: under html.fx the screen swaps inside a view transition, a beat after the address changes
ok(/Saved plan/.test(await text()) && !/Paper fill/.test(await text()), 'a saved plan is not shown as a fill');
await shot('06-plans');
await pg.getByRole('button', { name: 'Record paper fill' }).click();
ok(/Paper fill \(you recorded it\)/.test(await text()), 'a paper fill exists only after the user records it');

// thesis → journal → export
await pg.goto(base + '/#/c/TCS'); await pg.waitForSelector('.fab-row');
await pg.getByRole('button', { name: /^Thesis$/ }).click();
await pg.getByLabel(/^What do I think\?/).fill('Cash-rich compounder, results in focus');
await pg.getByLabel(/^What would prove me wrong\?/).fill('Closes below 2,300');
await pg.getByRole('button', { name: 'Save thesis' }).click();
ok(/Thesis saved on this device/.test(await text()), 'thesis save is confirmed and says where it lives');
await pg.goto(base + '/#/desk?v=journal'); await pg.waitForSelector('.card');
ok(/Cash-rich compounder/.test(await text()), 'journal lists the thesis');
await pg.getByText('Cash-rich compounder').click();
await pg.getByLabel(/^What do I think\?/).fill('Cash-rich compounder, results in focus. Reduce if guidance slips.');
await pg.getByRole('button', { name: 'Save as new version' }).click();
await pg.getByText('Cash-rich compounder').first().click();
await pg.getByRole('button', { name: 'History' }).click();
ok((await pg.locator('.sheet .k').allInnerTexts()).some((x) => /Earlier/i.test(x)), 'editing keeps the earlier version in history');
await pg.keyboard.press('Escape');
const [dl] = await Promise.all([pg.waitForEvent('download'), pg.getByRole('button', { name: /Export journal/ }).click()]);
ok(dl.suggestedFilename() === 'tripwire-journal.csv', 'journal exports as CSV');
await shot('07-journal');

// signals: three engines, picks, paper tracker with mocked bars
// 11 Nov 2026 (revamp v2): the Book opens on Positions; the engines' picks are its Picks view, one section per engine
await pg.goto(base + '/#/signals?v=picks'); await pg.waitForSelector('section.pk-eng'); await shot('08-signals');
ok((await pg.locator('section.pk-eng').count()) === 3, 'signals shows the three engines: Momentum, Quality and Short-Term (Steady uptrend is retired)');
ok(!/E[1-6]\b|Blocked: data|Alerts are off|lifecycle/i.test(await text()), 'no engine-selection or lifecycle chooser remains');
ok(/Momentum/i.test(await text()) && /Quality at a fair price/i.test(await text()) && !/Steady uptrend/i.test(await pg.locator('section[aria-label]').first().innerText()) && !(await pg.locator('section[aria-label]').allInnerTexts()).some((x) => /Steady uptrend/i.test(x)), 'the engines are named and the retired one makes no picks');
const firstPick = await pg.locator('section[aria-label] a .sym').first().innerText().then((s) => s.replace(/^\d+\.\s*/, ''));
await pg.locator('section[aria-label]').first().getByText('How it chooses').click();
ok(/Universe: \d+ · eligible: \d+/.test(await text()), 'each engine explains its funnel and its minimum agreement');
await pg.locator('section[aria-label]').first().getByText('Why it qualified').first().click();
ok(/Close above the 200-day/.test(await text()), 'each pick lists the criteria it passed');
const sym = firstPick;
const day = 86400;
const refTxt = await pg.locator('section[aria-label]').first().locator('.pickcard').first().innerText();   // 11 Nov 2026: the engine card above the picks became the section's header
const ref = Number((refTxt.match(/Signal close\s*₹([\d,]+\.?\d*)/) || [])[1]?.replace(/,/g, ''));
ok(ref > 0, `a pick states its signal close (${ref})`);
// Move the browser through four real exchange sessions after taking the paper trade.
// Four minute-spaced Sunday prints are not four daily sessions.
const takenMs = await pg.evaluate(() => Date.now());
const takenDay = new Date(takenMs + 19800e3).toISOString().slice(0, 10);
const firstHeldDay = isTradingDay(takenDay) && takenMs < Date.parse(`${takenDay}T03:45:00Z`) ? takenDay : nextSession(takenDay);
const heldDays = []; for (let d = firstHeldDay; heldDays.length < 4; d = nextSession(d)) heldDays.push(d);
const replayNow = Date.parse(`${heldDays[3]}T05:00:00Z`) / 1000;
// Bars stay near the signal close and never touch the stop.
const mock = (route) => {
  const u = new URL(route.request().url()); const syms = (u.searchParams.get('s') || '').split(',').filter(Boolean);
  const bars = {};
  for (const s of syms) { const t = [], o = [], h = [], l = [], c = [];
    // the daily history the real feed carries: one bar for the signal day and every session since, before the paper trade was taken
    for (let d = SCREEN_DAY; d < firstHeldDay; d = nextSession(d)) { t.push(Date.parse(`${d}T03:45:00Z`) / 1000); o.push(ref); h.push(ref * 1.01); l.push(ref * 0.99); c.push(ref); }
    for (let i = 0; i < 4; i++) { t.push(Date.parse(`${heldDays[i]}T03:45:00Z`) / 1000); o.push(ref * (1.002 + i * 0.002)); h.push(ref * (1.02 + i * 0.002)); l.push(ref * 0.995); c.push(ref * (1.01 + i * 0.002)); } bars[s] = { t, o, h, l, c, forming: true, live: { px: ref * 1.03, t: replayNow - 20 } }; }
  route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, fetched_at: new Date().toISOString(), bars, missing: [] }) });
};
await pg.route('**/api/bars*', mock);
T.stock = () => quote(ref * 1.0, ref * 1.03);
await pg.locator('section[aria-label]').first().getByRole('button', { name: 'Add paper trade' }).first().click();
ok(/paper trade taken/i.test(await text()), 'taking a pick confirms it and says it enters at the next open');
await ctx.clock.setFixedTime(new Date(replayNow * 1000)); now0 = replayNow;
await pg.getByRole('tab', { name: 'Positions' }).click(); await pg.waitForSelector('.pcard[data-pos]');   // 11 Nov 2026: Mine and Auto are one Positions board; your trade is labelled You
await pg.waitForFunction(() => /\+₹\d/.test(document.querySelector('[data-strip] [data-total]')?.innerText ?? ''), null, { timeout: 15000 });   // 13 Nov 2026: the Book no longer prints a healthy quote row; wait for the total itself
/* 12 Nov 2026 (Tripwire 2.0, 1.2): the interim honest label for the open figure, which includes booked partials */
ok(/Open-trade P&L, includes booked partials/i.test(await text()), 'tracker shows paper P&L');
// 1 Nov 2026: the badge is the price word (Live inside the NSE session, Last traded outside it); the day figure is Today or Last session to match
ok(!/Quotes:/.test(await pg.locator('[data-strip]').innerText()) && (!(await pg.locator('[data-quotes]').count()) || /Quotes (delayed|unavailable)/.test(await pg.locator('[data-quotes]').innerText())) && /today|last session/i.test(await pg.locator('[data-strip]').innerText()), 'the tracker is silent about healthy quotes (a chip only for delayed or unavailable) and shows the day\'s P&L');
ok(/^you$/i.test((await pg.locator('.pcard .own-chip').first().textContent()).trim()), 'the trade you took is labelled as yours on the board (11 Nov 2026)');
await pg.locator('.tcard-head').first().click(); await pg.waitForSelector('.ladder');
await pg.waitForSelector('svg[data-daychart]', { timeout: 15000 }).catch(() => {});   // 18 Nov 2026: the day line is a lazy chunk and arrives after the ladder; reading it at once failed the nightly gate twice (17 Nov 15:33, 18 Nov 00:12 UTC) on a slow runner with nothing wrong
ok(await pg.locator('.ladder .lv').count() === 5 && await pg.locator('svg[data-daychart]').count() >= 1, 'an expanded trade shows its risk ladder and the day\'s five-minute line');
const wiBefore = await pg.locator('input.slider').evaluate((el) => el.value); await pg.locator('input.slider').evaluate((el, v) => { const s = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; s.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); }, String(Number(wiBefore) * 0.97));
ok(/Back to live/.test(await text()) && await pg.locator('.ladder .wi').count() === 1, 'the what-if slider moves a marker and states the P&L at that price');
const tvl = pg.locator('a[href*="tradingview.com/chart"]').first(); ok((await tvl.getAttribute('href')).includes('NSE%3A') && (await tvl.getAttribute('target')) === '_blank' && /noopener/.test(await tvl.getAttribute('rel')), 'the trade links to its TradingView chart in a new tab');
ok(!/delayed/i.test(await text()), 'the tracker does not call its prices delayed');
await shot('09-tracker');
ok(await pg.locator('.pcard[data-status="Open"]').count() > 0, 'the trade opens at the first open after it was taken');
const heldText = await text();
ok(/\blive\b/i.test(heldText) && /session 4 of/i.test(heldText), `an open trade is marked live and counts four exchange sessions (${heldText.match(/session \d+ of \d+/i)?.[0] ?? 'session count missing'})`);
/* 12 Nov 2026 (Tripwire 2.0, 3.1): the strip's answer is Total P&L (realised + unrealised), shown with its sign; the open-trade figure is named in its note */
ok(/\+₹\d/.test(await pg.locator('[data-strip] [data-total]').first().innerText().catch(() => '')) && /Open-trade P&L, includes booked partials: \+₹\d/.test(await pg.locator('[data-strip] [data-total-note]').innerText().catch(() => '')), 'open P&L is computed and shown with its sign');
{ ok(await pg.locator('[data-method] a[href="#/info?s=book"]').count() === 1, 'the Book links to How the paper book works on #/info'); const here = pg.url(); await pg.goto(base + '/#/info?s=book'); await pg.waitForSelector('#info-book'); const m = await pg.locator('#info-book').textContent(); ok(/How a trade is followed/.test(m) && /next open|first session after/i.test(m), 'the entry and exit rules are stated on #/info (moved from the Book on 13 Nov 2026)'); await pg.goto(here); await pg.waitForSelector('[data-strip]'); }
// a failed price service shows an honest error, not a guess
await pg.unroute('**/api/bars*'); await pg.route('**/api/bars*', (r) => r.fulfill({ status: 502, contentType: 'application/json', body: '{"ok":false}' })); await pg.route('**/api/tick*', (r) => r.fulfill({ status: 502, contentType: 'application/json', body: '{"ok":false}' }));
await pg.reload(); await pg.waitForSelector('text=Live prices are unavailable', { timeout: 15000 });
ok(/Nothing is estimated in their place/.test(await text()), 'price outage is stated and nothing is estimated');
await pg.unroute('**/api/bars*'); await pg.unroute('**/api/tick*'); T.stock = null;
await ctx.clock.setFixedTime(new Date(process.env.JOURNEY_AT ?? Date.now())); now0 = Math.floor(Date.now() / 1000);
await pg.goto(base + '/#/signals');

// the forward record: empty, then populated
await pg.route('**/api/ledger*', (r) => r.fulfill({ status: 404, contentType: 'application/json', body: '{"ok":false,"error":"the first nightly run has not happened yet"}' }));
await pg.goto(base + '/#/signals?v=record'); await pg.reload(); await pg.waitForSelector('text=The record has not started', { timeout: 15000 });
ok(/Nothing before that night counts/.test(await text()), 'before the first night the record says it has not started');
await pg.unroute('**/api/ledger*');
const led = (() => { const picks = [], outcomes = {}; for (let i = 0; i < 12; i++) { const id = `2026-10-2${i % 8}|MOM|S${i}`; picks.push({ id, engine: 'MOM', sym: 'S' + i, asOf: '2026-10-23', ref: 100, stop: 95, horizon: 20, score: 90, rank: 1 }); outcomes[id] = i < 9 ? { status: 'closed', final: true, r: i % 3 ? 1.2 : -1, pct: 3, niftyPct: 1, reason: 'Time exit after 20 sessions', sessions: 20, exitDay: '2026-11-20' } : { status: 'open', final: false }; }
  return { schema: 'tripwire-ledger/1', started: '2026-10-23', updated: '2026-10-27T01:00:00Z', cost: 0.25, days: [{ asOf: '2026-10-23', recorded: 'x', engines: { MOM: { eligible: 750, passed: 90, picked: 5, skippedWideStop: 1 }, QLT: { eligible: 750, passed: 0, picked: 0, skippedWideStop: 0 }, LVT: { eligible: 750, passed: 3, picked: 3, skippedWideStop: 0 } } }], picks, outcomes }; })();
await pg.route('**/api/ledger*', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, ledger: led }) }));
await pg.reload(); await pg.waitForSelector('[data-record-headline]', { timeout: 15000 }); await shot('09b-record');
/* 12 Nov 2026: the headline counts resolved observations */
ok(/9\s*resolved observations/.test(await pg.locator('[data-record-headline]').innerText()), 'the record counts closed trades against the 30 needed');   // 11 Nov 2026: one headline, "9 of 30 closed"
/* 12 Nov 2026: the gate counts qualifying lifecycles (ledgerview.ts), still 30 */
ok(/withheld until 30 qualifying lifecycles close/.test(await text()) && !/Average R \+|\d+% won/.test(await text()), 'average R and win rate are withheld below thirty trades');
ok(/1 of 1 night with no entry/.test(await text()), 'a night with no entry for an engine is counted');
// 15 Nov 2026 (v6 polish): the definitions moved from a "How to read this" fold on the Record to #/info?s=record; the Record keeps one line that opens them
ok(await pg.locator('[data-rec-def] a[href="#/info?s=record"]').count() === 1 && !/nothing before the first night counts/i.test(await text()), 'the Record keeps one line linking to How to read the Record, and the definitions are not repeated on it');
await pg.locator('[data-rec-def] a').click(); await pg.waitForSelector('#info-record');
ok(await pg.locator('#info-record').evaluate((e) => e.open) && /forward record/i.test(await pg.locator('#info-record').innerText()) && /nothing before the first night counts/i.test(await pg.locator('#info-record').innerText()), 'the record says it is forward-only (on #/info?s=record)');
// the automatic book follows the same record: every pick taken that night, 30 at a time and ₹1,00,000 each at most
await pg.goto(base + '/#/signals?v=auto'); await pg.reload(); await pg.waitForSelector('[data-slots]', { timeout: 15000 });
await pg.waitForFunction(() => /Taken: S0/.test(document.querySelector('[data-positions]')?.textContent ?? ''), null, { timeout: 15000 }).catch(() => {}); const book = async () => pg.locator('[data-positions]').textContent();   // 11 Nov 2026: the log and the method are folded under the board, so their text is read with the folds shut
ok(await pg.locator('canvas.confetti').count() === 0 && await pg.evaluate(() => JSON.parse(localStorage.getItem('tripwire:celebrated') ?? '[]').length > 0), 'the first winning trade seen is noted once, in words, with no reward effect');
ok(/of 50/i.test(await text()) && /Taken: S0 \(MOM\), 1000 shares, about ₹1,00,000/.test(await book()), 'the automatic book takes every pick of the record at once, sized to the ₹1,00,000 ticket');
{ const here = pg.url(); await pg.goto(base + '/#/info?s=book'); await pg.waitForSelector('#info-book'); const info = await pg.locator('#info-book').textContent(); ok(/at most 50 positions at a time/.test(info) && /at most ₹1,00,000/.test(info), 'the 50-position limit and the ticket are stated on #/info (moved from the Book on 13 Nov 2026)'); await pg.goto(here); await pg.waitForSelector('[data-slots]', { timeout: 15000 }); }
ok(await pg.locator('[data-slots] circle').count() === 50, 'the automatic book draws its 50-position limit');
await shot('09c-autobook');
// the look: live water, a ticker, privacy, themes, the biggest moment, the lock
await pg.goto(base + '/#/markets'); await pg.reload(); await pg.waitForSelector('.mk-tiles .mk-tile'); await pg.waitForSelector('[data-sectorheat] .sh-cell', { timeout: 15000 }).catch(() => {});   // the heat map lives on #/markets since 27 Oct 2026
ok(await pg.locator('[data-sectorheat] .sh-cell').count() >= 3, 'the Markets page has a sector heat map (the ticker tape that repeated the strip is gone)');
ok(await pg.locator('canvas').count() === 0, 'the mood card is a plain data panel: no canvas, no moving water');
ok(await pg.locator('.tick .rd .old').count() === 0 && await pg.locator('.tick .rd').count() > 10, 'digits at rest are plain characters (the old digit exists only for the 200 ms of a roll)');
await pg.goto(base + '/#/today'); await pg.reload(); await pg.waitForSelector('.brief'); await pg.waitForTimeout(1500); ok(await pg.locator('canvas.confetti').count() === 0, 'the note does not repeat on the next visit');
ok(await pg.getByRole('button', { name: /Hide my amounts|Show my amounts/ }).count() === 0, 'Today carries no top-bar eye button: the control lives in Settings until there are amounts worth hiding');
await pg.goto(base + '/#/settings'); await pg.waitForSelector('input[role=switch]'); await pg.getByRole('switch', { name: /Hide my amounts/ }).check();
await pg.goto(base + '/#/today'); await pg.waitForSelector('html.priv'); await pg.waitForSelector('.amt'); const blur = await pg.locator('.amt').first().evaluate((el) => getComputedStyle(el).filter);
ok(/blur/.test(blur), 'the Settings switch blurs every amount of yours'); await pg.goto(base + '/#/settings'); await pg.waitForSelector('input[role=switch]'); await pg.getByRole('switch', { name: /Hide my amounts/ }).uncheck(); ok(await pg.locator('html.priv').count() === 0, 'and switching it off shows them again');
await pg.goto(base + '/#/profile'); await pg.waitForSelector('input[role=switch]');
ok((await pg.locator('.swatches').count()) === 0 && !/Pick a colour/.test(await text()), 'there is one look and no theme options');
const sw = await pg.locator('input[role=switch]').evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(), c = e.closest('.card').getBoundingClientRect(); return r.width >= 50 && r.right <= c.right; }));
ok(sw.length >= 3 && sw.every(Boolean), 'every switch on Profile is a full-size switch that sits inside its card');
// the lock, with a virtual phone unlock (Chromium's WebAuthn test authenticator)
const cdp = await ctx.newCDPSession(pg); await cdp.send('WebAuthn.enable');
const { authenticatorId } = await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: false, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
await pg.reload(); await pg.waitForSelector('input[role=switch]'); await pg.getByLabel(/^Lock with Face ID/).click(); await pg.waitForSelector('text=Lock is on');
ok(await pg.evaluate(() => !!localStorage.getItem('tripwire:lock')), 'the lock registers the phone\'s own unlock and keeps only an id');
await pg.reload(); await pg.waitForSelector('nav.tabs', { timeout: 15000 }); ok(true, 'with a good unlock the app opens');
await cdp.send('WebAuthn.setUserVerified', { authenticatorId, isUserVerified: false });
await pg.reload(); await pg.waitForSelector('[aria-label="Tripwire is locked"]'); await pg.waitForSelector('text=That did not unlock it');
ok(await pg.locator('nav.tabs').count() === 0, 'with a failed unlock the app stays shut and says so');
await pg.getByRole('button', { name: "Can't unlock?" }).click(); ok(/erases everything Tripwire holds/.test(await text()), 'the only way past a failed unlock is stated: erase this device');
await pg.getByRole('button', { name: 'Erase and open' }).click(); await pg.waitForSelector('.welcome, nav.tabs');
ok(await pg.evaluate(() => !localStorage.getItem('tripwire:lock')), 'erasing removes the lock too'); await cdp.send('WebAuthn.disable');
await pg.unroute('**/api/ledger*');

// search
await pg.getByRole('button', { name: 'Search' }).click();
await pg.getByRole('textbox', { name: 'Search' }).fill('roce');
ok(/ROCE/.test(await text()) && /Terms/i.test(await text()), 'global search finds a defined term');
await pg.getByRole('textbox', { name: 'Search' }).fill('infosys');
ok((await pg.locator('.sheet .li b').first().innerText()) === 'INFY', 'global search finds companies');
await shot('10-search'); await pg.keyboard.press('Escape');

// profile
await pg.goto(base + '/#/profile'); await shot('11-profile');
ok(/There is no sign-in/.test(await text()) && /Notifications are not built/.test(await text()), 'settings are honest that no account exists and notifications are not built, in one short paragraph');
ok(!/Services and integrations|Accounts and sign-in|Sync between devices|Broker connection/.test(await text()) && !/binding|secret/i.test(await text()), 'settings carry no service list and no infrastructure detail');
await pg.getByRole('button', { name: /Delete all my data/ }).click();
await pg.getByRole('button', { name: 'Erase now' }).click();
await pg.goto(base + '/#/desk?v=journal');
const erased = await pg.waitForFunction(() => /No theses yet/.test(document.body.innerText), null, { timeout: 8000 }).then(() => true, () => false);   // a bounded wait: the page may still be rendering the empty desk
ok(erased, `deleting data erases the notes${erased ? '' : ` (page at ${pg.url()} said: ${(await text()).replace(/\s+/g, ' ').slice(0, 300)})`}`);

// offline
await pg.goto(base + '/#/today'); await pg.waitForSelector('.mkt-tiles');
await ctx.setOffline(true); await pg.reload().catch(() => {}); await pg.waitForTimeout(1500);
const offTxt = await text().catch(() => '');
ok(/Offline|Data through|Today/.test(offTxt), 'offline reload still renders from the saved shell and data' + (offTxt ? '' : ' (nothing rendered)'));
await ctx.setOffline(false);

const man = await (await fetch(base + '/manifest.webmanifest')).json();
ok(man.display === 'standalone' && man.icons.some((i) => i.purpose === 'maskable') && (await fetch(base + '/icon-192.png')).ok, 'manifest is standalone with real PNG and maskable icons');
ok((await fetch(base + '/robots.txt').then((r) => r.text())).includes('Disallow: /'), 'robots keeps the app out of search until the owner decides');
ok(await pg.evaluate(() => navigator.serviceWorker?.getRegistrations().then((r) => r.length > 0)), 'service worker is registered');
ok(errs.length === 0, `no script or console errors${errs.length ? ': ' + errs[0] : ''}`);
ok(bad.length === 0, `no failed requests${bad.length ? ': ' + bad[0] : ''}`);
await b.close();
console.log(fails ? `\njourney: ${fails} failed` : '\njourney: all passed');
process.exit(fails ? 1 : 0);

