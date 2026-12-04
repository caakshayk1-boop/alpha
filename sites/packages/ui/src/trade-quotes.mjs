import { clearPriceGlow, glowPrice, PAPER_QUOTE_REFRESH_MS, phaseNote, quoteChannel, quoteStamp, QUOTE_EVENT, siteQuotes } from './nse-quotes.mjs';

export function attachTradeQuotes(site, paint) {
  const prices = [...document.querySelectorAll('[data-quote-symbol]')];
  const symbols = prices.map(el => el.dataset.quoteSymbol);
  const tradeRows = [...document.querySelectorAll('tr[data-live][data-entry]')];
  for (const row of tradeRows) symbols.push(row.dataset.live);
  if (!symbols.length) return () => {};
  const last = new WeakMap();
  const closePreview = !!document.querySelector('[data-paper-pnl-live]');
  const subscribe = quoteChannel(() => siteQuotes(site, symbols), PAPER_QUOTE_REFRESH_MS, {closePreview});
  return subscribe(state => {
    for (const el of prices) {
      // Position rows use only the mark accepted by the same calculation as the total.
      if (el.closest('[data-pos-row]')) continue;
      const q = state.phase === 'closed' ? null : state.quotes.get(el.dataset.quoteSymbol);
      const quote = q && (!el.dataset.quoteClose || state.session > el.dataset.quoteClose) ? q : null;
      const out = el.querySelector('[data-delayed-price]'), figure = out?.querySelector('[data-quote-figure]'), at = out?.querySelector('[data-quote-at]');
      if (!figure || !at) continue;
      out.hidden = !quote;
      if (!quote) { last.delete(figure); clearPriceGlow(figure); continue; }
      figure.textContent = '₹' + quote.px.toLocaleString('en-IN', {minimumFractionDigits: 2, maximumFractionDigits: 2});
      at.textContent = 'Delayed · ' + quoteStamp(quote.t);
      glowPrice(figure, last.get(figure), quote.px);
      last.set(figure, quote.px);
    }
    paint?.(state);
    for (const status of document.querySelectorAll('[data-quote-summary]')) {
      status.textContent = state.phase === 'closed' ? status.dataset.quoteSummary
        : state.phase === 'auction' ? phaseNote(state.phase)
        : state.quotes.size ? 'Where shown, delayed prices are unofficial and are not the ledger marks.'
        : 'No delayed quotes available; dated ledger marks are shown.';
    }
    if (closePreview) window.__paperQuoteState = state;
    document.dispatchEvent(new CustomEvent(QUOTE_EVENT, { detail: state }));
  });
}
