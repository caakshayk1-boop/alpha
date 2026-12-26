/* NSE delayed layer on the pages (26 Dec 2026, owner: "connect all 4 ... with NSE MCP").
   Reads Alpha's /api/nse/* (worker/nse.mjs), relayed by each site's Worker. Everything shown here is labelled
   "NSE · delayed 1–3 min" and stays beside, never inside, the ledger figures: no total, mark or row changes because of it.
   NSE's terms: information only, not for trading or commercial use. */
export const NSE_TAG = 'NSE · delayed 1–3 min';
export const NSE_TERMS = 'NSE data is for information only, not for trading. Ledger figures are unchanged.';
export const AGREE_PCT = 0.5;
/** Each page script announces the prices it actually shows with this event: detail { source, quotes: Map sym -> quote }.
 *  Only these are compared, never the raw feed, because a row may reject a quote and keep its ledger mark. */
export const SHOWN_EVENT = 'askakshay:nse-shown';
/** Pure. One page script's announcement replaces that script's earlier one; the comparison uses all scripts' prices. */
export function mergeShown(bySource, detail) {
  if (!(detail?.quotes instanceof Map)) return null;
  bySource.set(detail.source || 'page', detail.quotes);
  const all = new Map();
  for (const m of bySource.values()) for (const [k, v] of m) all.set(k, v);
  return all;
}

const IST = { timeZone: 'Asia/Kolkata' };
/** Pure. ISO time -> "24 Dec, 3:50 pm" in India time, or ''. */
export function istStamp(iso) {
  const d = new Date(iso);
  if (!iso || Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', { ...IST, day: 'numeric', month: 'short' }) + ', ' + d.toLocaleTimeString('en-IN', { ...IST, hour: 'numeric', minute: '2-digit' });
}
export const fmtNum = (v, d = 2) => (Number.isFinite(v) ? v.toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d }) : '—');
export const fmtPct = (v) => (Number.isFinite(v) ? (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(2) + '%' : '—');
export const toneOf = (v) => (!Number.isFinite(v) || v === 0 ? 'flat' : v > 0 ? 'up' : 'down');

/**
 * Pure. Compare the prices a page shows (its own delayed feed) with NSE's.
 * shown: Map sym -> { px }   nse: { sym: { px, t } }   ->  { checked, agree, off: [{ sym, shown, nse, gap }], nseOnly, latest }
 */
export function compareQuotes(symbols, shown, nse, tolerance = AGREE_PCT) {
  const off = []; let checked = 0, agree = 0, nseOnly = 0, latest = '';
  for (const sym of new Set(symbols)) {
    const n = nse?.[sym]; if (!n || !Number.isFinite(n.px)) continue;
    if (n.t && n.t > latest) latest = n.t;
    const s = shown?.get?.(sym);
    if (!s || !Number.isFinite(s.px) || s.px <= 0) { nseOnly++; continue; }
    checked++;
    const gap = (n.px / s.px - 1) * 100;
    if (Math.abs(gap) <= tolerance) agree++; else off.push({ sym, shown: s.px, nse: n.px, gap });
  }
  off.sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap));
  return { checked, agree, off, nseOnly, latest };
}

/**
 * Pure. Compare the ledger's dated closes with NSE's official close for the same day. Only names whose ledger day equals NSE's
 * close date are compared, so a ledger that has not yet run for the latest session is never called wrong.
 * ledger: Map sym -> { px, day }   nse: { sym: { px, close, date } }
 */
export function compareLedger(symbols, ledger, nse, tolerance = AGREE_PCT) {
  const off = []; let checked = 0, agree = 0, day = '';
  for (const sym of new Set(symbols)) {
    const n = nse?.[sym], l = ledger?.get?.(sym);
    if (!n?.close || !l || !Number.isFinite(l.px) || l.px <= 0 || !n.date || l.day !== n.date) continue;
    checked++; day = n.date;
    const gap = (n.px / l.px - 1) * 100;
    if (Math.abs(gap) <= tolerance) agree++; else off.push({ sym, shown: l.px, nse: n.px, gap });
  }
  off.sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap));
  return { checked, agree, off, day };
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const offList = (off, a, b) => off.slice(0, 5).map((o) => `<li><b>${esc(o.sym)}</b><span>${a} ₹${fmtNum(o.shown)} · ${b} ₹${fmtNum(o.nse)}</span><em data-tone="${toneOf(o.gap)}">${fmtPct(o.gap)}</em></li>`).join('');
const shortDay = (d) => (d ? new Date(d + 'T12:00:00+05:30').toLocaleDateString('en-IN', { ...IST, day: 'numeric', month: 'short' }) : '');

