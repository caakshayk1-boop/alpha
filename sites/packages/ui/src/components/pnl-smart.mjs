// Smart P&L (24 Dec 2026, owner: "smart PNLs on Rulebook and LockedFree, a smart summary in Radar and Alpha"). Pure: each site
// passes figures it already publishes (its open and booked totals, the per-position values behind them, its groups, its own filed
// curve) and this module only arranges them: the total and what changed, what drove it, how far it sits from its best, and a plain
// read written from those figures alone. Nothing is estimated. Every arrangement is checked back against the parts it came from
// (positions against the open and booked totals, groups against the total, the curve's last point against the figure it files);
// a check that fails is reported, never smoothed over, and a site with a failing check says so where the figures are shown.
import { money, tone } from './paper-pnl.mjs';

const num = (v) => typeof v === 'number' && Number.isFinite(v);
const paise = (v) => Math.round(v * 100);
const add = (vs) => (vs.length && vs.every(num) ? vs.reduce((a, v) => a + paise(v), 0) / 100 : null);
const r2 = (v) => Math.round(v * 100) / 100;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "2026-12-09" -> "9 Dec". */
export const shortDate = (iso) => (typeof iso === 'string' && /^\d{4}-\d{2}-\d{2}/.test(iso) ? `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}` : null);

/** Rupees in words a reader says aloud: ₹1.16 lakh, ₹2.05 crore, ₹29,900 (whole rupees under a lakh). Unsigned. */
export function rupeesShort(v) {
  if (!num(v)) return '—';
  const a = Math.abs(v);
  const two = (x) => x.toFixed(2).replace(/\.00$/, '');
  if (a >= 1e7) return `₹${two(a / 1e7)} crore`;
  if (a >= 1e5) return `₹${two(a / 1e5)} lakh`;
  return `₹${Math.round(a).toLocaleString('en-IN')}`;
}
/** R with its sign, two places: +2.95R, −1.87R. */
export const rText = (v) => (num(v) ? `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(2)}R` : '—');
const signedShort = (v, unit) => (unit === 'R' ? rText(v) : `${v > 0 ? '+' : v < 0 ? '−' : ''}${rupeesShort(v)}`);

/** The largest helpers and drags among positions with a measured value, k of each, largest first. Ties break on the symbol. */
export function drivers(positions, k = 3) {
  const measured = (positions ?? []).filter((p) => num(p?.value) && p.value !== 0);
  const by = (a, b) => Math.abs(b.value) - Math.abs(a.value) || String(a.sym).localeCompare(String(b.sym));
  const pick = (p) => ({ sym: p.sym, group: p.group ?? null, state: p.state, value: r2(p.value), ...(num(p.r) ? { r: r2(p.r) } : {}), ...(p.href ? { href: p.href } : {}) });
  return { up: measured.filter((p) => p.value > 0).sort(by).slice(0, k).map(pick), down: measured.filter((p) => p.value < 0).sort(by).slice(0, k).map(pick) };
}

/** A filed curve's shape: its last point, its best point, how far the last sits below the best, and the deepest fall from any earlier
 *  best (with the dates it ran between). Points are taken in date order; a point without a number is skipped, not treated as zero. */
export function curveStats(points) {
  const pts = (points ?? []).filter((p) => num(p?.value) && typeof p.date === 'string').sort((a, b) => a.date.localeCompare(b.date));
  if (!pts.length) return null;
  let peak = pts[0], worst = { depth: 0, from: pts[0].date, to: pts[0].date }, runPeak = pts[0];
  for (const p of pts) {
    if (p.value > runPeak.value) runPeak = p;
    if (p.value > peak.value) peak = p;
    const depth = r2(p.value - runPeak.value);
    if (depth < worst.depth) worst = { depth, from: runPeak.date, to: p.date };
  }
  const last = pts.at(-1), prev = pts.at(-2) ?? null;
  return { n: pts.length, first: pts[0].date, last: { date: last.date, value: last.value }, prev: prev ? { date: prev.date, value: prev.value } : null,
    peak: { date: peak.date, value: peak.value }, fromPeak: r2(last.value - peak.value), maxDrawdown: worst, points: pts.map((p) => ({ date: p.date, value: p.value })) };
}

/** Rupee or R amounts agree when they match to the paisa (or to 0.01R). */
const agrees = (a, b) => num(a) && num(b) && paise(a) === paise(b);

/** The checks behind every arrangement. Each is { what, ok, detail }; a check whose parts are not all measured is reported as such
 *  (ok null) rather than passed. */
