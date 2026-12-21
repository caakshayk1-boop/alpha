/* Alpha app: the rules. Pure functions only (no DOM, no fetch), so every rule here is tested in
   test/app-hub.test.mjs. There is no model: each card, story slide, news match and trip is decided by
   a written rule below, and a figure the feeds do not carry stays missing. */

export interface Stock {
  sym: string; name: string; sector: string | null; mcap: number | null;
  price: number | null; r1d: number | null; r1m: number | null; pe: number | null; roce: number | null;
  comp: number | null; q: number | null; g: number | null; v: number | null; tech: number | null;
  rsi: number | null; next: string | null; asOf: string | null; priceStale?: boolean; atr?: number | null;
}
export interface LiveQ { px: number; prev: number | null; pct: number | null; t: number }
export interface News { title: string; summary: string; source: string; link: string; at: number }
export type TripKind = 'above' | 'below' | 'move';
export interface Trip { id: string; sym: string; kind: TripKind; level: number; made: number }

const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const nz = (v: unknown) => (fin(v) ? v : null);
const str = (v: unknown) => (typeof v === 'string' && v ? v : null);

/** /data/screen-lite.json → stocks. Columns are read by name from the feed's own `cols`, never by position. */
export function parseLite(j: unknown): { asOf: string | null; stocks: Stock[] } {
  const o = j as { as_of?: unknown; cols?: unknown; rows?: unknown };
  if (!o || !Array.isArray(o.cols) || !Array.isArray(o.rows)) return { asOf: null, stocks: [] };
  const ix = (k: string) => (o.cols as unknown[]).indexOf(k);
  const c = { sym: ix('sym'), name: ix('name'), sector: ix('sector'), price: ix('price'), r1d: ix('r1d'), r1m: ix('r1m'), pe: ix('pe'), roce: ix('roce'), comp: ix('comp'), mcap: ix('mcap'), asOf: ix('price_as_of'), priceStale: ix('price_flagged_stale'), q: ix('q'), g: ix('g'), v: ix('v'), tech: ix('tech'), rsi: ix('rsi'), next: ix('next_earnings'), atr: ix('atr_pct') };
  const at = (r: unknown[], i: number) => (i < 0 ? null : r[i]);
  const stocks: Stock[] = [];
  const symbols = new Set<string>();
  for (const r of o.rows as unknown[][]) {
    if (!Array.isArray(r) || r.length < (o.cols as unknown[]).length) continue; // a short row is a broken row
    const sym = str(at(r, c.sym))?.trim().toUpperCase();
    if (!sym || symbols.has(sym)) continue;
    symbols.add(sym);
    stocks.push({ sym, name: str(at(r, c.name)) ?? sym, sector: str(at(r, c.sector)), mcap: nz(at(r, c.mcap)), price: nz(at(r, c.price)), r1d: nz(at(r, c.r1d)), r1m: nz(at(r, c.r1m)), pe: nz(at(r, c.pe)), roce: nz(at(r, c.roce)), comp: nz(at(r, c.comp)), q: nz(at(r, c.q)), g: nz(at(r, c.g)), v: nz(at(r, c.v)), tech: nz(at(r, c.tech)), rsi: nz(at(r, c.rsi)), next: str(at(r, c.next)), asOf: str(at(r, c.asOf)), priceStale: at(r, c.priceStale) === true, atr: nz(at(r, c.atr)) });
  }
  return { asOf: str(o.as_of), stocks };
}

