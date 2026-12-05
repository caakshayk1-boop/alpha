/* The monthly review's one personal touch: the rules the visitor marked as theirs on the limits
 * page are named in the by-rule table. The marking lives on this device; the figures are the
 * Record's and do not change with it. Without the script, no row is marked — the table stands. */
import { SETTINGS_KEY, parseSettings } from '../lib/guardrails.ts';

function init() {
  let raw: string | null = null;
  try { raw = localStorage.getItem(SETTINGS_KEY); } catch { raw = null; }
  const { engines } = parseSettings(raw);
  if (!engines.length) return;
  for (const el of document.querySelectorAll<HTMLElement>('[data-gr-followed-for]')) {
    if (engines.includes(el.dataset.grFollowedFor ?? '')) el.hidden = false;
  }
}
init();
document.addEventListener('astro:page-load', init);
