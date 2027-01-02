/** Can this site be reached now? navigator.onLine only says a network is attached: it stays true on a Wi-Fi with no internet, and a page
 *  served from the saved copy then showed old figures without saying so (2 Jan 2027). Any answer from the server, even an error, counts. */
export async function reachable(get = (u, o) => fetch(u, o), online = () => navigator.onLine) {
  if (!online()) return false;
  try { await get('/manifest.webmanifest', { method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout(8000) }); return true; }
  catch (e) { return e?.name === 'TimeoutError' || e?.name === 'AbortError'; }   // slow is not offline
}
