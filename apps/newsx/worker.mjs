import { script, mp3 } from "./narration.mjs";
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
    31536000,
});
function scoped(db, prefix) {
  const name = (k) =>
    k === "feed" ||
    k === "push" ||
    k.startsWith("fetch:") ||
    k.startsWith("ai:")
      ? k
      : prefix + k;
  return {
    get: (k) => db.get(name(k)),
    set: (k, v) => db.set(name(k), v),
    once: (k, v) => db.once(name(k), v),
    clean: db.clean,
  };
}
export class NewsDesk {
  constructor(state, env) {
    this.env = env;
    this.storage = state.storage;
    const sql = state.storage.sql;
    sql.exec(
      "CREATE TABLE IF NOT EXISTS store (k TEXT PRIMARY KEY,v TEXT NOT NULL)",
    );
    this.pending = new Map();
    sql.exec(
      "create table if not exists narration(k text primary key,created integer,body blob)",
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
      subscriptions: () =>
        sql
          .exec("select k from store where k glob 'reader:*:sub' and v!='null'")
          .toArray()
          .map((r) => r.k.slice(0, -3)),
      remove: (k) => sql.exec("delete from store where k=?", k),
      clean: (t) => {
        const now = Date.now();
        sql.exec(
          "delete from store where ((k like 'fetch:%' or k like 'ai:%' or k like 'slot:%' or k like 'sent:%' or k like 'attempt:%' or k like 'reader:%:sent:%' or k like 'reader:%:slot:%') and cast(v as integer) < ?) or (k like 'session:%' and cast(v as integer)<?)",
          t,
          now,
        );
        // Hourly limits carry a six-digit hour in the key, daily alert counts carry the date.
        sql.exec(
          "delete from store where (k glob 'quota:*' or k glob 'voice:*') and cast(substr(k,7,6) as integer) < ?",
          Math.floor(now / 3600000) - 2,
        );
        sql.exec(
          "delete from store where (k glob 'count:*' or k glob 'reader:*:count:*') and substr(k,-10) < ?",
          new Date(t).toISOString().slice(0, 10),
        );
      },
    };
  }
  async audio(req, reader) {
    const url = new URL(req.url),
      id = url.searchParams.get("id"),
      speaker = url.searchParams.get("voice") || "luna";
    if (!id || !["luna", "orion"].includes(speaker) || req.method !== "GET")
      return reply(400);
    if (req.headers.get("sec-fetch-site") === "cross-site") return reply(403);
    const story =
      reader.get("feed")?.items.find((x) => x.id === id) ||
      reader.get("saved")?.find((x) => x.id === id);
    if (!story) return reply(404);
    const text = script(story);
    if (!text) return reply(422);
    const key = await hash(speaker + ":" + text);
    const sql = this.storage.sql;
    const cached = sql
      .exec("select body from narration where k=?", key)
      .toArray()[0];
    const range = req.headers.get("Range");
    if (cached) return mp3(cached.body, range);
    if (!this.pending.has(key)) {
      const ip = await hash(req.headers.get("CF-Connecting-IP") || "unknown");
      const hour = Math.floor(Date.now() / 3600000),
        bucket = "voice:" + hour;
      const personal = this.db.get(bucket + ip) || 0,
        total = this.db.get(bucket) || 0;
      if (personal >= 35 || total >= 70) return reply(429);
      this.db.set(bucket + ip, personal + 1);
      this.db.set(bucket, total + 1);
      const generate = async () => {
        const result = await this.env.AI.run("@cf/deepgram/aura-2-en", {
          text,
          speaker,
          encoding: "mp3",
        });
        const bytes = await new Response(result).arrayBuffer();
        if (bytes.byteLength < 1024 || bytes.byteLength > 1850000)
          throw Error("Invalid audio size");
        const first = new Uint8Array(bytes, 0, 3);
        if (first[0] !== 255 && String.fromCharCode(...first) !== "ID3")
          throw Error("Invalid MP3");
        sql.exec(
          "insert or replace into narration values(?,?,?)",
          key,
          Date.now(),
          bytes,
        );
        sql.exec(
          "delete from narration where k in (select k from narration order by created desc limit -1 offset 100)",
        );
        return bytes;
      };
      this.pending.set(
        key,
        generate().finally(() => this.pending.delete(key)),
      );
    }
    try {
      return mp3(await this.pending.get(key), range);
    } catch (e) {
      console.warn("Narration unavailable", e.name);
      return reply(503);
    }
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
    for (const prefix of this.db.subscriptions()) {
      await service(
        new Request("https://newsx.askakshay.com/api"),
        { ...this.env, deliveryOnly: true },
        scoped(this.db, prefix),
        true,
      );
    }
  }
  async fetch(req) {
    const { env, db } = this;
    const url = new URL(req.url);

    if (req.method !== "GET" && req.method !== "POST") return reply(405);
    if (req.method === "POST" && req.headers.get("Origin") !== url.origin)
      return reply(403);
    if (Number(req.headers.get("content-length")) > 64000) return reply(413);
    const token =
      req.headers
        .get("cookie")
        ?.match(/(?:^|;\s*)__Host-newsx=([a-f0-9-]{72})(?:;|$)/)?.[1] ||
      crypto.randomUUID() + crypto.randomUUID();
    const id = await hash(token);
    // Keep previously verified devices connected to their original data.
    const legacy = "session:" + env.LOGIN_DIGEST + ":" + id;
    const owner = db.get(legacy) > Date.now();
    if (owner) db.set(legacy, Date.now() + 31536000000);
    const reader = owner ? db : scoped(db, "reader:" + id + ":");
    if (url.pathname === "/audio") return this.audio(req, reader);
    if (req.method === "POST") {
      const body = await req.clone().text();
      if (body.length > 64000) return reply(413);
      let action;
      try {
        action = JSON.parse(body)?.action;
      } catch {
        return reply(400);
      }
      if (
        !["save", "task", "prefs", "push", "refresh", "ask", "brief"].includes(
          action,
        )
      )
        return reply(400);
      if (action === "ask" || action === "brief") {
        const ip = await hash(req.headers.get("CF-Connecting-IP") || "unknown");
        const bucket = "quota:" + Math.floor(Date.now() / 3600000);
        const count = db.get(bucket + ip) || 0,
          total = db.get(bucket) || 0;
        if (count >= 30 || total >= 100)
          return Response.json(
            { error: "Hourly AI limit reached. Please try later." },
            { status: 429 },
          );
        db.set(bucket + ip, count + 1);
        db.set(bucket, total + 1);
      }
    }
    let alarm = await this.storage.getAlarm();
    if (!alarm || alarm < Date.now() - 60000) {
      alarm = Date.now() + 600000;
      await this.storage.setAlarm(alarm);
    }
    const result = await service(
      req,
      {
        AI: env.AI,
        ANTHROPIC_API_KEY: env.ANTHROPIC_API_KEY,
        CLAUDE_MODEL: env.CLAUDE_MODEL,
        alarm,
      },
      reader,
    );
    result.headers.set("Set-Cookie", cookie(token)["Set-Cookie"]);
    return result;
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
    if (path === "/api" || path === "/audio") return desk(env).fetch(req);
    if (path === "/health") return Response.json({ app: "NewsX", ok: true });
    if (!Object.hasOwn(files, path))
      return new Response("Missing", { status: 404 });
    const [type, body] = files[path];
    return new Response(
      /^(image\/png|font)/.test(type)
        ? Uint8Array.from(atob(body), (c) => c.charCodeAt(0))
        : body,
      {
        headers: {
          "Content-Type": type,
          // The page asks for its files by content hash, so those never go stale.
          "Cache-Control": url.searchParams.has("v")
            ? "public,max-age=31536000,immutable"
            : "private,no-cache",
          "X-Content-Type-Options": "nosniff",
          "X-Frame-Options": "DENY",
          "Referrer-Policy": "no-referrer",
          "Content-Security-Policy":
            "default-src 'self'; img-src 'self' https:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'",
        },
      },
    );
  },
};
