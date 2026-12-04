/* The review queue (Batch 3, item 13, 5 Dec 2026): tonight's queue read as a Ramp-style review list.
 * J moves down, K moves up, R marks the current item reviewed — or use the button on each item. Marks are
 * kept on this device only (localStorage, the lib/review-queue.ts shape), keyed to the night: a new close
 * starts a new review. Keys act only while the review is armed — after a click or a key press inside the
 * queue — so J/K keep their ordinary meaning everywhere else on the page. Navigation-aware, like
 * book-view.ts: init runs on astro:page-load and never binds one element twice. */
import { REVIEW_KEY, parseReviewState, reviewProgress, toggleReviewKey, type ReviewState } from '../lib/review-queue.ts';

const bound = new WeakSet<HTMLElement>();

function init() {
  const root = document.querySelector<HTMLElement>('[data-review-queue]');
  if (!root || bound.has(root)) return;
  bound.add(root);
  const night = root.dataset.night ?? '';
  const items = [...root.querySelectorAll<HTMLElement>('[data-review-item]')];
  if (!night || !items.length) return;
  const status = root.querySelector<HTMLElement>('[data-review-status]');
  const keys = items.map((el) => el.dataset.reviewKey ?? '').filter(Boolean);

  let state: ReviewState = parseReviewState(read(), night);
  let current = -1;
  let armed = false;

  function read(): string | null { try { return localStorage.getItem(REVIEW_KEY); } catch { return null; } }
  function save() { try { localStorage.setItem(REVIEW_KEY, JSON.stringify(state)); } catch { /* private mode: marks last for this visit */ } }

  function paint() {
    for (const el of items) {
      const on = state.done.includes(el.dataset.reviewKey ?? '');
      el.classList.toggle('is-reviewed', on);
      const btn = el.querySelector<HTMLButtonElement>('[data-review-mark]');
      if (btn) { btn.setAttribute('aria-pressed', String(on)); btn.textContent = on ? 'Reviewed' : 'Mark reviewed'; }
    }
    items.forEach((el, i) => el.classList.toggle('is-current', armed && i === current));
    if (status) {
      const { done, total } = reviewProgress(state, keys);
      status.textContent = total === 0 ? 'Nothing to review tonight.'
        : done === total ? `All ${total} reviewed · kept on this device only`
        : `${done} of ${total} reviewed · kept on this device only`;
    }
  }

  function setCurrent(i: number, focus = true) {
    current = Math.max(0, Math.min(items.length - 1, i));
    armed = true;
    paint();
    if (focus) { items[current].focus({ preventScroll: true }); items[current].scrollIntoView({ block: 'nearest' }); }
  }

  for (const [i, el] of items.entries()) {
    el.addEventListener('click', (ev) => {
      if ((ev.target as HTMLElement).closest('[data-review-mark]')) return;
      setCurrent(i, false);
    });
    el.querySelector<HTMLButtonElement>('[data-review-mark]')?.addEventListener('click', () => {
      state = toggleReviewKey(state, el.dataset.reviewKey ?? '');
      save(); setCurrent(i, false);
    });
  }
  root.querySelector<HTMLButtonElement>('[data-review-reset]')?.addEventListener('click', () => {
    state = { night, done: [] }; save(); paint();
  });

  document.addEventListener('keydown', (ev) => {
    if (!root.isConnected) return;
    const t = ev.target as HTMLElement;
    if (t.closest('input, textarea, select, [contenteditable]')) return;
    if (!armed && !root.contains(t)) return;
    const k = ev.key.toLowerCase();
    if (k === 'j') { ev.preventDefault(); setCurrent(current < 0 ? 0 : current + 1); }
    else if (k === 'k') { ev.preventDefault(); setCurrent(current < 0 ? 0 : current - 1); }
    else if ((k === 'r' || k === 'enter') && current >= 0) {
      ev.preventDefault();
      state = toggleReviewKey(state, items[current].dataset.reviewKey ?? '');
      save(); paint();
    } else if (k === 'escape') { armed = false; paint(); }
  });

  paint();
}
init();
document.addEventListener('astro:page-load', init);
