// /api/pnl (24 Dec 2026, owner: "a smart P&L summary in Alpha and Radar"): each paper book's own compact P&L, read from what the
// book publishes about itself (/data/pnl.json, schema pnl-brief/1, built from the same view its P&L pages render). Nothing is
// recounted here: a book that does not answer, or answers in another shape, is listed as missing, never estimated. Radar reads this
// route through its Alpha service binding, so both apps show the same figures.
const SOURCES = [
  ['lockedfree', 'https://lockedfree.askakshay.com/data/pnl.json'],
  ['tripwire', 'https://tripwire.askakshay.com/data/pnl.json'],
];
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const n = (x) => x === null || (typeof x === 'number' && Number.isFinite(x));

/** Is this a pnl-brief/1 a card can show as is? Types only; a figure is never repaired. Pure. */
export function isBrief(b) {
  return !!b && b.schema === 'pnl-brief/1' && typeof b.name === 'string' && ISO.test(b.asOf ?? '') && n(b.total) && n(b.share ?? null) && n(b.r ?? null)
    && !!b.open && n(b.open.value) && Number.isInteger(b.open.n) && !!b.booked && n(b.booked.value) && Number.isInteger(b.booked.n)
    && typeof b.read === 'string' && b.read.length <= 600 && typeof b.reconciles === 'boolean' && Array.isArray(b.curve) && b.curve.length <= 120;
}

/** The two books' briefs, in a fixed order, with the names of any that could not be read. `get` is fetch-like. */
export async function readPnl(get = fetch) {
  const got = await Promise.all(SOURCES.map(async ([id, url]) => {
    try {
      const r = await get(url, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(6000), cf: { cacheTtl: 300 } });
      if (!r.ok) return [id, null];
      const b = await r.json();
      return [id, isBrief(b) && b.site === id ? b : null];
    } catch { return [id, null]; }
  }));
  return { schema: 'pnl-books/1', read: new Date().toISOString(), books: got.filter(([, b]) => b).map(([, b]) => b), missing: got.filter(([, b]) => !b).map(([id]) => id) };
}
