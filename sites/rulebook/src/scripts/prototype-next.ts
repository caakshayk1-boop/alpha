/**
 * The Freedom Planner prototype's end screen: the interview signal surface. A tap is kept
 * ONLY in this browser's local storage (key rulebook-prototype/1) and the tally shown is
 * this device's own. Nothing is fetched, sent or synced — in the interviews the facilitator
 * records the answers in the interview kit's table; this tally is the on-device trace.
 * Storage goes through the family's verified-save helper: a tap is only shown as counted
 * when the read-back proves it was kept.
 * The same stored object may also carry the plan page's Scenario B (an optional field the
 * plan page owns). A save here carries every other field through untouched, and the plan
 * page does the same for the tally — the one key stays one object, never two writers
 * erasing each other.
 */
import { saveVerified, readStored } from '@askakshay/ui/storage';

const KEY = 'rulebook-prototype/1';
type Choice = 'save' | 'nudge' | 'notforme';
interface Tally { counts: Record<Choice, number>; mine: Choice | null }

const blank = (): Tally => ({ counts: { save: 0, nudge: 0, notforme: 0 }, mine: null });
let storedExtra: Record<string, unknown> = {};
function load(): Tally {
  try {
    const raw = readStored(KEY);
    if (!raw) return blank();
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return blank();
    storedExtra = parsed;
    const t = parsed as unknown as Tally;
    if (!t || typeof t.counts !== 'object') return blank();
    for (const k of ['save', 'nudge', 'notforme'] as Choice[]) if (!Number.isFinite(t.counts[k]) || t.counts[k] < 0) t.counts[k] = 0;
    if (t.mine !== 'save' && t.mine !== 'nudge' && t.mine !== 'notforme') t.mine = null;
    return t;
  } catch { return blank(); }
}

const tally = load();
const note = document.getElementById('tally-note');

function paint() {
  document.querySelectorAll<HTMLButtonElement>('[data-choice]').forEach((btn) => {
    const c = btn.dataset.choice as Choice;
    btn.setAttribute('aria-pressed', String(tally.mine === c));
    const slot = btn.querySelector<HTMLElement>('[data-count]');
    if (slot) slot.textContent = String(tally.counts[c]);
  });
}

document.querySelectorAll<HTMLButtonElement>('[data-choice]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const c = btn.dataset.choice as Choice;
    if (tally.mine === c) return; // the same tap again changes nothing
    const next: Record<string, unknown> & Tally = { ...storedExtra, counts: { ...tally.counts }, mine: c };
    if (tally.mine) next.counts[tally.mine] = Math.max(0, next.counts[tally.mine] - 1);
    next.counts[c] += 1;
    if (saveVerified(KEY, JSON.stringify(next))) {
      storedExtra = next;
      tally.counts = next.counts; tally.mine = next.mine;
      if (note) note.textContent = 'Counted — on this device only. Tap a different answer to move your tap.';
    } else if (note) {
      note.textContent = 'This browser would not keep the tap, so it has not been counted. Nothing was sent anywhere instead.';
    }
    paint();
  });
});
paint();
