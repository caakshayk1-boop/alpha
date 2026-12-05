/** The evidence model (blueprint §4 Rule 5 + §7 W-03 + §13): every consequential figure carries its
 *  evidence with it — the claim, the observed value, the comparison it was published beside, the method
 *  the surface itself states, the source, the data date, the coverage and the caveat. A record is built
 *  ONLY from strings the publishing surface already prints (its figures, its citations, its method
 *  prose): this module validates and carries them, it never derives, formats or invents a value.
 *  Pure and DOM-free, so the contract is testable without a browser; the drawer controller
 *  (components/evidence-drawer.mjs) is the only browser side. */

/** The query parameter the drawer's deep link lives in: ?evidence=<record id>. */
export const EVIDENCE_PARAM = 'evidence';

/** The drawer's field order — the blueprint's chain: claim → observed → comparison → method →
 *  source → date → coverage → caveat. Source and date render as the drawer's foot (the family's
 *  citation line); the rest render as labelled rows, in this order, when the record carries them. */
export const EVIDENCE_ROWS = [
  ['value', 'Observed value'],
  ['comparison', 'In comparison'],
  ['method', 'How it is worked out'],
  ['coverage', 'Coverage'],
  ['caveat', 'Worth knowing'],
];

const str = (v) => (typeof v === 'string' && v.trim() !== '' ? v : null);

/** A source link is only ever one the surface itself could print: a same-origin path or an https URL.
 *  Anything else is dropped, never repaired — a link the data did not carry is not invented here. */
const href = (v) => (typeof v === 'string' && (v.startsWith('/') || v.startsWith('https://')) ? v : null);

/** Normalise one raw record. Returns null when the record cannot make a claim — an id, a claim, an
 *  observed value and a source are the minimum an evidence record may exist with; every other field
 *  is optional and simply absent when the surface did not publish it (missing stays missing). */
export function evidenceRecord(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = str(raw.id), claim = str(raw.claim), value = str(raw.value), source = str(raw.source);
  if (!id || !claim || !value || !source) return null;
  const rec = { id, claim, value, source };
  const comparison = str(raw.comparison); if (comparison) rec.comparison = comparison;
  const method = str(raw.method); if (method) rec.method = method;
  const date = str(raw.date); if (date) rec.date = date;
  const coverage = str(raw.coverage); if (coverage) rec.coverage = coverage;
  const caveat = str(raw.caveat); if (caveat) rec.caveat = caveat;
  const sourceHref = href(raw.sourceHref); if (sourceHref) rec.sourceHref = sourceHref;
  return rec;
}

/** Normalise a raw records array (e.g. parsed from the drawer's data attribute): valid records only,
 *  first record wins on a duplicate id — a drawer never shows two evidences under one name. */
export function evidenceRecords(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const out = [];
  for (const item of raw) {
    const rec = evidenceRecord(item);
    if (rec && !seen.has(rec.id)) { seen.add(rec.id); out.push(rec); }
  }
  return out;
}

export function evidenceById(records, id) {
  return records.find((r) => r.id === id) ?? null;
}

/** The evidence id a URL asks for, or null. Reads the query string only — the fragment belongs to
 *  the family's card deep links (#card-id) and is never read or written here. */
export function evidenceIdFromUrl(url) {
  try {
    const u = typeof url === 'string' ? new URL(url, 'https://evidence.invalid') : url;
    return u.searchParams.get(EVIDENCE_PARAM) || null;
  } catch { return null; }
}

/** The URL with the evidence id set (a record opened) or removed (null — the drawer closed).
 *  Every other parameter and the fragment are preserved exactly: the drawer shares the address
 *  with the screen's filters and the cards' deep links and must not disturb either. */
export function urlWithEvidence(url, id) {
  const u = new URL(url, 'https://evidence.invalid');
  if (id) u.searchParams.set(EVIDENCE_PARAM, id);
  else u.searchParams.delete(EVIDENCE_PARAM);
  return typeof url === 'string' && !/^[a-z][a-z0-9+.-]*:/i.test(url)
    ? `${u.pathname}${u.search}${u.hash}`
    : u.toString();
}
