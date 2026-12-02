/** Shared open-position desk; sorting does not change paper results or fetch prices. */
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

export function initPositionTables(scope = document) {
  for (const view of scope.querySelectorAll('[data-position-view]:not([data-position-ready])')) {
    const table = view.querySelector('[data-position-table]'), body = table?.tBodies[0];
    const bar = view.querySelector('[data-pos-controls]'), search = view.querySelector('[data-pos-search]');
    const methods = view.querySelector('[data-pos-method]'), results = view.querySelector('[data-pos-result]'), reset = view.querySelector('[data-pos-clear]');
    const status = view.querySelector('[data-pos-count]'), empty = view.querySelector('[data-pos-empty]');
    if (!body || !bar || !search || !methods || !results || !reset || !status || !empty) continue;

    const rows = [...body.querySelectorAll('[data-pos-row]')].map((row, index) => ({ row, index,
      cells: new Map([...row.querySelectorAll('[data-pos-key]')].map(cell => [cell.dataset.posKey, cell])),
      terms: (row.dataset.posTerms ?? '').normalize('NFKC').toLocaleLowerCase('en'),
      method: row.dataset.posMethod ?? '' }));
    if (!rows.length) continue;
    const buttons = [...table.querySelectorAll('button[data-pos-head]')];
    const entries = [...new Set(rows.map(x => x.method).filter(Boolean))].sort(collator.compare);
    for (const value of entries) { const opt = document.createElement('option'); opt.value = value; opt.textContent = value; methods.append(opt); }
    methods.disabled = entries.length <= 1;
    let column = '', type = '', direction = '';
    let activeSort = false;
    function apply(reorder = true) {
      const query = search.value.trim().normalize('NFKC').toLocaleLowerCase('en').split(/\s+/).filter(Boolean);
      let count = 0;
      for (const x of rows) {
        const net = x.cells.get('netAmount')?.dataset.posSort;
        const result = !net || !Number.isFinite(Number(net)) ? 'unknown' : Number(net) > 0 ? 'up' : Number(net) < 0 ? 'down' : 'flat';
        x.row.hidden = (methods.value !== '' && x.method !== methods.value)
          || (results.value !== '' && results.value !== result) || query.some(term => !x.terms.includes(term));
        if (!x.row.hidden) count++;
      }
      const label = `${count} of ${rows.length} ${rows.length === 1 ? 'position' : 'positions'}`;
      if (label !== status.textContent) status.textContent = label;
      empty.hidden = count > 0;
      reset.disabled = !(column || search.value || methods.value || results.value);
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
        for (const b of buttons) b.closest('th')?.removeAttribute('aria-sort');
        button.closest('th')?.setAttribute('aria-sort', direction);
        apply();
      });
    }
    search.addEventListener('input', () => apply(false));
    methods.addEventListener('change', () => apply(false));
    results.addEventListener('change', () => apply(false));
    reset.addEventListener('click', () => {
      search.value = ''; methods.value = ''; results.value = ''; column = '';
      for (const b of buttons) b.closest('th')?.removeAttribute('aria-sort');
      apply();
      search.focus();
    });
    new MutationObserver((records) => {
      if (activeSort || !records.some(x => (column && x.target.dataset.posKey === column) || (results.value && x.target.dataset.posKey === 'netAmount'))) return;
      activeSort = true;
      requestAnimationFrame(() => { activeSort = false; if (column || results.value) apply(!!column); });
    }).observe(body, { subtree: true, attributes: true, attributeFilter: ['data-pos-sort'] });
    apply(false);
    view.dataset.positionReady = '';
    bar.hidden = false;
  }
}
