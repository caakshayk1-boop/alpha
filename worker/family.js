// /api/family (28 Nov 2026): the four askakshay products and the market day each one's own data describes, read from what each
// product publishes about itself. Nothing is estimated: a product that does not answer is "not reached", and a date that cannot be
// read is null. The browser judges current / behind with the hub's own session calendar (src/lib/status.ts), so the hub, its
// /status/ page and this block can never disagree about what "current" means.
//
//   Rulebook  lockedfree.askakshay.com/data/freshness.json   the rows of its own /status/ page, as data
//   Tripwire  tripwire.askakshay.com/data/freshness.json   asOf per file
//   ApexPro   apexpro.askakshay.com/                 reachability; its company data IS Alpha's daily screen (apps/apexpro/worker.mjs /api/screen)
//   Alpha     this Worker's screen feed              the session the screen describes

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const day = (s) => (typeof s === 'string' && ISO.test(s.slice(0, 10)) ? s.slice(0, 10) : null);

/** A product's own freshness file ({ files: [{ id, asOf, cadence? }] }, Rulebook and Tripwire publish the same shape) reduced to the
 *  datasets the hub shows, in the order given, labelled here. A missing or malformed date stays null. Pure. */
export function parseFreshness(j, labels) {
  const files = Array.isArray(j?.files) ? j.files : [];
  return Object.entries(labels).flatMap(([id, label]) => {
    const f = files.find((x) => x?.id === id);
    return f ? [{ label, asOf: day(f.asOf), cadence: f.cadence === 'weekly' ? 'weekly' : 'daily' }] : [];
  });
}
const RULEBOOK = { feed: 'Daily feed', ledger: 'Paper ledger' };
const TRIPWIRE = { screen: 'Daily screen', signals: 'Rule triggers' };

