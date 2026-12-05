// /api/feed-date's extractor: the dates a nightly feed carries about itself, read from its text. The screen is
// 2.5 MB and is never parsed whole for a date: its generation fields sit in the file's head (built_on,
// generated_at, the breadth block's as_of, price_date), and they are located in the text — the shard's method
// (worker/index.js). Funds is small enough to parse, and its date is the newest NAV date it carries: the date
// the funds page itself prints. A feed that cannot be read yields nulls, never an invented date.

const dayOf = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : null);
const stampOf = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v) ? v : null);

/** The first `"key": "value"` in the text, optionally only after an anchor string. Null when absent. */
function field(text, key, after) {
  const from = after ? Math.max(0, text.indexOf(after)) : 0;
  const m = new RegExp(`"${key}"\\s*:\\s*"([^"]+)"`).exec(text.slice(from));
  return m ? m[1] : null;
}

export function extractFeedDate(name, text) {
  const out = { date: null, built_on: null, generated_at: null };
  if (typeof text !== 'string' || !text) return out;
  out.built_on = dayOf(field(text, 'built_on'));
  out.generated_at = stampOf(field(text, 'generated_at'));
  if (name === 'screen') {
    // The breadth block's as_of is the close the edition describes (the first as_of after "breadth"); a row's own
    // as_of later in the file must never be mistaken for it, so the search is anchored, with price_date as fallback.
    out.date = dayOf(field(text, 'as_of', '"breadth"')) ?? dayOf(field(text, 'price_date')) ?? dayOf(field(text, 'as_of'));
    return out;
  }
  if (name === 'funds') {
    try {
      const j = JSON.parse(text);
      const dates = (Array.isArray(j?.categories) ? j.categories : [])
        .flatMap((c) => (Array.isArray(c?.funds) ? c.funds : []).map((f) => dayOf(f?.nav_date)))
        .filter(Boolean).sort();
      out.date = dates.at(-1) ?? null;
      out.generated_at = stampOf(j?.generated_at) ?? out.generated_at;
      return out;
    } catch { return { date: null, built_on: null, generated_at: null }; }
  }
  if (name === 'regime') { out.date = dayOf(field(text, 'date', '"today"')) ?? dayOf(field(text, 'date')); return out; }
  if (name === 'barometer') { out.date = dayOf(field(text, 'nifty_date', '"today"')) ?? dayOf(field(text, 'date', '"today"')); return out; }
  out.date = dayOf(field(text, 'as_of')) ?? dayOf(field(text, 'price_date')) ?? dayOf(out.generated_at) ?? dayOf(field(text, 'updated')) ?? dayOf(field(text, 'date'));
  return out;
}
