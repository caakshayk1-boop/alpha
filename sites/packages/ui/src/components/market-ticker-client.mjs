import { GROUPS, normaliseTicker, quoteText, quoteMeta, changeText, direction, tickerDate } from './market-ticker.mjs';
import { badgeOf } from '../freshness-badge.mjs';
import { tapeState } from '../tape-state.mjs';
import { segmentNodes, segmentDay } from '../tape-movers.mjs';
import { paintBadge } from './freshness-badge-client.mjs';
import { createWidgetMachine, applyWidgetState } from '../widget-state.mjs';

const PERIOD = 15_000;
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
  const stateChip = root.querySelector('[data-ticker-state]');
  let machineStatus = 'idle';
  // The tape's state sentence is the shared judgement (tape-state.mjs): the market's state from
  // the session calendar against the last snapshot's own newest stamp, at view time — a closed
  // market reads Closed with its session date, and Delayed is spoken only for a stale feed
  // in-session. `last` is assigned below before any state can transition.
  const tapeNow = () => tapeState({ stamp: newestStamp(last) });
  const statusFor = s => {
    if (s.status === 'loading' || s.status === 'idle') return 'Waiting for market data.';
    if (s.status === 'refreshing') return 'Refreshing the market tape.';
    if (s.status === 'error') return s.lastGood !== undefined
      ? 'Refresh unavailable. Showing the last dated snapshot received.'
      : 'Market data is unavailable. No prices are shown.';
    if (s.status === 'success-empty') return 'No dated quotes in this snapshot. Values are withheld, not estimated.';
    return tapeNow().sentence;
  };
  const paintState = () => {
    setText(stateChip, tapeNow().label);
    if (['success-data', 'partial', 'stale'].includes(machineStatus)) setText(status, tapeNow().sentence);
  };
  const machine = createWidgetMachine({ onState: s => { machineStatus = s.status; applyWidgetState(root, s); setText(status, statusFor(s)); setText(stateChip, tapeNow().label); } });
  const retry = root.querySelector('[data-ws="retry"]');
  if (retry) retry.addEventListener('click', () => { void refresh(); });
  const quoteRows = new Map();
  // The rows exist once. When the Shell server-rendered the last published snapshot, the rows are
  // already in the DOM carrying those values — adopt them (their nodes, their source link) instead
  // of building placeholder twins. Otherwise build them, as before. Polling values must not steal
  // focus from a source link.
  for (const [group, rows] of Object.entries(GROUPS)) {
    const list = root.querySelector('[data-ticker-group="' + group + '"]');
    for (const [id, label] of rows) {
      const rendered = list.querySelector('[data-ticker-row="' + id + '"]');
      if (rendered) {
        const meta = rendered.querySelector('.market-ticker-meta');
        const sourceLink = meta.querySelector('a.market-ticker-source');
        // The server writes the description and the ' · ' before a source link as ONE text node.
        // Adopted as both the stamp and the separator, a repaint then dropped the ' · ' or, when
        // the link went away, removed the description with it (8 Dec 2026: Brent lost its
        // "Stale quote" line). Rebuild the meta as three separate nodes before adopting it.
        const stamp = document.createTextNode([...meta.childNodes].filter(n => n !== sourceLink).map(n => n.textContent).join('').replace(/\s*·\s*$/, ''));
        const separator = sourceLink ? document.createTextNode(' · ') : null;
        meta.replaceChildren(...[stamp, separator, sourceLink].filter(Boolean));
        quoteRows.set(id, {
          label,
          figure: rendered.querySelector('.market-ticker-figure'),
          move: rendered.querySelector('.market-ticker-direction'),
          meta,
          stamp,
          sourceLink,
          separator,
          quick: root.querySelector('[data-ticker-quick="' + id + '"]'),
        });
        continue;
      }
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
        const quickMove = row.quick.querySelector('[data-ticker-quick-move]');
        quickMove.hidden = q?.change == null;
        quickMove.dataset.sign = direction(q?.change);
        setText(quickMove, changeText(q?.change));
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
    // The strip's movers segment, after Brent: rebuilt from this snapshot's movers by the
    // same composition the server paint used (tape-movers.mjs), so the two paints cannot
    // disagree. The old segment's originals are removed first (their drift clones are
    // syncDrift's business, below); a snapshot without movers leaves no segment at all.
    for (const n of track.querySelectorAll(':scope > [data-ticker-seg]:not([data-ticker-dup])')) n.remove();
    if (m) {
      const day = segmentDay(m.asOf);
      const nodes = segmentNodes({
        top: m.up.map(r => ({ name: r.symbol, value: r.change })),
        bottom: m.down.map(r => ({ name: r.symbol, value: r.change })),
        topLabel: day ? 'Largest rises · ' + day + ' close' : '',
        bottomLabel: day ? 'Largest falls · ' + day + ' close' : '',
        format: changeText,
      });
      for (const node of nodes) {
        if (node.kind === 'label') {
          const s = element('span', node.text, 'market-ticker-seg-label');
          s.dataset.tickerSeg = 'label';
          track.append(s);
        } else {
          const s = element('span', '', 'market-ticker-quick');
          s.dataset.tickerSeg = 'item';
          const move = element('span', node.text, 'market-ticker-direction');
          move.dataset.sign = node.sign;
          s.append(element('span', node.name), document.createTextNode(' '), move);
          track.append(s);
        }
      }
    }
    paintBadge(badgeLine, badgeOf({ at: newestStamp(snapshot) }));
    paintState();
    syncDrift();
  };
  /* ── the drift ──
     The summary line is a tape again (AK, 6 Dec 2026: "scroll has gone"): when the painted line
     is wider than its track it drifts — Tripwire's read-along drift, the family's one ticker
     motion (DESIGN.md §5, meaning 2): the line is duplicated once and the scroll wraps by
     exactly one copy's width; hover, touch, focus and wheel pause it; reduced motion stills it
     (the track stays hand-scrollable). It runs in every market state — the state word on the
     summary carries whether the market is open; the motion only carries the values. The
     position lives in an accumulator, never in scrollLeft, for the reason Tripwire's client
     records: engines that quantise scrollLeft would stall a sub-pixel drift at zero. */
  const track = root.querySelector('[data-ticker-preview]');
  let raf = 0, loopW = 0, held = false, holdUntil = 0, pos = 0, assigned = 0;
  const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const drift = () => {
    raf = requestAnimationFrame(drift);
    if (!loopW || held || Date.now() < holdUntil || document.visibilityState !== 'visible') return;
    if (Math.abs(track.scrollLeft - assigned) > 1.5) pos = track.scrollLeft;
    pos += 0.35;
    if (pos >= loopW) pos -= loopW;
    track.scrollLeft = pos;
    assigned = pos;
  };
  function syncDrift() {
    if (!track) return;
    for (const dup of track.querySelectorAll('[data-ticker-dup]')) dup.remove();
    loopW = 0;
    if (!last || reducedMotion()) return;
    if (track.scrollWidth <= track.clientWidth + 1) return;
    const originals = [...track.querySelectorAll(':scope > :is([data-ticker-quick], [data-ticker-seg]):not([data-ticker-dup])')];
    if (!originals.length) return;
    for (const item of originals) {
      const clone = item.cloneNode(true);
      clone.setAttribute('aria-hidden', 'true');
      clone.removeAttribute('title');
      clone.dataset.tickerDup = '';
      track.append(clone);
    }
    const firstDup = track.querySelector('[data-ticker-dup]');
    if (firstDup) loopW = firstDup.offsetLeft - originals[0].offsetLeft;
    if (loopW > 0 && track.scrollLeft >= loopW) track.scrollLeft -= loopW;
    pos = track.scrollLeft;
    assigned = pos;
  }
  if (track) {
    const summaryEl = root.querySelector('summary');
    summaryEl.addEventListener('pointerenter', () => { held = true; });
    summaryEl.addEventListener('pointerleave', () => { held = false; });
    summaryEl.addEventListener('focusin', () => { held = true; });
    summaryEl.addEventListener('focusout', () => { held = false; });
    summaryEl.addEventListener('pointerdown', () => { held = true; });
    window.addEventListener('pointerup', () => { held = false; holdUntil = Date.now() + 1500; });
    track.addEventListener('wheel', () => { holdUntil = Date.now() + 1500; }, { passive: true });
    window.addEventListener('resize', syncDrift, { passive: true });
    raf = requestAnimationFrame(drift);
  }
  // Accept a snapshot: judge it against the panel's own series list and paint it. Gaps are counted
  // against the series list, not the payload's: a series the feed omits entirely renders
  // 'Unavailable' in its row, and the state must say so too.
  const accept = n => {
    const defs = Object.values(GROUPS).flatMap(rows => rows.map(([id]) => id));
    const missing = defs.filter(id => n.quotes.get(id)?.value == null);
    machine.succeed(n, {
      valueCount: defs.length - missing.length + (n.movers ? 1 : 0),
      missingCount: missing.length + (n.movers ? 0 : 1),
      isStale: badgeOf({ at: newestStamp(n) }).kind === 'stale',
      reason: 'No dated quotes in this snapshot.',
      missing,
    });
    paint(n);
  };
  // The server paint, when there is one, is the machine's first last-known-good: the snapshot the
  // Shell rendered is embedded on the section, normalised here at view time like any fetch. The
  // refresh below then starts from 'refreshing', never from a blank 'loading'.
  const seedAttr = root.getAttribute('data-seed');
  if (seedAttr) {
    try { last = normaliseTicker(JSON.parse(decodeURIComponent(seedAttr))); } catch { last = null; }
    if (last) accept(last);
  }
  async function refresh() {
    if (document.visibilityState !== 'visible' || active) return;
    since = Date.now();
    machine.start();
    const controller = new AbortController();
    active = controller;
    const timeout = setTimeout(() => controller.abort(), 9000);
    try {
      const r = await fetch('/api/market-ticker', { cache: 'no-store', credentials: 'omit', signal: controller.signal, headers: { Accept:'application/json' } });
      if (!r.ok) throw Error('Ticker unavailable');
      const n = normaliseTicker(await r.json());
      if (!n) throw Error('Unrecognised ticker');
      last = n;
      accept(last);
    } catch {
      machine.fail('Ticker unavailable');
      // Repaint only over a snapshot that exists. Painting an empty snapshot here used to erase
      // even the server-rendered close back to placeholders — a failed refresh must never take
      // values off the screen.
      if (last && document.visibilityState === 'visible') paint(last);
    } finally {
      clearTimeout(timeout);
      if (active === controller) active = null;
    }
  }
  // The state is a clock judgement as much as a data one: it can turn while the page sits open
  // (09:15, 15:30, 15:40 IST) with no new data. Re-judge it every minute without fetching.
  const stateTick = setInterval(() => { if (document.visibilityState === 'visible') paintState(); }, 60_000);
  const start = () => {
    clearInterval(timer);
    if (document.visibilityState !== 'visible') return;
    if (Date.now() - since >= 2000) void refresh();
    timer = setInterval(refresh, PERIOD);
  };
  document.addEventListener('visibilitychange', start);
  window.addEventListener('online', start);
  window.addEventListener('pagehide', () => { clearInterval(timer); clearInterval(stateTick); cancelAnimationFrame(raf); active?.abort(); });
  window.addEventListener('pageshow', start);
  start();
}
