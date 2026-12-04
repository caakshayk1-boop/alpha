import { DESK_KEY } from '../lib/desk-restore.ts';
import { FOLLOW_CHANGED, readFollows, toggleDeskFollow } from '../lib/desk-follow.ts';

/* Follow buttons, navigation-aware (Wave 4): the click handling is delegated from the document, so it is
   bound once per session and survives client-side swaps; the paint — this device's follow list read into
   the buttons on screen — runs again for every page the router lands on. */
let bound = false;

function announce(text: string) {
  const message = document.querySelector<HTMLElement>('[data-follow-message]');
  const deskLink = document.querySelector<HTMLElement>('[data-follow-desk-link]');
  if (message) message.textContent = text;
  if (deskLink) deskLink.hidden = false;
}

function paint() {
  let result;
  try { result = readFollows(localStorage); } catch { result = { ok: false as const, reason: 'This browser is blocking access to your local Desk.' }; }
  const names = new Set(result.ok ? result.follows : []);
  for (const button of document.querySelectorAll<HTMLButtonElement>('button[data-desk-follow]')) {
    const pressed = names.has(button.dataset.deskFollow ?? '');
    button.hidden = false;
    button.setAttribute('aria-pressed', String(pressed));
    const label = button.querySelector('[data-follow-label]'), icon = button.querySelector('[data-follow-icon]');
    if (label) label.textContent = pressed ? 'Following' : 'Follow';
    if (icon) icon.textContent = pressed ? '★' : '☆';
  }
}

function init() {
  paint();
  if (bound) return;
  bound = true;
  document.addEventListener('click', (event) => {
    const button = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('button[data-desk-follow]') : null;
    const sym = button?.dataset.deskFollow;
    if (!sym) return;
    let outcome;
    try { outcome = toggleDeskFollow(localStorage, sym); } catch { outcome = { ok: false as const, reason: 'This browser is blocking access to your local Desk.' }; }
    if (!outcome.ok) { announce(outcome.reason); paint(); return; }
    announce(outcome.following
      ? `${sym} is followed on this device.${outcome.first ? ' Keep a backup from My Desk.' : ''}`
      : `${sym} was removed from this device’s follow list.`);
    document.dispatchEvent(new CustomEvent(FOLLOW_CHANGED));
    paint();
    if (!button.isConnected) document.querySelector<HTMLElement>('#f-h')?.focus();
  });
  window.addEventListener('storage', (event) => { if (event.key === null || event.key === DESK_KEY) paint(); });
  document.addEventListener(FOLLOW_CHANGED, () => queueMicrotask(paint));
}
init();
document.addEventListener('astro:page-load', init);
