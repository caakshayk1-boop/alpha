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
    for (const card of wrap.querySelectorAll('.ct-card:has(> dl)')) fold(card);
    wrap.dataset.ctReady = '';
  }
  clipLists(scope);
}

/** A card folds to one line, name and result, and opens on a tap (2 Jan 2027): ten fields each made a list of forty unreadable. */
let folds = 0;
function fold(card) {
  const top = card.querySelector('.ct-top'), dl = card.querySelector('dl'); if (!top || !dl) return;
  const name = (card.querySelector('.ct-name')?.textContent ?? '').trim(), btn = document.createElement('button');
  dl.id ||= `ct-more-${++folds}`;
  btn.type = 'button'; btn.className = 'ct-open'; btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', dl.id); btn.setAttribute('aria-label', `All figures for ${name}`);
  btn.addEventListener('click', () => btn.setAttribute('aria-expanded', String(card.toggleAttribute('data-open'))));
  card.dataset.fold = ''; card.append(btn);
}

/** Long phone lists (20 Dec 2026): a card list, or any list marked [data-clip="N"], shows its first N items
 *  (10 for card lists) and a "Show all" button as its last row; the rest are in the page, hidden, and one tap
 *  shows them. Short lists are left whole (within two of the limit), and with no JS everything shows. */
export function clipLists(scope = document) {
  for (const list of scope.querySelectorAll('.ct-cards:not([data-clip-ready]), [data-clip]:not([data-clip-ready])')) {
    list.dataset.clipReady = '';
    const keep = Number(list.dataset.clip) || 10;
    const items = [...list.children];
    if (items.length <= keep + 2) continue;
    for (const li of items.slice(keep)) li.hidden = true;
    const row = document.createElement(list.tagName === 'UL' || list.tagName === 'OL' ? 'li' : 'div');
    row.className = 'clip-row';
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'clip-more'; btn.textContent = `Show all ${items.length}`;
    btn.addEventListener('click', () => { for (const li of items) li.hidden = false; row.remove(); items[keep]?.querySelector('a, button, summary')?.focus(); });
    row.append(btn); list.append(row);
  }
}

