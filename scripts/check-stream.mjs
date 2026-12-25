// Does the pushed price stream (worker/ticks.mjs) really carry trades? Connects as a page would and waits for Bitcoin, which trades
// every day, so this works when NSE is shut.
//   node scripts/check-stream.mjs https://alpha-preview.askakshay.workers.dev [more sites …]
// A new version takes a little while to reach every Cloudflare location, and until then the old one answers: a site is asked again
// for up to 90 seconds. The first site must pass. The others only relay to it and may still be deploying, so theirs is a report.
import WebSocket from 'ws';

const WAIT = 30_000, WATCH = 10_000, ROLLOUT = 90_000;
export const check = (site, origin = site) => new Promise((done) => {
  const seen = [], started = Date.now(); let messages = 0, first = null, timer = setTimeout(() => end('no trade arrived'), WAIT);
  const ws = new WebSocket(`${site.replace(/^http/, 'ws')}/api/stream`, { origin });
  const end = (why) => { clearTimeout(timer); ws.removeAllListeners(); ws.on('error', () => {}); ws.terminate(); done({ site, ok: !why, why, messages, trades: seen.length, firstAfterMs: first, last: seen.at(-1) ?? null }); };
  ws.on('unexpected-response', (_, res) => end(`answered ${res.statusCode}`));
  ws.on('error', (e) => end(e.message));
  ws.on('close', (code) => end(`closed ${code}`));
  ws.on('open', () => ws.send(JSON.stringify({ s: ['^BTC'] })));
  ws.on('message', (raw) => {
    messages++;
    for (const [sym, price, , t] of JSON.parse(raw).t) {
      if (sym !== '^BTC' || !(price > 0) || Math.abs(Date.now() / 1000 - t) > 120) return end(`a bad trade: ${sym} ${price} ${t}`);
      seen.push([sym, price, new Date(t * 1000).toISOString()]);
      if (first === null) { first = Date.now() - started; clearTimeout(timer); timer = setTimeout(() => end(null), WATCH); }
    }
  });
});

async function settle(site) {
  for (const started = Date.now(), tries = [];;) {
    const r = await check(site, process.env.STREAM_ORIGIN || site);
    if (r.ok || Date.now() - started > ROLLOUT) return { ...r, before: tries };
    tries.push(r.why); await new Promise((next) => setTimeout(next, 5000));
  }
}
const results = await Promise.all(process.argv.slice(2).map(settle));
for (const r of results) console.log(JSON.stringify(r));
if (!results[0]?.ok) { console.error('The price stream check failed. Pages fall back to polling.'); process.exit(1); }
