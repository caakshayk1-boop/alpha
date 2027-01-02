/** Shared open-position desk; sorting does not change paper results or fetch prices. */
import { saveVerified } from '../storage.mjs';

const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

export function comparePositionValues(a, b, numeric, direction) {
  const parse = (v) => v == null || v === '' || (numeric && !Number.isFinite(Number(v))) ? null : numeric ? Number(v) : v;
  const aa = parse(a), bb = parse(b);
  if (aa == null) return bb == null ? 0 : 1;
  if (bb == null) return -1;
  return (numeric ? aa - bb : collator.compare(aa, bb)) * (direction === 'descending' ? -1 : 1);
}

export function openNetPercent(net, entry, qty) {
  const basis = entry * qty;
  return [net, entry, qty, basis].every(Number.isFinite) && entry > 0 && qty > 0
    ? net / basis * 100 : null;
}

export function setPositionSort(cell, value) {
  if (cell == null) return;
  const next = typeof value === 'number' && Number.isFinite(value) || typeof value === 'string' ? String(value) : '';
  if (cell.dataset.posSort !== next) cell.dataset.posSort = next;
}

const VIEW_VERSION = 1;
export const POSITION_QUERY_LIMIT = 120;
const RESULTS = ['', 'up', 'down', 'flat', 'unknown'];

/** Only known UI choices are restored; obsolete options safely fall back to defaults. */
export function parsePositionView(text, methods, columns) {
  if (typeof text !== 'string' || text.length > 2048) return null;
  let data;
  try { data = JSON.parse(text); } catch { return null; }
  if (!data || typeof data !== 'object' || Array.isArray(data) || data.version !== VIEW_VERSION) return null;
  const sort = columns.includes(data.column) && ['ascending', 'descending'].includes(data.direction);
  return {
    query: typeof data.query === 'string' ? data.query.slice(0, POSITION_QUERY_LIMIT) : '',
    method: methods.includes(data.method) ? data.method : '',
    result: RESULTS.includes(data.result) ? data.result : '',
    column: sort ? data.column : '',
    direction: sort ? data.direction : '',
  };
}

/** The watch list: row ids (symbols) starred on this device, kept apart from the saved view so a view never carries
 *  stars with it. Anything malformed reads as an empty list — a broken store must never hide a position. */
export function parseWatchList(text) {
  if (typeof text !== 'string' || text.length > 8192) return [];
  let data;
  try { data = JSON.parse(text); } catch { return []; }
  if (!Array.isArray(data)) return [];
  return [...new Set(data.filter((x) => typeof x === 'string' && x.length > 0 && x.length <= 64))];
}

export function toggleWatch(list, id) {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}

