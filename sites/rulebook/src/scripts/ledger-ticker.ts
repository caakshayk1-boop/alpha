/* The market tape's client: fetch Alpha's delayed quotes on load, repaint every 15 seconds, no reload.
   The strip is server-rendered with the last published snapshot (LedgerTicker.astro), so this
   refresh only ever enhances that paint — a failed fetch, a missing symbol or a malformed payload
   leaves the strip exactly as it was, never an error and never a placeholder. Items and formatting
   come from lib/tape.ts, the same module the server paint uses.
   The tag is the family's one tape state (tape-state.mjs): judged from the session calendar
   against the last payload's own newest stamp, re-judged on every load and once a minute between
   them — the state can turn on the clock alone (09:15, 15:30, 15:40 IST) while the data stands.
   The drift is Tripwire's read-along drift, the family's one ticker motion (DESIGN.md §5,
   meaning 2): when the painted line is wider than the track it scrolls — slowly, seamlessly (the
   line is duplicated once and the scroll wraps by exactly one copy's width) — pausing on hover,
   touch, focus and wheel, and stilled entirely by prefers-reduced-motion (the track stays
   hand-scrollable). It runs in every market state: the tag carries whether the market is open;
   the motion only carries the values. The duplicated copy is aria-hidden, read once. */
import { tapeItems, stampMsOf, type TapePayload } from '../lib/tape';
import { tapeState } from '@askakshay/ui/tape-state';

const ENDPOINT = 'https://alpha.askakshay.com/api/ticker';
const DRIFT_PER_FRAME = 0.35; /* Tripwire's pace: ≈21px a second at 60fps, a read-along drift */
const el = (cls: string, text: string) => { const n = document.createElement('span'); n.className = cls; n.textContent = text; return n; };

let lastStamp: number | null = null;
let raf = 0;
let loopW = 0;
let held = false;
let holdUntil = 0;
/* The position lives in this accumulator, never in scrollLeft: engines that quantise scrollLeft
   to whole pixels would read a sub-pixel increment back as no movement at all, and the drift
   would stall at zero. Each frame assigns the accumulated position; if the actual position has
   moved away from what was last assigned (a reader's own scroll), the accumulator adopts it. */
let pos = 0;
let assigned = 0;
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const track = () => document.querySelector<HTMLElement>('[data-tape-track]');

function paintTag() {
  const tag = document.querySelector<HTMLElement>('[data-tape-tag]');
  if (!tag) return;
  const text = tapeState({ stamp: lastStamp }).label;
  if (tag.textContent !== text) tag.textContent = text;
}

function syncDrift() {
  const t = track();
  if (!t) return;
  for (const dup of t.querySelectorAll('[data-tape-dup]')) dup.remove();
  loopW = 0;
  if (reduced() || !document.querySelector('[data-tape]')?.hasAttribute('data-tape-ready')) return;
  if (t.scrollWidth <= t.clientWidth + 1) return;
  const originals = [...t.querySelectorAll<HTMLElement>(':scope > .tape-item:not([data-tape-dup])')];
  if (!originals.length) return;
  for (const item of originals) {
    const clone = item.cloneNode(true) as HTMLElement;
    clone.setAttribute('aria-hidden', 'true');
    clone.dataset.tapeDup = '';
    t.append(clone);
  }
  const firstDup = t.querySelector<HTMLElement>('[data-tape-dup]');
  if (firstDup) loopW = firstDup.offsetLeft - originals[0].offsetLeft;
  if (loopW > 0 && t.scrollLeft >= loopW) t.scrollLeft -= loopW;
  pos = t.scrollLeft;
  assigned = pos;
}

const drift = () => {
  raf = requestAnimationFrame(drift);
  const t = track();
  if (!t || !loopW || held || Date.now() < holdUntil || document.visibilityState !== 'visible') return;
  if (Math.abs(t.scrollLeft - assigned) > 1.5) pos = t.scrollLeft;
  pos += DRIFT_PER_FRAME;
  if (pos >= loopW) pos -= loopW;
  t.scrollLeft = pos;
  assigned = pos;
};

let loadingTape = false;
async function load() {
  const t = track();
  const tape = document.querySelector<HTMLElement>('[data-tape]');
  if (!t || loadingTape || document.hidden) return;
  loadingTape = true;
  try {
    const ctl = new AbortController();
    const to = setTimeout(() => ctl.abort(), 8000);
    const res = await fetch(ENDPOINT, { cache: 'no-store', signal: ctl.signal });
    clearTimeout(to);
    if (!res.ok) return;
    const data = (await res.json()) as TapePayload;
    lastStamp = stampMsOf(data) ?? lastStamp;
    const frag = document.createDocumentFragment();
    for (const item of tapeItems(data)) {
      const node = el('tape-item', '');
      node.append(el('tape-name', item.label), el('tape-val', item.value));
      if (item.change) node.append(el(`tape-chg ${item.change.cls}`, item.change.text));
      frag.append(node);
    }
    if (frag.childElementCount) {
      /* The movers segment is the server's paint, not this feed's: its nodes (marked
         data-tape-seg, drift clones aside) are carried across the repaint and re-appended
         after the quotes, so the line's order — quotes, then the portfolio — survives
         every refresh and the segment's ledger figures are never this client's to remake. */
      for (const n of t.querySelectorAll(':scope > [data-tape-seg]:not([data-tape-dup])')) frag.append(n);
      t.replaceChildren(frag);
      tape?.setAttribute('data-tape-ready', '');
    }
  } catch { /* Keep the last good paint. */ } finally { loadingTape = false; }
  paintTag();
  syncDrift();
}

let tapeTimer: ReturnType<typeof setInterval> | undefined;
let tapeStateTimer: ReturnType<typeof setInterval> | undefined;
let tapeVis: (() => void) | undefined;
let driftBound = false;
function bindDrift() {
  if (driftBound) return;
  driftBound = true;
  const tape = document.querySelector<HTMLElement>('[data-tape]');
  tape?.addEventListener('pointerenter', () => { held = true; });
  tape?.addEventListener('pointerleave', () => { held = false; });
  tape?.addEventListener('focusin', () => { held = true; });
  tape?.addEventListener('focusout', () => { held = false; });
  tape?.addEventListener('pointerdown', () => { held = true; });
  window.addEventListener('pointerup', () => { held = false; holdUntil = Date.now() + 1500; });
  tape?.addEventListener('wheel', () => { holdUntil = Date.now() + 1500; }, { passive: true });
  window.addEventListener('resize', syncDrift, { passive: true });
}
function initTape() {
  if (tapeTimer) clearInterval(tapeTimer); tapeTimer = undefined;
  if (tapeStateTimer) clearInterval(tapeStateTimer); tapeStateTimer = undefined;
  if (tapeVis) document.removeEventListener('visibilitychange', tapeVis); tapeVis = undefined;
  cancelAnimationFrame(raf);
  if (!track()) return;
  bindDrift();
  paintTag();
  syncDrift();
  raf = requestAnimationFrame(drift);
  void load();
  tapeTimer = setInterval(() => { if (!document.hidden) void load(); }, 15_000);
  tapeStateTimer = setInterval(() => { if (!document.hidden) paintTag(); }, 60_000);
  tapeVis = () => { if (!document.hidden) void load(); };
  document.addEventListener('visibilitychange', tapeVis);
}
window.addEventListener('online', load);
window.addEventListener('pageshow', load);
initTape();
document.addEventListener('astro:page-load', initTape);
