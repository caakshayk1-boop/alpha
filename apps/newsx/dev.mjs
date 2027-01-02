// Local preview of the built Worker: npm run build && node dev.mjs
// Runs the real Durable Object on node:sqlite. Feeds are sample stories, so it works offline.
import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { feeds } from "./feed.mjs";
const port = Number(process.env.PORT || 8790);
const SAMPLE = [
  [
    0,
    "RBI holds repo rate at 5.25% and flags food inflation risk",
    "The Reserve Bank kept its policy rate unchanged and said food prices remain the main risk to its inflation forecast for the coming quarter.",
    1,
    ["Indian Express", "The Hindu", "Mint"],
  ],
  [
    0,
    "GST council extends return filing deadline to 15 January",
    "Businesses get ten more days to file after portal delays, the council said, with no late fee for the extension period.",
    3,
    ["The Hindu", "Economic Times"],
  ],
  [
    1,
    "Shipping lines reroute vessels as Red Sea disruption returns",
    "Carriers said transit times to Europe would rise by about ten days, adding cost for importers across Asia.",
    2,
    ["BBC", "Al Jazeera"],
  ],
  [
    1,
    "Leaders agree framework for next round of climate finance talks",
    "Negotiators set a timetable for the next round and left the size of national contributions open.",
    9,
    ["Al Jazeera"],
  ],
  [
    2,
    "Nifty closes lower as banks slip after results",
    "Private lenders led the decline after two reported slower deposit growth in the quarter.",
    4,
    ["Economic Times", "Mint"],
  ],
  [
    2,
    "SEBI tightens disclosure rules for small-cap funds",
    "Funds must publish stress-test results each month under the revised rules, which take effect from April.",
    6,
    ["Mint"],
  ],
  [
    3,
    "Dubai retailers step up hiring for finance roles",
    "",
    5,
    ["Gulf search"],
  ],
  [
    3,
    "Saudi employers plan workforce expansion in 2027, survey finds",
    "",
    12,
    ["Gulf careers"],
  ],
  [
    4,
    "Anthropic expands Claude Code with team controls",
    "The release adds shared settings and usage reporting for organisations, the company said.",
    2,
    ["TechCrunch", "The Guardian"],
  ],
  [
    4,
    "Regulators publish guidance on AI use in financial reporting",
    "The guidance says a named person must review any figure an automated system produces.",
    8,
    ["The Guardian"],
  ],
  [
    5,
    "Retail sales rise 4.1% as festive demand holds",
    "Grocery and value fashion led growth while electronics slowed, according to the monthly report.",
    7,
    ["Retail Dive", "ET Retail"],
  ],
  [
    5,
    "Supermarket chain opens 40 stores and trims private-label range",
    "The retailer said fewer, faster-selling lines would protect its margin.",
    15,
    ["ET Retail"],
  ],
  [
    6,
    "Kuala Lumpur rail line to close for upgrade works in February",
    "Weekend services will stop for four weeks and replacement buses will run.",
    6,
    ["Free Malaysia Today"],
  ],
  [
    7,
    "Kolkata metro extends evening services on two lines",
    "Trains will run until 11 pm from Monday after a trial period.",
    10,
    ["Times of India", "Indian Express"],
  ],
];
const xml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const real = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = String(input?.url || input),
    i = feeds.findIndex((f) => f[2] === url);
  if (i < 0) return real(input, init);
  const [topic, name] = feeds[i];
  const items = SAMPLE.filter((s) => s[0] === topic && s[4].includes(name)).map(
    ([, title, text, hours]) =>
      `<item><title>${xml(title)}</title><link>https://example.com/${encodeURIComponent(name)}/${encodeURIComponent(title)}</link><description>${xml(text)}</description><pubDate>${new Date(Date.now() - hours * 36e5).toUTCString()}</pubDate></item>`,
  );
  return new Response("<rss><channel>" + items.join("") + "</channel></rss>");
};
const db = new DatabaseSync(process.env.DB || ":memory:");
const sql = {
  exec(q, ...a) {
    const s = db.prepare(q);
    if (s.columns().length) {
      const rows = s.all(...a);
      return { toArray: () => rows, rowsWritten: 0 };
    }
    return {
      toArray: () => [],
      rowsWritten: Number(
        s.run(
          ...a.map((v) => (v instanceof ArrayBuffer ? new Uint8Array(v) : v)),
        ).changes,
      ),
    };
  },
};
let alarm = null;
const { default: worker, NewsDesk } = await import("./dist/server/index.js");
const AI = process.env.NO_AI
  ? undefined
  : {
      run: async (_, { messages, text }) => {
        if (text) throw Error("No audio in the local preview");
        await new Promise((r) => setTimeout(r, 500));
        return {
          response: messages[0].content.includes("WHY:")
            ? "HEAD: Sample short headline for this story\nBRIEF: This sample stands in for the short that the AI writes from the publishers' text. It is two or three sentences long and keeps to what the reports say.\nWHY: It can move costs or plans you own this quarter.\nDO: Check your current forecast against the new figure.\nTYPE: act"
            : "Sample answer based on the matching reports [1].",
        };
      },
    };
const env = { AI, LOGIN_DIGEST: "local" };
const desk = new NewsDesk(
  {
    storage: {
      sql,
      getAlarm: async () => alarm,
      setAlarm: async (t) => {
        alarm = t;
      },
    },
  },
  env,
);
env.DESK = { idFromName: () => 1, get: () => desk };
createServer(async (req, res) => {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const origin = `http://localhost:${port}`;
  const r = await worker.fetch(
    new Request(origin + req.url, {
      method: req.method,
      headers: req.headers,
      body: chunks.length ? Buffer.concat(chunks) : undefined,
    }),
    env,
  );
  res.writeHead(
    r.status,
    Object.fromEntries(
      [...r.headers].map(([k, v]) => [k, k === "set-cookie" ? v : v]),
    ),
  );
  res.end(Buffer.from(await r.arrayBuffer()));
}).listen(port, () => console.log(`NewsX preview on http://localhost:${port}`));
