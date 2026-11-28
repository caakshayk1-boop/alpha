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

async function get(url, timeout = 5000) {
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
