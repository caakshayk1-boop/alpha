/** The command palette's behaviour: filter the shell-supplied destinations and verbs, move with the keyboard,
 *  open with Enter. A real <dialog> holds focus and returns it on close. No results is a designed state, not
 *  a void. Verbs (widget revival item 22) perform actions the page itself already offers — pressing its own
 *  control, or dispatching PALETTE_ACTION_EVENT for the widget that owns the action — and a verb whose
 *  `requires` selector matches nothing in the document is never offered: no dead menu items. */

/** The event a palette verb dispatches on window; the owning widget listens for its own action name. */
export const PALETTE_ACTION_EVENT = 'family:palette-action';

function itemsOf(dlg) {
  try {
    const v = JSON.parse(dlg.dataset.items ?? '[]');
    return Array.isArray(v) ? v.filter((x) => x && typeof x.title === 'string'
      && (typeof x.href === 'string' || (x.action && (typeof x.action.click === 'string' || typeof x.action.event === 'string')))) : [];
  } catch { return []; }
}

export function filterPaletteItems(items, query) {
  const t = query.trim().toLowerCase();
  if (!t) return items.slice();
  return items.filter((x) => x.title.toLowerCase().includes(t) || (x.hint ?? '').toLowerCase().includes(t));
}

/** Whether a palette item can act in this document: destinations always can; a verb only when what it needs
 *  is on the page — its stated `requires` selector, or for a click verb its own target. `has` is injected
 *  (a selector → boolean probe) so the rule is testable without a DOM. */
export function paletteItemAvailable(item, has) {
  if (!item.action) return true;
  const need = item.requires ?? item.action.click;
  return !need || has(need);
}

export function availablePaletteItems(items, has) {
  return items.filter((item) => paletteItemAvailable(item, has));
}

export function initPalettes(scope = document) {
  for (const dlg of scope.querySelectorAll('[data-palette]:not([data-palette-ready])')) {
    dlg.dataset.paletteReady = '';
    const input = dlg.querySelector('[data-palette-input]');
    const list = dlg.querySelector('[data-palette-list]');
    if (!input || !list) continue;
    const items = itemsOf(dlg);
    const available = () => availablePaletteItems(items, (sel) => { try { return !!document.querySelector(sel); } catch { return false; } });
    let hits = available(), active = 0;

    function render() {
      list.replaceChildren();
      let lastGroup = null;
      hits.forEach((item, i) => {
        if (item.group && item.group !== lastGroup) {
          lastGroup = item.group;
          const h = document.createElement('p');
          h.className = 'palette-group'; h.textContent = item.group;
          list.append(h);
        }
        const opt = document.createElement('div');
        opt.className = 'palette-item'; opt.setAttribute('role', 'option'); opt.id = `${dlg.id}-opt-${i}`;
        opt.setAttribute('aria-selected', String(i === active));
        const b = document.createElement('b'); b.textContent = item.title;
        opt.append(b);
        if (item.action) { const tag = document.createElement('small'); tag.className = 'palette-verb'; tag.textContent = 'Action'; opt.append(tag); }
        if (item.hint) { const s = document.createElement('small'); s.textContent = item.hint; opt.append(s); }
        opt.addEventListener('mouseenter', () => { active = i; mark(); });
        opt.addEventListener('click', () => go(item));
        list.append(opt);
      });
      if (!hits.length) {
        const p = document.createElement('p');
        p.className = 'palette-msg';
        p.textContent = 'Nothing on this site matches that. Try a section name — Book, Record, Rules.';
        list.append(p);
      }
      input.setAttribute('aria-activedescendant', hits[active] ? `${dlg.id}-opt-${active}` : '');
    }
    function mark() {
      [...list.querySelectorAll('.palette-item')].forEach((el, i) => el.setAttribute('aria-selected', String(i === active)));
      input.setAttribute('aria-activedescendant', hits[active] ? `${dlg.id}-opt-${active}` : '');
    }
    function go(item) {
      if (!item) return;
      if (item.action?.click) {
        const el = document.querySelector(item.action.click);
        close();
        el?.click();
        return;
      }
      if (item.action?.event) {
        const name = item.action.event;
        close();
        window.dispatchEvent(new CustomEvent(PALETTE_ACTION_EVENT, { detail: name }));
        return;
      }
      if (item.href) window.location.href = item.href;
    }
    function open() {
      if (!dlg.open) { input.value = ''; hits = available(); active = 0; render(); dlg.showModal(); }
      window.setTimeout(() => input.focus(), 0);
    }
    function close() { if (dlg.open) dlg.close(); }

    for (const btn of scope.querySelectorAll(`[data-palette-open="${dlg.id.replace('-dialog', '')}"]`)) {
      btn.addEventListener('click', open);
    }
    dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });
    dlg.addEventListener('close', () => {
      const btn = scope.querySelector(`[data-palette-open="${dlg.id.replace('-dialog', '')}"]`);
      btn?.focus?.();
    });
    input.addEventListener('input', () => { hits = filterPaletteItems(available(), input.value); active = 0; render(); });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); active = Math.min(active + 1, hits.length - 1); mark(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); active = Math.max(active - 1, 0); mark(); }
      else if (e.key === 'Enter') { e.preventDefault(); go(hits[active]); }
    });
    // Router-safe global keys (Wave 4): the window listener is registered once for the whole session and
    // always dispatches to the controller of the dialog currently in the document. Re-initialising after
    // a client-side navigation replaces the controller instead of stacking listeners that point at
    // detached dialogs (which threw on showModal and left the palette dead).
    paletteControllers.set(dlg.id, { dlg, open, close });
    if (!paletteKeysBound) {
      paletteKeysBound = true;
      window.addEventListener('keydown', (e) => {
        const t = e.target;
        const typing = t instanceof HTMLElement && (/INPUT|TEXTAREA|SELECT/.test(t.tagName) || t.isContentEditable);
        for (const c of paletteControllers.values()) {
          if (!c.dlg.isConnected) continue;
          if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); c.dlg.open ? c.close() : c.open(); }
          else if (e.key === '/' && c.dlg.dataset.slash === 'true' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); c.open(); }
        }
      });
    }
  }
}
const paletteControllers = new Map();
let paletteKeysBound = false;
