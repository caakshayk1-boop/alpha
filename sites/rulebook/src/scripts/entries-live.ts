// Live marks for the open entries (a file, never inline: the CSP). While NSE is open, each [data-live] row's Last, change and result follow
// the delayed quote from Rulebook's own /api/quotes, every 30 s; when it is shut the ledger's close stands and nothing is fetched. A row
// without a usable quote keeps its ledger figures. The arithmetic is the ledger's own (liveMark), so a live row cannot disagree with it.
import { liveMark } from '@rb/livecalls.ts';
import { bookQuote, quoteStamp } from '@rb/quotes.ts';
import { isSession } from '@rb/calendar.ts';
const rows = [...document.querySelectorAll<HTMLTableRowElement>('tr[data-live]')];
const stamp = document.querySelector<HTMLElement>('[data-live-stamp]');
const ist = () => new Date(Date.now() + 5.5 * 3600e3);
const marketOpen = () => { const d = ist(), m = d.getUTCHours() * 60 + d.getUTCMinutes(); return isSession(d.toISOString().slice(0, 10)) && m >= 555 && m <= 930; };
const fmt = (v: number, dp = 2) => v.toLocaleString('en-IN', { minimumFractionDigits: dp, maximumFractionDigits: dp });
const signedRs = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}₹${fmt(Math.abs(v), 0)}`;
const signedPct = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(2)}%`;
const tone = (el: HTMLElement | null, v: number) => { if (!el) return; el.classList.remove('up', 'down', 'flat'); el.classList.add(v > 0 ? 'up' : v < 0 ? 'down' : 'flat'); };
async function pull() {
  if (!rows.length || !marketOpen()) return;
  const syms = [...new Set(rows.map((r) => r.dataset.live!))];
  let latest: number | null = null, painted = 0;
  for (let i = 0; i < syms.length; i += 40) {
    try {
      const r = await fetch(`/api/quotes?s=${encodeURIComponent(syms.slice(i, i + 40).join(','))}`, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(12000) });
      const j = (await r.json()) as { quotes?: Record<string, { px: number; t: number | null }> };
      for (const tr of rows) {
        const q = j.quotes?.[tr.dataset.live!]; if (!bookQuote(q, tr.dataset.close, true)) continue;
        const m = liveMark(Number(tr.dataset.qty), Number(tr.dataset.entry), q.px); if (!m) continue;
        const [last, gross, gpct, net] = ['last', 'gross', 'gpct', 'net'].map((k) => tr.querySelector<HTMLElement>(`[data-c="${k}"]`));
        if (last) last.textContent = fmt(q.px); if (gross) { gross.textContent = signedRs(m.gross); tone(gross, m.gross); }
        if (gpct) { gpct.textContent = signedPct(m.grossPct); tone(gpct, m.grossPct); } if (net) { net.textContent = signedRs(m.net); tone(net, m.net); }
        tr.classList.add('is-live'); painted++; if (q.t && (latest == null || q.t > latest)) latest = q.t;
      }
    } catch { /* the ledger figures stand */ }
  }
  if (stamp) stamp.textContent = painted ? `${painted} of ${rows.length} rows follow delayed prices. ${quoteStamp(latest)}.` : 'Delayed prices could not be read just now; every row shows its ledger close.';
}
pull(); setInterval(pull, 30000);
