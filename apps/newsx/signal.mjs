// Turns a ranked story into something to decide on: how well it is evidenced, and whether to act, watch or just know.
// Plain rules, shared by the server, the alerts and the page. The AI brief may refine the call but never outranks the evidence.
const DAY = 864e5;
const seen = new Map();
function norm(s) {
  const text = String(s || "");
  if (!seen.has(text)) {
    if (seen.size > 3000) seen.clear();
    seen.set(
      text,
      " " +
        (text
          .toLowerCase()
          .match(/[\p{L}\d]+/gu)
          ?.join(" ") || "") +
        " ",
    );
  }
  return seen.get(text);
}
/** Whole-word match. Terms of four letters or more also match longer forms: "rate" finds "rates", "AI" never finds "said". */
export function finds(text, term) {
  const t = norm(term).trim();
  if (!t) return false;
  const hay = norm(text);
  if (hay.includes(" " + t + " ")) return true;
  const stem = t.length > 4 ? t.replace(/s$/, "") : t;
  return stem.length > 3 && hay.includes(" " + stem);
}
const STOP = new Set(
  "what the is in why did on of to are about news a an and for how has have was with from latest today".split(
    " ",
  ),
);
export const terms = (q) =>
  norm(q)
    .trim()
    .split(" ")
    .filter((w) => w && !STOP.has(w));
/** Stories holding at least half of the words, best match first. */
export function search(list, q, text) {
  const words = terms(q);
  if (!words.length) return list;
  return list
    .map((s) => ({
      s,
      n: words.filter((w) => finds(text(s), w)).length,
      t: words.filter((w) => finds(s.title, w)).length,
    }))
    .filter((r) => r.n >= Math.ceil(words.length / 2))
    .sort((a, b) => b.n - a.n || b.t - a.t)
    .map((r) => r.s);
}
export const WATCH_MAX = 12;
/** Watchlist terms as stored: trimmed, 2 to 40 characters, no repeats. */
export function cleanWatch(list) {
  const out = [];
  for (const raw of Array.isArray(list) ? list : []) {
    if (typeof raw !== "string") continue;
    const t = raw.replace(/\s+/g, " ").trim().slice(0, 40);
    if (
      norm(t).trim().length > 1 &&
      !out.some((x) => norm(x) === norm(t)) &&
      out.length < WATCH_MAX
    )
      out.push(t);
  }
  return out;
}
export const hits = (s, watch = []) =>
  watch.filter((t) => finds(s.title + " " + (s.ai ? "" : s.summary || ""), t));
/** 3: several publishers, one read at source. 2: one publisher read at source, or several through a search feed. 1: one search result. */
export function evidence(s) {
  const n = s.sources?.length || 0,
    direct = (s.sources || []).some((r) => r.authority > 0.9);
  const level = n > 1 && (direct || n > 2) ? 3 : n > 1 || direct ? 2 : 1;
  return {
    level,
    label: ["Single search result", "Limited coverage", "Widely reported"][
      level - 1
    ],
  };
}
/** Percentages that headlines on the same story do not agree on. */
export function disputed(s) {
  const sets = (s.sources || [])
    .map((r) => new Set(r.title.match(/\d+(?:\.\d+)?(?=\s*(?:%|per ?cent))/gi)))
    .filter((x) => x.size);
  for (let i = 0; i < sets.length; i++)
    for (let j = i + 1; j < sets.length; j++)
      if (![...sets[i]].some((v) => sets[j].has(v)))
        return [...new Set([...sets[i], ...sets[j]])].map((v) => v + "%");
  return [];
}
const DUE =
  /\b(flights? (\w+ ){0,5}(cancel(l?ed)?|grounded|suspended|diverted)|(cancel(led|s)?|grounds?|suspends?|diverts?) (\w+ ){0,3}flights?|(residents|passengers|travell?ers|commuters|customers|public)\b.{0,40}\b(advised|urged|told|asked) to|deadlines?|last date|due date|takes? effect|effective from|applications? (open|close)s?|mandatory|recalls?|recalled|(to|will) (close|shut|suspend)|outage|visa (rules?|fees?|changes?))\b/i;
/** Share tips, previews and talking points. Never more than background. */
export const FLUFF =
  /\b(what to watch|what you need to know|top picks|stocks? to (buy|watch)|target price|horoscope|quiz|best deals|buy now|multibagger|could soar|watch video|podcast|cartoon)\b/i;
/** Steps that only say "keep reading". An empty step is better than one of these. */
const IDLE =
  /^(monitor|follow|track|watch|stay|keep|await|wait)\b|^(review|read|check|see|look at)( \w+)?( \w+)? (news|updates?|reports?|data|protocols?|details|information|developments?|situation|article|results)\W*$/i;
