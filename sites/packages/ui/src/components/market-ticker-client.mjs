import { GROUPS, normaliseTicker, quoteText, quoteMeta, changeText, direction, tickerDate, quickDate } from './market-ticker.mjs';
import { badgeOf } from '../freshness-badge.mjs';
import { paintBadge } from './freshness-badge-client.mjs';
import { createWidgetMachine, applyWidgetState } from '../widget-state.mjs';

const PERIOD = 120_000;
const root = document.querySelector('[data-market-ticker]');
if (root) {
  const status = root.querySelector('[data-ticker-status]');
  const coverage = root.querySelector('[data-ticker-coverage]');
  const element = (name, text, cls) => {
    const node = document.createElement(name);
    node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };
  const delta = n => {
    const node = element('span', changeText(n), 'market-ticker-direction');
    node.dataset.sign = direction(n);
    return node;
  };
  const line = (a, b) => {
    const box = element('span', '', 'market-ticker-line');
    box.append(a,b);
    return box;
  };
  let timer, active, last = null, since = 0;
  const summary = root.querySelector('summary');
  const badgeLine = root.querySelector('[data-ticker-badge]');
  // The StateBoundary (widget-state.mjs) owns this widget's state; the sentences stay the tape's
  // own. The last-known-good snapshot is the machine's value: a failed refresh re-states the error
  // over it, it never takes the tape down.
  const statusFor = s => {
    if (s.status === 'loading' || s.status === 'idle') return 'Waiting for market data.';
    if (s.status === 'refreshing') return 'Refreshing the market tape.';
    if (s.status === 'error') return s.lastGood !== undefined
      ? 'Refresh unavailable. Showing the last dated snapshot received.'
      : 'Market data is unavailable. No prices are shown.';
    if (s.status === 'success-empty') return 'No dated quotes in this snapshot. Values are withheld, not estimated.';
    return 'Delayed quotes and dated reference rates. Each value shows its own source and time below.';
  };
  const machine = createWidgetMachine({ onState: s => { applyWidgetState(root, s); setText(status, statusFor(s)); } });
  const retry = root.querySelector('[data-ws="retry"]');
  if (retry) retry.addEventListener('click', () => { void refresh(); });
  const quoteRows = new Map();
  // Build the quote rows once. Polling values must not steal focus from a source link.
  for (const [group, rows] of Object.entries(GROUPS)) {
    const list = root.querySelector('[data-ticker-group="' + group + '"]');
    for (const [id, label] of rows) {
      const li = element('li','');
      const figure = element('strong', '—', 'market-ticker-figure');
      const move = delta(null);
      move.hidden = true;
      const amount = element('span','');
      amount.append(figure, document.createTextNode(' '), move);
      const meta = element('small', '', 'market-ticker-meta');
      const stamp = document.createTextNode('Unavailable');
      meta.append(stamp);
      li.append(line(element('span',label),amount), meta);
      list.append(li);
      quoteRows.set(id, {
        label, figure, move, meta, stamp, sourceLink:null, separator:null,
        quick:root.querySelector('[data-ticker-quick="' + id + '"]'),
      });
    }
  }
  const setText = (node, val) => { if (node.textContent !== val) node.textContent = val; };
  const newestStamp = snapshot => {
    let newest = null;
    for (const q of snapshot?.quotes.values() ?? []) if (q.asOf && (newest == null || q.asOf > newest)) newest = q.asOf;
    if (snapshot?.movers?.asOf && (newest == null || snapshot.movers.asOf > newest)) newest = snapshot.movers.asOf;
    return newest;
  };
  const paint = snapshot => {
    for (const [id, row] of quoteRows) {
      const q = snapshot?.quotes.get(id);
      setText(row.figure, [quoteText(q), q?.unit].filter(Boolean).join(' '));
      row.move.hidden = q?.change == null;
      row.move.dataset.sign = direction(q?.change);
      setText(row.move, changeText(q?.change));
      const description = quoteMeta(q);
      if (row.stamp.nodeValue !== description) row.stamp.nodeValue = description;
      const url = q?.value == null ? q?.sourceUrl : null;
      if (url) {
        if (!row.sourceLink) {
          row.sourceLink = element('a','View source','market-ticker-source');
          row.sourceLink.target = '_blank';
          row.sourceLink.rel = 'noopener noreferrer';
          row.separator = document.createTextNode(' · ');
          row.meta.append(row.separator,row.sourceLink);
        }
        if (row.sourceLink.getAttribute('href') !== url) row.sourceLink.href = url;
        row.sourceLink.setAttribute('aria-label', 'View ' + row.label + ' price source: ' + q.source + ' (new tab)');
      } else if (row.sourceLink) {
        if (document.activeElement === row.sourceLink) summary.focus({preventScroll:true});
        row.sourceLink.remove();
        row.separator.remove();
        row.sourceLink = row.separator = null;
      }
      if (row.quick) {
        setText(row.quick.querySelector('[data-ticker-quick-value]'),quoteText(q));
        setText(row.quick.querySelector('[data-ticker-quick-date]'),quickDate(q));
        if (row.quick.title !== description) row.quick.title = description;
      }
    }
    const m = snapshot?.movers;
    coverage.textContent = m
      ? 'Alpha screen · published close ' + tickerDate(m.asOf) + ' · ' + m.coverage.toLocaleString('en-IN') + ' of ' + m.total.toLocaleString('en-IN') + ' screened stocks with matching dated moves.'
      : 'Published-close movers unavailable.';
    for (const side of ['up','down']) {
      const list = root.querySelector('[data-ticker-movers="' + side + '"]');
      const rows = m?.[side] ?? [];
      list.replaceChildren(...rows.map(row => {
        const li = element('li', '');
        li.append(line(element('strong',row.symbol),delta(row.change)));
        return li;
      }));
      if (!rows.length) list.append(element('li',m ? 'None at this close.' : 'Unavailable.'));
    }
    paintBadge(badgeLine, badgeOf({ at: newestStamp(snapshot) }));
  };
  async function refresh() {
    if (document.visibilityState !== 'visible' || active) return;
    since = Date.now();
    machine.start();
    const controller = new AbortController();
    active = controller;
    const timeout = setTimeout(() => controller.abort(), 9000);
    try {
      const r = await fetch('/api/market-ticker', { credentials: 'omit', signal: controller.signal, headers: { Accept:'application/json' } });
      if (!r.ok) throw Error('Ticker unavailable');
      const n = normaliseTicker(await r.json());
      if (!n) throw Error('Unrecognised ticker');
      last = n;
      // Gaps are counted against the panel's own series list, not the payload's: a series the
      // feed omits entirely renders 'Unavailable' in its row, and the state must say so too.
      const defs = Object.values(GROUPS).flatMap(rows => rows.map(([id]) => id));
      const missing = defs.filter(id => n.quotes.get(id)?.value == null);
      machine.succeed(n, {
        valueCount: defs.length - missing.length + (n.movers ? 1 : 0),
        missingCount: missing.length + (n.movers ? 0 : 1),
        isStale: badgeOf({ at: newestStamp(n) }).kind === 'stale',
        reason: 'No dated quotes in this snapshot.',
        missing,
      });
      paint(last);
    } catch {
      machine.fail('Ticker unavailable');
      if (document.visibilityState === 'visible') paint(last);
    } finally {
      clearTimeout(timeout);
      if (active === controller) active = null;
    }
  }
  const start = () => {
    clearInterval(timer);
    if (document.visibilityState !== 'visible') return;
    if (Date.now() - since >= PERIOD) void refresh();
    timer = setInterval(refresh, PERIOD);
  };
  document.addEventListener('visibilitychange', start);
  window.addEventListener('pagehide', () => { clearInterval(timer); active?.abort(); });
  window.addEventListener('pageshow', start);
  start();
}
