/* After the build: every route exists, every page says noindex, no advice words, no pricing or payment words, PWA files present,
   no inline style attributes (the CSP blocks them). Exits non-zero on any miss.
   The deployed build (dist) must have no /pricing/ page at all. With --pricing-draft it checks dist-pricing instead: the pricing page
   must exist, and it is the only page allowed pricing words. */
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
const DRAFT = process.argv.includes('--pricing-draft');
const DIST = new URL(DRAFT ? '../dist-pricing/' : '../dist/', import.meta.url).pathname;
const ROUTES = ['', 'see/', 'see/board/', 'see/engines/', 'decide/', 'decide/start/', 'decide/lock/', 'decide/review/', 'prove/', 'prove/ledger/', 'prove/discipline/',
  'prove/books/tripwire/', 'prove/books/rulebook/', 'method/', 'status/', 'legal/', 'offline/', 'welcome/', ...(DRAFT ? ['pricing/'] : [])];
const ADVICE = /\b(buy|buying|sell|selling|tips?|sure-?shot|multibagger|guaranteed?|recommend\w*|jackpot|target price|assured returns?|double your money)\b/gi;
const COST = /\b(buy|sell)(?:\s+(?:and|or|&)\s+(?:buy|sell))?(?:-side|\s+side|\s+charges?|\s+costs?|\s+brokerage)\b/gi;
const MONEY = /(₹\s?249|\bper month\b|\bsubscribe\b|\bsubscription\b|\bcheckout\b|\bpricing\b|\bupgrade\b|\bpay now\b|razorpay|stripe)/gi;
const problems = [];
const text = (html) => html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ');
const pages = [...ROUTES.map((r) => `${r}index.html`), '404.html'];
for (const p of pages) {
  const f = join(DIST, p);
  if (!existsSync(f)) { problems.push(`missing ${p}`); continue; }
  const html = readFileSync(f, 'utf8');
  if (!/<meta name="robots" content="noindex/.test(html)) problems.push(`${p}: no noindex`);
  if (/\sstyle="/.test(html.replace(/<astro-island[^>]*>/g, ''))) problems.push(`${p}: inline style attribute (blocked by CSP)`);
  const t = text(html).replace(COST, ' ');
  const adv = t.match(ADVICE); if (adv) problems.push(`${p}: advice words ${[...new Set(adv.map((x) => x.toLowerCase()))].join(', ')}`);
  const mon = p === 'pricing/index.html' ? null : t.match(MONEY); if (mon) problems.push(`${p}: pricing or payment words ${[...new Set(mon)].join(', ')}`);
}
// Store listing drafts (Phase A2) follow the same words rule as the screens.
const listing = readFileSync(new URL('../store/LISTINGS.md', import.meta.url), 'utf8').replace(COST, ' ');
const ladv = listing.match(ADVICE); if (ladv) problems.push(`store/LISTINGS.md: advice words ${[...new Set(ladv.map((x) => x.toLowerCase()))].join(', ')}`);
if (!DRAFT && existsSync(join(DIST, 'pricing'))) problems.push('the deployed build has a /pricing/ page; it must only exist in the draft build');
for (const f of ['manifest.webmanifest', 'sw.js', 'robots.txt', '_headers', 'icon.svg', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png']) if (!existsSync(join(DIST, f))) problems.push(`missing ${f}`);
const js = readdirSync(join(DIST, '_astro')).filter((f) => f.endsWith('.js'));
const kb = Math.round(js.reduce((a, f) => a + statSync(join(DIST, '_astro', f)).size, 0) / 1024);
console.log(`${DRAFT ? 'Pricing draft: ' : ''}${pages.length} pages checked, ${js.length} script files, ${kb} KB of script in total`);
for (const p of problems) console.log('PROBLEM', p);
process.exit(problems.length ? 1 : 0);
