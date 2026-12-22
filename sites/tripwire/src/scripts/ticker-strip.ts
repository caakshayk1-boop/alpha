/** The ticker strip's client: fetch Alpha's delayed quotes on load and refresh every 15 seconds while the page
 *  is visible — no reload, nothing labelled live. The strip's band is reserved from first paint and its
 *  content stays invisible until the first feed that carries at least one symbol (data-ticker-ready;
 *  paper.css) — it never grows the page. A failed refresh simply keeps the last good paint. Symbols the
 *  feed drops are removed, never placeholdered.
 *  Wave 4 adds the drift: when the painted line is wider than the strip, it scrolls — slowly, seamlessly
 *  (the line is duplicated once and the scroll wraps by exactly one copy's width), and only while nobody
 *  is touching it: hover, touch, focus and wheel all pause it, and prefers-reduced-motion stills it
 *  entirely. The figures are the feed's delayed quotes, drifting or not — the motion never touches a
 *  value, and the duplicated copy is aria-hidden so the line is read once. */
import { normaliseTickerFeed, tickerPrice, tickerChange, tickerSnapshotLabel, tickerFeedStamp, type TickerItem } from '../lib/ticker-strip.ts';
import { tapeState } from '@askakshay/ui/tape-state';

const FEED = 'https://alpha.askakshay.com/api/ticker';
const PERIOD = 15_000;
const DRIFT_PER_FRAME = 0.35; /* ≈21px a second at 60fps: a read-along pace, not a broadcast crawl */

const strip = document.querySelector<HTMLElement>('[data-ticker-strip]');
const list = strip?.querySelector<HTMLElement>('[data-ticker-items]');
const label = strip?.querySelector<HTMLElement>('[data-ticker-label]');

