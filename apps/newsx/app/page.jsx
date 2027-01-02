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
import { Desk, due, Note, When } from "./Desk.jsx";
import { Watch } from "./Watch.jsx";
import { agenda, isNew, search } from "../signal.mjs";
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
  ChevronDown,
  ListChecks,
  Minus,
  Copy,
  CloudOff,
  Eye,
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
  const d = await r.json();
  if (r.headers.get("X-NewsX-Offline")) d.offline = true;
  return d;
}
const stored = (key, fallback) => {
  try {
    return JSON.parse(localStorage[key]) ?? fallback;
  } catch {
    return fallback;
  }
};
const CALLS = { act: "Act", watch: "Watch", know: "Know" };
const everything = (s) =>
  [s.title, s.summary, topics[s.topic], ...s.sources.map((r) => r.source)].join(
    " ",
  );
export default function Home() {
  const radio = useRef(null);
  const [data, D] = state(),
    [view, V] = state("Today"),
    [topic, T] = state(-1),
    [draft, P] = state(),
    [note, N] = state(""),
    [dark, B] = state(() =>
      localStorage.theme
        ? localStorage.theme === "dark"
        : matchMedia("(prefers-color-scheme:dark)").matches,
    ),
    [q, Q] = state(""),
    [answer, A] = state(""),
    [busy, L] = state(false),
    [playing, H] = state(false),
    [push, U] = state(false);
  const [cursor, C] = state(0),
    [amount, setAmount] = state(() =>
      [3, 5, 10].includes(+localStorage.nxSize) ? +localStorage.nxSize : 5,
    ),
    [seen, setSeen] = state(() => [stored("nxRead", [])].flat()),
    [was, setWas] = state(seen),
    [since, setSince] = state(() => Number(localStorage.nxVisit) || 0),
    [lens, setLens] = state(""),
    [finished, setFinished] = state(false),
    [round, setRound] = state(0),
    [shelf, setShelf] = state("Actions"),
    [story, setStory] = state(() =>
      new URLSearchParams(location.search).get("story"),
    ),
    [focus, setFocus] = state(null),
    [unread, setUnread] = state(false),
    [pending, setPending] = state(""),
    [problem, setProblem] = state(""),
    [saving, setSaving] = state(false),
    [asking, setAsking] = state(false),
    dialog = useRef();
  const touch = useRef(),
    timer = useRef(),
    keys = useRef(),
    lineup = useRef({ key: "", ids: [] });
  useEffect(() => {
    const on = (e) => keys.current?.(e);
    addEventListener("keydown", on);
    return () => removeEventListener("keydown", on);
  }, []);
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
      D(d);
      if (refresh) {
        setRound((n) => n + 1);
        C(0);
        const known = new Set(data?.items.map((s) => s.id)),
          n = d.items.filter((s) => !known.has(s.id)).length;
        msg(
          n
            ? n + (n === 1 ? " new report" : " new reports")
            : "Nothing new. Last checked " + age(d.checked).toLowerCase() + ".",
        );
      }
      return d;
    } catch (e) {
      fail(e);
    } finally {
      L(false);
    }
  }
  useEffect(() => {
    document.body.classList.toggle("dark", dark);
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", dark ? "#09121e" : "#f3f5f8");
  }, [dark]);
  useEffect(() => {
    load().then((d) => {
      const v = new URLSearchParams(location.search).get("view");
      if (d && ["Digest", "Search", "Desk", "Settings"].includes(v)) {
        P(d.prefs);
        V(v);
      }
      if (location.search) history.replaceState(null, "", "/");
    });
    navigator.serviceWorker
      ?.register("/sw.js")
      .then(() => navigator.serviceWorker.ready)
      .then((r) => r.pushManager?.getSubscription())
      .then((s) => U(!!s))
      .catch(() => {});
    const arrive = (e) => e.data?.story && setStory(e.data.story);
    navigator.serviceWorker?.addEventListener("message", arrive);
    // "New" means since the last time this page was put away for half an hour or more.
    const seenAt = () => {
      if (document.hidden) {
        localStorage.nxVisit = Date.now();
        return;
      }
      const last = Number(localStorage.nxVisit) || 0;
      if (last && Date.now() - last > 18e5) {
        setSince(last);
        setRound((n) => n + 1);
        load();
      }
    };
    document.addEventListener("visibilitychange", seenAt);
    return () => {
      document.removeEventListener("visibilitychange", seenAt);
      navigator.serviceWorker?.removeEventListener("message", arrive);
    };
  }, []);
  // A tapped alert opens its story once.
  useEffect(() => {
    if (!data || !story) return;
    const found =
      data.items.find((s) => s.id === story) ||
      data.saved.find((s) => s.id === story);
    setStory(null);
    if (!found) return msg("That report has left the edition.");
    if (view === "Settings") V("Today");
    setTimeout(() => openStory(found));
  }, [!!data, story]);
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
    setLens("");
    setFinished(false);
    N("");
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
  async function plan(body, done) {
    setSaving(true);
    try {
      const d = await call({ ...body, action: "task" });
      D((x) => ({ ...x, ...d }));
      if (done) msg(done);
    } catch (e) {
      fail(e);
    } finally {
      setSaving(false);
    }
  }
  async function copy(text, done) {
    try {
      if (navigator.share && matchMedia("(pointer:coarse)").matches)
        await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        msg(done);
      }
    } catch (e) {
      if (e.name !== "AbortError") fail(e);
    }
  }
  function lean(s, by) {
    const now = p.weights[s.topic] || 0,
      next = Math.max(-5, Math.min(5, now + by));
    dialog.current.close();
    if (next === now) return msg(topics[s.topic] + " is already at its limit.");
    change({ ...p, weights: { ...p.weights, [s.topic]: next } });
    msg(
      topics[s.topic] +
        (next
          ? " now scores " + (next > 0 ? "+" : "−") + Math.abs(next) * 5 + "%"
          : " is back to normal"),
    );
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
    deskView = view === "Desk",
    savedView = deskView && shelf === "Bookmarks",
    searching = view === "Search";
  const all = savedView ? data.saved : data.items;
  const recent = (s) =>
    since ? isNew(s, since) : Date.now() - s.at < 6 * 36e5;
  const pick = {
    act: (s) => s.call === "act",
    watch: (s) => s.hit.length > 0,
    new: recent,
  };
  const filtered = search(
    all.filter(
      (s) =>
        (topic < 0 || s.topic === topic) &&
        (!unread || !seen.includes(s.id)) &&
        (!today || !lens || pick[lens](s)),
    ),
    q,
    everything,
  );
  // Stories read before this edition make room for the next ones.
  const list = today
    ? running()
    : view === "Digest"
      ? filtered.filter(
          (s, i) => filtered.findIndex((x) => x.topic === s.topic) === i,
        )
      : filtered.slice(0, 100);
  // The running order holds while someone reads. Only their own choices or a manual refresh change it.
  function running() {
    const key = JSON.stringify([
        was.length,
        amount,
        topic,
        lens,
        round,
        p.topics,
        p.weights,
        p.watch,
      ]),
      held = lineup.current;
    if (held.key === key && held.ids.length) {
      const kept = held.ids.map((id) => filtered.find((s) => s.id === id));
      if (kept.every(Boolean)) return kept;
    }
    const made = edition(
      lens ? filtered : filtered.filter((s) => !was.includes(s.id)),
      lens ? 20 : amount,
    );
    lineup.current = { key, ids: made.map((s) => s.id) };
    return made;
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
    setFinished(false);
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
      const merge = (arr) =>
        arr.map((x) => (x.id === item.id ? { ...x, ...item } : x));
      D((d) => ({ ...d, items: merge(d.items), saved: merge(d.saved) }));
      setFocus((x) => (x?.id === s.id ? { ...x, ...item } : x));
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
        {s.ai && !s.why && !s.next ? null : s.ai ? (
          <div className="impact">
            {s.why && (
              <>
                <b>Why it matters</b>
                {s.why}
              </>
            )}
            {s.next && (
              <>
                <b className="next">Next step</b>
                {s.next}
              </>
            )}
          </div>
        ) : data.ai && !data.offline ? (
          <button
            className="explain"
            disabled={!!pending}
            onClick={() => explain(s)}
          >
            <Sparkles />
            {pending === s.id ? "Reading reports…" : "Summarise and advise"}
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
      <em className={"call " + s.call}>{CALLS[s.call]}</em>
      {topics[s.topic]}
      <span>
        {" "}
        · {age(s.at)}
        {since && isNew(s, since) && !seen.includes(s.id) ? " · New" : ""}
      </span>
    </small>
  );
  const meter = (s) => (
    <span className="proof" title={s.coverage}>
      {[1, 2, 3].map((n) => (
        <i key={n} className={n <= s.level ? "on" : ""} />
      ))}
      {s.sources.length > 1
        ? s.sources.length + " publishers"
        : s.sources[0].source}
    </span>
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
        document.querySelector(".stack")?.scrollIntoView({
          block: "start",
          behavior: matchMedia("(prefers-reduced-motion:reduce)").matches
            ? "instant"
            : "smooth",
        }),
      );
  }
  const settings = view === "Settings",
    tasks = data.tasks || [],
    overdue = due(tasks, data.day),
    taskOf = (s) => tasks.find((t) => t.id === s.id && !t.done);
  function toDesk(s) {
    const when = s.call === "act" ? "today" : "week";
    plan(
      { id: s.id, when },
      "On your desk for " + (when === "today" ? "today" : "next week"),
    );
  }
  const nextEdition = () => {
    setWas(seen);
    reset();
    window.scrollTo(0, 0);
  };
  const asText = () =>
    "NewsX · " +
    new Date().toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      timeZone: p.zone,
    }) +
    "\n\n" +
    list
      .map(
        (s, i) =>
          i +
          1 +
          ". [" +
          CALLS[s.call] +
          "] " +
          s.title +
          (s.ai
            ? (s.why ? "\n   Why: " + s.why : "") +
              (s.next ? "\n   Next: " + s.next : "")
            : "") +
          "\n   " +
          s.sources[0].source +
          ": " +
          s.sources[0].link,
      )
      .join("\n\n");
  const deskText = () =>
    agenda(tasks)
      .filter((t) => !t.done)
      .map(
        (t) =>
          "☐ " +
          (t.note || t.next || t.title) +
          (t.due ? " (by " + t.due + ")" : "") +
          "\n   " +
          t.title +
          "\n   " +
          t.link,
      )
      .join("\n\n");
  keys.current = (e) => {
    if (
      e.metaKey ||
      e.ctrlKey ||
      e.altKey ||
      /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) ||
      dialog.current?.open
    )
      return;
    if (e.key === "/") {
      e.preventDefault();
      go("Search");
    } else if (!today || !current || finished) return;
    else if (e.key === "j" || e.key === "ArrowRight") step(index + 1);
    else if (e.key === "k" || e.key === "ArrowLeft") step(index - 1);
    else if (e.key === "a") toDesk(current);
    else if (e.key === "b")
      save(current, !data.saved.some((x) => x.id === current.id));
    else if (e.key === "o") openStory(current);
  };
  const time = (t) =>
    new Date(t).toLocaleTimeString("en-GB", {
      timeZone: p.zone,
      hour: "2-digit",
      minute: "2-digit",
    });
  return (
    <div>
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
          </div>
        </header>
        <nav>
          {[
            ["Today", Newspaper],
            ["Digest", BookOpen],
            ["Search", Search],
            ["Desk", ListChecks],
            ["Settings", SlidersHorizontal],
          ].map(([n, I]) => (
            <button key={n} aria-pressed={view === n} onClick={() => go(n)}>
              <I />
              {n}
              {n === "Desk" && !!overdue && (
                <em aria-label={overdue + " due"}>{overdue}</em>
              )}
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
            <h2>Watchlist</h2>
            <Watch
              list={draft.watch || []}
              items={data.items}
              onChange={(watch) => P({ ...draft, watch })}
            />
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
                    {Array.from({ length: [9, 11, 24, 24][i] }, (_, j) =>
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
            <p>
              {(() => {
                const n = data.items.filter(
                  (s) =>
                    s.score >= draft.threshold && Date.now() - s.at < 3 * 36e5,
                ).length;
                return n
                  ? n +
                      (n === 1 ? " report" : " reports") +
                      " from the last 3 hours would qualify at this score."
                  : "Nothing from the last 3 hours would qualify at this score. 70 is a balanced start.";
              })()}
            </p>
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
                coverage. Scores combine age, direct or search sourcing,
                publisher count, topic feedback (5% a step) and your watchlist
                (25%). Act needs a date, a rule or travel change, or an AI next
                step, and more than one unconfirmed report. Coverage may include
                syndicated reports. Compare headlines for differences in
                framing.
              </p>
              {data.health.map(([n, c, note], i) => (
                <label key={i}>
                  {n}
                  <span>
                    {note === "nothing new" || (!c && !note)
                      ? "No recent reports"
                      : note
                        ? c
                          ? `${c} via search`
                          : `Not loading: ${note}`
                        : c}
                  </span>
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
              Actions, bookmarks and preferences belong to this browser.
              Clearing its cookies starts a new edition.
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
                · {data.at ? "UPDATED " + time(data.at) : "NO REPORTS YET"}
              </small>
              {data.offline && (
                <div className="offline" role="status">
                  <CloudOff /> Offline. This is your last saved edition.
                </div>
              )}
              <div className="row">
                <h1>
                  {today
                    ? "The briefing"
                    : deskView
                      ? "Your desk"
                      : view === "Digest"
                        ? "Across topics"
                        : "Ask NewsX"}
                </h1>
                {!!list.length && (!deskView || savedView) && (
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
              {!today && (
                <p>
                  {deskView && !savedView
                    ? tasks.filter((t) => !t.done).length +
                      " open · " +
                      overdue +
                      " due now"
                    : savedView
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
            {deskView && (
              <div className="seg tabs">
                {[
                  ["Actions", tasks.filter((t) => !t.done).length],
                  ["Bookmarks", data.saved.length],
                ].map(([n, c]) => (
                  <button
                    key={n}
                    aria-pressed={shelf === n}
                    onClick={() => {
                      reset();
                      Q("");
                      setUnread(false);
                      T(-1);
                      setShelf(n);
                    }}
                  >
                    {n} {c}
                  </button>
                ))}
              </div>
            )}
            {today && (
              <div
                className="decide"
                role="group"
                aria-label="Filter the brief"
              >
                {[
                  [
                    "new",
                    since
                      ? Date.now() - since < 72e6
                        ? "Since " + time(since)
                        : "New in " + age(since).replace(" ago", "")
                      : "Last 6 hours",
                    Newspaper,
                  ],
                  ["act", "To act on", ListChecks],
                  ["watch", "Watchlist", Eye],
                ].map(([id, name, I]) => {
                  const empty = id === "watch" && !p.watch?.length;
                  return (
                    <button
                      key={id}
                      aria-pressed={lens === id}
                      onClick={() => {
                        if (empty) return go("Settings");
                        reset();
                        T(-1);
                        setLens(lens === id ? "" : id);
                      }}
                    >
                      <b>
                        {empty ? <Plus /> : data.items.filter(pick[id]).length}
                      </b>
                      <span>{empty ? "Add watchlist" : name}</span>
                    </button>
                  );
                })}
              </div>
            )}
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
                {answer && <p role="status">{answer}</p>}
                {searching &&
                  q.trim().length > 1 &&
                  (p.watch || []).length < 12 &&
                  !(p.watch || []).some(
                    (w) => w.toLowerCase() === q.trim().toLowerCase(),
                  ) &&
                  q.trim().length <= 40 && (
                    <button
                      type="button"
                      className="track-term"
                      onClick={() => {
                        change({ ...p, watch: [...(p.watch || []), q.trim()] });
                        msg("Watching “" + q.trim() + "”");
                      }}
                    >
                      <Eye /> Watch “{q.trim()}”
                    </button>
                  )}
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
                {deskView && !savedView && (
                  <Desk
                    tasks={tasks}
                    day={data.day}
                    busy={saving}
                    update={(b) => plan(b)}
                    copy={() => copy(deskText(), "Action list copied")}
                    open={(t) => {
                      const s =
                        data.items.find((x) => x.id === t.id) ||
                        data.saved.find((x) => x.id === t.id);
                      s
                        ? openStory(s)
                        : window.open(t.link, "_blank", "noreferrer");
                    }}
                  />
                )}
                {today && finished && (
                  <div className="panel finish">
                    <Check />
                    <h2>Edition read</h2>
                    <p>
                      {completed} {completed === 1 ? "story" : "stories"} read
                      {tasks.some((t) => !t.done)
                        ? " · " +
                          tasks.filter((t) => !t.done).length +
                          " on your desk"
                        : ""}
                    </p>
                    <button className="solid" onClick={nextEdition}>
                      Next {amount} stories
                    </button>
                    <button onClick={() => go("Desk")}>Open your desk</button>
                  </div>
                )}
                {today && current && !finished && (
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
                          {meter(current)}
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
                        <button
                          className="desk"
                          aria-label={
                            taskOf(current) ? "On your desk" : "Add to desk"
                          }
                          aria-pressed={!!taskOf(current)}
                          disabled={saving || data.offline}
                          onClick={() =>
                            taskOf(current)
                              ? openStory(current)
                              : toDesk(current)
                          }
                        >
                          {taskOf(current) ? <Check /> : <ListChecks />}
                          <span>
                            {taskOf(current) ? "On desk" : "Act on it"}
                          </span>
                        </button>
                        {index < list.length - 1 ? (
                          <button onClick={() => step(index + 1)}>
                            Next <ChevronRight />
                          </button>
                        ) : (
                          <button
                            onClick={() => {
                              mark(current);
                              if (playing) radio.current.stop();
                              lens ? (setLens(""), C(0)) : setFinished(true);
                            }}
                          >
                            <Check />
                            Finish
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="row queue">
                      <h2>
                        {lens
                          ? {
                              new: "New to you",
                              act: "To act on",
                              watch: "Watchlist",
                            }[lens]
                          : "In this brief"}
                      </h2>
                      <button
                        aria-label="Copy this brief as text"
                        onClick={() => copy(asText(), "Brief copied as text")}
                      >
                        <Copy />
                      </button>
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
                {today && !lens && !finished && !!current && (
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
                )}
                <div className="rows">
                  {(!deskView || savedView) &&
                    !finished &&
                    list.map((s, j) => (
                      <div
                        key={s.id}
                        className={
                          "story " + (today && index === j ? "active" : "")
                        }
                      >
                        <button
                          className="headline"
                          onClick={() => openStory(s)}
                        >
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
                            {meter(s)}
                            {s.hit.length ? " · " + s.hit.join(", ") : ""}
                            {view === "Digest" && s.ai && s.why
                              ? " · " + s.why
                              : ""}
                          </span>
                        </button>
                        {book(s)}
                      </div>
                    ))}
                </div>
                {!list.length &&
                  today &&
                  !lens &&
                  topic < 0 &&
                  all.length > 0 && (
                    <div className="panel finish">
                      <Check />
                      <h2>You’re all caught up</h2>
                      <p>New reports arrive about every 10 minutes.</p>
                      <button
                        className="solid"
                        onClick={() => {
                          setWas([]);
                          reset();
                        }}
                      >
                        Read the top stories again
                      </button>
                    </div>
                  )}
                {!list.length &&
                  (!deskView || savedView) &&
                  !(today && !lens && topic < 0 && all.length > 0) && (
                    <div className="panel end">
                      {savedView && !all.length
                        ? "Tap the bookmark on any story to keep it here."
                        : q
                          ? "No matches. Try a shorter phrase."
                          : unread
                            ? "You’re all caught up."
                            : lens
                              ? {
                                  new: "Nothing new since then.",
                                  act: "Nothing needs action right now.",
                                  watch:
                                    "No current reports match your watchlist.",
                                }[lens]
                              : topic >= 0 && all.some((s) => s.topic === topic)
                                ? "You’ve read everything on this topic."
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
                  <button
                    className="shelf"
                    onClick={() => {
                      go("Desk");
                      setShelf(
                        data.saved.length && !tasks.length
                          ? "Bookmarks"
                          : "Actions",
                      );
                    }}
                  >
                    <ListChecks />
                    <div>
                      <small>YOUR DESK</small>
                      <b>
                        {tasks.filter((t) => !t.done).length} to do ·{" "}
                        {data.saved.length} saved
                      </b>
                      <span>
                        {(() => {
                          const t = agenda(tasks).find((t) => !t.done);
                          return t
                            ? t.note || t.next || t.title
                            : data.saved[0]?.title ||
                                "Turn a story into a next step";
                        })()}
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
                  <p className="because">
                    {focus.because}
                    {focus.hit.length
                      ? " · Watching " + focus.hit.join(", ")
                      : ""}
                  </p>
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
                  {!data.offline && (
                    <div className="decision">
                      <div className="row">
                        <h3>{taskOf(focus) ? "On your desk" : "Act on it"}</h3>
                        {taskOf(focus) && (
                          <div className="tools">
                            <button
                              disabled={saving}
                              onClick={() =>
                                plan({ id: focus.id, done: true }, "Done")
                              }
                            >
                              <Check /> Done
                            </button>
                            <button
                              disabled={saving}
                              onClick={() =>
                                plan(
                                  { id: focus.id, remove: true },
                                  "Removed from your desk",
                                )
                              }
                            >
                              Remove
                            </button>
                          </div>
                        )}
                      </div>
                      <When
                        task={taskOf(focus)}
                        day={data.day}
                        busy={saving}
                        onPick={(when) =>
                          plan({ id: focus.id, when, done: false })
                        }
                      />
                      {taskOf(focus) && (
                        <Note
                          key={focus.id}
                          task={taskOf(focus)}
                          onSave={(note) =>
                            plan({ id: focus.id, note }, "Note saved")
                          }
                        />
                      )}
                    </div>
                  )}
                  <h3>
                    {focus.coverage} · {focus.sources.length}{" "}
                    {focus.sources.length === 1 ? "publisher" : "publishers"}
                  </h3>
                  {focus.disputed.length > 1 && (
                    <p className="disputed">
                      Headlines cite different figures (
                      {focus.disputed.join(", ")}
                      ). Check the originals before you quote one.
                    </p>
                  )}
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
                  {focus.score !== undefined && (
                    <p className="because">
                      Score {focus.score} of 100 from age, sourcing, topic
                      feedback and watchlist.
                    </p>
                  )}
                  <footer>
                    <button onClick={() => lean(focus, 1)}>
                      <Plus />
                      More
                    </button>
                    <button onClick={() => lean(focus, -1)}>
                      <Minus />
                      Less
                    </button>
                    <button
                      onClick={() => {
                        dialog.current.close();
                        mute(focus.topic);
                      }}
                    >
                      <VolumeX />
                      Mute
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
