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
  /\b(what to watch|what you need to know|top picks|stocks? to (buy|watch)|target price|horoscope|quiz|best deals|buy now|multibagger|could soar|watch video|podcast|cartoon|transfer window)\b|\|\s*(letters?|editorial)\s*$/i;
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
const figures = (t) =>
  (String(t || "").match(/\d[\d,]*(?:\.\d+)?/g) || []).map((n) =>
    n.replace(/,/g, "").replace(/^0+(?=\d)/, ""),
  );
/** True when every number in the text also stands in the evidence. */
export const grounded = (text, evidence) => {
  const known = new Set(figures(evidence));
  return figures(text).every((n) => known.has(n));
};
/** "People are affected" says nothing. A missing reason is better. */
const EMPTY_WHY =
  /^(none|nothing|n\/?a|background only)\b|\b(is|are|may be|could be) (directly |also )?(affected|impacted)\b/i;
const stems = (t) =>
  (
    String(t || "")
      .toLowerCase()
      .match(/[\p{L}\d]{4,}/gu) || []
  )
    .filter(
      (w) =>
        !/^(will|with|within|from|that|this|their|have|face|faces)$/.test(w),
    )
    .map((w) => w.slice(0, 5));
/** True when a reason only says the headline and summary again. */
export function echoes(why, told) {
  const known = new Set(stems(told)),
    own = stems(why);
  return own.filter((w) => known.has(w)).length >= own.length * 0.7;
}
/** Splits the AI answer into a short headline, the brief, its consequence, one step and a call. */
export function readBrief(raw, evidence) {
  const text = String(raw || "").trim(),
    marks = [
      ...text.matchAll(
        /(?:^|\n|\s)[*_]*(head|brief|why(?: it matters)?|do|next step|type)[*_]*:[*_]*[ \t]*/gi,
      ),
    ].filter(
      (m) =>
        /^\s*[*_]*(HEAD|BRIEF|WHY|DO|NEXT|TYPE)/.test(m[0]) ||
        m[0].startsWith("\n"),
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
  const summary = (
    part.b ?? (marks.length ? text.slice(0, marks[0].index) : text)
  )
    .trim()
    .split(/\s+/)
    .slice(0, 70)
    .join(" ");
  // A model that has no reason or step to give often leaves the line out.
  if (summary.length < 15 || (part.w ?? part.b) === undefined) return null;
  const ok = (t) => !evidence || grounded(t, evidence);
  if (!ok(summary)) return null;
  const head = (part.h || "").replace(/[.\s]+$/, ""),
    size = head.split(/\s+/).length;
  const type = /^(act|watch|know)\b/i.exec(part.t || "")?.[1].toLowerCase();
  const step = part.d || "none";
  const next =
    /^(none|nothing|n\/?a|no action)\b/i.test(step) ||
    IDLE.test(step) ||
    !ok(step)
      ? ""
      : step.slice(0, 200);
  return {
    ...(head && size > 2 && size < 16 && ok(head) ? { short: head } : {}),
    summary,
    why:
      !part.w ||
      EMPTY_WHY.test(part.w) ||
      !ok(part.w) ||
      echoes(part.w, head + " " + summary)
        ? ""
        : part.w.slice(0, 300),
    next,
    ...(type ? { type: type === "act" && !next ? "watch" : type } : {}),
  };
}
/** Publisher text cut to a short at the end of a sentence where there is one. */
export function trim(text, max = 50) {
  const words = String(text || "")
    .split(" ")
    .filter(Boolean);
  if (words.length <= max) return words.join(" ");
  const cut = words.slice(0, max).join(" "),
    end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("? "));
  return end > cut.length * 0.45 ? cut.slice(0, end + 1) : cut + "…";
}
/** Enough text to read in the app, rather than a headline alone. */
export const told = (s) => !!s.ai || (s.summary || "").split(" ").length > 7;
/** The one number a story turns on, for the cover of a card with no picture. */
export function figure(s) {
  // Never make a headline number of people who were hurt.
  if (
    /\b(dead|deaths?|dies|died|kill\w*|injur\w*|casualt\w*|wounded|missing|murder\w*|rape\w*|suicide)\b/i.test(
      s.title + " " + s.summary,
    )
  )
    return null;
  const unit =
      "(?:\\s?(?:lakh crore|crore|cr|lakh|trillion|billion|million|bn|mn|k)\\b)?",
    tests = [
      new RegExp("(?:₹|\\$|€|£|Rs\\.? ?|Dh ?|RM ?)\\d[\\d,.]*\\d?" + unit, "i"),
      /\d[\d,.]*\s?(?:%|per ?cent\b)/i,
      /(?<![A-Z]{2} |[Nn]ifty |[Tt]op |[\d.,])\b(?!(?:19|20)\d\d\b)\d[\d,]+(?:\.\d+)?\s(?:lakh |crore |million |billion )?(?!(?:january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec|and|or|to|of|for|in|on|at|by|as|vs|am|pm|from|with|after|is|are|was|were|per|year|month|day|hour)\b)[a-z]{3,}/,
    ];
  for (const t of [s.short, s.title])
    for (const r of tests) {
      const m = r.exec(t || "");
      if (!m) continue;
      const big = /^(?:₹|\$|€|£|Rs\.? ?|Dh ?|RM ?)?\d[\d,.]*\s?%?/i.exec(
        m[0],
      )[0];
      const rest = m[0].slice(big.length).trim();
      // "444 crore" of what? Another line may carry the currency.
      if (/^\d/.test(big) && /^(lakh|crore|million|billion)/.test(rest)) break;
      return [
        big.replace(/[.,]$/, "").trim(),
        /^per ?cent$/i.test(rest) ? "%" : rest,
      ];
    }
  return null;
}