export function checks({ open, booked, positions, groups, curve, total }) {
  const out = [];
  const part = (state, want, label) => {
    const vals = (positions ?? []).filter((p) => p.state === state).map((p) => p.value);
    if (!vals.length && (want?.n ?? 0) === 0) return;
    const got = add(vals);
    out.push(got == null || !num(want?.value) ? { what: label, ok: null, detail: 'Not every position has a measured value, so this total is withheld on the site too.' }
      : { what: label, ok: agrees(got, want.value), detail: agrees(got, want.value) ? `${vals.length} positions add to ${money(want.value)}` : `${vals.length} positions add to ${money(got)}, the total shows ${money(want.value)}` });
  };
  part('open', open, 'Open positions add to the open total');
  part('closed', booked, 'Closed positions add to the booked total');
  if (groups?.length && num(total)) {
    const got = add(groups.map((g) => g.total));
    out.push({ what: 'Groups add to the total', ok: got == null ? null : agrees(got, total), detail: got == null ? 'A group total is withheld.' : `${groups.length} groups add to ${money(got)}` });
  }
  if (curve?.stats && num(curve.target)) {
    const last = curve.stats.last;
    const ok = (curve.kind !== 'total' || last.date === curve.asOf) && (curve.unit === 'R' ? Math.round(last.value * 100) === Math.round(curve.target * 100) : agrees(last.value, curve.target));
    out.push({ what: curve.checkLabel ?? 'The filed curve ends at the figure shown', ok, detail: ok ? `Last filed point ${shortDate(last.date)}: ${signedShort(last.value, curve.unit)}` : `Last filed point ${shortDate(last.date)}: ${signedShort(last.value, curve.unit)}, against ${signedShort(curve.target, curve.unit)} at ${shortDate(curve.asOf)}` });
    if (num(curve.filedMax)) {
      const okDd = Math.round(curve.stats.maxDrawdown.depth * 100) === Math.round(-Math.abs(curve.filedMax) * 100);
      out.push({ what: 'Deepest fall matches the ledger’s own figure', ok: okDd, detail: `${signedShort(curve.stats.maxDrawdown.depth, curve.unit)} here, ${signedShort(-Math.abs(curve.filedMax), curve.unit)} filed` });
    }
  }
  return out;
}

/** The plain read, written only from the figures passed in: what the total is, which part carries it, and where the curve stands.
 *  Up to three short sentences; every number in it is one the widget shows. `short` keeps the first two (for other apps' cards). */
export function readLine(v, short = false) {
  if (!num(v.total)) return 'The total is withheld until every position has a dated value; the parts below show what is measured.';
  const s = [];
  const share = num(v.share) ? ` (${v.share > 0 ? '+' : v.share < 0 ? '−' : ''}${Math.abs(v.share).toFixed(2)}% of the ${rupeesShort(v.capital)} account)` : '';
  const inR = num(v.r?.total) ? ` (${rText(v.r.total)})` : '';
  s.push(`${v.total > 0 ? 'Up' : v.total < 0 ? 'Down' : 'Flat at'} ${rupeesShort(v.total)} in all${share || inR}.`);
  const o = v.open.value, b = v.booked.value;
  if (num(o) && num(b)) {
    const openWord = o > 0 ? `${rupeesShort(o)} ahead` : o < 0 ? `${rupeesShort(o)} under water` : 'level';
    const bookWord = b > 0 ? `booked ${signedShort(b)}` : b < 0 ? `booked a loss of ${rupeesShort(b)}` : 'booked nothing net';
    s.push(Math.sign(o) !== Math.sign(b) && o !== 0 && b !== 0
      ? `Closed trades ${bookWord}, but the ${v.open.n} open ${v.open.n === 1 ? 'one is' : 'ones are'} ${openWord}.`
      : `Closed trades ${bookWord} and the ${v.open.n} open ${v.open.n === 1 ? 'one is' : 'ones are'} ${openWord}.`);
  }
  const c = v.curve?.stats;
  if (!short && c && v.curve.kind === 'total') {
    s.push(c.fromPeak < 0 ? `The book sits ${rupeesShort(c.fromPeak)} below its best close (${signedShort(c.peak.value)} on ${shortDate(c.peak.date)}).` : `The book is at its best close.`);
  }
  return s.join(' ');
}

/** The whole smart view. `input` is the site's own figures (see the sites' lib/pnl-smart.ts); the result is what PnlSmart renders and
 *  what /data/pnl.json carries. */
