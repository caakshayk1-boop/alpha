import { FLUFF, IMPACT, told } from "./signal.mjs";
// Editorial priorities affect reading order only. Alert thresholds stay separate.
export function priority(s) {
  return (
    s.score +
    (IMPACT.test(s.title) ? 12 : 0) +
    (s.sources.length > 1 ? 6 : 0) +
    (s.call === "act" ? 10 : 0) +
    (s.hit?.length ? 12 : 0) -
    (FLUFF.test(s.title) ? 22 : 0) -
    (/\|\s[A-Z][\w’'-]+ [A-Z][\w’'-]+$/.test(s.title) ? 12 : 0) -
    // A headline with nothing to read behind it waits its turn.
    (told(s) ? 0 : 20)
  );
}
const COMMON =
  /^(after|amid|from|with|over|says|that|this|what|will|have|more|than|into|year|years|2026|2027|news|india|indian|first|their|about|before|against|details)$/;
const names = (s) =>
  new Set(
    (s.title.toLowerCase().match(/[\p{L}\d]{4,}/gu) || []).filter(
      (w) => !COMMON.test(w),
    ),
  );
/** The best stories in reading order. A topic or subject that already has its place steps back for others. */
export function edition(items, limit = 12) {
  const pool = items
    .slice()
    .sort((a, b) => priority(b) - priority(a) || b.at - a.at)
    .slice(0, 160)
    .map((s) => ({ s, base: priority(s), words: [...names(s)] }));
  const out = [],
    topics = {},
    subjects = {};
  while (pool.length && out.length < limit) {
    const value = ({ s, base, words }) =>
      base -
      (topics[s.topic] || 0) * 16 -
      Math.min(
        48,
        words.reduce((n, w) => n + Math.min(3, subjects[w] || 0) * 7, 0),
      );
    const best = pool.reduce((a, b) => (value(b) > value(a) ? b : a));
    out.push(best.s);
    topics[best.s.topic] = (topics[best.s.topic] || 0) + 1;
    for (const w of best.words) subjects[w] = (subjects[w] || 0) + 1;
    pool.splice(pool.indexOf(best), 1);
  }
  return out;
}
