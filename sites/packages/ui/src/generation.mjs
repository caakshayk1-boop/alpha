/** Generations: the family's freshness rule (sites/DESIGN.md) made mechanical. A surface either shows live data,
 *  or shows its date and knows how old it is. Every nightly dataset is a generation: the page was built from one,
 *  and a newer one may since have been published. This module is the shared decision — which generation is
 *  newer, where a probe payload carries its date, and what the designed superseded note says. It never invents
 *  a date: an unreadable generation is null, and a null comparison leaves the built page standing exactly as
 *  built (the gate fix's rule, generalised). The DOM and the fetch live in generation-live.mjs. */

const DAY = /^(\d{4})-(\d{2})-(\d{2})/;

/** A value normalised to the ISO day it names ('2026-12-03'), or null. Timestamps slice to their day; a date
 *  that does not exist (month 13, 30 February) is refused, never rounded into a real one. */
export function isoDay(v) {
  if (typeof v !== 'string') return null;
  const m = DAY.exec(v.trim());
  if (!m) return null;
  const t = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const d = new Date(t);
  if (d.getUTCFullYear() !== Number(m[1]) || d.getUTCMonth() !== Number(m[2]) - 1 || d.getUTCDate() !== Number(m[3])) return null;
  return m[0];
}

/** Which generation a surface should defer to: 'live' only when the probed generation is dated strictly later
 *  than the built one. Equal is the build's own generation; older is a stale answer and is refused; either
 *  side unreadable is null — no verdict, the build stands. */
export function pickGeneration(buildIso, liveIso) {
  const b = isoDay(buildIso), l = isoDay(liveIso);
  if (b == null || l == null) return null;
  return l > b ? 'live' : 'build';
}

/** The date at a dot path in a probe payload ('date', 'gate.date', 'days[-1].day'). A missing hop, an empty
 *  array or an undated value is null. */
export function extractGeneration(payload, path) {
  if (payload == null || typeof path !== 'string' || !path) return null;
  let cur = payload;
  for (const seg of path.split('.')) {
    const m = /^([^[\]]+)(?:\[(-?\d+)\])?$/.exec(seg);
    if (!m) return null;
    cur = cur?.[m[1]];
    if (m[2] !== undefined) {
      if (!Array.isArray(cur)) return null;
      const i = Number(m[2]);
      cur = cur[i < 0 ? cur.length + i : i];
    }
    if (cur == null) return null;
  }
  return isoDay(cur);
}

/** The first dated string field in a file's head, trying keys in order ('{"as_of": "2026-12-01", …}'). For
 *  probes that read a file's head instead of parsing it whole (a ledger's as_of sits in its first bytes).
 *  A key whose value is not a dated string does not count; the next key is tried. */
export function extractGenerationFromText(text, keys) {
  if (typeof text !== 'string' || !Array.isArray(keys)) return null;
  for (const key of keys) {
    if (typeof key !== 'string' || !key) continue;
    const re = new RegExp(`"${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"\\s*:\\s*"([^"]+)"`);
    const m = re.exec(text);
    const date = m ? isoDay(m[1]) : null;
    if (date) return { key, date };
  }
  return null;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** '3 Dec 2026' — the family's long date (each site's longDate, en-IN with a short month), for note text the
 *  runtime composes in the browser. Null for an undated value. */
export function longDay(iso) {
  const d = isoDay(iso);
  if (!d) return null;
  const [, y, mo, da] = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d);
  return `${Number(da)} ${MONTHS[Number(mo) - 1]} ${y}`;
}

/** The designed superseded sentence: both generations named, in the data's own dates, and nothing else —
 *  no figure from the newer generation is ever stated by a page that does not carry it. */
export function supersededNote(noun, buildIso, liveIso) {
  const b = longDay(buildIso), l = longDay(liveIso);
  if (!b || !l || typeof noun !== 'string' || !noun) return null;
  return `A newer ${noun} was published for the close of ${l}. This page still shows the ${b} edition.`;
}
