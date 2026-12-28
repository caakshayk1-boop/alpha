// Editorial priorities affect reading order only. Alert thresholds stay separate.
export function priority(s) {
  const text = s.title.toLowerCase();
  const impact =
    /\b(rbi|sebi|budget|gst|inflation|rate cut|rates|tariffs?|policy|visa|regulator|earnings|results|recall|flood|shutdown|disruption|hiring|layoffs|deadline|outage|launches|acquisition|merger|profit|revenue|retail sales)\b/.test(
      text,
    );
  const fluff =
    /\b(what to watch|what you need to know|top picks|stocks to buy|target price|horoscope|quiz|best deals|buy now|multibagger|could soar|watch video)\b/.test(
      text,
    );
  return (
    s.score +
    (impact ? 12 : 0) +
    (s.sources.length > 1 ? 6 : 0) -
    (fluff ? 22 : 0)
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
