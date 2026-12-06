/* The rename ribbon's pre-paint mark (mobile fix, 6 Dec 2026): if the visitor has already dismissed
   the "formerly called Locked Free" note, stamp the document before first paint so the note never
   paints and the ribbon is the one-line status strip from the start. The dismissal itself is
   written by scripts/ribbon.ts, which also adds the button. Storage failing (private mode) simply
   leaves the note standing — the page is never broken by it. */
try {
  if (window.localStorage.getItem('rulebook:ribbon-dismissed') === '1') {
    document.documentElement.dataset.ribbon = 'off';
  }
} catch { /* the note stays; nothing else depends on this */ }
