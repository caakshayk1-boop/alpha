/* The pricing draft (Phase A2): screenshots and an accessibility check of /pricing/ from the separate draft build (dist-pricing),
   served by a tiny static server here. That build is never deployed. Usage: node scripts/pricing-shots.mjs */
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, extname } from 'node:path';
import { createRequire } from 'node:module';

const ROOT = new URL('../dist-pricing/', import.meta.url).pathname;
const OUT = new URL('../shots/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const AXE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const srv = createServer((req, res) => {
  let p = join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (existsSync(p) && statSync(p).isDirectory()) p = join(p, 'index.html');
  if (!existsSync(p)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); res.end(readFileSync(p));
}).listen(4332, '127.0.0.1');
const BASE = 'http://127.0.0.1:4332';
const problems = [], log = [];
const browser = await chromium.launch();
for (const [tag, view, scheme] of [['phone', { width: 390, height: 844 }, 'light'], ['phone', { width: 390, height: 844 }, 'dark'], ['desktop', { width: 1440, height: 900 }, 'light']]) {
  const ctx = await browser.newContext({ viewport: view, colorScheme: scheme, reducedMotion: 'reduce', deviceScaleFactor: tag === 'phone' ? 2 : 1, isMobile: tag === 'phone' });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
  const res = await p.goto(`${BASE}/pricing/`, { waitUntil: 'networkidle' });
  if (res?.status() !== 200) problems.push(`${tag}/${scheme}: /pricing/ answered ${res?.status()}`);
  await p.waitForTimeout(300);
  await p.screenshot({ path: `${OUT}${tag}-${scheme}--pricing-draft.png`, fullPage: true });
  await p.addScriptTag({ content: AXE });
  const v = await p.evaluate(async () => (await window.axe.run(document, { resultTypes: ['violations'] })).violations.filter((x) => x.impact === 'serious' || x.impact === 'critical').map((x) => x.id));
  for (const id of v) problems.push(`${tag}/${scheme}: axe ${id}`);
  const ov = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (ov > 1) problems.push(`${tag}/${scheme}: ${ov}px horizontal overflow`);
  const txt = (await p.evaluate(() => document.querySelector('main')?.textContent ?? '')).replace(/\s+/g, ' ');   // textContent: the eyebrow style uppercases innerText
  for (const want of ['₹249 a month', '₹1,999 a year', 'Not open', 'proposed, not built']) if (!txt.includes(want)) problems.push(`${tag}/${scheme}: missing "${want}"`);
  for (const e of errs) problems.push(`${tag}/${scheme}: page error ${e.slice(0, 160)}`);
  log.push({ tag, scheme, status: res?.status(), axe: v, overflow: ov });
  await ctx.close();
}
await browser.close(); srv.close();
writeFileSync(`${OUT}pricing-draft.json`, JSON.stringify({ log, problems }, null, 2));
console.log(`Pricing draft: ${log.length} views shot.`);
if (problems.length) { for (const x of problems) console.log(`  ${x}`); process.exit(1); }
console.log('Pricing draft passed.');