export function parseNews(j: unknown): News[] {
  if (!Array.isArray(j)) return [];
  const out: News[] = [];
  for (const x of j as Record<string, unknown>[]) {
    const title = str(x?.title), link = str(x?.link), at = Date.parse(String(x?.published ?? ''));
    if (!title || !link || !/^https:\/\//.test(link) || !Number.isFinite(at)) continue;
    out.push({ title: title.trim(), summary: (str(x.summary) ?? '').trim(), source: str(x.source) ?? 'Source', link, at });
  }
  const titles = new Set<string>(), links = new Set<string>();
  return out.sort((a, b) => b.at - a.at).filter(item => {
    const title = item.title.replace(/\s+/g, ' ').toLowerCase();
    if (!title || titles.has(title)) return false;
    let url: URL;
    try { url = new URL(item.link); } catch { return false; }
    url.hash = '';
    for (const key of Array.from(url.searchParams.keys())) if (/^(utm_|fbclid$|gclid$)/i.test(key)) url.searchParams.delete(key);
    url.searchParams.sort();
    if (links.has(url.href)) return false;
    links.add(url.href);
    titles.add(title);
    return true;
  });
}

/** The price to show: the live trade when there is one, else the screen's close. `live` says which. */
export function quoteOf(s: Stock, q: LiveQ | undefined) {
  if (q && fin(q.px)) return { px: q.px, pct: q.pct, live: true as const, t: q.t };
  return { px: s.price, pct: s.r1d, live: false as const, t: null };
}

/* ── news: topics and company matching ── */
export const TOPICS: [string, RegExp][] = [
  ['Results', /\b(q[1-4]|quarter|results?|profit|revenue|earnings|ebitda|margin)\b/i],
  ['Policy', /\b(rbi|sebi|repo rate|policy|government|govt|ministry|budget|gst|tax|regulat\w*|tariffs?)\b/i],
  ['Deals', /\b(acqui\w+|merger|stake|deal|ipo|block deal|buyback|fund ?rais\w*|qip)\b/i],
  ['Global', /\b(us|fed|wall street|china|global|dollar|crude|oil|brent|gold|nasdaq|treasury)\b/i],
  ['Markets', /\b(sensex|nifty|market|stocks?|shares?|index|rally|selloff|fii|dii|rupee)\b/i],
];
export const topicOf = (n: Pick<News, 'title' | 'summary'>) => TOPICS.find(([, re]) => re.test(n.title))?.[0] ?? TOPICS.find(([, re]) => re.test(n.summary))?.[0] ?? 'Economy';

/* Words that are company names but also everyday words: never matched on their own. */
const COMMON = new Set(['india', 'indian', 'bank', 'the', 'and', 'power', 'steel', 'energy', 'finance', 'capital', 'life', 'general', 'national', 'state', 'united', 'global', 'industries', 'international', 'motors', 'oil', 'gas', 'housing', 'home', 'gold', 'trent', 'bharat', 'hindustan', 'sun', 'star', 'max', 'apollo', 'tata', 'adani', 'jindal', 'bajaj', 'mahindra', 'birla', 'reliance', 'godrej', 'larsen', 'asian', 'eicher', 'dr', 'new', 'first', 'prime', 'super', 'royal', 'sky', 'amber', 'delta', 'alpha', 'pi', 'ion', 'abb', 'can', 'it', 'us', 'all', 'one', 'via', 'kei', 'acc', 'idea', 'swan', 'mrf', 'ola', 'nlc']);
const LEGAL = /\s+(ltd\.?|limited|corporation|corp\.?|company|co\.?|\(india\))$/i;
/** Match rules (written, conservative): an exact ticker of 4+ capital letters in the headline; or the company's
 *  full short name (first two words when the first is a common word) for companies of ₹20,000 cr and above. */
export function makeMatcher(stocks: Stock[]) {
  const names: [RegExp, string][] = [];
  const tickers = new Map<string, string>();
  for (const s of stocks) {
    if (/^[A-Z]{4,}$/.test(s.sym) && !COMMON.has(s.sym.toLowerCase())) tickers.set(s.sym, s.sym);
    if ((s.mcap ?? 0) < 20000) continue;
    const clean = s.name.replace(LEGAL, '').replace(LEGAL, '').trim();
    const words = clean.split(/\s+/).filter(Boolean);
    if (!words.length) continue;
    const first = words[0].toLowerCase().replace(/[^a-z0-9&]/g, '');
    const key = COMMON.has(first) || first.length < 4 ? words.slice(0, 2).join(' ') : words[0];
    if (key.split(' ').length === 1 && COMMON.has(key.toLowerCase())) continue;
    if (key.length < 4) continue;
    names.push([new RegExp(`\\b${key.replace(/[.*+?^${}()|[\]\\&]/g, (m) => '\\' + m)}\\b`, 'i'), s.sym]);
  }
  return (n: Pick<News, 'title'>): string[] => {
    const found = new Set<string>();
    for (const w of n.title.match(/\b[A-Z]{4,}\b/g) ?? []) if (tickers.has(w)) found.add(w);
    for (const [re, sym] of names) if (re.test(n.title)) found.add(sym);
    return [...found].slice(0, 3);
  };
}

/** Today is an India-market brief. The wider feed remains available in News Desk.
 * Known listed companies and explicit Indian-market cues outrank global macro. */
export function todayNews(news: News[], match: (n: News) => string[], now?: number): News[] {
  const india = /\b(india(?:n)?|nifty|sensex|gdp growth in india|rbi|sebi|nse|bse|rupee|fii|dii|mumbai|dalal street)\b/i;
  const markets = /\b(earnings|rates?|inflation|futures|stocks?|markets?|bond yields?|tariffs?|opec|brent|forex|equities|crude prices?|central bank)\b/i;
  const global = /\b(fed|wall street|global|dollar|brent|opec|nasdaq|treasury|ecb|china)\b/i;
  const lifestyle = /\b(mansion|celebrity|lifestyle|vacation|royal wedding|celebrity home)\b/i;
  return news.filter(n => now == null || (n.at <= now && now - n.at <= 72 * 3600_000)).map(n => ({ n, rank: lifestyle.test(n.title) ? 0 : match(n).length ? 3 : india.test(n.title) && (markets.test(n.title) || topicOf(n) !== 'Economy' || /\b(nifty|rbi|sebi|rupee|sensex|fii|dii)\b/i.test(n.title)) ? 2 : global.test(n.title) && markets.test(n.title) ? 1 : 0 }))
    .filter(x => x.rank > 0).sort((a, b) => b.rank - a.rank || b.n.at - a.n.at).map(x => x.n);
}

/* ── trips: conditions you set on a stock, checked against every live price ── */
export function tripState(t: Trip, px: number | null, pct: number | null) {
  if (!fin(px)) return { hit: false, gap: null as number | null, known: false };
  if (t.kind === 'above') return { hit: px >= t.level, gap: (t.level / px - 1) * 100, known: true };
  if (t.kind === 'below') return { hit: px <= t.level, gap: (px / t.level - 1) * 100, known: true };
  if (!fin(pct)) return { hit: false, gap: null, known: false };
  return { hit: Math.abs(pct) >= t.level, gap: t.level - Math.abs(pct), known: true };
}
export const tripLabel = (t: Trip) => t.kind === 'move' ? `moves ${t.level}% in a day` : `${t.kind === 'above' ? 'rises above' : 'falls below'} ₹${t.level.toLocaleString('en-IN')}`;
export function parseTrips(v: unknown): Trip[] {
  if (!Array.isArray(v)) return [];
  const ids = new Set<string>(), levels = new Set<string>();
  return v.filter((t): t is Trip => !!t && typeof t.id === 'string' && typeof t.sym === 'string' && ['above', 'below', 'move'].includes(t.kind) && fin(t.level) && t.level > 0).filter(t => {
    const condition = JSON.stringify([t.sym, t.kind, t.level]);
    if (ids.has(t.id) || levels.has(condition)) return false;
    ids.add(t.id); levels.add(condition);
    return true;
  }).slice(0, 50);
}

/* ── market session (IST) ── */
export function istParts(now: number) {
  const d = new Date(now + 330 * 60_000);
  return { day: d.getUTCDay(), mins: d.getUTCHours() * 60 + d.getUTCMinutes() };
}
/** Morning edition before 12:00 IST, evening edition from 15:30 IST; the middle of the day is the midday read. */
export function editionOf(now: number): 'Morning' | 'Midday' | 'Evening' {
  const { mins } = istParts(now);
  return mins < 720 ? 'Morning' : mins < 930 ? 'Midday' : 'Evening';
}

/* ── breadth and movers from whatever prices are known (live first, else the screen) ── */
export function breadth(stocks: Stock[], live: Map<string, LiveQ>) {
  let up = 0, down = 0, flat = 0;
  for (const s of stocks) { const p = quoteOf(s, live.get(s.sym)).pct; if (!fin(p)) continue; if (p > 0.05) up++; else if (p < -0.05) down++; else flat++; }
  return { up, down, flat, n: up + down + flat };
}
export function movers(stocks: Stock[], live: Map<string, LiveQ>, minMcap = 5000, k = 5) {
  const rows = stocks.filter((s) => (s.mcap ?? 0) >= minMcap).map((s) => ({ s, ...quoteOf(s, live.get(s.sym)) })).filter((r) => fin(r.pct));
  rows.sort((a, b) => (b.pct as number) - (a.pct as number));
  return { up: rows.slice(0, k).filter((r) => (r.pct as number) > 0), down: rows.slice(-k).reverse().filter((r) => (r.pct as number) < 0) };
}
/** Sector medians of the day's move: the median is used so one outlier cannot paint a whole sector. */
export function sectors(stocks: Stock[], live: Map<string, LiveQ>) {
  const by = new Map<string, number[]>();
  for (const s of stocks) { if (!s.sector) continue; const p = quoteOf(s, live.get(s.sym)).pct; if (!fin(p)) continue; (by.get(s.sector) ?? by.set(s.sector, []).get(s.sector)!).push(p); }
  const med = (a: number[]) => { const b = [...a].sort((x, y) => x - y); const m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
  return [...by].filter(([, a]) => a.length >= 5).map(([name, a]) => ({ name, n: a.length, median: med(a) })).sort((a, b) => b.median - a.median);
}

/* ── the Home feed: cards about you, ranked by a stated rule ── */
export type Card =
  | { kind: 'trip'; trip: Trip; px: number; score: number }
  | { kind: 'mover'; sym: string; pct: number; score: number }
  | { kind: 'news'; news: News; syms: string[]; score: number }
  | { kind: 'results'; sym: string; date: string; score: number };
/** Score: a tripped condition 100; a name you follow moving ≥2% scores 50 + |move|×5; news naming a name you follow
 *  40, decaying 1 point an hour; results due within 7 days 30 − days. Highest first, at most 12 cards. */
export function feedCards(o: { watch: string[]; trips: Trip[]; stocks: Map<string, Stock>; live: Map<string, LiveQ>; news: News[]; match: (n: News) => string[]; now: number }): Card[] {
  const cards: Card[] = [];
  const w = new Set(o.watch);
  for (const t of o.trips) {
    const s = o.stocks.get(t.sym); if (!s) continue;
    const q = quoteOf(s, o.live.get(t.sym));
    if (fin(q.px) && tripState(t, q.px, q.pct).hit) cards.push({ kind: 'trip', trip: t, px: q.px, score: 100 });
  }
  for (const sym of w) {
    const s = o.stocks.get(sym); if (!s) continue;
    const q = quoteOf(s, o.live.get(sym));
    if (fin(q.pct) && Math.abs(q.pct) >= 2) cards.push({ kind: 'mover', sym, pct: q.pct, score: 50 + Math.abs(q.pct) * 5 });
    if (s.next) { const days = Math.round((Date.parse(s.next + 'T00:00:00Z') - o.now) / 86_400_000); if (days >= 0 && days <= 7) cards.push({ kind: 'results', sym, date: s.next, score: 30 - days }); }
  }
  for (const n of o.news.slice(0, 40)) {
    const syms = o.match(n).filter((x) => w.has(x));
    if (syms.length) cards.push({ kind: 'news', news: n, syms, score: 40 - (o.now - n.at) / 3_600_000 });
  }
  return cards.sort((a, b) => b.score - a.score).slice(0, 12);
}

/* ── the story: the morning/evening brief as 5–7 slides, each from one rule ── */
export type Slide =
  | { kind: 'open'; title: string; nifty: { px: number; pct: number | null } | null; up: number; down: number }
  | { kind: 'sectors'; top: { name: string; median: number }[]; bottom: { name: string; median: number }[] }
  | { kind: 'movers'; up: { sym: string; name: string; pct: number }[]; down: { sym: string; name: string; pct: number }[] }
  | { kind: 'yours'; rows: { sym: string; pct: number | null }[] }
  | { kind: 'world'; rows: { name: string; pct: number | null; px: number | null }[] }
  | { kind: 'news'; items: News[] };
export function storySlides(o: { now: number; nifty: { px: number; pct: number | null } | null; stocks: Stock[]; live: Map<string, LiveQ>; watch: string[]; world: { name: string; pct: number | null; px: number | null }[]; news: News[] }): Slide[] {
  const b = breadth(o.stocks, o.live);
  const ed = editionOf(o.now);
  const slides: Slide[] = [{ kind: 'open', title: `${ed} brief`, nifty: o.nifty, up: b.up, down: b.down }];
  const sec = sectors(o.stocks, o.live);
  if (sec.length >= 4) slides.push({ kind: 'sectors', top: sec.slice(0, 3), bottom: sec.slice(-3).reverse() });
  const mv = movers(o.stocks, o.live, 10000, 4);
  const lite = (r: { s: Stock; pct: number | null }) => ({ sym: r.s.sym, name: r.s.name, pct: r.pct as number });
  if (mv.up.length || mv.down.length) slides.push({ kind: 'movers', up: mv.up.map(lite), down: mv.down.map(lite) });
  const by = new Map(o.stocks.map((s) => [s.sym, s]));
  const yours = o.watch.map((sym) => { const s = by.get(sym); return s ? { sym, pct: quoteOf(s, o.live.get(sym)).pct } : null; }).filter((x): x is { sym: string; pct: number | null } => !!x).slice(0, 6);
  if (yours.length) slides.push({ kind: 'yours', rows: yours });
  if (o.world.length) slides.push({ kind: 'world', rows: o.world.slice(0, 5) });
  if (o.news.length) slides.push({ kind: 'news', items: o.news.slice(0, 3) });
  return slides;
}

/* ── search: prefix on symbol first, then word-start in the name, larger companies first ── */
export function search(stocks: Stock[], q: string, k = 12): Stock[] {
  const t = q.trim().toUpperCase(); if (!t) return [];
  const score = (s: Stock) => s.sym === t ? 0 : s.sym.startsWith(t) ? 1 : new RegExp(`\\b${t.replace(/[^A-Z0-9 &]/g, '')}`).test(s.name.toUpperCase()) ? 2 : s.name.toUpperCase().includes(t) ? 3 : 9;
  return stocks.map((s) => [score(s), s] as const).filter(([n]) => n < 9).sort((a, b) => a[0] - b[0] || (b[1].mcap ?? 0) - (a[1].mcap ?? 0)).slice(0, k).map(([, s]) => s);
}

export const fmt = {
  px: (v: number | null | undefined, dp = 2) => (fin(v) ? v.toLocaleString('en-IN', { minimumFractionDigits: dp, maximumFractionDigits: dp }) : '—'),
  pct: (v: number | null | undefined, dp = 2) => (fin(v) ? `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(dp)}%` : '—'),
  cr: (v: number | null | undefined) => (fin(v) ? (v >= 100000 ? `₹${(v / 100000).toFixed(2)} lakh cr` : `₹${Math.round(v).toLocaleString('en-IN')} cr`) : '—'),
  ago: (ms: number, now: number) => { const m = Math.max(0, Math.round((now - ms) / 60000)); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; },
};
export const tone = (v: number | null | undefined) => (fin(v) ? (v > 0.05 ? 'up' : v < -0.05 ? 'down' : 'flat') : 'flat');
