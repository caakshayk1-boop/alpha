import { script } from "../narration.mjs";
import { Radio, Ribbon } from "./Radio.jsx";
import { edition } from "../edition.mjs";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  X,
  Sparkles,
} from "lucide-react";
("use client");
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
async function call(body) {
  const r = await fetch("/api", {
    method: body ? "POST" : "GET",
    cache: "no-store",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!r.ok)
    throw Error(
      (await r.json().catch(() => ({}))).error ||
        "Connection unavailable. Try again.",
    );
  return r.json();
}
export default function Home() {
  const radio = useRef(null);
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
  const [cursor, C] = state(0),
    [amount, setAmount] = state(() =>
      [3, 5, 10].includes(+localStorage.nxSize) ? +localStorage.nxSize : 5,
    ),
    [seen, setSeen] = state(() => JSON.parse(localStorage.nxRead || "[]")),
    [focus, setFocus] = state(null),
    [unread, setUnread] = state(false),
    [pending, setPending] = state(""),
    [problem, setProblem] = state(""),
    [saving, setSaving] = state(false),
    [asking, setAsking] = state(false),
    dialog = useRef();
  const touch = useRef(),
    timer = useRef();
  function msg(m) {
    N(m);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => N(""), 4000);
  }
  function fail(e) {
    msg(e.message);
  }
  async function load(refresh = false) {
    L(true);
    try {
      const d = await call(refresh ? { action: "refresh" } : undefined);
      const id = new URLSearchParams(location.search).get("story");
      if (id) d.items.sort((a, b) => Number(b.id === id) - Number(a.id === id));
      D(d);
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
  }, []);
  useEffect(() => {
    if (!data || playing || view === "Settings") return;
    const id = setInterval(() => {
      if (!document.hidden) load();
    }, 600000);
    return () => clearInterval(id);
  }, [view, !!data, playing]);
  function go(v) {
    radio.current?.stop();
    H(false);
    V(v);
    C(0);
    setUnread(false);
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
    setSaving(true);
    try {
      const r = await call({ action: "save", id: s.id, on });
      D((d) => ({ ...d, ...r }));
      msg(on ? "Saved to your reading list" : "Removed from saved");
    } catch (e) {
      fail(e);
    } finally {
      setSaving(false);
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
          <p>{busy ? "Gathering reports…" : "Unable to open your edition."}</p>
          {!busy && <button onClick={() => load()}>Retry</button>}
          {note}
        </section>
      </main>
    );
  const today = view === "Today",
    savedView = view === "Saved",
    searching = view === "Search";
  const all = savedView ? data.saved : data.items;
  const terms =
    q
      .toLowerCase()
      .match(/[\p{L}\d]+/gu)
      ?.filter(
        (w) =>
          ![
            "what",
            "the",
            "is",
            "in",
            "why",
            "did",
            "on",
            "of",
            "to",
            "are",
            "about",
            "news",
            "a",
            "and",
            "for",
            "how",
          ].includes(w),
      ) || [];
  function matches(s) {
    const t = [
      s.title,
      s.summary,
      topics[s.topic],
      ...s.sources.map((r) => r.source),
    ]
      .join(" ")
      .toLowerCase();
    return terms.filter((w) => t.includes(w)).length;
  }
  const filtered = all
    .filter(
      (s) =>
        (topic < 0 || s.topic === topic) &&
        (!terms.length || matches(s)) &&
        (!unread || !seen.includes(s.id)),
    )
    .sort((a, b) => matches(b) - matches(a));
  const list = today
    ? edition(filtered, amount)
    : view === "Digest"
      ? filtered.filter(
          (s, i) => filtered.findIndex((x) => x.topic === s.topic) === i,
        )
      : filtered.slice(0, 100);
  const target = new URLSearchParams(location.search).get("story");
  if (today && target && filtered.find((x) => x.id === target)) {
    const story = filtered.find((x) => x.id === target);
    list.splice(
      0,
      list.length,
      ...[story, ...list.filter((x) => x.id !== target)].slice(0, amount),
    );
  }
  const index = Math.min(cursor, Math.max(0, list.length - 1)),
    current = list[index];
  const completed = list.filter((s) => seen.includes(s.id)).length;
  const duration = Math.max(
    1,
    Math.ceil(
      list.reduce(
        (n, s) =>
          n +
          [s.title, s.summary, s.ai ? s.why : ""].join(" ").split(/\s+/).length,
        0,
      ) / 210,
    ),
  );
  function mark(s) {
    if (seen.includes(s.id)) return;
    const next = [s.id, ...seen].slice(0, 400);
    setSeen(next);
    localStorage.nxRead = JSON.stringify(next);
  }
  function reset() {
    C(0);
    A("");
    radio.current?.stop();
    H(false);
  }
  function selectTopic(i) {
    reset();
    T(i);
  }
  function step(i) {
    if (i >= 0 && i < list.length) {
      if (playing && !radio.current.jump(list[i].id))
        radio.current.start(list, i);
      C(i);
      if (i > index) mark(current);
    }
  }
  function age(t) {
    const n = Math.max(0, Math.floor((Date.now() - t) / 60000));
    return n < 1
      ? "Just now"
      : n < 60
        ? n + "m ago"
        : n < 1440
          ? Math.floor(n / 60) + "h ago"
          : Math.floor(n / 1440) + "d ago";
  }
  function book(s) {
    const yes = data.saved.some((x) => x.id === s.id);
    return (
      <button
        className="book"
        aria-label={yes ? "Remove bookmark" : "Bookmark"}
        aria-pressed={yes}
        disabled={saving}
        onClick={() => save(s, !yes)}
      >
        <Bookmark fill={yes ? "currentColor" : "none"} />
      </button>
    );
  }
  function openStory(s) {
    setFocus(s);
    mark(s);
    setProblem("");
    dialog.current.showModal();
    dialog.current.scrollTop = 0;
  }
  async function explain(s) {
    setPending(s.id);
    setProblem("");
    try {
      const item = await call({ action: "brief", id: s.id });
      const merge = (arr) => arr.map((x) => (x.id === item.id ? item : x));
      D((d) => ({ ...d, items: merge(d.items), saved: merge(d.saved) }));
      setFocus((x) => (x?.id === s.id ? item : x));
    } catch (e) {
      setProblem(e.message);
      fail(e);
    } finally {
      setPending("");
    }
  }
  function insight(s) {
    return (
      <>
        {s.summary && s.summary !== s.title && (
          <p className="copy">{s.summary}</p>
        )}
        {s.ai ? (
          <div className="impact">
            <b>Why it matters</b>
            {s.why}
          </div>
        ) : data.ai ? (
          <button
            className="explain"
            disabled={!!pending}
            onClick={() => explain(s)}
          >
            <Sparkles />
            {pending === s.id ? "Reading reports…" : "Summarise & explain"}
          </button>
        ) : (
          <div className="impact">
            <b>Watch for</b>
            {s.why}
          </div>
        )}
      </>
    );
  }
  const counts = p.topics
    .map((i) => [i, all.filter((s) => s.topic === i).length])
    .sort((a, b) => b[1] - a[1]);
  const badges = (s) => (
    <small>
      {topics[s.topic]} <span> · {age(s.at)}</span>
    </small>
  );
  const spokenSeconds = Math.max(
    1,
    Math.ceil(
      list
        .slice(today ? index : 0)
        .reduce((n, s) => n + script(s).split(/\s+/).length, 0) /
        2.6 /
        (Number(localStorage.nxSpeed) || 1),
    ),
  );
  function listen() {
    if (playing) radio.current?.reveal();
    else radio.current.start(list, today ? index : 0);
    if (today && innerWidth < 850)
      requestAnimationFrame(() =>
        document
          .querySelector(".stack")
          ?.scrollIntoView({
            block: "start",
            behavior: matchMedia("(prefers-reduced-motion:reduce)").matches
              ? "instant"
              : "smooth",
          }),
      );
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
      <main
        className={(playing ? "withRadio " : "") + (today ? "editionHome" : "")}
      >
        <Radio
          ref={radio}
          onActive={H}
          onStory={(s) => {
            const i = list.findIndex((x) => x.id === s.id);
            if (i >= 0) C(i);
          }}
          onRead={mark}
        />
        <header>
          {logo}
          <div>
            <button
              aria-label="Refresh"
              disabled={busy}
              onClick={() => {
                if (playing) radio.current.stop();
                load(true);
              }}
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
                The brief balances topic variety, major developments and
                coverage. Alert scores combine topic feedback, age, direct or
                aggregated sourcing and publisher count. Coverage may include
                syndicated reports. Compare headlines for differences in
                framing.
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
            <p>
              Listen uses synthetic narration. Tap Luna or Orion in the player
              to switch voices. Speed and voice are remembered on this device.
            </p>
            <p>
              Bookmarks and preferences belong to this browser. Clearing its
              cookies starts a new edition.
            </p>
          </section>
        ) : (
          <>
            <section className="intro">
              <small>
                {new Date()
                  .toLocaleDateString("en-GB", {
                    weekday: "long",
                    day: "numeric",
                    month: "short",
                    timeZone: p.zone,
                  })
                  .toUpperCase()}{" "}
                · {data.at ? "UPDATED " + time(data.at) : "OFFLINE"}
              </small>
              <div className="row">
                <h1>
                  {today
                    ? "The briefing"
                    : savedView
                      ? "Bookmarks"
                      : view === "Digest"
                        ? "Across topics"
                        : "Ask NewsX"}
                </h1>
                {!!list.length && (
                  <button
                    className="listenNow"
                    aria-label={playing ? "Player" : "Listen"}
                    onClick={listen}
                  >
                    <Headphones />
                    <span>{playing ? "Player" : "Listen"}</span>
                    {!playing && today && (
                      <span className="estimate" aria-hidden="true">
                        ~{Math.floor(spokenSeconds / 60)}:
                        {String(spokenSeconds % 60).padStart(2, "0")}
                      </span>
                    )}
                  </button>
                )}
              </div>
              {today ? (
                <div className="toolbar">
                  <div className="seg">
                    {[3, 5, 10].map((n) => (
                      <button
                        aria-pressed={amount === n}
                        key={n}
                        onClick={() => {
                          reset();
                          setAmount(n);
                          localStorage.nxSize = n;
                        }}
                      >
                        {n} stories
                      </button>
                    ))}
                  </div>
                  <span>
                    {list.length ? "~" + duration + " min" : "No stories"}
                  </span>
                </div>
              ) : (
                <p>
                  {savedView
                    ? data.saved.length +
                      " saved · " +
                      data.saved.filter((s) => !seen.includes(s.id)).length +
                      " unread on this device"
                    : searching
                      ? "Search headlines, publishers and topics."
                      : "One leading report per topic"}
                </p>
              )}
            </section>
            {(savedView || searching) && (
              <form
                className="find"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (savedView || !q || !list.length || asking) return;
                  setAsking(true);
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
                  } finally {
                    setAsking(false);
                  }
                }}
              >
                <div className="row">
                  <Search />
                  <input
                    type="search"
                    disabled={asking}
                    value={q}
                    placeholder={
                      savedView ? "Find a bookmark" : "What changed in India?"
                    }
                    onChange={(e) => {
                      Q(e.target.value);
                      reset();
                    }}
                  />
                  {searching && data.ai && (
                    <button
                      className="play"
                      disabled={asking || !q || !list.length}
                    >
                      {asking ? "Reading…" : "Ask"}
                    </button>
                  )}
                </div>
                {answer && <p>{answer}</p>}
              </form>
            )}
            {(today || savedView) && (
              <div className="strip">
                {savedView && (
                  <button
                    aria-pressed={unread}
                    onClick={() => {
                      reset();
                      setUnread(!unread);
                    }}
                  >
                    Unread
                  </button>
                )}
                {[
                  -1,
                  ...(savedView
                    ? Array.from(new Set(all.map((x) => x.topic)))
                    : p.topics),
                ].map((i) => (
                  <button
                    key={i}
                    aria-pressed={i === topic}
                    onClick={() => selectTopic(i)}
                  >
                    {topics[i] || (today ? "For you" : "All saved")}
                  </button>
                ))}
              </div>
            )}
            <div className={today ? "grid" : "single"}>
              <div>
                {today && current && (
                  <>
                    <div
                      className="stack"
                      onTouchStart={(e) => (touch.current = e.touches[0])}
                      onTouchEnd={(e) => {
                        const a = touch.current,
                          b = e.changedTouches[0];
                        if (
                          a &&
                          Math.abs(a.clientY - b.clientY) < 45 &&
                          Math.abs(a.clientX - b.clientX) > 65
                        )
                          step(index + (b.clientX < a.clientX ? 1 : -1));
                      }}
                    >
                      <Ribbon />
                      <div className="rail">
                        {list.map((s, i) => (
                          <button
                            key={s.id}
                            aria-label={"Story " + (i + 1)}
                            aria-current={index === i}
                            onClick={() => step(i)}
                            className={seen.includes(s.id) ? "done" : ""}
                          />
                        ))}
                      </div>
                      <div className="reveal" key={current.id}>
                        <div className="row">
                          {badges(current)}
                          {book(current)}
                        </div>
                        <h2>
                          <button onClick={() => openStory(current)}>
                            {current.title}
                          </button>
                        </h2>
                        {insight(current)}
                        <button
                          className="by"
                          onClick={() => openStory(current)}
                        >
                          <Layers />
                          {current.sources.length > 1
                            ? current.sources.length + " publishers"
                            : current.sources[0].source}
                          {current.ai ? " · AI brief" : ""}
                          <ChevronDown />
                        </button>
                      </div>
                      <div className="row controls">
                        <button
                          aria-label="Previous story"
                          disabled={!index}
                          onClick={() => step(index - 1)}
                        >
                          <ChevronLeft />
                        </button>
                        <span>
                          {index + 1} / {list.length}
                        </span>
                        {index < list.length - 1 ? (
                          <button onClick={() => step(index + 1)}>
                            Next story <ChevronRight />
                          </button>
                        ) : (
                          <button
                            onClick={() => {
                              mark(current);
                              if (playing) radio.current.stop();
                              C(0);
                            }}
                          >
                            <Check />
                            Finish
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="row queue">
                      <h2>In this brief</h2>
                      <span className="counter">
                        <em
                          style={{
                            "--angle": (completed / list.length) * 360 + "deg",
                          }}
                        />
                        {completed} of {list.length} read
                      </span>
                    </div>
                  </>
                )}
                <div className="rows">
                  {list.map((s, j) => (
                    <div
                      key={s.id}
                      className={
                        "story " + (today && index === j ? "active" : "")
                      }
                    >
                      <button className="headline" onClick={() => openStory(s)}>
                        <div>
                          {badges(s)}
                          {seen.includes(s.id) && <Check aria-label="Read" />}
                        </div>
                        <b>
                          {searching ? "[" + (j + 1) + "] " : ""}
                          {s.title}
                        </b>
                        {view === "Digest" && s.summary && (
                          <span>{s.summary}</span>
                        )}
                        <span>
                          {s.sources[0].source}
                          {s.sources.length > 1
                            ? " +" + (s.sources.length - 1)
                            : ""}
                          {view === "Digest" && s.ai ? " · " + s.why : ""}
                        </span>
                      </button>
                      {book(s)}
                    </div>
                  ))}
                </div>
                {!list.length && (
                  <div className="panel end">
                    {savedView && !all.length
                      ? "Tap the bookmark on any story to keep it here."
                      : q
                        ? "No matches. Try a shorter phrase."
                        : unread
                          ? "You’re all caught up."
                          : "No recent reports for this topic."}
                  </div>
                )}
                {topic === 3 && (
                  <section className="panel">
                    <small>GULF CAREERS</small>
                    <h2>Search live vacancies</h2>
                    <p>FP&amp;A manager roles on LinkedIn</p>
                    <div className="chips">
                      {["Dubai", "Riyadh", "Abu Dhabi", "Muscat"].map(
                        (city) => (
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
                        ),
                      )}
                    </div>
                  </section>
                )}
              </div>
              {today && (
                <div className="widgets">
                  <button className="shelf" onClick={() => go("Saved")}>
                    <Bookmark />
                    <div>
                      <small>BOOKMARKS</small>
                      <b>{data.saved.length} saved</b>
                      <span>
                        {data.saved[0]?.title || "Keep a story for later"}
                      </span>
                    </div>
                    <ChevronRight />
                  </button>
                  <div className="mix">
                    <div className="row">
                      <b>Topic mix</b>
                      <span>{all.length} stories</span>
                    </div>
                    {counts.map(([i, n]) => (
                      <button
                        key={i}
                        aria-pressed={topic === i}
                        onClick={() => {
                          selectTopic(topic === i ? -1 : i);
                          window.scrollTo(0, 0);
                        }}
                      >
                        <span>{topics[i]}</span>
                        <meter value={n} min="0" max={counts[0][1] || 1} />
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <dialog
              ref={dialog}
              aria-label="Story details"
              onClose={() => setFocus(null)}
              onClick={(e) => {
                if (e.target === dialog.current) dialog.current.close();
              }}
            >
              {focus && (
                <div className="sheet">
                  <div className="row">
                    {badges(focus)}
                    <div className="tools">
                      {book(focus)}
                      <button
                        aria-label="Close"
                        onClick={() => dialog.current.close()}
                      >
                        <X />
                      </button>
                    </div>
                  </div>
                  <h2>{focus.title}</h2>
                  <button
                    className="listenNow"
                    onClick={() => {
                      dialog.current.close();
                      radio.current.start([focus], 0);
                    }}
                  >
                    <Headphones />
                    Listen to story
                  </button>
                  {insight(focus)}
                  {problem && <p role="status">{problem}</p>}
                  <h3>
                    {focus.ai ? "AI brief based on" : "Original coverage"} ·{" "}
                    {focus.sources.length}
                  </h3>
                  {focus.sources.map((r) => (
                    <a
                      key={r.link}
                      className="report"
                      href={r.link}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <b>
                        {r.source} <ExternalLink />
                      </b>
                      {r.title}
                    </a>
                  ))}
                  <footer>
                    <button
                      onClick={() => {
                        dialog.current.close();
                        change({
                          ...p,
                          weights: {
                            ...p.weights,
                            [focus.topic]: Math.min(
                              5,
                              (p.weights[focus.topic] || 0) + 1,
                            ),
                          },
                        });
                        msg("Prioritising " + topics[focus.topic]);
                      }}
                    >
                      <Plus />
                      More like this
                    </button>
                    <button
                      onClick={() => {
                        dialog.current.close();
                        mute(focus.topic);
                      }}
                    >
                      <VolumeX />
                      Mute topic
                    </button>
                    <button
                      aria-label="Share card"
                      onClick={() => share(focus)}
                    >
                      <Share2 />
                    </button>
                  </footer>
                </div>
              )}
            </dialog>
          </>
        )}
        {note && <aside role="status">{note}</aside>}
      </main>
    </div>
  );
}
