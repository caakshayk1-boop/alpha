import { service } from "./service.mjs";
const files = FILES;
const hash = async (text) =>
  Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)),
    ),
    (n) => n.toString(16).padStart(2, "0"),
  ).join("");
const reply = (status, headers = {}) =>
  Response.json(
    { status },
    { status, headers: { "Cache-Control": "no-store", ...headers } },
  );
const cookie = (token) => ({
  "Set-Cookie":
    "__Host-newsx=" +
    token +
    "; Secure; HttpOnly; SameSite=Lax; Path=/; Max-Age=" +
    (token ? 2592000 : 0),
});
export class NewsDesk {
  constructor(state, env) {
    this.env = env;
    this.storage = state.storage;
    const sql = state.storage.sql;
    sql.exec(
      "CREATE TABLE IF NOT EXISTS store (k TEXT PRIMARY KEY,v TEXT NOT NULL)",
    );
    this.db = {
      get: (k) =>
        JSON.parse(
          sql.exec("select v from store where k=?", k).toArray()[0]?.v ??
            "null",
        ),
      set: (k, v) =>
        sql.exec(
          "insert or replace into store values(?,?)",
          k,
          JSON.stringify(v),
        ).rowsWritten,
      once: (k, v) =>
        sql.exec(
          "insert or ignore into store values(?,?)",
          k,
          JSON.stringify(v),
        ).rowsWritten,
      remove: (k) => sql.exec("delete from store where k=?", k),
      clean: (t) =>
        sql.exec(
          "delete from store where ((k like 'fetch:%' or k like 'ai:%' or k like 'slot:%' or k like 'sent:%' or k like 'attempt:%') and cast(v as integer) < ?) or (k like 'session:%' and cast(v as integer)<?)",
          t,
          Date.now(),
        ).rowsWritten,
    };
  }
  async alarm() {
    await this.storage.setAlarm(Date.now() + 600000);
    const r = await service(
      new Request("https://newsx.askakshay.com/api"),
      this.env,
      this.db,
      true,
    );
    if (!r.ok) throw Error("News refresh failed");
  }
  async fetch(req) {
    const { env, db } = this;
    const url = new URL(req.url);

    if (req.method !== "GET" && req.method !== "POST") return reply(405);
    if (req.method === "POST" && req.headers.get("Origin") !== url.origin)
      return reply(403);
    if (Number(req.headers.get("content-length")) > 64000) return reply(413);
    const token = req.headers
      .get("cookie")
      ?.match(/(?:^|;\s*)__Host-newsx=([a-f0-9-]{72})(?:;|$)/)?.[1];
    const key =
      "session:" + env.LOGIN_DIGEST + ":" + (token ? await hash(token) : "");
    if (req.method === "POST" && req.headers.get("x-brief") === "out") {
      db.remove(key);
      return reply(200, cookie(""));
    }
    if (req.method === "POST" && req.headers.get("x-brief") === "in") {
      const payload = await req.json().catch(() => ({}));
      const ip = req.headers.get("CF-Connecting-IP") || "unknown";
      const attempt =
        "attempt:" + (await hash(ip)) + ":" + Math.floor(Date.now() / 600000);
      const attempts = db.get(attempt) || 0;
      if (attempts >= 10) return reply(429);
      db.set(attempt, attempts + 1);
      if (
        !env.LOGIN_DIGEST ||
        (await hash(String(payload?.password || "").trim())) !==
          env.LOGIN_DIGEST
      )
        return reply(401);
      const value = crypto.randomUUID() + crypto.randomUUID();
      db.set(
        "session:" + env.LOGIN_DIGEST + ":" + (await hash(value)),
        Date.now() + 2592000000,
      );
      db.remove(attempt);
      return reply(200, cookie(value));
    }
    if (!token || db.get(key) <= Date.now()) return reply(401);
    let alarm = await this.storage.getAlarm();
    if (!alarm || alarm < Date.now() - 60000) {
      alarm = Date.now() + 600000;
      await this.storage.setAlarm(alarm);
    }
    return service(
      req,
      {
        AI: env.AI,
        ANTHROPIC_API_KEY: env.ANTHROPIC_API_KEY,
        CLAUDE_MODEL: env.CLAUDE_MODEL,
        alarm,
      },
      db,
    );
  }
}
function desk(env) {
  return env.DESK.get(env.DESK.idFromName("owner"));
}
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.hostname === "news.askakshay.com")
      return Response.redirect(
        "https://newsx.askakshay.com/" + url.search,
        302,
      );
    const path = url.pathname;
    if (path === "/api") return desk(env).fetch(req);
    if (path === "/health") return Response.json({ app: "NewsX", ok: true });
    if (!Object.hasOwn(files, path))
      return new Response("Missing", { status: 404 });
    const [type, body] = files[path];
    return new Response(
      type === "image/png"
        ? Uint8Array.from(atob(body), (c) => c.charCodeAt(0))
        : body,
      {
        headers: {
          "Content-Type": type,
          "Cache-Control": "private,no-cache",
          "X-Content-Type-Options": "nosniff",
          "X-Frame-Options": "DENY",
          "Referrer-Policy": "no-referrer",
          "Content-Security-Policy":
            "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'",
        },
      },
    );
  },
};
