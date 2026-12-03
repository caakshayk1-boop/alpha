/** The app shell's client half: offline honesty plus the service worker that keeps the last published state
 *  available offline. Registration is same-origin and failure-proof — a site that cannot register a worker
 *  is simply a website, exactly as before. */
import { initOfflineState } from './offline.mjs';

export function initAppShell() {
  initOfflineState();
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => { /* no worker: no offline shell, no harm */ });
    }, { once: true });
  }
}
