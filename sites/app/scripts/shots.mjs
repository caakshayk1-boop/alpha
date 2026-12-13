/* Screenshots of every screen, phone and desktop, every state, first-run and with a labelled SAMPLE ledger, plus one end-to-end
   pass through onboarding and the lock. Runs against `astro preview` of the built app. Usage: node --experimental-strip-types scripts/shots.mjs */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { sampleLedger } from './sample.ts';

const BASE = 'http://127.0.0.1:4330';
const OUT = new URL('../shots/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const KEY = 'sitout:decision-ledger/1';
const ROUTES = ['/', '/see/', '/see/board/', '/see/engines/', '/decide/', '/decide/start/', '/decide/lock/', '/decide/review/', '/prove/', '/prove/ledger/',
  '/prove/discipline/', '/prove/books/tripwire/', '/prove/books/rulebook/', '/method/', '/status/', '/legal/', '/offline/', '/welcome/', '/no-such-screen/'];
const DEVICE = ['/', '/decide/', '/decide/start/', '/decide/lock/', '/decide/review/', '/prove/', '/prove/ledger/', '/prove/discipline/'];
const STATED = ['/', '/see/', '/see/board/', '/see/engines/', '/decide/', '/decide/lock/', '/decide/review/', '/prove/', '/prove/ledger/', '/prove/discipline/', '/prove/books/tripwire/'];
const VIEW = { phone: { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, desktop: { width: 1440, height: 900, deviceScaleFactor: 1 } };
const name = (r) => (r === '/' ? 'home' : r.replace(/^\/|\/$/g, '').replace(/\//g, '-'));

const server = spawn('../node_modules/.bin/astro', ['preview', '--port', '4330', '--host', '127.0.0.1'], { stdio: 'inherit', cwd: new URL('..', import.meta.url).pathname });
const up = async () => { for (let i = 0; i < 60; i++) { try { if ((await fetch(BASE)).ok) return; } catch {} await new Promise((r) => setTimeout(r, 500)); } throw new Error('preview did not start'); };
const log = []; const fail = [];
try {
  await up();
  const sample = await sampleLedger();
  const browser = await chromium.launch();
  async function shoot(kind, route, file, { seed = null, state = null, size = VIEW[kind] } = {}) {
    const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: size.deviceScaleFactor, isMobile: !!size.isMobile, hasTouch: !!size.hasTouch, reducedMotion: 'reduce' });
    if (seed) await ctx.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KEY, seed]);
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    const url = `${BASE}${route}${state ? `?state=${state}` : ''}`;
    const res = await page.goto(url, { waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${OUT}${file}.png`, fullPage: true });
    const status = res?.status();
    log.push({ file, url, status, errors: errs });
    const real = route === '/no-such-screen/' ? errs.filter((e) => !/status of 404/.test(e)) : errs;   // the 404 screen's own 404 is expected
    if (route === '/no-such-screen/' && status !== 404) fail.push(`${file}: expected a 404 status, got ${status}`);
    if (real.length) fail.push(`${file}: ${real[0]}`);
    await ctx.close();
  }
  for (const k of ['phone', 'desktop']) for (const r of ROUTES) await shoot(k, r, `${k}--${name(r)}--first-run`);
  for (const k of ['phone', 'desktop']) for (const r of DEVICE) await shoot(k, r, `${k}--${name(r)}--sample`, { seed: sample });
  for (const k of ['phone', 'desktop']) for (const r of STATED) for (const st of ['loading', 'empty', 'stale', 'error']) await shoot(k, r, `${k}--${name(r)}--state-${st}`, { seed: sample, state: st });
  for (const [w, h] of [[768, 1024], [1024, 768]]) for (const r of ['/', '/see/', '/decide/lock/', '/prove/']) await shoot('desktop', r, `${w}--${name(r)}--sample`, { seed: sample, size: { width: w, height: h, deviceScaleFactor: 1 } });

  // End to end on a fresh device: three answers, a draft that trips the rules, then a sit-out that locks, then its outcome.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const p = await ctx.newPage();
  const t0 = Date.now();
  await p.goto(`${BASE}/decide/start/`, { waitUntil: 'networkidle' });
  for (const pick of ['3', '1%', 'Evenings']) { await p.getByLabel(pick, { exact: true }).check(); await p.getByRole('button', { name: /Next|Write my rulebook/ }).click(); }
  await p.getByText('Your rules are written').waitFor();
  await p.screenshot({ path: `${OUT}phone--e2e-1-rulebook.png`, fullPage: true });
  await p.getByRole('link', { name: 'Lock my first decision' }).click();
  await p.getByText('Checklist').waitFor();
  const hold = p.locator('button.hold');
  const holdFor = async () => { await hold.focus(); await p.keyboard.down('Space'); await p.waitForTimeout(1500); await p.keyboard.up('Space'); await p.waitForTimeout(300); };
  await p.getByLabel('Stock').fill('SAMPLE-X');
  await holdFor();
  await p.locator('.trips li').first().waitFor();
  await p.screenshot({ path: `${OUT}phone--e2e-2-tripped.png`, fullPage: true });
  await p.getByLabel('Sit out').check();
  await p.locator('textarea').fill('Market gate is off and my rules say sit out.');
  await p.getByLabel('I wrote the reason in my own words').check();
  await holdFor();
  await p.getByText('You sat out SAMPLE-X').waitFor();
  const seconds = (Date.now() - t0) / 1000;
  await p.screenshot({ path: `${OUT}phone--e2e-3-locked.png`, fullPage: true });
  await p.goto(`${BASE}/prove/ledger/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(400);
  await p.screenshot({ path: `${OUT}phone--e2e-4-ledger.png`, fullPage: true });
  log.push({ e2e: 'onboarding to first locked decision', seconds_automated: seconds });
  await ctx.close();
  await browser.close();
} catch (e) { fail.push(`run: ${e instanceof Error ? e.stack : e}`); }
finally { server.kill(); }
writeFileSync(`${OUT}shots.json`, JSON.stringify({ log, fail }, null, 2));
console.log(`${log.length} entries, ${fail.length} problems`);
for (const f of fail) console.log('PROBLEM', f);
process.exit(fail.length ? 1 : 0);
