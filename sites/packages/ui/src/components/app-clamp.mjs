/* The app's "More" for long text (9 Dec 2026; the owner: every page "just like an app ... cut some content which are
   less relevant"). A page's lead paragraph shows three lines and its notes two; "More" opens the rest in place. Nothing
   is removed: the full text stays in the page for search and screen readers. The clamp is CSS from the first paint
   (app-kit/look.css), so the page never jumps; long-form documents opt out with <main data-doc>. This script only adds
   the button where the text was actually cut. The button takes the end of the last line and the words flow around it
   (owner, 23 Dec 2026: nothing sits on top of anything else), so it covers no text and moves nothing. */
const SEL = 'main:not([data-doc]) :is(.kit-ph-lede, .page-head > .t-standfirst, p.asof, p.note)';

function arm(el) {
  /* text a React island renders is left alone: a node added before it hydrates breaks hydration */
  if (el.dataset.clampDone || el.closest('astro-island')) return;
  const cs = getComputedStyle(el);
  if (cs.webkitLineClamp === 'none' || cs.webkitLineClamp === '' || el.scrollHeight <= el.clientHeight + 2) return;
  el.dataset.clampDone = '1';
  const lines = Number.parseInt(cs.webkitLineClamp, 10) || 2, line = Number.parseFloat(cs.lineHeight) || el.clientHeight / lines;
  el.style.setProperty('--clamp-line', line + 'px'); el.style.setProperty('--clamp-lines', String(lines));
  /* the room above the last line, so the button that floats after it lands on that line */
  const room = document.createElement('span'); room.className = 'clamp-room'; room.setAttribute('aria-hidden', 'true');
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'clamp-more'; b.textContent = 'More';
  b.setAttribute('aria-expanded', 'false');
  b.addEventListener('click', () => {
    const open = el.dataset.clampOpen !== '1';
    el.dataset.clampOpen = open ? '1' : '0';
    b.textContent = open ? 'Less' : 'More';
    b.setAttribute('aria-expanded', String(open));
    if (open) el.append(b); else room.after(b);
    b.focus({ preventScroll: true });
  });
  el.prepend(room, b);
}

export function initAppClamp() {
  const run = () => { for (const el of document.querySelectorAll(SEL)) arm(el); };
  if (document.readyState === 'complete') run(); else window.addEventListener('load', run, { once: true });
  document.addEventListener('astro:page-load', run);
  /* text inside a tab that was closed could not be measured until it opened */
  document.addEventListener('ptab:shown', () => requestAnimationFrame(run));
  /* text that a script fills later (live notes) is checked again once it settles */
  window.setTimeout(run, 2500);
}
