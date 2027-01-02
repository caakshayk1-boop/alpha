/* A link to a place on the same page (#rules, #tab-exits) changes the address, and the page expects to hear "hashchange".
   The client router answers such a click with history.pushState, which changes the address in silence: on the Gate that left
   "Set my rules", its first button, doing nothing (found 2 Jan 2027). This says what the router did not. */
let bound = false, heard = 0;
export function samePageHash(href, at) {
  let to; try { to = new URL(href, at); } catch { return null; }
  const from = new URL(at);
  return to.hash.length > 1 && to.origin === from.origin && to.pathname === from.pathname && to.search === from.search ? to.hash : null;
}
export function initHashLinks() {
  if (bound || typeof document === 'undefined') return;
  bound = true;
  window.addEventListener('hashchange', () => { heard++; });
  document.addEventListener('click', (event) => {
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target instanceof Element ? event.target.closest('a[href*="#"]') : null;
    if (!link || link.target === '_blank') return;
    const old = location.href, hash = samePageHash(link.href, old), before = heard;
    if (!hash) return;
    setTimeout(() => { if (heard === before && location.hash === hash) window.dispatchEvent(new HashChangeEvent('hashchange', { oldURL: old, newURL: location.href })); }, 40);
  }, true);
}
initHashLinks();
