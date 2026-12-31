// The Rulebook review copy's only code (wrangler.lockedfree-preview.jsonc): built pages, read-only data from the live site, and the
// pushed price stream from alpha-preview. Nothing is written: any other method on /api/ is refused.
import { relayStream } from '../../worker/stream-relay.mjs';
import { relayNse } from '../../worker/nse.mjs';
import { bothPositions } from '../../worker/positions.mjs';
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === '/api/stream') return relayStream(request, env);
    if (url.pathname.startsWith('/api/nse/')) return relayNse(request, env);   // NSE delayed layer, held by alpha-preview
    if (url.pathname === '/api/position') return bothPositions(request, env, ctx, 'Rulebook');   // both books, as the live Worker answers (31 Dec 2026)
    if (url.pathname.startsWith('/api/')) {
      if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('The review copy is read-only.', { status: 405 });
      return fetch('https://lockedfree.askakshay.com' + url.pathname + url.search, { method: request.method, headers: { accept: request.headers.get('accept') || '*/*' } });
    }
    return env.ASSETS.fetch(request);
  },
};
