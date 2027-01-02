import test from "node:test";
import assert from "node:assert/strict";
import { quiet, rank, cluster, collect, parse, feeds } from "./feed.mjs";
import { defaults } from "./topics.mjs";
import { service } from "./service.mjs";
const r = {
  title: "Central bank holds interest rates steady in India",
  source: "A",
  topic: 0,
  at: Date.now(),
  authority: 0.96,
  link: "https://a.com",
};
test("overnight and daytime quiet hours", () => {
  assert.deepEqual(
    [22, 23, 0, 6, 7, 21].map((h) => quiet(h, defaults)),
    [true, true, true, true, false, false],
  );
  assert.equal(quiet(12, { start: 10, end: 15 }), true);
});
test("deduplicate publishers and reward corroboration", () => {
  const a = cluster([
    r,
    r,
    {
      ...r,
      link: "https://b.com",
      source: "B",
      title: "India central bank holds interest rates steady",
    },
  ]);
  assert.equal(a.length, 1);
  assert.equal(a[0].sources.length, 2);
  assert(rank(a, defaults)[0].score >= 80);
  assert(rank(cluster([r]), defaults)[0].score < 80);
  assert.deepEqual(rank(a, { ...defaults, topics: [2] }), []);
});
test("Gulf hiring relevance, protocol and freshness", () => {
  const make = (title, url = "https://a.com", when = Date.now()) =>
    parse(
      "<rss><channel><item><title>" +
        title +
        "</title><link>" +
        url +
        "</link><pubDate>" +
        new Date(when).toUTCString() +
        "</pubDate></item></channel></rss>",
      feeds[6],
    ).length;
  assert.equal(make("Dubai hiring finance managers"), 1);
  assert.equal(make("Visit from the UAE"), 0);
  assert.equal(make("Dubai jobs", "javascript:x"), 0);
  assert.equal(make("Dubai jobs", "https://a.com", 0), 0);
});
test("owner store, daily limit, CSRF and push registration", async () => {
  const map = new Map([
    ["feed", { at: Date.now(), success: Date.now(), items: cluster([r]) }],
    ["prefs", { ...defaults, max: 1, start: 0, end: 0, threshold: 50 }],
    [
      "count:" +
        new Date().toLocaleDateString("sv-SE", { timeZone: defaults.zone }),
      1,
    ],
    ["sub", {}],
  ]);
  const db = {
    get: (k) => map.get(k),
    set: (k, v) => map.set(k, v),
    once: (k, v) => !map.has(k) && map.set(k, v),
  };
  const call = (body, origin = "https://test") =>
    service(
      new Request("https://test/api", {
        method: "POST",
        headers: { origin, "content-type": "application/json" },
        body: JSON.stringify(body),
      }),
      {},
      db,
    );
  assert.equal((await call({}, "https://other")).status, 403);
  assert.equal(
    (await call({ action: "push", sub: { endpoint: "https://example.com" } }))
      .status,
    400,
  );
  assert.equal((await (await call({})).json()).items.length, 1);
  assert(!map.has("sent:" + r.link));
  assert.equal(
    (await (await call({ action: "save", id: r.link, on: true })).json()).saved
      .length,
    1,
  );
});
import { edition } from "./edition.mjs";
test("brief prioritises impact, balances topics and does not mutate ranking", () => {
  const sample = (title, topic, score) => ({
    title,
    topic,
    score,
    sources: [r],
  });
  const list = [
    sample("Stocks to buy", 1, 70),
    sample("GST deadline extended", 1, 67),
    sample("Summer in Europe", 2, 65),
    sample("Inflation declines", 1, 64),
  ];
  assert.deepEqual(
    edition(list, 2).map((x) => x.title),
    ["GST deadline extended", "Summer in Europe"],
  );
  assert.equal(list[0].title, "Stocks to buy");
  assert.equal(edition([], 3).length, 0);
});
test("on-demand brief uses supplied evidence and is cached in bookmarks and feed", async () => {
  const x = cluster([
    {
      ...r,
      excerpt:
        "The central bank left its policy rate unchanged on Friday and said inflation is easing.",
    },
  ])[0];
  const map = new Map([
    ["feed", { at: Date.now(), items: [x] }],
    ["saved", [{ ...x }]],
  ]);
  const db = { get: (k) => map.get(k), set: (k, v) => map.set(k, v) };
  let n = 0;
  const env = {
    AI: {
      run: async () => {
        n++;
        return {
          response:
            "The central bank left rates unchanged.\nWHY: Lending rates may stay stable.",
        };
      },
    },
  };
  const call = async () =>
    service(
      new Request("https://test/api", {
        method: "POST",
        headers: { origin: "https://test", "content-type": "application/json" },
        body: JSON.stringify({ action: "brief", id: x.id }),
      }),
      env,
      db,
    );
  assert.equal(
    (await (await call()).json()).why,
    "Lending rates may stay stable.",
  );
  assert((await (await call()).json()).ai);
  assert.equal(n, 1);
  assert(map.get("saved")[0].ai);
});
test("no-code browsers have independent bookmarks and valid old sessions retain theirs", async () => {
  globalThis.FILES = {};
  const { NewsDesk } = await import("./worker.mjs");
  const { DatabaseSync } = await import("node:sqlite");
  const sqlite = new DatabaseSync(":memory:");
  const sql = {
    exec: (q, ...args) => {
      const stmt = sqlite.prepare(q);
      if (stmt.columns().length) return { toArray: () => stmt.all(...args) };
      return { rowsWritten: stmt.run(...args).changes };
    },
  };
  const desk = new NewsDesk(
    { storage: { sql, getAlarm: async () => Date.now() + 600000 } },
    { LOGIN_DIGEST: "old" },
  );
  desk.db.set("feed", {
    at: Date.now(),
    success: Date.now(),
    items: cluster([r]),
  });
  desk.db.set("saved", [{ id: "legacy" }]);
  const call = (cookie = "", b) =>
    desk.fetch(
      new Request("https://test/api", {
        headers: {
          origin: "https://test",
          cookie,
          "content-type": "application/json",
        },
        method: b ? "POST" : "GET",
        body: JSON.stringify(b),
      }),
    );
  const a = await call();
  assert.equal(a.status, 200);
  assert.deepEqual((await a.json()).saved, []);
  const cookie = a.headers.get("set-cookie").split(";")[0];
  await call(cookie, { action: "save", id: r.link, on: true });
  assert.equal((await (await call(cookie)).json()).saved[0].id, r.link);
  assert.deepEqual((await (await call()).json()).saved, []);
  const old = crypto.randomUUID() + crypto.randomUUID();
  const id = Buffer.from(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(old)),
  ).toString("hex");
  desk.db.set("session:old:" + id, Date.now() + 20000);
  assert.equal(
    (await (await call("__Host-newsx=" + old)).json()).saved[0].id,
    "legacy",
  );
  sqlite.close();
});
import { script, mp3 } from "./narration.mjs";
test("narration uses a single lead and speaks amounts, acronyms and context", () => {
  const title = "NSE rises 2% as RBI announces ₹50 crore";
  assert.equal(
    script({
      title,
      summary: title,
      ai: true,
      why: "Credit costs may change.",
    }),
    "N S E rises 2 percent as R B I announces 50 crore rupees. Credit costs may change.",
  );
  assert.equal(
    script({ title: "One headline", why: "Generic prompt" }),
    "One headline.",
  );
});
test("audio supports Safari probes, seeking and invalid ranges", async () => {
  const bytes = new Uint8Array(100).buffer;
  const probe = mp3(bytes, "bytes=0-1");
  assert.equal(probe.status, 206);
  assert.equal(probe.headers.get("Content-Range"), "bytes 0-1/100");
  assert.equal((await mp3(bytes, "bytes=20-").arrayBuffer()).byteLength, 80);
  assert.equal(mp3(bytes, "bytes=101-").status, 416);
});

