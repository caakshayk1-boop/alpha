// Tripwire, Rulebook and Radar hand /api/stream to Alpha's Worker, which holds the one price connection (worker/ticks.mjs).
// The request goes on as it came, so Alpha still sees the page's Origin; the 101 answer is returned untouched, since a copy would lose its socket.
export async function relayStream(request, env) {
  const alpha = env.STREAM_UPSTREAM || env.MARKET_TICKER_UPSTREAM || env.ALPHA;
  const no = () => Response.json({ ok: false, error: 'the price stream is unavailable' }, { status: 503, headers: { 'cache-control': 'no-store' } });
  if (!alpha) return no();
  try { return await alpha.fetch(new Request('https://alpha.askakshay.com/api/stream', request)); } catch { return no(); }
}
