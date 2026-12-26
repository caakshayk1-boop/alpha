import { mountNseCheck, SHOWN_EVENT } from './nse-live.mjs';
import { clearPriceGlow, glowPrice, PAPER_QUOTE_REFRESH_MS, phaseNote, quoteChannel, quoteStamp, QUOTE_EVENT, siteQuotes } from './nse-quotes.mjs';

export function attachTradeQuotes(site, paint) {
  const prices = [...document.querySelectorAll('[data-quote-symbol]')];
  const symbols = prices.map(el => el.dataset.quoteSymbol);
  const tradeRows = [...document.querySelectorAll('tr[data-live][data-entry],tr[data-live][data-pnl-id]')];
  for (const row of tradeRows) symbols.push(row.dataset.live);
  // NSE's own delayed prices, beside (never inside) the figures: a match count for the open names on the page (nse-live.mjs).
  const stopNse = mountNseCheck([...symbols, ...[...document.querySelectorAll('tr[data-live]')].map(row => row.dataset.live)].filter(Boolean));
  if (!symbols.length) return stopNse;
  const last = new WeakMap();
  const closePreview = true;
  const subscribe = quoteChannel(() => siteQuotes(site, symbols), PAPER_QUOTE_REFRESH_MS, {closePreview, stream: () => symbols});
  const stopQuotes = subscribe(state => {
    const painted = new Map();
    for (const el of prices) {
      // Position rows use only the mark accepted by the same calculation as the total.
      if (el.closest('[data-pos-row]')) continue;
      const q = state.quotes.get(el.dataset.quoteSymbol);
      const quote = q && (!el.dataset.quoteClose || state.markSession > el.dataset.quoteClose) ? q : null;
      const out = el.querySelector('[data-delayed-price]'), figure = out?.querySelector('[data-quote-figure]'), at = out?.querySelector('[data-quote-at]');
      if (!figure || !at) continue;
      out.hidden = !quote;
      if (!quote) { last.delete(figure); clearPriceGlow(figure); continue; }
      painted.set(el.dataset.quoteSymbol, quote);
      figure.textContent = '₹' + quote.px.toLocaleString('en-IN', {minimumFractionDigits: 2, maximumFractionDigits: 2});
      at.textContent = (quote.pct==null?'':(quote.pct>0?'+':'')+quote.pct.toFixed(2)+'% · ')+(state.phase==='closed'?'Last trade · ':'Delayed · ')+quoteStamp(quote.t);
      glowPrice(figure, last.get(figure), quote.px);
      last.set(figure, quote.px);
    }
    document.dispatchEvent(new CustomEvent(SHOWN_EVENT, { detail: { source: 'figures', quotes: painted } }));
    paint?.(state);
    for (const status of document.querySelectorAll('[data-quote-summary]')) {
      status.textContent = state.phase === 'closed' ? (state.quotes.size?'Market closed · delayed last trades carry their own times.':status.dataset.quoteSummary)
        : state.phase === 'auction' ? phaseNote(state.phase)
        : state.quotes.size ? 'Where shown, delayed prices are unofficial and are not the ledger marks.'
        : 'No delayed quotes available; dated ledger marks are shown.';
    }
    if (document.querySelector('[data-paper-pnl-live]')) window.__paperQuoteState = state;
    document.dispatchEvent(new CustomEvent(QUOTE_EVENT, { detail: state }));
  });
  return () => { stopNse(); stopQuotes?.(); };
}