import {
  agenda,
  cleanWatch,
  disputed,
  dueDate,
  evidence,
  finds,
  isNew,
  readBrief,
  search,
  verdict,
} from "./signal.mjs";
test("search matches whole words, plurals and short names", () => {
  assert(!finds("Minister said rain fell in Mumbai", "AI"));
  assert(finds("New AI rules", "AI"));
  assert(finds("RBI keeps rates steady", "rate"));
  assert(finds("FP&A roles open in Dubai", "FP&A"));
  const list = [
    { title: "He said so" },
    { title: "AI rules in India" },
    { title: "India votes" },
  ];
  assert.deepEqual(
    search(list, "what is AI in India?", (s) => s.title).map((s) => s.title),
    ["AI rules in India", "India votes"],
  );
});
test("topic feedback keeps working in both directions and the watchlist lifts a story", () => {
  const a = cluster([{ ...r }]),
    at = (weights, watch = []) =>
      rank(a, { ...defaults, weights, watch })[0].score;
  assert(at({ 0: 5 }) > at({ 0: 3 }) && at({ 0: 3 }) > at({}));
  assert(at({ 0: -2 }) < at({}));
  assert(at({}, ["interest rates"]) > at({}) * 1.2);
});
test("a search-only Gulf story can reach the default alert score once three publishers carry it", () => {
  const g = (source) => ({
    ...r,
    topic: 3,
    authority: 0.76,
    source,
    link: "https://" + source + ".com",
    title: "Dubai retailers step up hiring for finance roles",
  });
  assert(
    rank(cluster([g("a"), g("b"), g("c")]), defaults)[0].score >=
      defaults.threshold,
  );
  assert(rank(cluster([g("a")]), defaults)[0].score < 60);
});
test("earlier publishers still count, one old story feeds only one new one", () => {
  const before = cluster(
    [r, { ...r, source: "B", link: "https://b.com" }],
    [],
    5,
  );
  const after = cluster([{ ...r }], before, 9);
  assert.equal(after[0].sources.length, 2);
  assert.equal(after[0].found, 5);
  assert.equal(after[0].grew, undefined);
  const more = cluster(
    [{ ...r, source: "C", link: "https://c.com" }],
    before,
    9,
  );
  assert.equal(more[0].grew, 9);
  assert(isNew(more[0], 7) && !isNew(after[0], 7) && !isNew(after[0], 0));
  const split = cluster(
    [
      {
        ...r,
        title: "Central bank holds interest rates steady in India today again",
      },
      {
        ...r,
        link: "https://z.com",
        title: "India central bank interest rates steady holds",
      },
    ],
    before,
  );
  assert.equal(new Set(split.map((s) => s.id)).size, split.length);
});
test("the call needs evidence, and the AI cannot outrank it", () => {
  const s = (title, o = {}) => ({
    title,
    topic: 0,
    sources: [{ title, authority: 0.96, source: "A" }],
    ...o,
  });
  assert.equal(
    verdict(s("GST return deadline moved to 15 January")).call,
    "act",
  );
  assert.equal(verdict(s("Government may extend GST deadline")).call, "watch");
  assert.equal(verdict(s("Museum wins award")).call, "know");
  assert.equal(
    verdict(s("Museum wins award"), ["museum"]).because,
    "On your watchlist",
  );
  const thin = s("GST deadline moved", {
    type: "act",
    sources: [{ title: "x", authority: 0.76, source: "A" }],
  });
  assert.equal(verdict(thin).call, "watch");
  assert.equal(evidence(thin).level, 1);
  // Real headlines that the first live edition got wrong.
  for (const t of [
    "Indian airlines cancel 194 flights to Gulf region and beyond",
    "West Asia strife: Several flights between Kochi and UAE cancelled",
    "Avalanche warning: Drass residents in vulnerable areas advised to shift to safer areas",
  ])
    assert.equal(verdict(s(t, { type: "know" })).call, "act", t);
  for (const t of [
    "Top 2 stocks to buy on Mon; check expected returns, stop loss, target price",
    "Five defence stocks to watch ahead of Budget 2027",
    "Minister launches portal to monitor compliance",
  ])
    assert.equal(verdict(s(t)).call, "know", t);
  assert.equal(
    verdict(s("Airlines may cancel flights to Dubai")).call,
    "watch",
  );
});
test("steps that only say to keep reading are dropped, real ones stay", () => {
  const step = (d) =>
    readBrief("Airlines cut 194 flights. WHY: Trips change.\nDO: " + d).next;
  for (const d of [
    "Monitor news updates.",
    "Review protocols.",
    "Monitor weather reports.",
    "Review sales data.",
  ])
    assert.equal(step(d), "", d);
  for (const d of [
    "Check flight status.",
    "Review your January supplier contracts for the new tariff.",
  ])
    assert.equal(step(d), d);
  assert.equal(
    readBrief("The museum won an award.\nWHY: Background only.\nDO: none").why,
    "",
  );
});
test("a feed that refuses us is replaced by a search and says so", async () => {
  const real = globalThis.fetch,
    agents = new Set();
  const item = (title, source) =>
    `<rss><channel><item><title>${title}</title><link>https://x.com/${encodeURIComponent(title)}</link><pubDate>${new Date().toUTCString()}</pubDate><source>${source}</source></item></channel></rss>`;
  globalThis.fetch = async (url, o) => {
    agents.add(o.headers["User-Agent"]);
    const u = decodeURIComponent(url);
    if (u.includes("site:techcrunch.com"))
      return new Response(
        item("Startup ships a new model - TechCrunch", "TechCrunch"),
      );
    if (u.includes("retaildive")) throw new TypeError("no route");
    if (u.includes("livemint")) return new Response("<rss><channel/></rss>");
    return new Response("", { status: 403 });
  };
  try {
    const { rows, health } = await collect();
    const of = (n) => health.find((h) => h[0] === n);
    assert.deepEqual(of("TechCrunch"), [
      "TechCrunch",
      1,
      "answered 403, used search instead",
    ]);
    assert.deepEqual(of("Retail Dive"), ["Retail Dive", 0, "unreachable"]);
    assert.deepEqual(of("Mint"), ["Mint", 0, "nothing new"]);
    assert.deepEqual(of("BBC"), ["BBC", 0, "answered 403"]);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].authority, 0.76);
    assert(![...agents].includes(undefined));
  } finally {
    globalThis.fetch = real;
  }
});
test("conflicting percentages are flagged, agreeing ones are not", () => {
  const s = (...t) => ({ sources: t.map((title) => ({ title })) });
  assert.deepEqual(disputed(s("Sales rise 4.1%", "Sales up 3.9 per cent")), [
    "4.1%",
    "3.9%",
  ]);
  assert.deepEqual(
    disputed(s("Sales rise 4.1%", "Sales up 4.1% on 2%", "Sales rise")),
    [],
  );
});
test("AI answers are split into brief, reason, step and call", () => {
  const b = readBrief(
    "The bank kept rates at 5.25%.\n**WHY:** Borrowing stays flat.\nDO: Recheck the loan forecast.\nTYPE: act",
  );
  assert.deepEqual(b, {
    summary: "The bank kept rates at 5.25%.",
    why: "Borrowing stays flat.",
    next: "Recheck the loan forecast.",
    type: "act",
  });
  assert.equal(
    readBrief(
      "The bank kept rates at 5.25%. WHY: Flat costs. DO: none TYPE: act",
    ).type,
    "watch",
  );
  assert.equal(readBrief("The bank kept rates at 5.25%."), null);
});
test("watchlist terms are cleaned, capped and kept when an older page saves settings", async () => {
  assert.deepEqual(cleanWatch([" RBI ", "rbi", "", "&", 4, "FP&A"]), [
    "RBI",
    "FP&A",
  ]);
  assert.equal(
    cleanWatch(Array.from({ length: 30 }, (_, i) => "term " + i)).length,
    12,
  );
  const map = new Map([["prefs", { ...defaults, watch: ["RBI"] }]]);
  const { watch, ...old } = defaults;
  await service(
    new Request("https://test/api", {
      method: "POST",
      headers: { origin: "https://test", "content-type": "application/json" },
      body: JSON.stringify({ ...old, action: "prefs" }),
    }),
    {},
    { get: (k) => map.get(k), set: (k, v) => map.set(k, v) },
  );
  assert.deepEqual(map.get("prefs").watch, ["RBI"]);
});
test("a story becomes a dated action with a note, then done, then gone", async () => {
  const x = cluster([r])[0];
  const map = new Map([
    [
      "feed",
      { at: Date.now(), success: Date.now(), health: feeds, items: [x] },
    ],
    ["push", { publicKey: "k", privateKey: "k" }],
  ]);
  const db = {
    get: (k) => map.get(k),
    set: (k, v) => map.set(k, v),
    once: () => false,
  };
  const call = async (b) => {
    const res = await service(
      new Request("https://test/api", {
        method: "POST",
        headers: { origin: "https://test", "content-type": "application/json" },
        body: JSON.stringify({ action: "task", ...b }),
      }),
      {},
      db,
    );
    return [res.status, (await res.json()).tasks];
  };
  let [, t] = await call({ id: x.id, when: "tomorrow" });
  assert.equal(t[0].due, dueDate("tomorrow", defaults.zone));
  map.get("feed").items = [];
  [, t] = await call({ id: x.id, note: "  Call  bank " });
  assert.equal(t[0].note, "Call bank");
  [, t] = await call({ id: x.id, done: true });
  assert(t[0].done > 0);
  assert.equal((await call({ id: "missing", when: "today" }))[0], 404);
  assert.equal((await call({ id: x.id, when: "never" }))[0], 400);
  assert.deepEqual((await call({ id: x.id, remove: true }))[1], []);
  assert.deepEqual(
    agenda([
      { id: 1, at: 1 },
      { id: 2, at: 1, due: "2027-01-05" },
      { id: 3, at: 1, done: 9 },
      { id: 4, at: 1, due: "2027-01-02" },
    ]).map((a) => a.id),
    [4, 2, 1, 3],
  );
});
test("spent limits and old alert counts are cleared, live ones stay", async () => {
  globalThis.FILES ||= {};
  const { NewsDesk } = await import("./worker.mjs");
  const { DatabaseSync } = await import("node:sqlite");
  const sqlite = new DatabaseSync(":memory:");
  const sql = {
    exec: (q, ...a) => {
      const s = sqlite.prepare(q);
      return s.columns().length
        ? { toArray: () => s.all(...a) }
        : { rowsWritten: s.run(...a).changes };
    },
  };
  const { db } = new NewsDesk({ storage: { sql } }, {});
  const h = Math.floor(Date.now() / 36e5),
    day = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
  const live = [
    "quota:" + h,
    "quota:" + h + "12ab",
    "voice:" + h,
    "count:" + day(0),
    "reader:x:count:" + day(1),
    "reader:x:prefs",
    "reader:x:tasks",
  ];
  const spent = [
    "quota:" + (h - 9) + "99ff",
    "voice:" + (h - 9),
    "count:" + day(9),
    "reader:x:count:" + day(9),
  ];
  for (const k of [...live, ...spent]) db.set(k, 1);
  db.clean(Date.now() - 4 * 864e5);
  assert.deepEqual(
    live.map((k) => db.get(k)),
    live.map(() => 1),
  );
  assert.deepEqual(
    spent.map((k) => db.get(k)),
    spent.map(() => null),
  );
  sqlite.close();
});

