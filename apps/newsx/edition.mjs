import { IMPACT } from "./signal.mjs";
const FLUFF =
  /\b(what to watch|what you need to know|top picks|stocks to buy|target price|horoscope|quiz|best deals|buy now|multibagger|could soar|watch video)\b/i;
// Editorial priorities affect reading order only. Alert thresholds stay separate.
export function priority(s) {
  return (
    s.score +
    (IMPACT.test(s.title) ? 12 : 0) +
    (s.sources.length > 1 ? 6 : 0) +
    (s.call === "act" ? 10 : 0) +
    (s.hit?.length ? 12 : 0) -
    (FLUFF.test(s.title) ? 22 : 0)
  );
}
export function edition(items, limit = 12) {
  const pool = items
    .slice()
    .sort((a, b) => priority(b) - priority(a) || b.at - a.at);
  const out = [],
    counts = {};
  while (pool.length && out.length < limit) {
    const value = (s) => priority(s) - (counts[s.topic] || 0) * 16;
    const best = pool.reduce((a, b) => (value(b) > value(a) ? b : a));
    out.push(best);
    counts[best.topic] = (counts[best.topic] || 0) + 1;
    pool.splice(pool.indexOf(best), 1);
  }
  return out;
}
