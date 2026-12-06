/* The market tape's client: fetch Alpha's delayed quotes on load, repaint every minute, no reload.
   The strip is server-rendered with the last published snapshot (LedgerTicker.astro), so this
   refresh only ever enhances that paint — a failed fetch, a missing symbol or a malformed payload
   leaves the strip exactly as it was, never an error and never a placeholder. Items and formatting
   come from lib/tape.ts, the same module the server paint uses. */
import { tapeItems, stampOf, type TapePayload } from '../lib/tape';

const ENDPOINT = 'https://alpha.askakshay.com/api/ticker';
const el = (cls: string, text: string) => { const n = document.createElement('span'); n.className = cls; n.textContent = text; return n; };
async function load() {
  const track = document.querySelector<HTMLElement>('[data-tape-track]');
  const tape = document.querySelector<HTMLElement>('[data-tape]');
  const tag = document.querySelector<HTMLElement>('[data-tape-tag]');
  if (!track) return;
  try {
    const ctl = new AbortController();
    const to = setTimeout(() => ctl.abort(), 8000);
    const res = await fetch(ENDPOINT, { signal: ctl.signal });
    clearTimeout(to);
    if (!res.ok) return;
    const data = (await res.json()) as TapePayload;
    const frag = document.createDocumentFragment();
    for (const item of tapeItems(data)) {
      const node = el('tape-item', '');
      node.append(el('tape-name', item.label), el('tape-val', item.value));
      if (item.change) node.append(el(`tape-chg ${item.change.cls}`, item.change.text));
      frag.append(node);
    }
    if (frag.childElementCount) {
      track.replaceChildren(frag);
      tape?.setAttribute('data-tape-ready', '');
      const stamp = stampOf(data?.fetched_at);
      if (tag && stamp) tag.textContent = `Delayed · ${stamp} IST`;
    }
  } catch { /* the strip keeps its last good paint — the server's, or the previous refresh's */ }
}
let tapeTimer: ReturnType<typeof setInterval> | undefined;
let tapeVis: (() => void) | undefined;
function initTape() {
  if (tapeTimer) clearInterval(tapeTimer); tapeTimer = undefined;
  if (tapeVis) document.removeEventListener('visibilitychange', tapeVis); tapeVis = undefined;
  if (!document.querySelector('[data-tape-track]')) return;
  void load();
  tapeTimer = setInterval(() => { if (!document.hidden) void load(); }, 60_000);
  tapeVis = () => { if (!document.hidden) void load(); };
  document.addEventListener('visibilitychange', tapeVis);
}
initTape();
document.addEventListener('astro:page-load', initTape);
