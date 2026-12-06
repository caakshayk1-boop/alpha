/* The persistent hero strip's scroll driver (DESIGN.md §13.6/§13.7, AOTP-Clean Wave 2): the one
 * shared listener from the motion kit, feeding the strip's condense gain (--strip-gain) and the
 * hero sheen's angle on this page. It writes custom properties only — no box ever changes, so
 * CLS stays 0 — and under reduced motion the sheen is never written. Re-run on every client-side
 * navigation (the router swaps the strip with the page); the previous run is stopped first. */
import { initScrollDriver } from '@askakshay/ui/motion';

let stop: () => void = () => {};
const init = () => {
  stop();
  stop = initScrollDriver({ scope: document });
};
init();
document.addEventListener('astro:page-load', init);
window.addEventListener('load', init);