export function smartPnl(input) {
  const total = add([input.open?.value, input.booked?.value].filter((x) => x !== undefined));
  const totalOk = num(input.open?.value) && num(input.booked?.value) ? total : null;
  const share = num(totalOk) && num(input.capital) && input.capital > 0 ? r2((totalOk * 100) / input.capital) : null;
  const stats = input.curve ? curveStats(input.curve.points) : null;
  const curve = input.curve && stats ? { ...input.curve, stats } : null;
  const v = {
    asOf: input.asOf ?? null, capital: input.capital ?? null, total: totalOk, share,
    open: { n: input.open?.n ?? 0, value: num(input.open?.value) ? input.open.value : null },
    booked: { n: input.booked?.n ?? 0, value: num(input.booked?.value) ? input.booked.value : null },
    day: input.day && num(input.day.value) ? input.day : null,
    r: input.r ?? null, hit: input.hit ?? null, edge: input.edge ?? null, bench: input.bench ?? null,
    drivers: drivers(input.positions, input.k ?? 3),
    groups: (input.groups ?? []).filter((g) => num(g.total)).sort((a, b) => b.total - a.total),
    curve,
  };
  v.checks = checks({ open: v.open, booked: v.booked, positions: input.positions, groups: input.groups, curve: curve && { ...curve, target: curve.target, asOf: input.asOf }, total: totalOk });
  v.ok = v.checks.every((c) => c.ok !== false);
  v.read = readLine(v);
  return v;
}

/** The compact form for other apps (Radar, Alpha, a home card): /data/pnl.json, schema pnl-brief/1. */
export function brief(v, meta) {
  const c = v.curve?.stats;
  const best = v.groups[0], worst = v.groups.at(-1);
  return {
    schema: 'pnl-brief/1', site: meta.site, name: meta.name, href: meta.href ?? null, asOf: v.asOf, unit: '₹', paper: true,
    total: v.total, share: v.share, capital: v.capital, r: v.r?.total ?? null,
    open: v.open, booked: v.booked,
    day: v.day ? { value: r2(v.day.value), label: v.day.label } : null,
    fromPeak: c && v.curve.kind === 'total' ? { value: c.fromPeak, peak: c.peak.value, peakDate: c.peak.date } : null,
    drawdown: c ? { value: c.maxDrawdown.depth, unit: v.curve.unit, from: c.maxDrawdown.from, to: c.maxDrawdown.to, basis: v.curve.label } : null,
    hit: v.hit ? { text: v.hit.text, note: v.hit.note } : null,
    lead: best && best.total > 0 ? { name: best.name, value: best.total } : null,
    drag: worst && worst.total < 0 ? { name: worst.name, value: worst.total } : null,
    up: v.drivers.up[0] ?? null, down: v.drivers.down[0] ?? null,
    read: readLine(v, true), reconciles: v.ok,
    mismatch: v.ok ? null : v.checks.filter((x) => x.ok === false).map((x) => `${x.what}: ${x.detail}`).join(' · '),
    curve: c ? c.points.slice(-60).map((p) => [p.date, p.value]) : [],
    curveUnit: v.curve?.unit ?? null, curveKind: v.curve?.kind ?? null,
  };
}

/** Is this a pnl-brief/1 object another app can show? Checks types only; it never repairs a figure. */
export function isBrief(b) {
  const n = (x) => x === null || num(x);
  return !!b && b.schema === 'pnl-brief/1' && typeof b.name === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(b.asOf ?? '') && n(b.total)
    && b.open && n(b.open.value) && b.booked && n(b.booked.value) && typeof b.read === 'string' && typeof b.reconciles === 'boolean';
}

/** SVG path for a small curve, in a 100 x h box, zero line included when the curve crosses it. */
export function sparkPath(points, h = 32) {
  const vs = points.map((p) => (Array.isArray(p) ? p[1] : p.value)).filter(num);
  if (vs.length < 2) return null;
  const lo = Math.min(0, ...vs), hi = Math.max(0, ...vs), span = hi - lo || 1;
  const y = (v) => r2(h - 2 - ((v - lo) / span) * (h - 4));
  const d = vs.map((v, i) => `${i ? 'L' : 'M'}${r2((i * 100) / (vs.length - 1))} ${y(v)}`).join(' ');
  return { d, zero: lo < 0 && hi > 0 ? y(0) : null, last: { x: 100, y: y(vs.at(-1)) }, tone: tone(vs.at(-1)) };
}

export { money, tone, num as isNum };
