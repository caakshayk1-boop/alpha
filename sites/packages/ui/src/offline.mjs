import { reachable } from './reachable.mjs';
/** Offline honesty (app-readiness brief): when the browser is offline, the page on screen is the last published state
 *  this device received — it must say so. This sets data-offline on <html>, which reveals the offline strip and re-reads
 *  every freshness pill as stale (see base.css). It never touches a figure. Online again, both are withdrawn. */
export function initOfflineState() {
  const root = document.documentElement;
  const apply = async () => {
    if (!navigator.onLine) { root.dataset.offline = 'true'; return; }
    if (await reachable()) delete root.dataset.offline;
    else root.dataset.offline = 'true';
  };
  apply();
  window.addEventListener('offline', apply);
  window.addEventListener('online', apply);
}