import { figure, grounded, told, trim } from "./signal.mjs";
import { picture } from "./feed.mjs";
import { allowance } from "./service.mjs";
test("a short keeps its own headline and is refused when it invents a number", () => {
  const evidence = JSON.stringify([
    ["Zepto raises ₹444 cr", "Zepto raised ₹444.36 crore from 10 investors."],
  ]);
  const text =
    "HEAD: Zepto raises ₹444 crore before its IPO\nBRIEF: Zepto raised ₹444.36 crore from 10 investors.\nTYPE: know";
  assert.deepEqual(readBrief(text, evidence), {
    short: "Zepto raises ₹444 crore before its IPO",
    summary: "Zepto raised ₹444.36 crore from 10 investors.",
    why: "",
    next: "",
    type: "know",
  });
  assert.equal(readBrief(text.replace("10 inv", "12 inv"), evidence), null);
  assert.equal(
    readBrief(
      text.replace("HEAD: Zepto raises ₹444", "HEAD: Zepto raises ₹500"),
      evidence,
    ).short,
    undefined,
  );
  assert.equal(
    readBrief(text + "\nWHY: Shareholders are affected", evidence).why,
    "",
  );
  assert(grounded("Rs 1,28,200", "gold at 128200"));
});
test("publisher text is cut at a sentence and a bare headline counts as untold", () => {
  const one = "word ".repeat(30).trim() + ".";
  assert.equal(trim(one + " " + one), one);
  assert(trim("word ".repeat(80)).endsWith("word…"));
  assert(!told({ summary: "" }));
  assert(told({ summary: one }));
});
test("the cover number is the one in the headline, never a count of victims", () => {
  const f = (title) => figure({ title, summary: "" });
  assert.deepEqual(f("Airlines cancel 194 flights to the Gulf"), [
    "194",
    "flights",
  ]);
  assert.deepEqual(f("Startup raises ₹444 cr from 10 investors"), [
    "₹444",
    "cr",
  ]);
  assert.deepEqual(f("Retail sales rise 4.1 per cent"), ["4.1", "%"]);
  assert.equal(f("Strikes kill 40 people in the capital"), null);
  assert.equal(f("Plans for 2027 and beyond"), null);
  assert.equal(f("Nine BSE 500 stocks gained"), null);
});
test("pictures come from the feed item, over https, and never from audio", () => {
  const m = (url, more) => ({ "@_url": url, ...more });
  assert.equal(
    picture({
      "media:content": [
        m("https://x.test/a-small.jpg", { "@_width": "140" }),
        m("https://x.test/a-mid.jpg", { "@_width": "700" }),
        m("https://x.test/a-huge.jpg", { "@_width": "4000" }),
      ],
    }),
    "https://x.test/a-mid.jpg",
  );
  assert.equal(
    picture({
      "media:thumbnail": m(
        "https://ichef.bbci.co.uk/ace/standard/240/cps/a.jpg",
      ),
    }),
    "https://ichef.bbci.co.uk/ace/standard/640/cps/a.jpg",
  );
  assert.equal(
    picture({
      enclosure: m("https://x.test/a.mp3", { "@_type": "audio/mpeg" }),
    }),
    "",
  );
  assert.equal(picture({ enclosure: m("http://x.test/plain-http.jpg") }), "");
  assert.equal(
    picture({}, '<p><img src="https://x.test/in.jpg?a=1&amp;b=2">'),
    "https://x.test/in.jpg?a=1&b=2",
  );
});
test("shorts are spread over the day and stop at the daily limit", () => {
  assert.equal(allowance(0, 0), 10);
  assert.equal(allowance(80, 0), 0);
  assert(allowance(300, 12 * 36e5) > 0);
  assert.equal(allowance(600, 864e5 - 1), 0);
  let used = 0,
    last = 0;
  for (let t = 0; t < 864e5; t += 6e5) {
    const n = allowance(used, t);
    used += n;
    if (n) last = t;
  }
  assert(used <= 600 && used > 580);
  assert(last > 23 * 36e5);
});
test("the deck varies topics and subjects", () => {
  const s = (title, topic, score) => ({
    title,
    topic,
    score,
    at: 1,
    summary: "one two three four five six seven eight nine",
    sources: [r],
    call: "know",
    hit: [],
  });
  const out = edition(
    [
      s("Strikes on Iran widen", 1, 80),
      s("Iran strikes: what we know", 1, 79),
      s("Iran vows response to strikes", 0, 78),
      s("Metro extends evening trains", 7, 70),
      s("Supermarket opens forty stores", 5, 69),
    ],
    3,
  ).map((x) => x.topic);
  assert.equal(new Set(out).size, 3);
});

