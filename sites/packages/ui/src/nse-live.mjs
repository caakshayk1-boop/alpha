/* NSE delayed layer on the pages (26 Dec 2026, owner: "connect all 4 ... with NSE MCP").
   Reads Alpha's /api/nse/* (worker/nse.mjs), relayed by each site's Worker. Everything shown here is labelled
   "NSE · delayed 1–3 min" and stays beside, never inside, the ledger figures: no total, mark or row changes because of it.
   NSE's terms: information only, not for trading or commercial use. */
import { QUOTE_EVENT } from './nse-quotes.mjs';
export const NSE_TAG = 'NSE · delayed 1–3 min';
export const NSE_TERMS = 'NSE data is for information only, not for trading. Ledger figures are unchanged.';
export const AGREE_PCT = 0.5;
/** Pages whose prices do not go through attachTradeQuotes (Tripwire's Book) announce what they show with this event. */
export const SHOWN_EVENT = 'askakshay:nse-shown';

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

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** Pure. The price-check block's inner HTML, or '' when NSE has nothing for these names. */
export function checkHTML(cmp, total) {
  const named = cmp.checked + cmp.nseOnly;
  if (!named) return '';
  const head = `<p class="nse-k"><span class="nse-dot" aria-hidden="true"></span>${NSE_TAG}</p>`;
  const when = cmp.latest ? ` NSE's last update ${esc(istStamp(cmp.latest))}.` : '';
  let line;
  if (cmp.checked) line = `<p class="nse-line"><b>${cmp.agree} of ${cmp.checked}</b> open names match NSE within ${AGREE_PCT}%.${when}</p>`;
  else line = `<p class="nse-line">NSE prices for <b>${named} of ${total}</b> open names.${when} The page's own quotes are not showing, so there is nothing to compare yet.</p>`;
  const rows = cmp.off.slice(0, 5).map((o) => `<li><b>${esc(o.sym)}</b><span>Shown ₹${fmtNum(o.shown)} · NSE ₹${fmtNum(o.nse)}</span><em data-tone="${toneOf(o.gap)}">${fmtPct(o.gap)}</em></li>`).join('');
  const more = cmp.off.length > 5 ? `<p class="nse-foot">${cmp.off.length - 5} more differ.</p>` : '';
  return head + line + (rows ? `<ul class="nse-off" role="list">${rows}</ul>` : '') + more + `<p class="nse-foot">${NSE_TERMS}</p>`;
}

async function getJSON(url, signal) {
  const r = await fetch(url, { signal, headers: { accept: 'application/json' } });
  if (!r.ok) return null;
  return r.json().catch(() => null);
}
/** NSE quotes for up to 150 names, 50 a request. Answers { sym: quote } (possibly empty). */
export async function nseQuotes(symbols, signal) {
  const list = [...new Set(symbols)].filter((s) => /^[A-Z0-9&-]{1,20}$/.test(s)).slice(0, 150);
  const out = {}; let answered = false;
  for (let i = 0; i < list.length; i += 50) {
    const j = await getJSON('/api/nse/quotes?s=' + encodeURIComponent(list.slice(i, i + 50).join(',')), signal);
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
export function mountNseCheck(symbols, { event = QUOTE_EVENT, every = 120_000 } = {}) {
  const hosts = [...document.querySelectorAll('[data-nse-check]')];
  const names = [...new Set(symbols)].filter(Boolean);
  if (!hosts.length || !names.length) return () => {};
  const ctl = new AbortController();
  let nse = null, shown = new Map(window.__paperQuoteState?.quotes ?? []);
  const set = (html, state) => { for (const h of hosts) { h.hidden = false; h.dataset.nseState = state; if (h.innerHTML !== html) h.innerHTML = html; } };
  const head = `<p class="nse-k"><span class="nse-dot" aria-hidden="true"></span>${NSE_TAG}</p>`;
  set(head + '<p class="nse-foot">Reading NSE\u2019s prices for the open names\u2026</p>', 'reading');
  const paint = () => {
    if (!nse) return;
    const html = checkHTML(compareQuotes(names, shown, nse), names.length);
    set(html || head + '<p class="nse-foot">NSE had no prices for these names just now. The figures above are unaffected.</p>', html ? 'ok' : 'empty');
  };
  const load = () => nseQuotes(names, ctl.signal).then((q) => { nse = q; paint(); }).catch((e) => { if (e?.name !== 'AbortError' && !nse) set(head + '<p class="nse-foot">NSE did not answer just now. The figures above are unaffected.</p>', 'error'); });
  const onQuotes = (e) => { if (e?.detail?.quotes instanceof Map) { shown = e.detail.quotes; paint(); } };
  document.addEventListener(event, onQuotes);
  document.addEventListener(SHOWN_EVENT, onQuotes);
  load();
  const id = setInterval(() => { if (!document.hidden) load(); }, every);
  return () => { ctl.abort(); clearInterval(id); document.removeEventListener(event, onQuotes); document.removeEventListener(SHOWN_EVENT, onQuotes); };
}

/** The market card's data: /api/nse/market (see worker/nse-routes.mjs for the shape). */
export const nseMarket = (signal) => getJSON('/api/nse/market', signal).catch(() => null);
