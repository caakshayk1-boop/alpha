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

/** Rulebook's snapshot (its /data/snapshot.json): which screens ran on which close, and the ledger's date. Pure. */
export function parseRulebook(j) {
  if (!j || typeof j !== 'object' || !Array.isArray(j.screens)) return null;
  return {
    asOf: day(j.close),
    ledger: day(j.ledger?.date),
    screens: j.screens.filter((s) => s && s.id).map((s) => ({ id: String(s.id), label: label(s.id), run: day(s.latestRun) })),
  };
}

export async function readHub() {
  const [tw, rb] = await Promise.all([
    get('https://tripwire.askakshay.com/data/signals.json'),
    get('https://lockedfree.askakshay.com/data/snapshot.json'),
  ]);
  const read = async (r, parse) => (r?.ok ? parse(await r.json().catch(() => null)) : null);
  const [t, b] = await Promise.all([read(tw, parseTripwire), read(rb, parseRulebook)]);
  return { ok: true, read_at: new Date().toISOString(), tripwire: { reached: !!tw?.ok, data: t }, rulebook: { reached: !!rb?.ok, data: b } };
}