const OPEN =
  /\b(may|might|could|plans? to|planning|propos\w+|expected|likely|considers?|considering|mulls?|eyes|talks|survey|forecasts?|draft)\b/i;
export const IMPACT =
  /\b(rbi|sebi|budget|gst|inflation|rate cut|rates?|tariffs?|policy|visa|regulator|earnings|results|recall|flood|shutdown|disruption|hiring|layoffs|deadline|outage|acquisition|merger|profit|revenue|retail sales)\b/i;
/** The call on a story, with the one reason that decided it. */
export function verdict(s, watch = []) {
  const { level } = evidence(s),
    hit = hits(s, watch);
  let call = "know",
    because = "Background";
  const due = DUE.test(s.title) && !OPEN.test(s.title) && s.topic !== 1;
  if (FLUFF.test(s.title)) {
    // Stays background, whatever the AI suggests.
  } else if (due) {
    call = "act";
    because = "Date, rule or travel change";
  } else if (["act", "watch", "know"].includes(s.type)) {
    call = s.type;
    because = {
      act: "You can do something now",
      watch: "Still developing",
      know: "Background",
    }[call];
  } else if (OPEN.test(s.title)) {
    call = "watch";
    because = "Not settled yet";
  } else if (IMPACT.test(s.title)) {
    call = "watch";
    because = "Could move costs or plans";
  }
  if (call === "act" && level < 2) {
    call = "watch";
    because = "One unconfirmed report";
  }
  if (call === "know" && hit.length) {
    call = "watch";
    because = "On your watchlist";
  }
  return { call, because };
}
/** Adds everything the page shows about a story. Safe to run again on its own output. */
export const judge = (s, p) => ({
  ...s,
  ...verdict(s, p?.watch),
  hit: hits(s, p?.watch),
  level: evidence(s).level,
  coverage: evidence(s).label,
  disputed: disputed(s),
});
/** First seen, or picked up by another publisher, after the last visit. */
export const isNew = (s, since) =>
  since > 0 && ((s.found || s.at) > since || (s.grew || 0) > since);

export const WHEN = [
  ["today", "Today", 0],
  ["tomorrow", "Tomorrow", 1],
  ["week", "In a week", 7],
  ["later", "Someday", null],
];
export const dayIn = (zone, now = Date.now(), add = 0) =>
  new Date(now + add * DAY).toLocaleDateString("sv-SE", { timeZone: zone });
export function dueDate(when, zone, now = Date.now()) {
  const w = WHEN.find((x) => x[0] === when);
  return !w || w[2] === null ? null : dayIn(zone, now, w[2]);
}
/** Open tasks first, soonest first, undated last. Done tasks follow, latest first. */
export const agenda = (tasks) =>
  tasks
    .slice()
    .sort(
      (a, b) =>
        Number(!!a.done) - Number(!!b.done) ||
        (a.done
          ? b.done - a.done
          : (a.due || "9999").localeCompare(b.due || "9999") || a.at - b.at),
    );
/** Splits the AI answer. Only the brief and its consequence are required. */
export function readBrief(raw) {
  const text = String(raw || "").trim(),
    marks = [
      ...text.matchAll(
        /(?:^|\n|\s)[*_]*(why(?: it matters)?|do|next step|type)[*_]*:[*_]*\s*/gi,
      ),
    ].filter(
      (m) => /^\s*[*_]*(WHY|DO|NEXT|TYPE)/.test(m[0]) || m[0].startsWith("\n"),
    );
  const part = {};
  marks.forEach((m, i) => {
    const k = m[1].toLowerCase()[0];
    part[k === "n" ? "d" : k] ??= text
      .slice(m.index + m[0].length, marks[i + 1]?.index)
      .replace(/\s+/g, " ")
      .replace(/[*_]+$/, "")
      .trim();
  });
  const summary = (marks.length ? text.slice(0, marks[0].index) : text)
    .trim()
    .split(/\s+/)
    .slice(0, 60)
    .join(" ");
  if (summary.length < 15 || !part.w) return null;
  const type = /^(act|watch|know)\b/i.exec(part.t || "")?.[1].toLowerCase();
  const step = part.d || "none";
  const next =
    /^(none|nothing|n\/?a|no action)\b/i.test(step) || IDLE.test(step)
      ? ""
      : step.slice(0, 200);
  return {
    summary,
    why: /^background only\b/i.test(part.w) ? "" : part.w.slice(0, 400),
    next,
    ...(type ? { type: type === "act" && !next ? "watch" : type } : {}),
  };
}
