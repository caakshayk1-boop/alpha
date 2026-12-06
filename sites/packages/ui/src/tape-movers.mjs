/** The tape's movers segment (AK's directive, 6 Dec 2026): after Brent — the last quote on
 *  every tape in the family — the line continues with the site's own biggest movers, as one
 *  composition parameterised per site: a label item naming the segment's scope, its measure
 *  and its data's own date, then the top five, then the second label and the bottom five.
 *  Alpha appends the screen edition's largest rises and falls (the worker's movers, from the
 *  published screen), Tripwire its paper book's top and bottom five open positions in R,
 *  Rulebook its portfolio's top and bottom five open holdings since entry. This module owns
 *  the ranking and the composition only — never a value: every figure arrives from the
 *  site's own published data, formatted by the site's own formatter, and the label carries
 *  the segment's true as-of. The segments' sources are daily publications (the screen
 *  edition, the nightly ledger, the ledger edition); the tapes re-read their served data on
 *  their existing refresh cycles, so a segment changes when its publication does — the
 *  segment is never stamped with a fresher time than its data carries (tape-state.mjs's
 *  honesty rules, applied to the segment). */

export const SEGMENT_LIMIT = 5;

const dayFmt = new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' });
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** 'Fri 4 Dec' for an ISO calendar day — the tape-state label's own day form. Anything that
 *  is not a calendar day names nothing: an undated segment is never stamped. */
export const segmentDay = (iso) => (typeof iso === 'string' && DAY.test(iso) ? dayFmt.format(new Date(iso + 'T00:00:00Z')).replace(',', '') : '');

export const signOf = (v) => (v > 0 ? 'up' : v < 0 ? 'down' : 'flat');

const finiteRow = (r) => r && typeof r.name === 'string' && r.name !== '' && typeof r.value === 'number' && Number.isFinite(r.value);

/** Rank published rows into the segment's two sides: the top `limit` by value, then the
 *  bottom `limit` of what remains — the two sides never share a name, so a short book shows
 *  each holding once. Ties break by name, so the order is the data's, not the input's.
 *  The bottom side reads worst-first (ascending), the top side best-first (descending). */
export function rankSegment(rows, limit = SEGMENT_LIMIT) {
  const sorted = (Array.isArray(rows) ? rows.filter(finiteRow) : [])
    .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name));
  const top = sorted.slice(0, limit);
  const inTop = new Set(top);
  const bottom = sorted.filter((r) => !inTop.has(r)).slice(-limit).reverse();
  return { top, bottom };
}

/** The segment as an ordered list of paint nodes: [label, items…] per side, a side with no
 *  rows (or no label) omitted whole — a segment never prints a label over nothing. `format`
 *  is the owning site's own value formatter; the node carries its text ready to paint, so
 *  the server paint and the client paint of a segment cannot disagree. */
export function segmentNodes({ top = [], bottom = [], topLabel = '', bottomLabel = '', format = (v) => String(v) } = {}) {
  const nodes = [];
  const side = (rows, label) => {
    if (!Array.isArray(rows) || !rows.length || !label) return;
    nodes.push({ kind: 'label', text: label });
    for (const r of rows) if (finiteRow(r)) nodes.push({ kind: 'item', name: r.name, text: format(r.value), sign: signOf(r.value) });
  };
  side(top, topLabel);
  side(bottom, bottomLabel);
  return nodes;
}