import { retire } from "./service.mjs";
import { echoes } from "./signal.mjs";
import { local, sized } from "./feed.mjs";
test("old AI text gives way to the publisher's words or the bare headline", () => {
  const old = (excerpt) => ({
    ai: true,
    summary: "Data sent mistakenly.",
    why: "",
    next: "Review protocols.",
    type: "act",
    sources: [{ ...r, excerpt }],
  });
  const bare = old(""),
    full = old("The central bank left its rate unchanged on Friday.");
  retire(bare);
  retire(full);
  assert.deepEqual(
    [bare.ai, bare.summary, bare.next, bare.type],
    [false, "", "", undefined],
  );
  assert.equal(
    full.summary,
    "The central bank left its rate unchanged on Friday.",
  );
  assert.equal(full.ai, false);
});
test("a reason that repeats the summary is dropped, a real one stays", () => {
  const told =
    "Karan Singh resigns from Congress primary membership Former minister Karan Singh has resigned from the Congress party.";
  assert(
    echoes(
      "Karan Singh loses his formal membership within the Congress party.",
      told,
    ),
  );
  assert(
    !echoes(
      "Travelers face potential delays and congestion at 17 locations.",
      "Between 3 lakh and 4 lakh vehicles may travel the route.",
    ),
  );
});
test("pictures are asked for at a phone's size and never changed twice", () => {
  for (const [from, to] of [
    [
      "https://static.toiimg.com/photo/msid-12,imgsize-9.cms",
      "https://static.toiimg.com/thumb/msid-12,width-640,resizemode-4.cms",
    ],
    [
      "https://etimg.etb2bimg.com/thumb/img-size-103/34.cms",
      "https://etimg.etb2bimg.com/thumb/msid-34,width-640,resizemode-4.cms",
    ],
    [
      "https://images.indianexpress.com/2027/01/a.jpg",
      "https://images.indianexpress.com/2027/01/a.jpg?w=800",
    ],
    [
      "https://th-i.thgim.com/a.ece/alternates/LANDSCAPE_1200/b.jpg",
      "https://th-i.thgim.com/a.ece/alternates/LANDSCAPE_660/b.jpg",
    ],
    ["https://x.test/a.jpg", "https://x.test/a.jpg"],
  ]) {
    assert.equal(sized(from), to);
    assert.equal(sized(to), to);
  }
});
test("a Kuala Lumpur story counts when the text names the city, not for its dateline", () => {
  const item = (title, text) =>
    `<item><title>${title}</title><link>https://x.test/${title.length}</link><description>${text}</description><pubDate>${new Date().toUTCString()}</pubDate></item>`;
  const rows = parse(
    "<rss><channel>" +
      item(
        "Night market to reopen",
        "Stalls return to central Kuala Lumpur on Friday.",
      ) +
      item(
        "Cabinet weighs subsidy changes",
        "KUALA LUMPUR: Ministers met on the subsidy plan.",
      ) +
      "</channel></rss>",
    [6, "Free Malaysia Today", "https://x.test/feed"],
  );
  assert.deepEqual(
    rows.map((x) => x.title),
    ["Night market to reopen"],
  );
  assert(
    !local(
      "Accidents cause congestion on major highways",
      "Slow traffic near Taiping. (Bernama pic) KUALA LUMPUR: Traffic on several highways was heavy.",
    ),
  );
  assert(!local("Kumpulan gesa campur tangan di Kuala Lumpur"));
  assert(local("Keeping KL the city of choice"));
});
