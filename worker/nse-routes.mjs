// /api/nse/* on Alpha's Worker. See worker/nse.mjs for the source, its terms and the rules kept.
import { nseTool, LABEL } from './nse.mjs';

const out = (body, maxAge = 30) => new Response(JSON.stringify({ ...LABEL, ...body }), {
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': `public, max-age=${maxAge}`, 'access-control-allow-origin': '*' },
});

export async function nseRoute(request, url, ctx, { preview = false } = {}) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('GET only', { status: 405 });
  const path = url.pathname.replace(/\/+$/, '');
  if (path === '/api/nse/tools') {
    const [eod, live] = await Promise.all(['eod', 'live'].map((s) => nseTool(s, 'tools/list', {}, { ttl: 21600, ctx })));
    const slim = (r) => (r.ok ? { ok: true, tools: (r.data?.tools || []).map((t) => ({ name: t.name, description: t.description, input: t.inputSchema })) } : r);
    return out({ eod: slim(eod), live: slim(live) }, 300);
  }
  // Review copy only: one named tool with given arguments, to read NSE's answer shapes. Live never serves this.
  if (preview && path === '/api/nse/raw') {
    const srv = url.searchParams.get('srv') === 'eod' ? 'eod' : 'live';
    const tool = url.searchParams.get('tool') || '';
    let args = {}; try { args = JSON.parse(url.searchParams.get('args') || '{}'); } catch { return out({ ok: false, error: 'args must be JSON' }, 0); }
    const list = await nseTool(srv, 'tools/list', {}, { ttl: 21600, ctx });
    if (!list.ok || !(list.data?.tools || []).some((t) => t.name === tool)) return out({ ok: false, error: 'unknown tool' }, 0);
    return out(await nseTool(srv, tool, args, { ttl: 60, ctx }), 30);
  }
  return out({ ok: false, error: 'unknown NSE route' }, 0);
}
