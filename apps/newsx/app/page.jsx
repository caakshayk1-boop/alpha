"use client";
import React, { useState as state, useEffect, useRef } from "react";
import {
  Bookmark,
  Headphones,
  Square,
  Sun,
  Moon,
  RefreshCw,
  SlidersHorizontal,
  Newspaper,
  Search,
  Share2,
  Plus,
  VolumeX,
  Check,
  Bell,
  BookOpen,
  Layers,
  ChevronDown,
} from "lucide-react";
import { topics } from "../topics.mjs";
async function call(body, login) {
  const r = await fetch("/api", {
    method: body ? "POST" : "GET",
    cache: "no-store",
    headers: {
      "content-type": "application/json",
      ...(login ? { "x-brief": login } : {}),
    },
    body: JSON.stringify(body),
  });
  if (r.status === 401) throw Error("Sign in");
  if (!r.ok)
    throw Error(
      (await r.json().catch(() => ({}))).error ||
        "Connection unavailable. Try again.",
    );
  return r.json();
}
export default function Home() {
  const [data, D] = state(),
    [view, V] = state("Today"),
    [topic, T] = state(-1),
    [draft, P] = state(),
    [note, N] = state(""),
    [dark, B] = state(false),
    [q, Q] = state(""),
    [answer, A] = state(""),
    [busy, L] = state(false),
    [playing, H] = state(false),
    [push, U] = state(false);
  const touch = useRef(),
    timer = useRef();
  function msg(m) {
    N(m);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => N(""), 4000);
  }
  function fail(e) {
    if (e.message === "Sign in") D(null);
    else msg(e.message);
  }
  async function load(refresh = false) {
    L(true);
    try {
      const d = await call(refresh ? { action: "refresh" } : undefined);
      const id = new URLSearchParams(location.search).get("story");
      if (id) d.items.sort((a, b) => Number(b.id === id) - Number(a.id === id));
      D(d);
      if (!d.prefs.onboard) {
        P(d.prefs);
        V("Settings");
      }
    } catch (e) {
      fail(e);
    } finally {
      L(false);
    }
  }
  useEffect(() => {
    B(localStorage.theme === "dark");
    load();
    navigator.serviceWorker
      ?.register("/sw.js")
      .then(() => navigator.serviceWorker.ready)
      .then((r) => r.pushManager?.getSubscription())
      .then((s) => U(!!s))
      .catch(() => {});
    return () => window.speechSynthesis?.cancel();
  }, []);
  useEffect(() => {
    if (!data || view === "Settings") return;
    const id = setInterval(() => {
      if (!document.hidden) load();
    }, 600000);
    return () => clearInterval(id);
  }, [view, !!data]);
  function go(v) {
    window.speechSynthesis?.cancel();
    H(false);
    V(v);
    T(-1);
    A("");
    Q("");
    P(data.prefs);
    window.scrollTo(0, 0);
  }
  const p = data?.prefs;
  async function change(next, back = false) {
    try {
      await call({ ...next, action: "prefs" });
      if (back) {
        go("Today");
      }
      await load();
    } catch (e) {
      fail(e);
    }
  }
  async function alerts() {
    try {
      if (
        !data.publicKey ||
        !window.PushManager ||
        !window.Notification ||
        !navigator.serviceWorker
      )
        throw Error("Open the installed Home Screen app to enable alerts.");
      if (!push && (await Notification.requestPermission()) !== "granted")
        throw Error("Notification permission is off.");
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (push) {
        await call({ action: "push", sub: null });
        await sub?.unsubscribe();
        U(false);
      } else {
        const s =
          sub ||
          (await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: data.publicKey,
          }));
        await call({ action: "push", sub: s });
        U(true);
      }
    } catch (e) {
      fail(e);
    }
  }
  async function save(s, on) {
    try {
      const r = await call({ action: "save", id: s.id, on });
      D((d) => ({ ...d, ...r }));
      msg(on ? "Saved to your reading list" : "Removed from saved");
    } catch (e) {
      fail(e);
    }
  }
  function mute(i) {
    if (p.topics.length < 2) return msg("Keep at least one topic.");
    T(-1);
    change({ ...p, topics: p.topics.filter((x) => x !== i) });
    msg(topics[i] + " muted. Restore in Settings.");
  }
  async function share(s) {
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1080;
    const c = canvas.getContext("2d");
    c.fillStyle = "#111e35";
    c.fillRect(0, 0, 1080, 1080);
    c.fillStyle = "#7ee5ec";
    c.font = "bold 42px sans-serif";
    c.fillText("NewsX   /   " + topics[s.topic], 70, 110);
    c.fillStyle = "white";
    c.font = "bold 58px Georgia";
    let line = "",
      y = 260;
    for (const w of s.title.split(" ")) {
      if (c.measureText(line + w).width > 935) {
        c.fillText(line, 70, y, 935);
        line = "";
        y += 71;
      }
      line += w + " ";
    }
    c.fillText(line, 70, y, 935);
    c.font = "34px sans-serif";
    c.fillText(
      s.sources[0].source + "   ·   " + new Date(s.at).toLocaleDateString(),
      70,
      1000,
      940,
    );
    const file = new File(
      [await new Promise((r) => canvas.toBlob(r))],
      "NewsX.png",
      { type: "image/png" },
    );
    try {
      const url = s.sources[0].link;
      if (navigator.share)
        await navigator.share({
          title: s.title,
          text: s.title,
          url,
          ...(navigator.canShare?.({ files: [file] }) ? { files: [file] } : {}),
        });
      else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(file);
        a.download = file.name;
        a.click();
        await navigator.clipboard.writeText(url);
        msg("Card downloaded · Source link copied");
      }
    } catch (e) {
      if (e.name !== "AbortError") fail(e);
    }
  }
  const logo = (
    <strong>
      <i />
      NewsX
    </strong>
  );
  if (!data)
    return (
      <main>
        <section className="login">
          {logo}
          {data === null ? (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await call({ password: e.target.password.value }, "in");
                  load();
                } catch {
                  msg("Check your access code");
                }
              }}
            >
              <h1>Your private edition</h1>
              <input
                name="password"
                type="password"
                placeholder="Personal access code"
                autoComplete="current-password"
                required
              />
              <button className="solid">Sign in</button>
            </form>
          ) : (
            <>
              <p>
                {busy ? "Gathering reports…" : "Unable to open your edition."}
              </p>
              {!busy && <button onClick={() => load()}>Retry</button>}
            </>
          )}
          {note}
        </section>
      </main>
    );
  const all = view === "Saved" ? data.saved : data.items;
  const terms =
    q
      .toLowerCase()
      .match(/[a-z0-9]+/g)
      ?.filter(
        (w) =>
          w.length > 1 &&
          ![
            "what",
            "the",
            "for",
            "about",
            "is",
            "in",
            "how",
            "why",
            "are",
            "did",
            "has",
            "on",
            "to",
            "today",
            "news",
          ].includes(w),
      ) || [];
  const filtered = all.filter(
    (s) =>
      (topic < 0 || s.topic === topic) &&
      (!terms.length ||
        terms.some((w) =>
          (s.title + " " + s.summary + " " + topics[s.topic])
            .toLowerCase()
            .includes(w),
        )),
  );
  const leads = filtered.filter(
    (s, i) => filtered.findIndex((x) => x.topic === s.topic) === i,
  );
  const edition = [...leads, ...filtered.filter((x) => !leads.includes(x))];
  const list =
    view === "Digest"
      ? topics
          .map((_, i) => filtered.find((s) => s.topic === i))
          .filter(Boolean)
      : view === "Today"
        ? edition.slice(0, 12)
        : filtered.slice(0, 100);
  function listen() {
    if (!window.speechSynthesis)
      return msg("Audio unavailable on this device.");
    speechSynthesis.cancel();
    if (playing) return H(false);
    H(true);
    list.forEach((s, i) => {
      const u = new SpeechSynthesisUtterance(
        s.title + ". " + (s.summary || ""),
      );
      u.onend = () => {
        if (i === list.length - 1) H(false);
      };
      u.onerror = () => H(false);
      speechSynthesis.speak(u);
    });
  }
  const settings = view === "Settings";
  const time = (t) =>
    new Date(t).toLocaleTimeString("en-GB", {
      timeZone: p.zone,
      hour: "2-digit",
      minute: "2-digit",
    });
  return (
    <div className={dark ? "dark" : ""}>
      <main>
        <header>
          {logo}
          <div>
            <button
              aria-label="Refresh"
              disabled={busy}
              onClick={() => load(true)}
            >
              <RefreshCw className={busy ? "spin" : ""} />
            </button>
            <button
              aria-label="Theme"
              onClick={() => {
                localStorage.theme = dark ? "light" : "dark";
                B(!dark);
              }}
            >
              {dark ? <Sun /> : <Moon />}
            </button>
            <b className="avatar">AK</b>
          </div>
        </header>
        <nav>
          {[
            ["Today", Newspaper],
            ["Digest", BookOpen],
            ["Search", Search],
            ["Saved", Bookmark],
            ["Settings", SlidersHorizontal],
          ].map(([n, I]) => (
            <button key={n} aria-pressed={view === n} onClick={() => go(n)}>
              <I />
              {n}
            </button>
          ))}
        </nav>
        {settings ? (
          <section>
            <small>PERSONAL EDITION</small>
            <h1>{p.onboard ? "Settings" : "Choose your topics"}</h1>
            <p>Selected topics shape your feed and alerts.</p>
            <div className="chips">
              {topics.map((t, i) => (
                <button
                  key={t}
                  aria-pressed={draft.topics.includes(i)}
                  onClick={() =>
                    P({
                      ...draft,
                      topics: draft.topics.includes(i)
                        ? draft.topics.filter((x) => x !== i)
                        : [...draft.topics, i],
                    })
                  }
                >
                  {draft.topics.includes(i) ? <Check /> : <Plus />}
                  {t}
                </button>
              ))}
            </div>
            <h2>Alerts</h2>
            <div className="panel">
              {["threshold", "max", "start", "end"].map((k, i) => (
                <label key={k}>
                  {
                    ["Minimum score", "Daily limit", "Quiet from", "Resume at"][
                      i
                    ]
                  }
                  <select
                    value={draft[k]}
                    onChange={(e) => P({ ...draft, [k]: +e.target.value })}
                  >
                    {Array.from({ length: [11, 11, 24, 24][i] }, (_, j) =>
                      i === 0 ? 50 + j * 5 : j,
                    ).map((v) => (
                      <option key={v} value={v}>
                        {i > 1 ? String(v).padStart(2, 0) + ":00" : v}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
              <label>
                Time zone
                <select
                  value={draft.zone}
                  onChange={(e) => P({ ...draft, zone: e.target.value })}
                >
                  {[
                    "Asia/Kuala_Lumpur",
                    "Asia/Kolkata",
                    "Asia/Dubai",
                    "Asia/Riyadh",
                  ].map((z) => (
                    <option key={z} value={z}>
                      {z.split("/")[1].replace("_", " ")}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <button
              className="solid"
              disabled={!draft.topics.length}
              onClick={() => change(draft, true)}
            >
              Save & read
            </button>
            <button onClick={alerts}>
              <Bell />
              {push ? "Disable alerts" : "Enable alerts"}
            </button>
            <p>
              On iPhone, use Safari’s Share menu, choose Add to Home Screen,
              then open the app and enable alerts. One active device.
            </p>
            {data.foreground && (
              <p>Cloudflare checks for news every 10 minutes.</p>
            )}
            <details>
              <summary>
                Sources & ranking <ChevronDown />
              </summary>
              <p>
                Scores combine topic feedback, age, direct or aggregated
                sourcing and publisher count. Coverage may include syndicated
                reports. Compare headlines for differences in framing.
              </p>
              {data.health.map(([n, c], i) => (
                <label key={i}>
                  {n}
                  <span>{c || "No recent reports"}</span>
                </label>
              ))}
              <p>
                {data.ai
                  ? data.ai + " connected"
                  : "Publisher text only · AI offline"}
              </p>
              <button onClick={() => P({ ...draft, weights: {} })}>
                Reset learning
              </button>
            </details>
            {data.logout && (
              <button
                onClick={async () => {
                  await call({}, "out");
                  location.reload();
                }}
              >
                Sign out
              </button>
            )}
          </section>
        ) : (
          <>
            <section className="intro">
              <small>
                {new Date()
                  .toLocaleDateString("en-GB", {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                    timeZone: p.zone,
                  })
                  .toUpperCase()}
              </small>
              <div className="row">
                <h1>{view === "Today" ? "Your brief" : view}</h1>
                {!!list.length && (
                  <button className="play" onClick={listen}>
                    {playing ? <Square /> : <Headphones />}
                    {playing ? "Stop" : "Listen"}
                  </button>
                )}
              </div>
              <p>
                {view === "Digest"
                  ? "One lead story per topic"
                  : view === "Saved"
                    ? "Your reading list"
                    : list.length + " stories"}{" "}
                ·{" "}
                {data.at
                  ? "Checked " +
                    time(data.at) +
                    " " +
                    p.zone.split("/")[1].replace("_", " ")
                  : "Feeds unavailable"}
              </p>
            </section>
            {view === "Search" && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    A(
                      (
                        await call({
                          action: "ask",
                          q,
                          ids: list.slice(0, 10).map((s) => s.id),
                        })
                      ).answer,
                    );
                  } catch (e) {
                    fail(e);
                  }
                }}
              >
                <input
                  placeholder="Search topics or ask a question"
                  value={q}
                  onChange={(e) => {
                    Q(e.target.value);
                    A("");
                  }}
                />
                {data.ai ? (
                  <button disabled={!q || !list.length}>Ask NewsX</button>
                ) : (
                  <p>Keyword search · AI offline</p>
                )}
                {answer && <p>{answer}</p>}
              </form>
            )}
            {view === "Today" && (
              <div className="strip">
                {[-1, ...p.topics].map((i) => (
                  <button
                    key={i}
                    aria-pressed={i === topic}
                    onClick={() => {
                      T(i);
                      speechSynthesis?.cancel();
                      H(false);
                    }}
                  >
                    {topics[i] || "For you"}
                  </button>
                ))}
              </div>
            )}
            {list.map((s, j) => {
              const saved = data.saved.some((a) => a.id === s.id),
                lead = !j && view === "Today";
              return (
                <article
                  key={s.id}
                  className={lead ? "lead" : ""}
                  onTouchStart={(e) => (touch.current = e.touches[0])}
                  onTouchEnd={(e) => {
                    const t = e.changedTouches[0],
                      dx = t.clientX - touch.current.clientX;
                    if (
                      Math.abs(t.clientY - touch.current.clientY) < 40 &&
                      Math.abs(dx) > 100
                    )
                      dx > 0 ? save(s, !saved) : mute(s.topic);
                  }}
                >
                  <div className="row">
                    <small>
                      {view === "Search" && "[" + (j + 1) + "] "}
                      {topics[s.topic]}{" "}
                      <span>
                        {" "}
                        ·{" "}
                        {new Date(s.at).toLocaleDateString("en-GB", {
                          day: "numeric",
                          month: "short",
                          timeZone: p.zone,
                        })}{" "}
                        · {time(s.at)}
                      </span>
                    </small>
                    <button
                      aria-label={saved ? "Unsave" : "Save"}
                      onClick={() => save(s, !saved)}
                    >
                      <Bookmark fill={saved ? "currentColor" : "none"} />
                    </button>
                  </div>
                  <h2>
                    <a
                      href={s.sources[0].link}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {s.title}
                    </a>
                  </h2>
                  {s.summary && (
                    <p>
                      {s.ai ? "AI brief · " : ""}
                      {s.summary}
                    </p>
                  )}
                  <div className="lens">
                    <b>{s.ai ? "Why it matters" : "Watch for"}</b> {s.why}
                  </div>
                  <details>
                    <summary>
                      <Layers />
                      {s.sources.length > 1
                        ? s.sources.length + " publishers"
                        : s.sources[0].source}
                      <ChevronDown />
                    </summary>
                    {s.sources.map((x) => (
                      <a
                        className="source"
                        key={x.link}
                        href={x.link}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <b>{x.source}</b> {x.title}
                      </a>
                    ))}
                  </details>
                  <footer>
                    <button
                      onClick={() =>
                        change({
                          ...p,
                          weights: {
                            ...p.weights,
                            [s.topic]: Math.min(
                              5,
                              (p.weights[s.topic] || 0) + 1,
                            ),
                          },
                        }).then(() => msg("Prioritising " + topics[s.topic]))
                      }
                    >
                      <Plus />
                      More like this
                    </button>
                    <button onClick={() => mute(s.topic)}>
                      <VolumeX />
                      Mute topic
                    </button>
                    <button aria-label="Share card" onClick={() => share(s)}>
                      <Share2 />
                    </button>
                  </footer>
                </article>
              );
            })}
            {topic === 3 && (
              <section className="panel">
                <small>GULF CAREERS</small>
                <h2>Search live vacancies</h2>
                <p>FP&amp;A manager roles on LinkedIn</p>
                <div className="chips">
                  {["Dubai", "Riyadh", "Abu Dhabi", "Muscat"].map((city) => (
                    <a
                      className="play"
                      style={{ padding: 12, borderRadius: 24 }}
                      key={city}
                      rel="noreferrer"
                      target="_blank"
                      href={
                        "https://www.linkedin.com/jobs/search/?keywords=FP%26A%20Manager&location=" +
                        encodeURIComponent(city)
                      }
                    >
                      {city}
                    </a>
                  ))}
                </div>
              </section>
            )}
            <p className="end">
              {list.length
                ? "End of your edition"
                : topic === 3
                  ? "No recent hiring reports matched."
                  : "No stories here yet"}
            </p>
          </>
        )}
        {note && <aside role="status">{note}</aside>}
      </main>
    </div>
  );
}
