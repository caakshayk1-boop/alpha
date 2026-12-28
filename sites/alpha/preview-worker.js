// The Alpha review copy's only code (wrangler.alpha-preview.jsonc): pages come from the built site; read-only data requests go to
// the live Alpha so figures are real. Nothing is written: any method other than GET or HEAD on a data path is refused.
import { Ticks, tickStream } from '../../worker/ticks.mjs';
import { nseRoute } from '../../worker/nse-routes.mjs';
import { pnlLive } from '../../worker/pnl-live.js';
export { Ticks };
const LIVE = 'https://alpha.askakshay.com';
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === '/api/stream') return tickStream(request, env);
    if (url.pathname === '/api/pnl-live') return pnlLive(ctx);   // served here until live Alpha has it
    if (url.pathname.startsWith('/api/nse/')) return nseRoute(request, url, ctx, { preview: true });   // served here: live Alpha has no NSE layer yet
    if (/^\/(api|data|c|v1)\//.test(url.pathname)) {
      if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('The review copy is read-only.', { status: 405 });
      return fetch(LIVE + url.pathname + url.search, { method: request.method, headers: { accept: request.headers.get('accept') || '*/*' } });
    }
    return env.ASSETS.fetch(request);
  },
};
