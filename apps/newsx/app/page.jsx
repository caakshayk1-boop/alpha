import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import {
  ArrowDown,
  ArrowUp,
  Check,
  CloudOff,
  Compass,
  Copy,
  Eye,
  GalleryVertical,
  Headphones,
  ListChecks,
  Newspaper,
  RefreshCw,
  Rows3,
  Search,
  SlidersHorizontal,
} from "lucide-preact";
import { edition } from "../edition.mjs";
import { agenda, isNew, search } from "../signal.mjs";
import { topics } from "../topics.mjs";
import { Radio } from "./Radio.jsx";
import { Desk, due } from "./Desk.jsx";
import { Deck } from "./Deck.jsx";
import { Sheet } from "./Sheet.jsx";
import { Settings } from "./Settings.jsx";
import { CALLS, Row, Short, headline } from "./bits.jsx";
import { card } from "./card.mjs";

const SIZE = 25;
/** The server sends a link once when it is also the story's id, and a headline once when sources share it. */
function unpack(d) {
  for (const list of [d.items, d.saved])
    for (const s of list || [])
      for (const r of s.sources) {
        r.link ||= s.id;
        r.title ||= s.title;
      }
  return d;
}
async function call(body) {
  const r = await fetch("/api", {
    method: body ? "POST" : "GET",
    cache: "no-store",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok)
    throw Error(
      (await r.json().catch(() => ({}))).error ||
        "Connection unavailable. Try again.",
    );
  const d = unpack(await r.json());
  if (r.headers.get("X-NewsX-Offline")) d.offline = true;
  return d;
}
/** The edition kept on this device, so the page opens at once. */
async function kept() {
  try {
    const r = await caches.match("/api");
    return r && { ...unpack(await r.json()), stale: true };
  } catch {}
}
const stored = (key, fallback) => {
  try {
    return JSON.parse(localStorage[key]) ?? fallback;
  } catch {
    return fallback;
  }
};
const everything = (s) =>
  [
    s.short,
    s.title,
    s.summary,
    topics[s.topic],
    ...s.sources.map((r) => r.source),
  ].join(" ");
const TABS = [
  ["Today", Newspaper],
  ["Explore", Compass],
  ["Desk", ListChecks],
  ["Settings", SlidersHorizontal],
];

export default function Home() {
  const [data, setData] = useState(),
    [view, setView] = useState("Today"),
    [filter, setFilter] = useState("all"),
    [layout, setLayout] = useState(
      localStorage.nxLayout === "list" ? "list" : "cards",
    ),
    [theme, setTheme] = useState(
      { light: "Light", dark: "Dark" }[localStorage.theme] || "Auto",
    ),
    [pictures, setPictures] = useState(localStorage.nxPictures !== "off"),
    [draft, setDraft] = useState(),
    [note, setNote] = useState(""),
    [busy, setBusy] = useState(false),
    [failed, setFailed] = useState(false),
    [saving, setSaving] = useState(false),
    [playing, setPlaying] = useState(false),
    [push, setPush] = useState(false),
    [seen, setSeen] = useState(() => [stored("nxRead", [])].flat()),
    [was, setWas] = useState(seen),
    [since, setSince] = useState(() => Number(localStorage.nxVisit) || 0),
    [round, setRound] = useState(0),
    [index, setIndex] = useState(0),
    [swiped, setSwiped] = useState(!!localStorage.nxSwiped),
    [shelf, setShelf] = useState("Actions"),
    [q, setQ] = useState(""),
    [answer, setAnswer] = useState(""),
    [asking, setAsking] = useState(false),
    [story, setStory] = useState(() =>
      new URLSearchParams(location.search).get("story"),
    ),
    [focus, setFocus] = useState(null),
    [pending, setPending] = useState(""),
    [problem, setProblem] = useState("");
  const radio = useRef(),
    deck = useRef(),
    dialog = useRef(),
    scroller = useRef(),
    timer = useRef(),
    keys = useRef(),
    spot = useRef(0),
    lineup = useRef({ key: "", ids: [] });
  spot.current = index;

  // --- small helpers
  function msg(m) {
    setNote(m);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setNote(""), 3500);
  }
  const fail = (e) => msg(e.message);
  function mark(s) {
    if (!s) return;
    setSeen((old) => {
      if (old.includes(s.id)) return old;
      const next = [s.id, ...old].slice(0, 400);
      localStorage.nxRead = JSON.stringify(next);
      return next;
    });
  }
  function restart() {
    setIndex(0);
    setRound((n) => n + 1);
  }

  // --- loading
  async function load(refresh = false) {
    setBusy(true);
    try {
      const d = await call(refresh ? { action: "refresh" } : undefined);
      setData(d);
      setFailed(false);
      // Someone who has not started reading gets the new order. Others keep their place.
      if (refresh || !spot.current) {
        setIndex(0);
        setRound((n) => n + 1);
      }
      if (refresh) {
        const known = new Set(data?.items.map((s) => s.id)),
          n = d.items.filter((s) => !known.has(s.id)).length;
        setWas(seen);
        msg(
          n ? `${n} new ${n === 1 ? "story" : "stories"}` : "Nothing new yet",
        );
      }
      return d;
    } catch (e) {
      setFailed(true);
      fail(e);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    let live = false;
    kept().then((d) => d && !live && setData((now) => now || d));
    load().then((d) => {
      live = true;
      const v = new URLSearchParams(location.search).get("view");
      if (d && ["Explore", "Search", "Desk", "Settings"].includes(v)) {
        setDraft(d.prefs);
        setView(v === "Search" ? "Explore" : v);
      }
      if (location.search) history.replaceState(null, "", "/");
    });
    navigator.serviceWorker
      ?.register("/sw.js")
      .then(() => navigator.serviceWorker.ready)
      .then((r) => r.pushManager?.getSubscription())
      .then((s) => setPush(!!s))
      .catch(() => {});
    const arrive = (e) => e.data?.story && setStory(e.data.story);
    navigator.serviceWorker?.addEventListener("message", arrive);
    // "New" means since the last time this page was put away for half an hour or more.
    const away = () => {
      if (document.hidden) {
        localStorage.nxVisit = Date.now();
        return;
      }
      const last = Number(localStorage.nxVisit) || 0;
      if (last && Date.now() - last > 18e5) {
        setSince(last);
        spot.current = 0;
        load();
      }
    };
    document.addEventListener("visibilitychange", away);
    const key = (e) => keys.current?.(e);
    addEventListener("keydown", key);
    // Back closes an open story before it leaves the page.
    const back = () => dialog.current?.open && dialog.current.close();
    addEventListener("popstate", back);
    return () => {
      document.removeEventListener("visibilitychange", away);
      navigator.serviceWorker?.removeEventListener("message", arrive);
      removeEventListener("keydown", key);
      removeEventListener("popstate", back);
    };
  }, []);
  useEffect(() => {
    if (theme === "Auto") localStorage.removeItem("theme");
    else localStorage.theme = theme.toLowerCase();
    const system = matchMedia("(prefers-color-scheme:dark)");
    const paint = () => {
      const dark = theme === "Auto" ? system.matches : theme === "Dark";
      document.body.classList.toggle("dark", dark);
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute("content", dark ? "#0b0d10" : "#f2f3f5");
    };
    paint();
    system.addEventListener("change", paint);
    return () => system.removeEventListener("change", paint);
  }, [theme]);
  // A tapped alert opens its story once.
  useEffect(() => {
    if (!data || data.stale || !story) return;
    const found =
      data.items.find((s) => s.id === story) ||
      data.saved.find((s) => s.id === story);
    setStory(null);
    if (!found) return msg("That story has left the edition.");
    setTimeout(() => open(found));
  }, [data, story]);
  useEffect(() => {
    if (!data || playing || view === "Settings") return;
    const id = setInterval(() => !document.hidden && load(), 600000);
    return () => clearInterval(id);
  }, [view, !!data, playing]);

  // --- actions
  function go(v) {
    if (v === view && v === "Today")
      return index ? deck.current?.to(0) : load(true);
    radio.current?.stop();
    setPlaying(false);
    setView(v);
    setNote("");
    setAnswer("");
    setQ("");
    setIndex(0);
    setDraft(data.prefs);
    scroller.current?.scrollTo(0, 0);
  }
  async function change(next, home = false) {
    try {
      await call({ ...next, action: "prefs" });
      spot.current = 0;
      await load();
      if (home) {
        setView("Today");
        setFilter("all");
        msg("Saved");
      }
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
        throw Error("Open NewsX from your Home Screen to turn alerts on.");
      if (!push && (await Notification.requestPermission()) !== "granted")
        throw Error("Notifications are blocked for this app.");
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (push) {
        await call({ action: "push", sub: null });
        await sub?.unsubscribe();
        setPush(false);
      } else {
        const s =
          sub ||
          (await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: data.publicKey,
          }));
        await call({ action: "push", sub: s });
        setPush(true);
      }
    } catch (e) {
      fail(e);
    }
  }
  async function send(body, done) {
    setSaving(true);
    try {
      const d = await call(body);
      setData((x) => ({ ...x, ...d }));
      if (done) msg(done);
    } catch (e) {
      fail(e);
    } finally {
      setSaving(false);
    }
  }
  const save = (s, on) =>
    send(
      { action: "save", id: s.id, on },
      on ? "Saved to bookmarks" : "Bookmark removed",
    );
  const plan = (body, done) => send({ ...body, action: "task" }, done);
  const toDesk = (s) =>
    plan(
      { id: s.id, when: s.call === "act" ? "today" : "week" },
      "On your desk for " + (s.call === "act" ? "today" : "next week"),
    );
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
  async function share(s) {
    try {
      const url = s.sources[0].link,
        file = await card(s);
      if (navigator.share)
        await navigator.share({
          title: headline(s),
          text: headline(s),
          url,
          ...(navigator.canShare?.({ files: [file] }) ? { files: [file] } : {}),
        });
      else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(file);
        a.download = file.name;
        a.click();
        await navigator.clipboard.writeText(url);
        msg("Card downloaded, link copied");
      }
    } catch (e) {
      if (e.name !== "AbortError") fail(e);
    }
  }
  function lean(s, by) {
    const now = data.prefs.weights[s.topic] || 0,
      next = Math.max(-5, Math.min(5, now + by));
    dialog.current.close();
    if (next === now) return msg(topics[s.topic] + " is already at its limit.");
    change({
      ...data.prefs,
      weights: { ...data.prefs.weights, [s.topic]: next },
    });
    msg((by > 0 ? "More " : "Less ") + topics[s.topic] + " from now on");
  }
  function mute(i) {
    dialog.current.close();
    if (data.prefs.topics.length < 2) return msg("Keep at least one topic.");
    setFilter("all");
    change({ ...data.prefs, topics: data.prefs.topics.filter((x) => x !== i) });
    msg(topics[i] + " muted. Bring it back in Settings.");
  }
  function open(s) {
    setFocus(s);
    mark(s);
    setProblem("");
    if (dialog.current.open) return;
    dialog.current.showModal();
    dialog.current.scrollTop = 0;
    history.pushState({ sheet: true }, "");
  }
  async function explain(s) {
    setPending(s.id);
    setProblem("");
    try {
      const item = unpack({
        items: [await call({ action: "brief", id: s.id })],
      }).items[0];
      const merge = (list) =>
        list.map((x) => (x.id === item.id ? { ...x, ...item } : x));
      setData((d) => ({ ...d, items: merge(d.items), saved: merge(d.saved) }));
      setFocus((x) => (x?.id === s.id ? { ...x, ...item } : x));
    } catch (e) {
      setProblem(e.message);
    } finally {
      setPending("");
    }
  }

  // --- what to show
  const p = data?.prefs,
    fresh = (s) => !!since && isNew(s, since) && !seen.includes(s.id),
    saved = (s) => data.saved.some((x) => x.id === s.id),
    taskOf = (s) => data.tasks?.find((t) => t.id === s.id && !t.done);
  const pick = {
    all: () => true,
    new: (s) => isNew(s, since),
    act: (s) => s.call === "act",
    watch: (s) => s.hit.length > 0,
  };
  const inFilter = (s) =>
    typeof filter === "number" ? s.topic === filter : pick[filter](s);
  // The running order holds while someone reads. Only their own choices or a refresh change it.
  const list = useMemo(() => {
    if (!data) return [];
    const key = JSON.stringify([was.length, filter, round]),
      held = lineup.current;
    if (held.key === key && held.ids.length) {
      const still = held.ids
        .map((id) => data.items.find((s) => s.id === id))
        .filter(Boolean);
      if (still.length) return still;
    }
    const pool = data.items.filter(
      (s) => inFilter(s) && (filter !== "all" || !was.includes(s.id)),
    );
    const made = edition(pool, SIZE);
    lineup.current = { key, ids: made.map((s) => s.id) };
    return made;
  }, [data, was, filter, round]);
  const found = useMemo(
    () => (data && q.trim() ? search(data.items, q, everything) : []),
    [data, q],
  );
  const today = view === "Today",
    current = list[index],
    tasks = data?.tasks || [],
    overdue = data ? due(tasks, data.day) : 0;
  function moved(i, from) {
    setIndex(i);
    if (i > from) {
      for (let n = from; n < i; n++) mark(list[n]);
      if (!swiped) {
        setSwiped(true);
        localStorage.nxSwiped = 1;
      }
    }
    if (playing && list[i] && !radio.current.playing(list[i].id))
      radio.current.jump(list[i].id);
  }
  function choose(f) {
    radio.current?.stop();
    setFilter(f);
    setIndex(0);
    scroller.current?.scrollTo(0, 0);
  }
  function listen() {
    if (playing) return radio.current.stop();
    const from = today ? Math.min(index, list.length - 1) : 0;
    const queue =
      view === "Explore" ? found : view === "Desk" ? data.saved : list;
    if (queue.length) radio.current.start(queue.slice(0, 40), from);
  }
  async function ask(e) {
    e.preventDefault();
    if (!found.length || asking || !data.ai) return;
    setAsking(true);
    setAnswer("");
    try {
      setAnswer(
        (
          await call({
            action: "ask",
            q,
            ids: found.slice(0, 10).map((s) => s.id),
          })
        ).answer,
      );
    } catch (e) {
      fail(e);
    } finally {
      setAsking(false);
    }
  }
  const asText = () =>
    "NewsX · " +
    new Date().toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      timeZone: p.zone,
    }) +
    "\n\n" +
    list
      .slice(0, 10)
      .map(
        (s, i) =>
          `${i + 1}. ${s.call === "know" ? "" : "[" + CALLS[s.call] + "] "}${headline(s)}` +
          (s.summary ? "\n   " + s.summary : "") +
          (s.next ? "\n   Do: " + s.next : "") +
          `\n   ${s.sources[0].source}: ${s.sources[0].link}`,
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
      !data ||
      e.metaKey ||
      e.ctrlKey ||
      e.altKey ||
      /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) ||
      dialog.current?.open
    )
      return;
    if (e.key === "/") {
      e.preventDefault();
      go("Explore");
      setTimeout(() => document.querySelector(".find input")?.focus());
    } else if (!today) return;
    else if (["j", "ArrowDown", "ArrowRight", "PageDown"].includes(e.key)) {
      if (!deck.current) return;
      e.preventDefault();
      deck.current.by(1);
    } else if (["k", "ArrowUp", "ArrowLeft", "PageUp"].includes(e.key)) {
      if (!deck.current) return;
      e.preventDefault();
      deck.current.by(-1);
    } else if (!current) return;
    else if (e.key === "a") toDesk(current);
    else if (e.key === "b") save(current, !saved(current));
    else if (e.key === "o") open(current);
  };
  const on = {
    open,
    save,
    share,
    desk: toDesk,
    plan,
    explain,
    lean,
    mute,
    close: () => dialog.current.close(),
    listen: (s) => {
      dialog.current.close();
      radio.current.start([s], 0);
    },
  };
  const logo = (
    <strong className="logo">
      <i aria-hidden="true" />
      NewsX
    </strong>
  );

  if (!data)
    return (
      <div className="app">
        <header>{logo}</header>
        <main className="today">
          <div className="deck">
            <div className="short wait" aria-busy={busy}>
              {failed ? (
                <div className="body">
                  <h2>NewsX could not load</h2>
                  <p className="copy">Check your connection, then try again.</p>
                  <button className="solid" onClick={() => load()}>
                    Try again
                  </button>
                </div>
              ) : (
                <>
                  <div className="cover" />
                  <div className="body" role="status" aria-label="Loading news">
                    <i />
                    <i />
                    <i />
                    <i />
                  </div>
                </>
              )}
            </div>
          </div>
        </main>
      </div>
    );

  const rest = data.items.filter((s) => inFilter(s) && !seen.includes(s.id));
  const count = { act: 0, new: 0, watch: 0 };
  for (const s of data.items) for (const k in count) if (pick[k](s)) count[k]++;
  const filters = [
    ["all", "For you"],
    ...(count.act ? [["act", "Act", count.act]] : []),
    ...(since && count.new ? [["new", "New", count.new]] : []),
    ...(p.watch?.length ? [["watch", "Watchlist", count.watch]] : []),
    ...p.topics
      .slice()
      .sort((a, b) => a - b)
      .map((i) => [i, topics[i]]),
  ];
  const row = (s, i, active) => (
    <Row
      key={s.id}
      s={s}
      fresh={fresh(s)}
      read={seen.includes(s.id)}
      active={active}
      pictures={pictures}
      onOpen={open}
    />
  );
  const nothing = {
    all: "You are all caught up",
    act: "Nothing to act on right now",
    new: "Nothing new since your last visit",
    watch: "No stories match your watchlist",
  };
  const end = (
    <div className="short last">
      <div className="body">
        <span className="tick" aria-hidden="true">
          <Check />
        </span>
        <h2>
          {list.length
            ? rest.length
              ? "That’s the brief"
              : "You are all caught up"
            : nothing[filter] || "Nothing recent on " + topics[filter]}
        </h2>
        <p className="copy">
          {rest.length && list.length
            ? `${rest.length} more ${rest.length === 1 ? "story is" : "stories are"} waiting if you want them.`
            : "New stories arrive about every 10 minutes."}
        </p>
        {!!rest.length && !!list.length && (
          <button
            className="solid"
            onClick={() => {
              setWas(seen);
              if (filter !== "all") setFilter("all");
              restart();
            }}
          >
            Next {Math.min(SIZE, rest.length)} stories
          </button>
        )}
        {filter !== "all" && (
          <button className="soft" onClick={() => choose("all")}>
            Back to For you
          </button>
        )}
        <button className="soft" disabled={busy} onClick={() => load(true)}>
          <RefreshCw className={busy ? "spin" : ""} /> Check for new stories
        </button>
        {!!list.length && (
          <button
            className="soft"
            onClick={() => copy(asText(), "Top 10 copied as text")}
          >
            <Copy /> Copy the top 10 as text
          </button>
        )}
      </div>
    </div>
  );
  return (
    <div className={"app" + (playing ? " onair" : "")}>
      <header>
        {logo}
        {today && (
          <button
            className="switch"
            aria-label={layout === "cards" ? "Show as a list" : "Show as cards"}
            onClick={() => {
              const next = layout === "cards" ? "list" : "cards";
              localStorage.nxLayout = next;
              setLayout(next);
              setIndex(0);
            }}
          >
            {layout === "cards" ? <Rows3 /> : <GalleryVertical />}
          </button>
        )}
        <button
          aria-label="Refresh"
          disabled={busy}
          onClick={() => {
            radio.current?.stop();
            load(true);
          }}
        >
          <RefreshCw className={busy ? "spin" : ""} />
        </button>
        {(today
          ? list.length
          : view === "Desk"
            ? data.saved.length
            : found.length) > 0 && (
          <button className="listen" aria-pressed={playing} onClick={listen}>
            <Headphones /> {playing ? "Stop" : "Listen"}
          </button>
        )}
      </header>
      <nav aria-label="Sections">
        {TABS.map(([n, I]) => (
          <button
            key={n}
            aria-current={view === n ? "page" : undefined}
            onClick={() => go(n)}
          >
            <I aria-hidden="true" />
            {n}
            {n === "Desk" && !!overdue && (
              <em aria-label={overdue + " due"}>{overdue}</em>
            )}
          </button>
        ))}
      </nav>
      {data.offline && (
        <div className="offline" role="status">
          <CloudOff aria-hidden="true" /> Offline. This is your last saved
          edition.
        </div>
      )}
      {today ? (
        <main className={"today " + layout}>
          <div className="filters" role="group" aria-label="Filter stories">
            {filters.map(([id, name, n]) => (
              <button
                key={id}
                aria-pressed={filter === id}
                onClick={() => choose(id)}
              >
                {name}
                {n !== undefined && <em>{n}</em>}
              </button>
            ))}
          </div>
          <div className="index" ref={layout === "list" ? scroller : undefined}>
            {list.map((s, i) => (
              <Row
                key={s.id}
                s={s}
                fresh={fresh(s)}
                read={seen.includes(s.id)}
                active={layout === "cards" && i === index}
                pictures={pictures}
                onOpen={(s) =>
                  layout === "cards" ? deck.current.to(i) : open(s)
                }
              />
            ))}
            {layout === "list" && end}
          </div>
          {layout === "cards" && (
            <div className="stage">
              <div
                className="progress"
                role="progressbar"
                aria-label="Stories read in this brief"
                aria-valuemin="0"
                aria-valuemax={list.length}
                aria-valuenow={Math.min(index, list.length)}
              >
                <i
                  style={{
                    transform: `scaleX(${list.length ? Math.min(index + 1, list.length) / list.length : 1})`,
                  }}
                />
              </div>
              <Deck
                ref={deck}
                count={list.length}
                start={filter + "/" + round + "/" + was.length}
                onIndex={moved}
                nudge={!swiped && list.length > 1}
              >
                {list.map((s, i) => (
                  <Short
                    key={s.id}
                    s={s}
                    at={i + 1}
                    of={list.length}
                    fresh={fresh(s)}
                    saved={saved(s)}
                    planned={!!taskOf(s)}
                    pictures={pictures}
                    near={Math.abs(i - index) < 3}
                    busy={saving}
                    on={on}
                  />
                ))}
                {end}
              </Deck>
              <div className="steps">
                <button
                  aria-label="Previous story"
                  disabled={!index}
                  onClick={() => deck.current.by(-1)}
                >
                  <ArrowUp />
                </button>
                <button
                  aria-label="Next story"
                  disabled={index >= list.length}
                  onClick={() => deck.current.by(1)}
                >
                  <ArrowDown />
                </button>
              </div>
            </div>
          )}
        </main>
      ) : (
        <main className="scroll" ref={scroller}>
          {view === "Settings" && (
            <Settings
              data={data}
              draft={draft || p}
              set={setDraft}
              save={() => change(draft, true)}
              push={push}
              alerts={alerts}
              look={{
                theme,
                setTheme,
                pictures,
                setPictures: (yes) => {
                  localStorage.nxPictures = yes ? "on" : "off";
                  setPictures(yes);
                },
              }}
            />
          )}
          {view === "Explore" && (
            <>
              <h1>Explore</h1>
              <form className="find" onSubmit={ask} role="search">
                <Search aria-hidden="true" />
                <input
                  type="search"
                  aria-label="Search or ask about the news"
                  placeholder="Search, or ask a question"
                  value={q}
                  onInput={(e) => {
                    setQ(e.currentTarget.value);
                    setAnswer("");
                  }}
                />
                {data.ai && q.trim().length > 1 && (
                  <button
                    className="solid"
                    disabled={asking || !found.length || data.offline}
                  >
                    {asking ? "Reading…" : "Ask"}
                  </button>
                )}
              </form>
              {answer && (
                <p className="point answer" role="status">
                  <b>Answer from these stories</b> {answer}
                </p>
              )}
              {q.trim() ? (
                <>
                  <div className="sub">
                    <span>
                      {found.length} {found.length === 1 ? "story" : "stories"}
                    </span>
                    {q.trim().length > 1 &&
                      q.trim().length <= 40 &&
                      (p.watch || []).length < 12 &&
                      !(p.watch || []).some(
                        (w) => w.toLowerCase() === q.trim().toLowerCase(),
                      ) && (
                        <button
                          onClick={() => {
                            change({
                              ...p,
                              watch: [...(p.watch || []), q.trim()],
                            });
                            msg("Watching “" + q.trim() + "”");
                          }}
                        >
                          <Eye /> Watch “{q.trim()}”
                        </button>
                      )}
                  </div>
                  {found.length ? (
                    <div className="items">{found.slice(0, 60).map(row)}</div>
                  ) : (
                    <p className="empty">
                      No stories match. Try a shorter phrase.
                    </p>
                  )}
                </>
              ) : (
                p.topics
                  .slice()
                  .sort((a, b) => a - b)
                  .map((i) => {
                    const mine = data.items.filter((s) => s.topic === i);
                    return (
                      <section key={i}>
                        <div className="sub">
                          <h2>{topics[i]}</h2>
                          {mine.length > 3 && (
                            <button
                              onClick={() => {
                                go("Today");
                                setFilter(i);
                              }}
                            >
                              All {mine.length}
                            </button>
                          )}
                        </div>
                        {mine.length ? (
                          <div className="items">
                            {edition(mine, 3).map(row)}
                          </div>
                        ) : (
                          <p className="empty">Nothing recent.</p>
                        )}
                        {i === 3 && (
                          <p className="jobs">
                            FP&amp;A manager roles on LinkedIn:{" "}
                            {["Dubai", "Riyadh", "Abu Dhabi", "Muscat"].map(
                              (city) => (
                                <a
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
                          </p>
                        )}
                      </section>
                    );
                  })
              )}
            </>
          )}
          {view === "Desk" && (
            <>
              <h1>Your desk</h1>
              <div className="seg wide" role="group" aria-label="Shelf">
                {[
                  ["Actions", tasks.filter((t) => !t.done).length],
                  ["Bookmarks", data.saved.length],
                ].map(([n, c]) => (
                  <button
                    key={n}
                    aria-pressed={shelf === n}
                    onClick={() => setShelf(n)}
                  >
                    {n} {c}
                  </button>
                ))}
              </div>
              {shelf === "Actions" ? (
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
                    s ? open(s) : window.open(t.link, "_blank", "noreferrer");
                  }}
                />
              ) : data.saved.length ? (
                <div className="items">{data.saved.map(row)}</div>
              ) : (
                <p className="empty">
                  Tap the bookmark on any story to keep it here.
                </p>
              )}
            </>
          )}
        </main>
      )}
      <Radio
        ref={radio}
        onActive={setPlaying}
        onStory={(s) => {
          const i = list.findIndex((x) => x.id === s.id);
          if (today && i >= 0 && i !== spot.current) deck.current?.to(i);
        }}
        onRead={mark}
      />
      <dialog
        ref={dialog}
        aria-label="Story details"
        onClose={() => {
          setFocus(null);
          if (history.state?.sheet) history.back();
        }}
        onClick={(e) => e.target === dialog.current && dialog.current.close()}
      >
        {focus && (
          <Sheet
            s={focus}
            task={taskOf(focus)}
            day={data.day}
            saved={saved(focus)}
            saving={saving}
            pending={pending}
            problem={problem}
            canExplain={!!data.ai && !data.offline}
            offline={data.offline}
            on={on}
          />
        )}
      </dialog>
      {note && (
        <aside
          role="status"
          popover="manual"
          ref={(n) => {
            if (n?.showPopover && !n.matches(":popover-open")) n.showPopover();
          }}
        >
          {note}
        </aside>
      )}
    </div>
  );
}