if (strip && list) {
  const rows = new Map<string, { li: HTMLLIElement; value: HTMLElement; move: HTMLElement }>();
  let timer: number | undefined;
  let active: AbortController | null = null;
  let since = 0;

  /* ── the drift ── */
  let raf = 0;
  let loopW = 0;
  let held = false;
  let holdUntil = 0;
  /* The position lives in this accumulator, never in scrollLeft: engines that quantise scrollLeft to
     whole pixels would read a sub-pixel increment back as no movement at all, and the drift would stall
     at zero. Each frame assigns the accumulated position; if the actual position has moved away from
     what was last assigned (a reader's own scroll), the accumulator adopts it instead of fighting. */
  let pos = 0;
  let assigned = 0;
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const drift = () => {
    raf = requestAnimationFrame(drift);
    if (!loopW || held || Date.now() < holdUntil || document.visibilityState !== 'visible') return;
    if (Math.abs(list.scrollLeft - assigned) > 1.5) pos = list.scrollLeft;
    pos += DRIFT_PER_FRAME;
    if (pos >= loopW) pos -= loopW;
    list.scrollLeft = pos;
    assigned = pos;
  };
  const syncLoop = () => {
    for (const dup of list.querySelectorAll('[data-ticker-dup]')) dup.remove();
    loopW = 0;
    if (reduced() || !strip.hasAttribute('data-ticker-ready')) return;
    if (list.scrollWidth <= list.clientWidth + 1) return;
    const originals = [...list.querySelectorAll<HTMLElement>(':scope > li:not([data-ticker-dup])')];
    if (!originals.length) return;
    for (const li of originals) {
      const clone = li.cloneNode(true) as HTMLElement;
      clone.setAttribute('aria-hidden', 'true');
      clone.dataset.tickerDup = '';
      list.append(clone);
    }
    const firstDup = list.querySelector<HTMLElement>('[data-ticker-dup]');
    if (firstDup) loopW = firstDup.offsetLeft - originals[0].offsetLeft;
    if (loopW > 0 && list.scrollLeft >= loopW) list.scrollLeft -= loopW;
    pos = list.scrollLeft;
    assigned = pos;
  };
  strip.addEventListener('pointerenter', () => { held = true; });
  strip.addEventListener('pointerleave', () => { held = false; });
  strip.addEventListener('focusin', () => { held = true; });
  strip.addEventListener('focusout', () => { held = false; });
  strip.addEventListener('pointerdown', () => { held = true; });
  window.addEventListener('pointerup', () => { held = false; holdUntil = Date.now() + 1500; });
  strip.addEventListener('wheel', () => { holdUntil = Date.now() + 1500; }, { passive: true });
  window.addEventListener('resize', syncLoop, { passive: true });

  /* The movers segment's nodes, seeded on the section by the server (TickerStrip.astro)
     from the paper book's published record. Painted after the quotes on every paint and
     rebuilt each time, so the segment is part of the same line the drift duplicates; with
     no seed — or a feed that never lands — the strip stays exactly the quotes' line. */
  const segNodes: Array<{ kind: string; text?: string; name?: string; sign?: string }> = (() => {
    try {
      const parsed: unknown = JSON.parse(strip.dataset.tickerSeg ?? 'null');
      return Array.isArray(parsed) ? parsed : [];
    } catch { return []; }
  })();
  const paintSegment = () => {
    for (const n of list.querySelectorAll(':scope > [data-ticker-seg]:not([data-ticker-dup])')) n.remove();
    for (const node of segNodes) {
      if (node.kind === 'label' && typeof node.text === 'string') {
        const li = document.createElement('li');
        li.className = 'ticker-strip-item ticker-strip-seg-label';
        li.dataset.tickerSeg = 'label';
        li.textContent = node.text;
        list.append(li);
      } else if (node.kind === 'item' && typeof node.name === 'string' && typeof node.text === 'string') {
        const li = document.createElement('li');
        li.className = 'ticker-strip-item';
        li.dataset.tickerSeg = 'item';
        const name = document.createElement('span');
        name.className = 'ticker-strip-seg-sym';
        name.textContent = node.name;
        const val = document.createElement('span');
        val.className = 'ticker-strip-seg-val';
        val.textContent = node.text;
        if (typeof node.sign === 'string') val.dataset.sign = node.sign;
        li.append(name, val);
        list.append(li);
      }
    }
  };

  const paint = (items: TickerItem[]) => {
    if (!items.length) return;
    const seen = new Set<string>();
    for (const item of items) {
      seen.add(item.key);
      let row = rows.get(item.key);
      if (!row) {
        const li = document.createElement('li');
        li.className = 'ticker-strip-item';
        const name = document.createElement('span');
        name.className = 'ticker-strip-name';
        name.textContent = item.label;
        const value = document.createElement('strong');
        value.className = 'ticker-strip-value';
        const move = document.createElement('span');
        move.className = 'ticker-strip-move';
        li.append(name, value, move);
        list.append(li);
        row = { li, value, move };
        rows.set(item.key, row);
      }
      const price = tickerPrice(item.price);
      if (row.value.textContent !== price) row.value.textContent = price;
      const change = tickerChange(item.change);
      if (row.move.textContent !== change) row.move.textContent = change;
      if (row.move.dataset.sign !== item.sign) row.move.dataset.sign = item.sign;
    }
    for (const [key, row] of rows) if (!seen.has(key)) { row.li.remove(); rows.delete(key); }
    paintSegment();
    strip.dataset.tickerReady = '';
    syncLoop();
  };

  /* The label is the shared tape state judged on the last feed stamp at view time. It is
     re-judged on every refresh — success or failure — and once a minute between them, because
     the state can turn on the clock alone (09:15, 15:30, 15:40 IST) while the data stands. */
  let lastStamp: number | null = null;
  const paintLabel = (raw?: unknown) => {
    if (!label) return;
    const seen = raw !== undefined ? tickerSnapshotLabel(raw) : null;
    const text = seen ?? tapeState({ stamp: lastStamp }).label;
    if (label.textContent !== text) label.textContent = text;
  };
  paintLabel();

  async function refresh() {
    if (document.visibilityState !== 'visible' || active) return;
    since = Date.now();
    const controller = new AbortController();
    active = controller;
    const timeout = setTimeout(() => controller.abort(), 9000);
    try {
      const r = await fetch(FEED, { cache: 'no-store', credentials: 'omit', signal: controller.signal, headers: { Accept: 'application/json' } });
      if (!r.ok) throw new Error('ticker unavailable');
      const raw: unknown = await r.json();
      paint(normaliseTickerFeed(raw));
      lastStamp = tickerFeedStamp(raw) ?? lastStamp;
      paintLabel(raw);
    } catch { /* the last good paint stands; the strip never apologises */ }
    finally { clearTimeout(timeout); if (active === controller) active = null; paintLabel(); }
  }

  const start = () => {
    window.clearInterval(timer);
    if (document.visibilityState !== 'visible') return;
    if (Date.now() - since >= 2000) void refresh();
    timer = window.setInterval(() => { void refresh(); }, PERIOD);
  };
  document.addEventListener('visibilitychange', start);
  window.addEventListener('online', start);
  window.addEventListener('pagehide', () => { window.clearInterval(timer); active?.abort(); cancelAnimationFrame(raf); });
  window.addEventListener('pageshow', start);
  start();
  raf = requestAnimationFrame(drift);
}