/** Pure. The price-check block's inner HTML, or '' when NSE has nothing for these names. `led` is compareLedger's answer. */
export function checkHTML(cmp, total, led = null) {
  const named = cmp.checked + cmp.nseOnly;
  if (!named) return '';
  const head = `<p class="nse-k"><span class="nse-dot" aria-hidden="true"></span>${NSE_TAG}</p>`;
  const when = cmp.latest ? ` NSE's last update ${esc(istStamp(cmp.latest))}.` : '';
  const parts = [head];
  if (cmp.checked) {
    parts.push(`<p class="nse-line"><b>${cmp.agree} of ${cmp.checked}</b> prices shown here match NSE within ${AGREE_PCT}%.${when}</p>`);
    const rows = offList(cmp.off, 'Shown', 'NSE');
    if (rows) parts.push(`<ul class="nse-off" role="list">${rows}</ul>`);
    if (cmp.off.length > 5) parts.push(`<p class="nse-foot">${cmp.off.length - 5} more differ.</p>`);
  }
  if (led?.checked) {
    parts.push(`<p class="nse-line">Ledger close vs NSE's official close, ${esc(shortDay(led.day))}: <b>${led.agree} of ${led.checked}</b> match within ${AGREE_PCT}%.</p>`);
    const rows = offList(led.off, 'Ledger', 'NSE');
    if (rows) parts.push(`<ul class="nse-off" role="list">${rows}</ul>`);
    if (led.off.length > 5) parts.push(`<p class="nse-foot">${led.off.length - 5} more differ.</p>`);
  }
  if (!cmp.checked && !led?.checked) parts.push(`<p class="nse-line">NSE prices for <b>${named} of ${total}</b> open names.${when} There is nothing on this page to compare them with yet.</p>`);
  parts.push(`<p class="nse-foot">${NSE_TERMS}</p>`);
  return parts.join('');
}

/** The ledger's dated marks on the page, read before any live price replaces them: each open row's last-price cell. */
export function readLedger(doc = document) {
  const out = new Map();
  for (const cell of doc.querySelectorAll('[data-pos-key="last"][data-ledger-day], [data-pos-key="last"][data-book-mark]')) {
    const sym = cell.closest('tr')?.dataset.live || cell.dataset.bookQuote;
    const px = Number(cell.dataset.posSort), day = cell.dataset.ledgerDay || cell.dataset.bookMark;
    if (sym && Number.isFinite(px) && px > 0 && /^\d{4}-\d{2}-\d{2}$/.test(day || '')) out.set(sym, { px, day });
  }
  return out;
}

async function getJSON(url, signal) {
  const r = await fetch(url, { signal, headers: { accept: 'application/json' } });
  if (!r.ok) return null;
  return r.json().catch(() => null);
}
/** NSE quotes for up to 150 names, 30 a request (the Worker's limit). Answers { sym: quote } (possibly empty). */
export async function nseQuotes(symbols, signal) {
  const list = [...new Set(symbols)].filter((s) => /^[A-Z0-9&-]{1,20}$/.test(s)).slice(0, 150);
  const out = {}; let answered = false;
  for (let i = 0; i < list.length; i += 30) {
    const j = await getJSON('/api/nse/quotes?s=' + encodeURIComponent(list.slice(i, i + 30).join(',')), signal);
    if (j) answered = true;
    if (j?.quotes) Object.assign(out, j.quotes);
  }
  if (!answered && list.length) throw new Error('NSE did not answer');
  return out;
}

/**
 * Mount the NSE price check into every [data-nse-check] on the page. `symbols` are the open names; `shown` reads the
 * page's own delayed quotes when they change (QUOTE_EVENT carries them). Refreshes every 2 minutes while the page is open.
 * Returns a stop function.
 */
export function mountNseCheck(symbols, { every = 120_000 } = {}) {
  const hosts = [...document.querySelectorAll('[data-nse-check]')];
  const names = [...new Set(symbols)].filter(Boolean);
  if (!hosts.length || !names.length) return () => {};
  const ctl = new AbortController();
  let nse = null, shown = new Map();
  const bySource = new Map();
  const ledger = readLedger();
  const set = (html, state) => { for (const h of hosts) { h.hidden = false; h.dataset.nseState = state; if (h.innerHTML !== html) h.innerHTML = html; } };
  const head = `<p class="nse-k"><span class="nse-dot" aria-hidden="true"></span>${NSE_TAG}</p>`;
  set(head + '<p class="nse-foot">Reading NSE\u2019s prices for the open names\u2026</p>', 'reading');
  const paint = () => {
    if (!nse) return;
    const html = checkHTML(compareQuotes(names, shown, nse), names.length, compareLedger(names, ledger, nse));
    set(html || head + '<p class="nse-foot">NSE had no prices for these names just now. The figures above are unaffected.</p>', html ? 'ok' : 'empty');
  };
  const load = () => nseQuotes(names, ctl.signal).then((q) => { nse = q; paint(); }).catch((e) => { if (e?.name !== 'AbortError' && !nse) set(head + '<p class="nse-foot">NSE did not answer just now. The figures above are unaffected.</p>', 'error'); });
  const onQuotes = (e) => { const all = mergeShown(bySource, e?.detail); if (all) { shown = all; paint(); } };
  document.addEventListener(SHOWN_EVENT, onQuotes);
  load();
  const id = setInterval(() => { if (!document.hidden) load(); }, every);
  return () => { ctl.abort(); clearInterval(id); document.removeEventListener(SHOWN_EVENT, onQuotes); };
}

/** The market card's data: /api/nse/market (see worker/nse-routes.mjs for the shape). */
export const nseMarket = (signal) => getJSON('/api/nse/market', signal).catch(() => null);
