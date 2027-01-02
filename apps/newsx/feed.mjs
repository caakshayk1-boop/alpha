import { XMLParser } from "fast-xml-parser";
import * as he from "he";
import { hits, judge, trim } from "./signal.mjs";
const google = (q, c = "IN") =>
  "https://news.google.com/rss/search?q=" +
  encodeURIComponent(q + " when:3d") +
  "&hl=en-" +
  c +
  "&gl=" +
  c +
  "&ceid=" +
  c +
  ":en";
// Topic, name, address and, for publishers that may refuse us, the search that stands in for them.
export const feeds = [
  [
    0,
    "Indian Express",
    "https://indianexpress.com/section/india/feed/",
    "site:indianexpress.com india",
  ],
  [0, "The Hindu", "https://www.thehindu.com/news/national/feeder/default.rss"],
  [1, "BBC", "https://feeds.bbci.co.uk/news/world/rss.xml"],
  [1, "Al Jazeera", "https://www.aljazeera.com/xml/rss/all.xml"],
  [
    2,
    "Economic Times",
    "https://economictimes.indiatimes.com/markets/rssfeeds/1977021501.cms",
  ],
  [2, "Mint", "https://www.livemint.com/rss/markets"],
  [
    3,
    "Gulf search",
    google(
      'Dubai hiring OR UAE jobs OR Saudi recruitment OR Dubai "FP&A"',
      "AE",
    ),
  ],
  [
    4,
    "TechCrunch",
    "https://techcrunch.com/category/artificial-intelligence/feed/",
    "site:techcrunch.com AI",
  ],
  [4, "AI search", google('Anthropic Claude OR "Claude Code"', "US")],
  [5, "Retail Dive", "https://www.retaildive.com/feeds/news/"],
  [
    5,
    "Retail search",
    google(
      '("retail sales" OR "retail earnings" OR "FP&A") (Malaysia OR India OR UAE)',
    ),
  ],
  [
    6,
    "KL search",
    google(
      '"Kuala Lumpur" (transport OR economy OR traffic OR development)',
      "MY",
    ),
  ],
  [
    7,
    "Indian Express",
    "https://indianexpress.com/section/cities/kolkata/feed/",
    "site:indianexpress.com kolkata",
  ],
  [7, "Kolkata search", google("Kolkata metro OR Kolkata airport")],
  [
    7,
    "Times of India",
    "https://timesofindia.indiatimes.com/rssfeeds/-2128830821.cms",
  ],
  [
    5,
    "ET Retail",
    "https://retail.economictimes.indiatimes.com/rss/topstories",
  ],
  [
    6,
    "Free Malaysia Today",
    "https://www.freemalaysiatoday.com/feed/",
    'site:freemalaysiatoday.com "Kuala Lumpur"',
  ],
  [4, "BBC Technology", "https://feeds.bbci.co.uk/news/technology/rss.xml"],
  [
    4,
    "The Guardian",
    "https://www.theguardian.com/technology/artificialintelligenceai/rss",
    "site:theguardian.com artificial intelligence",
  ],
  [3, "Gulf hiring", google('"Dubai" "hiring" OR "UAE" "jobs"', "IN")],
  [3, "Gulf careers", google("Dubai finance jobs", "US")],
];
const clean = (s) =>
  he
    .decode(String(s || ""))
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const words = (s) =>
  new Set(
    s
      .toLowerCase()
      .match(/[\p{L}\d]+/gu)
      ?.filter(
        (w) =>
          w.length > 2 &&
          !/^(the|and|from|with|for|after|over|says|how|this|that|are|has|why|will|news)$/.test(
            w,
          ),
      ),
  );
const cache = new Map();
function tokens(a) {
  if (cache.size > 1500) cache.clear();
  if (!cache.has(a)) cache.set(a, words(a));
  return cache.get(a);
}
export function match(a, b) {
  if (a === b) return true;
  let x = tokens(a),
    y = tokens(b),
    n = [...x].filter((w) => y.has(w)).length;
  return n >= 4 && (2 * n) / (x.size + y.size) >= 0.64;
}
/** Some feeds open with the photo caption and a dateline. The news starts after both. */
const opening = (t) =>
  t
    .replace(/^.{0,320}?\([^()]*\b(?:pics?|gambar)\b[^()]*\)\s*/i, "")
    .replace(/^[A-Z][A-Z ,.]+:\s*/, "");
const MALAY =
  /\b(yang|dengan|untuk|kata|polis|kes|mahu|gesa|akan|nafi|ditahan|dakwa|dakwaan|dan|punca|rakyat|bekas|kerusi|usaha|boleh)\b/i;
