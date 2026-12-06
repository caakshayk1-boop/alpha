/** Cards-or-table toggle for wide tables at phone widths (mobile app-view layer, 6 Dec 2026).
 *  Markup: a [data-ct] wrapper holding a .ct-bar with two buttons ([data-ct-show="cards"|"table"])
 *  and the two panels ([data-ct-panel]). CSS does the rest: the bar exists only at phone widths,
 *  the cards lead there, the table leads everywhere else. This script only flips the hidden state
 *  and the pressed state; with no JS the phone still gets the cards (every figure is in them) and
 *  the desktop still gets the table. Re-entry guarded for ClientRouter page swaps. */
export function initCardTables(scope = document) {
  for (const wrap of scope.querySelectorAll('[data-ct]:not([data-ct-ready])')) {
    const buttons = [...wrap.querySelectorAll('[data-ct-show]')];
    const panels = new Map([...wrap.querySelectorAll('[data-ct-panel]')].map((p) => [p.dataset.ctPanel, p]));
    if (!buttons.length || panels.size < 2) continue;
    const show = (which) => {
      for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.ctShow === which));
      for (const [name, panel] of panels) panel.hidden = name !== which;
    };
    for (const b of buttons) b.addEventListener('click', () => show(b.dataset.ctShow));
    wrap.dataset.ctReady = '';
  }
}
