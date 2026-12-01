// ApexPro is retired (1 Dec 2026, the owner: "just retire"). Its chosen features (score confidence with the source ladder, the Time Machine
// with RSI and divergence, the Desk's notes, review dates and checkpoints, the sector heat map) are rebuilt in Alpha.
// Every address answers with a permanent redirect to Alpha; an old company link (?s=SYM) lands on that company's Alpha page.
// /sw.js is the one exception: browsers that installed the app keep serving their cached copy until a new service worker replaces it, so
// this one clears every cache, unregisters itself and reloads open tabs, which then follow the redirect. The retired app's Worker is kept,
// unused, in worker.retired-app.mjs for the record.
const HUB = 'https://alpha.askakshay.com';
const SYM = /^[A-Z0-9][A-Z0-9&.\-]{0,24}$/;
export const KILL_SW = `self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) await caches.delete(k);
  await self.registration.unregister();
  for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url);
})()));`;
export function target(url) {
  const s = (url.searchParams.get('s') || url.searchParams.get('symbol') || '').toUpperCase();
  return SYM.test(s) ? `${HUB}/company/${s.replace(/&/g, '_')}/` : `${HUB}/`;
}
export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === '/sw.js') return new Response(KILL_SW, { headers: { 'content-type': 'application/javascript; charset=utf-8', 'cache-control': 'no-store', 'service-worker-allowed': '/' } });
    return new Response(null, { status: 301, headers: { location: target(url), 'cache-control': 'public, max-age=86400', 'strict-transport-security': 'max-age=31536000; includeSubDomains' } });
  },
};