export function positionSearchShortcut(event) {
  if (event.key !== '/' || event.defaultPrevented || event.repeat || event.isComposing
      || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return false;
  const path = event.composedPath?.() ?? [event.target];
  return !path.some(el => el?.isContentEditable || el?.closest?.('input, select, textarea, [role="textbox"], [role="combobox"], [role="spinbutton"], [role="listbox"]'));
}

export function initPositionTables(scope = document) {
  for (const view of scope.querySelectorAll('[data-position-view]:not([data-position-ready])')) {
    const table = view.querySelector('[data-position-table]'), body = table?.tBodies[0];
    const bar = view.querySelector('[data-pos-controls]'), search = view.querySelector('[data-pos-search]');
    const methods = view.querySelector('[data-pos-method]'), results = view.querySelector('[data-pos-result]'), reset = view.querySelector('[data-pos-clear]');
    const save = view.querySelector('[data-pos-save]'), clear = view.querySelector('[data-pos-forget]'), feedback = view.querySelector('[data-pos-note]');
    const storageKey = view.dataset.positionViewKey;
    const status = view.querySelector('[data-pos-count]'), empty = view.querySelector('[data-pos-empty]');
    if (!body || !bar || !search || !methods || !results || !reset || !status || !empty) continue;

    const rows = [...body.querySelectorAll('[data-pos-row]')].map((row, index) => ({ row, index,
      cells: new Map([...row.querySelectorAll('[data-pos-key]')].map(cell => [cell.dataset.posKey, cell])),
      terms: (row.dataset.posTerms ?? '').normalize('NFKC').toLocaleLowerCase('en'),
      method: row.dataset.posMethod ?? '' }));
    if (!rows.length) continue;
    const defaultEmpty = empty.textContent;
    const rowId = (x) => x.cells.get('symbol')?.dataset.posSort ?? String(x.index);
    let watched = new Set(), watchOnly = null;
    if (view.dataset.positionWatch) {
      try { watched = new Set(parseWatchList(window.localStorage.getItem(view.dataset.positionWatch))); } catch { watched = new Set(); }
      watchOnly = view.querySelector('[data-pos-watch-toggle]');
      for (const x of rows) {
        const host = x.row.querySelector('th');
        if (!host) continue;
        const id = rowId(x);
        const star = document.createElement('button');
        star.type = 'button'; star.className = 'pos-star';
        star.setAttribute('aria-label', `Watch ${id}`);
        const paint = () => { const on = watched.has(id); star.setAttribute('aria-pressed', String(on)); star.textContent = on ? '★' : '☆'; };
        paint();
        star.addEventListener('click', () => {
          watched = new Set(toggleWatch([...watched], id));
          saveVerified(view.dataset.positionWatch, JSON.stringify([...watched]), window.localStorage); /* a verified save; the filter still works for this page view */
          paint(); apply(false);
        });
        host.append(star);
      }
      watchOnly?.addEventListener('change', () => apply(false));
    }
    const colsBox = view.querySelector('[data-pos-cols]');
    if (colsBox) {
      const heads = [...table.querySelectorAll('thead th')];
      heads.forEach((th, i) => {
        if (i === 0) return; // the sticky first column always stays
        const item = document.createElement('label');
        const box = document.createElement('input');
        box.type = 'checkbox'; box.checked = true;
        item.append(box, document.createTextNode(th.textContent.trim().replace(/\s+/g, ' ')));
        box.addEventListener('change', () => {
          for (const row of table.rows) { const cell = row.cells[i]; if (cell) cell.style.display = box.checked ? '' : 'none'; }
        });
        colsBox.append(item);
      });
      if (colsBox.childElementCount) colsBox.hidden = false;
    }
    /* Cards mode (opt-in, data-pos-cards): at phone widths the table's own rows restyle into
       labelled cards (position-table.css) — the same DOM, so live quotes, filtering, sorting and
       the column picker keep working on the cards exactly as on the table. This block only labels
       each cell with its column heading and builds the Cards / As a table toggle. */
    if (view.hasAttribute('data-pos-cards')) {
      const heads = [...table.querySelectorAll('thead th')];
      const labelOf = (th) => (th?.querySelector('button')?.textContent ?? th?.textContent ?? '').trim().replace(/\s+/g, ' ');
      for (const x of rows) {
        [...x.row.cells].forEach((cell, i) => { if (i > 0 && heads[i]) cell.dataset.label = labelOf(heads[i]); });
      }
      const bar = document.createElement('div');
      bar.className = 'pos-cards-bar';
      bar.setAttribute('role', 'group');
      bar.setAttribute('aria-label', 'How to read the positions');
      const mk = (mode, text, pressed) => {
        const b = document.createElement('button');
        b.type = 'button'; b.textContent = text; b.setAttribute('aria-pressed', String(pressed));
        b.addEventListener('click', () => {
          if (mode === 'table') view.dataset.posAsTable = ''; else delete view.dataset.posAsTable;
          for (const o of bar.querySelectorAll('button')) o.setAttribute('aria-pressed', String(o === b));
        });
        return b;
      };
      bar.append(mk('cards', 'Cards', true), mk('table', 'As a table', false));
      view.querySelector('.pos-scroll')?.before(bar);
    }
    const buttons = [...table.querySelectorAll('button[data-pos-head]')];
    const entries = [...new Set(rows.map(x => x.method).filter(Boolean))].sort(collator.compare);
    for (const value of entries) { const opt = document.createElement('option'); opt.value = value; opt.textContent = value; methods.append(opt); }
    methods.disabled = entries.length <= 1;
    let column = '', type = '', direction = '';
    let activeSort = false, store = null;
    if (save && clear && feedback && storageKey) {
      try {
        store = window.localStorage;
        const raw = store.getItem(storageKey);
        const value = parsePositionView(raw, entries, buttons.map(b => b.dataset.posHead));
        const saved = raw != null; clear.disabled = !saved;
        if (value) {
          search.value = value.query; methods.value = value.method; results.value = value.result;
          column = value.column; direction = value.direction;
          type = buttons.find(b => b.dataset.posHead === column)?.dataset.posType ?? '';
          feedback.textContent = 'Saved view loaded from this browser.';
        } else if (saved) {
          feedback.textContent = 'Saved view not recognized. Clear it or save a new one.';
        }
      } catch { store = null; }
      save.addEventListener('click', () => {
        /* "View saved" is claimed only when the shared verified save read the value back (P0-5):
           storage that silently drops the write now earns the failure sentence, not the claim. */
        const text = JSON.stringify({ version: VIEW_VERSION, query: search.value.slice(0, POSITION_QUERY_LIMIT), method: methods.value, result: results.value, column, direction });
        if (store && saveVerified(storageKey, text, store)) {
          clear.disabled = false;
          feedback.textContent = 'View saved in this browser.';
        } else feedback.textContent = 'Could not save this view. Your current filters still work.';
      });
      clear.addEventListener('click', () => {
        try {
          if (!store) throw new Error();
          store.removeItem(storageKey);
          clear.disabled = true; save.focus();
          feedback.textContent = 'Saved view cleared. The current view is unchanged.';
        } catch { feedback.textContent = 'Could not clear the saved view. Your current filters are unchanged.'; }
      });
    }
    search.maxLength = POSITION_QUERY_LIMIT;
    search.setAttribute('aria-keyshortcuts', '/');
    document.addEventListener('keydown', event => {
      if (!positionSearchShortcut(event) || bar.hidden) return;
      event.preventDefault();
      search.focus();
    });
    function announceSort() {
      for (const button of buttons) {
        const heading = button.closest('th');
        if (column && button.dataset.posHead === column) heading?.setAttribute('aria-sort', direction);
        else heading?.removeAttribute('aria-sort');
      }
    }
    function apply(reorder = true) {
      const query = search.value.trim().normalize('NFKC').toLocaleLowerCase('en').split(/\s+/).filter(Boolean);
      let count = 0;
      for (const x of rows) {
        const net = x.cells.get('netAmount')?.dataset.posSort;
        const result = !net || !Number.isFinite(Number(net)) ? 'unknown' : Number(net) > 0 ? 'up' : Number(net) < 0 ? 'down' : 'flat';
        x.row.hidden = (methods.value !== '' && x.method !== methods.value)
          || (results.value !== '' && results.value !== result) || query.some(term => !x.terms.includes(term))
          || (watchOnly?.checked && !watched.has(rowId(x)));
        if (!x.row.hidden) count++;
      }
      const label = `${count} of ${rows.length} ${rows.length === 1 ? 'position' : 'positions'}`;
      if (label !== status.textContent) status.textContent = label;
      empty.hidden = count > 0;
      if (count === 0) empty.textContent = watchOnly?.checked
        ? (watched.size ? 'None of your watched positions match the other filters.' : 'You are not watching any positions yet. Star a row to watch it here.')
        : defaultEmpty;
      reset.disabled = !(column || search.value || methods.value || results.value || watchOnly?.checked);
      if (!reorder) return;
      const ordered = [...rows].sort((a, b) =>
        (column ? comparePositionValues(a.cells.get(column)?.dataset.posSort, b.cells.get(column)?.dataset.posSort, type === 'number', direction) : 0) || a.index - b.index);
      if (ordered.every((x, i) => body.rows[i] === x.row)) return;
      // Keep a row's keyboard focus: reparenting the focused item loses focus in some browsers.
      const focused = document.activeElement;
      for (const x of ordered) body.append(x.row);
      if (focused instanceof HTMLElement && body.contains(focused)) focused.focus({ preventScroll: true });
    }
    for (const button of buttons) {
      button.disabled = false;
      button.addEventListener('click', () => {
        const key = button.dataset.posHead;
        direction = column === key ? (direction === 'ascending' ? 'descending' : 'ascending') : (button.dataset.posType === 'number' ? 'descending' : 'ascending');
        column = key; type = button.dataset.posType ?? '';
        announceSort();
        apply();
      });
    }
    search.addEventListener('input', () => apply(false));
    methods.addEventListener('change', () => apply(false));
    results.addEventListener('change', () => apply(false));
    reset.addEventListener('click', () => {
      search.value = ''; methods.value = ''; results.value = ''; column = ''; direction = '';
      if (watchOnly) watchOnly.checked = false;
      announceSort();
      if (feedback) feedback.textContent = clear && !clear.disabled ? 'Current view reset. Your saved view is unchanged.' : '';
      apply();
      search.focus();
    });
    new MutationObserver((records) => {
      if (activeSort || !records.some(x => (column && x.target.dataset.posKey === column) || (results.value && x.target.dataset.posKey === 'netAmount'))) return;
      activeSort = true;
      requestAnimationFrame(() => { activeSort = false; if (column || results.value) apply(!!column); });
    }).observe(body, { subtree: true, attributes: true, attributeFilter: ['data-pos-sort'] });
    announceSort();
    apply(!!column);
    view.dataset.positionReady = '';
    /* on a phone the search stays and the other filters open on request */
    const more = bar.querySelector('[data-pos-filter]');
    more?.addEventListener('click', () => { const open = bar.toggleAttribute('data-open'); more.setAttribute('aria-expanded', String(open)); });
    bar.hidden = false;
  }
}