// Local previews only: this sandbox's Worker cannot resolve the sibling sites, so `wrangler dev --var FAMILY_MIRROR:<origin>`
// points these reads at scripts/family-mirror.mjs, which serves the tools' real published files. Never set in production.
let MIRROR = '';
export function useMirror(origin) { MIRROR = typeof origin === 'string' && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin) ? origin : ''; }
async function get(url, timeout = 5000) {
  if (MIRROR) url = url.replace(/^https:\/\//, `${MIRROR}/`);
  try { return await fetch(url, { headers: { accept: 'text/html,application/json' }, signal: AbortSignal.timeout(timeout), cf: { cacheTtl: 300 } }); } catch { return null; }
}

/** Everything the block shows, with the time it was read. `screenAsOf` is the session Alpha's screen describes (null when unread). */
export async function readFamily(screenAsOf) {
  const [rb, tw, ap] = await Promise.all([
    get('https://lockedfree.askakshay.com/data/freshness.json'),
    get('https://tripwire.askakshay.com/data/freshness.json'),
    get('https://apexpro.askakshay.com/'),
  ]);
  const rbRows = rb?.ok ? parseFreshness(await rb.json().catch(() => null), RULEBOOK) : [];
  const twRows = tw?.ok ? parseFreshness(await tw.json().catch(() => null), TRIPWIRE) : [];
  const screen = { label: 'Daily screen', asOf: day(screenAsOf), cadence: 'daily' };
  return {
    ok: true,
    read_at: new Date().toISOString(),
    products: [
      { id: 'alpha', reached: true, datasets: [screen] },
      { id: 'rulebook', reached: !!rb?.ok, datasets: rbRows },
      { id: 'tripwire', reached: !!tw?.ok, datasets: twRows },
      { id: 'apexpro', reached: !!ap?.ok, datasets: ap?.ok ? [{ ...screen, label: 'Daily screen (read from Alpha)' }] : [] },
    ],
  };
}

// ── /api/hub (30 Nov 2026): what Rulebook and Tripwire each published at their last run, for Alpha's "From the tools" panel on
// Today and the "In the tools" line on company pages (docs/family/PLAN.md, step 1). Read from the files each tool already
// publishes until it publishes /data/hub.json. Nothing is estimated: a tool that does not answer is { reached: false }, and a
// field that cannot be read is null.

const SCREEN_LABEL = { piotroski: 'Piotroski F-score', 'magic-formula': 'Magic Formula', 'quality-momentum': 'Quality and momentum', 'conservative-quality': 'Conservative quality' };
const label = (id) => SCREEN_LABEL[id] ?? String(id).replace(/[-_]+/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
const SYM = /^[A-Z0-9&-]{1,20}$/;

/** Tripwire's rule book (its /data/signals.json): the market gate and the open or pending setups. Pure. */
export function parseTripwire(j) {
  if (!j || typeof j !== 'object' || !j.gate || !Array.isArray(j.signals)) return null;
  const live = j.signals.filter((s) => s && SYM.test(String(s.sym ?? '')) && (s.status === 'open' || s.status === 'pending'));
  const checks = Array.isArray(j.gate.checks) ? j.gate.checks : [];
  const setups = live.map((s) => ({ sym: s.sym, setup: typeof s.setup === 'string' ? s.setup : null, status: s.status, date: day(s.date) }));
  return {
    asOf: day(j.data_through),
    gate: { on: j.gate.on === true, passed: Number.isInteger(j.gate.passed) ? j.gate.passed : null, of: checks.length || null, date: day(j.gate.date) },
    count: live.length,
    items: setups.slice(0, 5),
    bySym: Object.fromEntries(setups.map((s) => [s.sym, s])),
  };
}

/** Tripwire's public ledger (its /api/ledger, tripwire-ledger/1): the latest recorded night (how many rules wrote entries, how many entries,
 *  from how many eligible companies) and how many entries are open or awaiting confirmation now. This is what the active rules did; the
 *  Swing feed (/data/signals.json) is a separate rule book with its own gate. Counts that cannot be read are null, never zero. Pure. */
/** The Tripwire rules that are running; everything else in its public ledger is kept there as record only. */
export const TW_ACTIVE = new Set(['MOM', 'QLT']);
export function parseLedger(j) {
  const L = j && typeof j === 'object' && j.ledger ? j.ledger : j;
  if (!L || L.schema !== 'tripwire-ledger/1' || !Array.isArray(L.days) || !L.days.length || !L.outcomes || typeof L.outcomes !== 'object') return null;
  const last = [...L.days].sort((a, b) => String(a.asOf).localeCompare(String(b.asOf))).at(-1);
  const eng = Object.entries(last.engines ?? {}).filter(([k, e]) => TW_ACTIVE.has(k) && e && Number.isInteger(e.picked)).map(([, e]) => e);
  // Active rules only (28 Dec 2026): a retired rule (Short-Term, Steady uptrend) and the shadow books are left out, as on Tripwire itself.
  const live = Array.isArray(L.picks) ? new Set(L.picks.filter((p) => p && TW_ACTIVE.has(p.engine) && !L.voided?.[p.id]).map((p) => p.id)) : null;
  const outs = Object.entries(L.outcomes).filter(([id]) => !live || live.has(id)).map(([, o]) => o);
  const count = (st) => outs.filter((o) => o && o.status === st).length;
  return {
    asOf: day(last.asOf),
    rules: eng.length || null,
    fired: eng.filter((e) => e.picked > 0).length,
    entries: eng.reduce((a, e) => a + e.picked, 0),
    eligible: eng.length ? Math.max(...eng.map((e) => (Number.isInteger(e.eligible) ? e.eligible : 0))) || null : null,
    open: count('open'),
    pending: count('pending'),
    closed: count('closed'),
  };
}

/** Rulebook's snapshot (its /data/snapshot.json): which screens ran on which close, and the ledger's date. Pure. */
export function parseRulebook(j) {
  if (!j || typeof j !== 'object' || !Array.isArray(j.screens)) return null;
  return {
    asOf: day(j.close),
    ledger: day(j.ledger?.date),
    screens: j.screens.filter((s) => s && s.id).map((s) => ({ id: String(s.id), label: label(s.id), run: day(s.latestRun) })),
  };
}

/** Any tool's /data/hub.json (askakshay-hub/1): its headline, up to five items and what it says about each company. Hrefs must be
 *  on an askakshay.com host; symbols must look like symbols; texts are trimmed to 160 characters. Pure. */
const SAFE_HREF = /^https:\/\/[a-z0-9-]+\.askakshay\.com\//;
export function parseHubFile(j, tool) {
  if (!j || j.schema !== 'askakshay-hub/1' || j.tool !== tool || typeof j.headline !== 'string') return null;
  const text = (t) => (typeof t === 'string' && t.trim() ? t.trim().slice(0, 160) : null);
  const items = (Array.isArray(j.items) ? j.items : []).filter((i) => i && SYM.test(String(i.sym ?? '')) && text(i.text) && SAFE_HREF.test(String(i.href ?? '')))
    .slice(0, 5).map((i) => ({ sym: i.sym, text: text(i.text), asOf: day(i.asOf), href: i.href }));
  const bySym = {};
  for (const [sym, lines] of Object.entries(j.bySym && typeof j.bySym === 'object' ? j.bySym : {})) {
    if (!SYM.test(sym) || !Array.isArray(lines)) continue;
    const ok = lines.filter((l) => l && text(l.text) && SAFE_HREF.test(String(l.href ?? ''))).slice(0, 4).map((l) => ({ text: text(l.text), href: l.href }));
    if (ok.length) bySym[sym] = ok;
  }
  return { asOf: day(j.asOf), headline: text(j.headline), items, bySym };
}

/** Tripwire's paper book headline (its /data/book.json): the positions the book holds, which is what Tripwire's own pages count. Pure. */
export function parseBook(j) {
  if (!j || j.schema !== 'tripwire-book/1' || !Number.isInteger(j.open)) return null;
  return { open: j.open, awaiting: Number.isInteger(j.awaiting) ? j.awaiting : null, closes: Number.isInteger(j.closes) ? j.closes : null };
}

export async function readHub() {
  const [tw, rb, rbh, twl, twb] = await Promise.all([
    get('https://tripwire.askakshay.com/data/signals.json'),
    get('https://lockedfree.askakshay.com/data/snapshot.json'),
    get('https://lockedfree.askakshay.com/data/hub.json'),
    get('https://tripwire.askakshay.com/api/ledger', 8000),
    get('https://tripwire.askakshay.com/data/book.json'),
  ]);
  const read = async (r, parse) => (r?.ok ? parse(await r.json().catch(() => null)) : null);
  const [t, b, bh, l0, bk] = await Promise.all([read(tw, parseTripwire), read(rb, parseRulebook), read(rbh, (j) => parseHubFile(j, 'rulebook')), read(twl, parseLedger), read(twb, parseBook)]);
  /* The open and waiting counts are the paper book's (Tripwire's own pages), not the research record's observations. Without the book file they are left out. */
  const l = l0 ? { ...l0, open: bk ? bk.open : null, pending: bk ? bk.awaiting : null } : null;
  return { ok: true, read_at: new Date().toISOString(), tripwire: { reached: !!tw?.ok, data: t, ledger: l }, rulebook: { reached: !!rb?.ok, data: b, hub: bh } };
}