/** Kuala Lumpur news in English: the city is in the headline or named early in the story. */
export const local = (title, text = "") =>
  !MALAY.test(title) &&
  (/kuala lumpur|klang valley|\bKL(IA|CC)?\b|malaysia airlines/i.test(title) ||
    /Kuala Lumpur|Klang Valley/.test(
      opening(text).split(" ").slice(0, 45).join(" "),
    ));
function body(i) {
  const raw = [i.description, i["content:encoded"]].map((t) =>
      he.decode(String(t?.["#text"] ?? t ?? "")),
    ),
    texts = raw.map(clean);
  const text = opening(
    texts[1].length > texts[0].length * 1.5 ? texts[1] : texts[0],
  );
  const image = picture(i, raw.join(" "));
  return {
    excerpt: text.split(" ").slice(0, 110).join(" "),
    ...(image ? { image } : {}),
  };
}
/** Feeds link thumbnails too small to read or originals of several megabytes. Ask for a phone's size. */
export function sized(url) {
  const id =
    /^https:\/\/((?:static\.toiimg|img\.etimg|etimg\.etb2bimg)\.com)\/(?:photo\/msid-|thumb\/img-size-\d+\/)(\d+)/.exec(
      url,
    );
  if (id)
    return `https://${id[1]}/thumb/msid-${id[2]},width-640,resizemode-4.cms`;
  if (/^https:\/\/images\.indianexpress\.com\/[^?]+$/.test(url))
    return url + "?w=800";
  return url
    .replace(/(ichef\.bbci\.co\.uk\/\w+\/\w+)\/240\//, "$1/640/")
    .replace(/(\/alternates\/LANDSCAPE)_1200\//, "$1_660/");
}
/** The picture a publisher attaches to its own feed item, in a size that suits a phone. */
export function picture(i, html = "") {
  const all = [
    i["media:content"],
    i["media:group"]?.["media:content"],
    i["media:thumbnail"],
    i.enclosure,
  ]
    .flat()
    .filter(
      (m) =>
        m?.["@_url"] &&
        !/^(video|audio)/.test(m["@_type"] || m["@_medium"] || ""),
    )
    .sort((a, b) => (Number(b["@_width"]) || 1) - (Number(a["@_width"]) || 1));
  const url = he
    .decode(
      String(
        (all.find((m) => (Number(m["@_width"]) || 0) <= 1400) || all[0])?.[
          "@_url"
        ] ||
          /<img[^>]+src=["']([^"']+)/i.exec(html)?.[1] ||
          "",
      ),
    )
    .trim();
  if (
    !/^https:\/\/[^\s"'<>]{8,500}$/.test(url) ||
    /\.(mp[34]|svg|gif)\b/i.test(url)
  )
    return "";
  return sized(url);
}
/** `own` marks a search limited to one publisher, which needs no check on the headline's subject. */
export function parse(xml, [topic, name, url, own], now = Date.now()) {
  if (xml.length > 2500000 || /<!ENTITY/i.test(xml)) return [];
  const items =
    new XMLParser({
      ignoreAttributes: false,
      processEntities: false,
      parseTagValue: false,
    }).parse(xml)?.rss?.channel?.item || [];
  return [items]
    .flat()
    .slice(0, topic === 3 || topic === 6 ? 100 : 18)
    .flatMap((i) => {
      const at = Date.parse(i.pubDate),
        link = clean(i.link),
        agg = url.includes("news.google.com"),
        source = agg ? clean(i.source?.["#text"] || i.source || name) : name;
      let title = clean(i.title).slice(0, 250);
      if (agg && title.endsWith(" - " + source))
        title = title.slice(0, -source.length - 3);
      if (
        topic === 3 &&
        (!/Dubai|UAE|Emirates|Saudi|Riyadh|Gulf|Abu Dhabi/i.test(title) ||
          !/hir(e|ing)|recruit|jobs?|vacanc|careers?|FP&A|employment|salar(y|ies)|workforce/i.test(
            title,
          ))
      )
        return [];
      if (
        name === "BBC Technology" &&
        !/\bAI\b|artificial intelligence|anthropic|claude|openai/i.test(title)
      )
        return [];
      if (topic === 4 && agg && !own && !/anthropic|claude/i.test(title))
        return [];
      if (topic === 5 && agg && !/retail|FP&A|stores?|supermarket/i.test(title))
        return [];
      const text = agg ? { excerpt: "" } : body(i);
      if (topic === 6 && !local(title, text.excerpt)) return [];
      if (topic === 7 && agg && !/kolkata|calcutta/i.test(title)) return [];
      if (
        !title ||
        !/^https:\/\//i.test(link) ||
        !(at <= now + 300000 && at > now - 72 * 3600000)
      )
        return [];
      return [
        {
          topic,
          title,
          at,
          source,
          link,
          ...text,
          authority: agg ? 0.76 : 0.96,
        },
      ];
    });
}
async function load(f) {
  try {
    const r = await fetch(f[2], {
      signal: AbortSignal.timeout(8500),
      headers: {
        Accept: "application/rss+xml,application/xml,text/xml,*/*",
        "User-Agent": "NewsX/1.0 (+https://newsx.askakshay.com)",
      },
    });
    if (r.ok) {
      const rows = parse(await r.text(), f);
      return { rows, note: rows.length ? "" : "nothing new" };
    }
    await r.body?.cancel();
    return { rows: [], note: "answered " + r.status };
  } catch (e) {
    return {
      rows: [],
      note: e?.name === "TimeoutError" ? "timed out" : "unreachable",
    };
  }
}
/** Health lists each feed with its story count and, when something was off, what happened. */
export async function collect() {
  const lists = await Promise.all(
    feeds.map(async (f) => {
      const first = await load(f);
      if (!f[3] || first.rows.length || first.note === "nothing new")
        return first;
      const back = await load([f[0], f[1], google(f[3]), true]);
      return back.rows.length
        ? { rows: back.rows, note: first.note + ", used search instead" }
        : first;
    }),
  );
  return {
    rows: lists.flatMap((l) => l.rows),
    health: lists.map((l, i) => [
      feeds[i][1],
      l.rows.length,
      ...(l.note ? [l.note] : []),
    ]),
  };
}
export function cluster(rows, old = [], now = Date.now()) {
  const out = [],
    taken = new Set();
  for (const r of rows.sort(
    (a, b) => b.authority - a.authority || b.at - a.at,
  )) {
    let s = out.find((x) => x.id === r.link || match(x.title, r.title));
    if (!s) {
      const prior = old.find(
        (x) => !taken.has(x.id) && (x.id === r.link || match(x.title, r.title)),
      );
      if (prior) taken.add(prior.id);
      s = {
        id: prior?.id || r.link,
        title: r.title,
        at: r.at,
        found: prior ? prior.found || prior.at : now,
        topic: r.topic,
        authority: r.authority,
        sources: [],
        summary: trim(r.excerpt),
        why: "",
      };
      if (prior?.grew) s.grew = prior.grew;
      if (prior?.ai && prior.title === r.title)
        Object.assign(s, {
          ai: true,
          concise: prior.concise,
          summary: prior.summary,
          why: prior.why,
          next: prior.next || "",
          ...(prior.short ? { short: prior.short } : {}),
          ...(prior.type ? { type: prior.type } : {}),
        });
      if (prior?.skip && prior.title === r.title) s.skip = prior.skip;
      if (prior?.image) s.image = sized(prior.image);
      s.prior = prior;
      out.push(s);
    }
    if (!s.image && r.image) s.image = r.image;
    add(s, r);
  }
  // Feeds are short. A publisher that reported the story earlier still counts after its item scrolls away.
  for (const s of out) {
    const before = s.prior?.sources;
    delete s.prior;
    if (!before) continue;
    if (s.sources.some((r) => !before.some((x) => same(x, r)))) s.grew = now;
    for (const r of before) if (now - r.at < 72 * 36e5) add(s, r);
  }
  return out;
}
const same = (a, b) => a.source.toLowerCase() === b.source.toLowerCase();
const add = (s, r) => {
  if (!s.sources.some((x) => same(x, r))) s.sources.push(r);
};
/**
 * 0 to 100. Evidence and age set the base, topic feedback moves it by up to a quarter,
 * and a watchlist match adds a quarter. Several publishers make up for a story found only by search.
 */
export function rank(list, p, now = Date.now()) {
  return list
    .filter((x) => p.topics.includes(x.topic) && now - x.at < 72 * 3600000)
    .map((x) => {
      const age = Math.max(0, now - x.at) / 36e5,
        n = Math.min(3, x.sources.length);
      const score = Math.min(
        100,
        Math.round(
          93 *
            Math.max(x.authority, [0, 0, 0.84, 0.9][n]) *
            Math.exp(-age / 24) *
            [0, 0.73, 0.96, 1][n] *
            (1 + (p.weights?.[x.topic] || 0) * 0.05) *
            (hits(x, p.watch).length ? 1.25 : 1),
        ),
      );
      return judge({ ...x, score }, p);
    })
    .sort((a, b) => b.score - a.score || b.at - a.at);
}
export function quiet(h, p) {
  return p.start > p.end
    ? h >= p.start || h < p.end
    : h >= p.start && h < p.end;
}
