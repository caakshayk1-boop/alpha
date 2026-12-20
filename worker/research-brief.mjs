// The public Radar model ranks dated evidence. No free-form input or account
// state is sent upstream. Never pass through cookies, headers or raw errors.
export const RESEARCH_PATH = '/api/research-brief';
const topics = new Set(['trend','peers','risk']);
const output = (value, status = 200) => Response.json(value, { status, headers: {
  'cache-control': status === 200 ? 'public, max-age=180' : 'no-store',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer'
} });
export async function researchBrief(request, get = fetch) {
  if (request.method !== 'GET') return output({error:'Read only'},405);
  const params = new URL(request.url).searchParams;
  const s = params.get('s') || '', q = params.get('q');
  if (!/^[A-Z0-9&-]{1,20}$/.test(s) || !topics.has(q)) return output({error:'Unsupported question'},400);
  const url = new URL('https://radar.askakshay.com/api/research');
  url.search = new URLSearchParams({s, q}).toString();
  try {
    // The deployed Workers runtime accepts manual and follow. Treat all redirects as an unavailable source.
    const result = await get(url.href, { signal:AbortSignal.timeout(9500), redirect:'manual' });
    if (result.status === 404) return output({error:'No coverage in this edition'},404);
    if (!result.ok) throw new Error();
    const {source, date, lines, kind} = await result.json();
    if (!['workers-ai','metrics'].includes(source) || !/^\d{4}-\d\d-\d\d$/.test(date) ||
        !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0,10)!==date ||
        !Array.isArray(lines)) throw new Error();
    const facts = [...new Set(lines.filter(line=>typeof line==='string' && line.trim() && line.length<=420).map(line=>line.trim()))].slice(0,3);
    if (!facts.length) throw new Error();
    // A written answer (20 Dec 2026) is one checked paragraph from the same facts; it is labelled as written, not ranked.
    return output({s,q,source,date,lines:facts,...(kind==='written'&&source==='workers-ai'&&facts.length===1?{kind:'written'}:{})});
  } catch { return output({error:'Research temporarily unavailable'},503); }
}
