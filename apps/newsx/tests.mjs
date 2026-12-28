import test from "node:test";
import assert from "node:assert/strict";
import { quiet, rank, cluster, parse, feeds } from "./feed.mjs";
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
  const x = cluster([r])[0];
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
