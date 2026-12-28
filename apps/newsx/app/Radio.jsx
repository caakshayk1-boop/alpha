import React, {
  useEffect,
  useRef,
  useState,
  useImperativeHandle,
  forwardRef,
} from "react";
import {
  Play,
  Pause,
  SkipForward,
  SkipBack,
  X,
  ChevronDown,
  AudioLines,
  RotateCcw,
  LoaderCircle,
} from "lucide-react";
import { topics } from "../topics.mjs";
const clock = (n) =>
  Math.floor(n / 60) + ":" + String(Math.floor(n % 60)).padStart(2, "0");
export function Ribbon() {
  return (
    <svg
      className="ribbon"
      viewBox="0 0 600 130"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {Array.from({ length: 32 }, (_, i) => (
        <path
          key={i}
          d={`M-20 ${81 + i} C110 ${110 - i * 3} 155 ${10 + i * 4} 275 ${62 + i} S445 ${150 - i * 6} 630 ${12 + i * 3}`}
          fill="none"
          stroke={i % 4 === 0 ? "#d4ffff" : "#73f8e6"}
          strokeOpacity={0.18 + i * 0.01}
          strokeWidth=".85"
        />
      ))}
    </svg>
  );
}
export const Radio = forwardRef(function Radio(
  { onActive, onStory, onRead },
  ref,
) {
  const audio = useRef(),
    queue = useRef([]),
    pos = useRef(0),
    generation = useRef(0);
  const [story, show] = useState(null),
    [status, set] = useState("idle"),
    [elapsed, progress] = useState(0),
    [length, duration] = useState(0),
    [full, expand] = useState(true);
  const [voice, V] = useState(
      localStorage.nxVoice === "orion" ? "orion" : "luna",
    ),
    [speed, S] = useState(+localStorage.nxSpeed || 1);
  const active = status === "playing",
    loading = status === "loading",
    error = status === "error";
  function resume() {
    const a = audio.current,
      token = generation.current;
    set("loading");
    a.playbackRate = speed;
    a.play().catch((e) => {
      if (token === generation.current && e.name !== "AbortError")
        set(e.name === "NotAllowedError" ? "paused" : "error");
    });
  }
  function play(i, v = voice) {
    const s = queue.current[i];
    if (!s) return;
    generation.current++;
    pos.current = i;
    show(s);
    onStory(s);
    progress(0);
    duration(0);
    const a = audio.current;
    a.src = "/audio?" + new URLSearchParams({ id: s.id, voice: v, at: s.at });
    a.defaultPlaybackRate = speed;
    resume();
    if ("mediaSession" in navigator && window.MediaMetadata)
      navigator.mediaSession.metadata = new MediaMetadata({
        title: s.title,
        artist: "NewsX · " + topics[s.topic],
        album: "The briefing",
        artwork: [{ src: "/512.png", sizes: "512x512", type: "image/png" }],
      });
  }
  function stop() {
    generation.current++;
    const a = audio.current;
    a.pause();
    a.removeAttribute("src");
    a.load();
    queue.current = [];
    show(null);
    set("idle");
    onActive(false);
    if ("mediaSession" in navigator) navigator.mediaSession.metadata = null;
  }
  function pause() {
    audio.current.pause();
    set("paused");
  }
  function next(finished = false) {
    if (finished && queue.current[pos.current])
      onRead(queue.current[pos.current]);
    if (pos.current + 1 < queue.current.length) play(pos.current + 1);
    else stop();
  }
  useImperativeHandle(ref, () => ({
    start(items, i) {
      queue.current = items.slice();
      expand(true);
      onActive(true);
      play(i);
    },
    stop,
    jump(id) {
      const i = queue.current.findIndex((s) => s.id === id);
      if (i >= 0) play(i);
      return i >= 0;
    },
    reveal() {
      expand(true);
    },
  }));
  useEffect(() => {
    if (!story || !navigator.mediaSession) return;
    const handlers = {
      play: resume,
      pause,
      previoustrack: () => play(Math.max(0, pos.current - 1)),
      nexttrack: () => next(),
      stop,
      seekto: (d) => {
        audio.current.currentTime = d.seekTime;
      },
    };
    for (const [k, v] of Object.entries(handlers))
      try {
        navigator.mediaSession.setActionHandler(k, v);
      } catch {}
    return () => {
      for (const k of Object.keys(handlers))
        try {
          navigator.mediaSession.setActionHandler(k, null);
        } catch {}
    };
  });
  const time = (a) => duration(Number.isFinite(a.duration) ? a.duration : 0);
  const n = pos.current,
    total = queue.current.length;
  return (
    <>
      <audio
        ref={audio}
        preload="none"
        onPlaying={() => set("playing")}
        onPause={(e) => {
          if (!e.currentTarget.ended && e.currentTarget.paused && active)
            set("paused");
        }}
        onWaiting={() => {
          if (!audio.current.paused) set("loading");
        }}
        onEnded={() => next(true)}
        onError={() => {
          if (audio.current?.hasAttribute("src")) set("error");
        }}
        onTimeUpdate={(e) => progress(e.currentTarget.currentTime || 0)}
        onDurationChange={(e) => time(e.currentTarget)}
        onLoadedMetadata={(e) => time(e.currentTarget)}
      />
      {story && (
        <div
          className={"air " + (full ? "wide" : "mini")}
          role="region"
          aria-label="Audio briefing"
        >
          <div className="airtop">
            <button
              className="track"
              onClick={() => expand(!full)}
              aria-expanded={full}
            >
              <div className={"disc " + (active ? "live" : "")}>
                <AudioLines />
              </div>
              <div>
                <small aria-live="polite">
                  {error
                    ? "Audio unavailable"
                    : loading
                      ? "Preparing audio…"
                      : topics[story.topic] + " · " + (n + 1) + " of " + total}
                </small>
                <b>{story.title}</b>
              </div>
            </button>
            {full && (
              <button
                aria-label="Minimise player"
                onClick={() => expand(false)}
              >
                <ChevronDown />
              </button>
            )}
            {!full && (
              <button
                aria-label={active ? "Pause" : "Play"}
                onClick={() => (active ? pause() : error ? play(n) : resume())}
              >
                {active ? <Pause /> : <Play />}
              </button>
            )}
            <button aria-label="Close player" onClick={stop}>
              <X />
            </button>
          </div>
          {full && (
            <>
              <div className="timeline">
                <span>{clock(elapsed)}</span>
                <input
                  aria-label="Seek"
                  type="range"
                  min="0"
                  max={length || 1}
                  step="0.1"
                  value={Math.min(elapsed, length || 1)}
                  disabled={!length}
                  onChange={(e) => {
                    audio.current.currentTime = Number(e.target.value);
                    progress(+e.target.value);
                  }}
                />
                <span>{length ? clock(length) : "–:––"}</span>
              </div>
              <div className="transport">
                <button
                  aria-label="Change voice"
                  title="Switch narrator"
                  onClick={() => {
                    const v = voice === "luna" ? "orion" : "luna";
                    localStorage.nxVoice = v;
                    V(v);
                    play(n, v);
                  }}
                >
                  {voice === "luna" ? "Luna" : "Orion"}
                </button>
                <button
                  aria-label="Previous track"
                  onClick={() => play(Math.max(0, n - 1))}
                >
                  <SkipBack />
                </button>
                <button
                  className="toggle"
                  aria-label={
                    active
                      ? "Pause"
                      : error
                        ? "Retry audio"
                        : loading
                          ? "Cancel loading"
                          : "Play"
                  }
                  onClick={() =>
                    active || loading ? pause() : error ? play(n) : resume()
                  }
                >
                  {loading ? (
                    <LoaderCircle className="spin" />
                  ) : error ? (
                    <RotateCcw />
                  ) : active ? (
                    <Pause fill="currentColor" />
                  ) : (
                    <Play fill="currentColor" />
                  )}
                </button>
                <button
                  aria-label="Next track"
                  disabled={n + 1 >= total}
                  onClick={() => next()}
                >
                  <SkipForward />
                </button>
                <button
                  aria-label="Playback speed"
                  onClick={() => {
                    const speeds = [1, 1.15, 1.3, 1.5, 0.9],
                      v = speeds[(speeds.indexOf(speed) + 1) % speeds.length];
                    localStorage.nxSpeed = v;
                    S(v);
                    audio.current.playbackRate = v;
                    audio.current.defaultPlaybackRate = v;
                  }}
                >
                  {speed}×
                </button>
              </div>
              {error && (
                <p>
                  Retry or switch voices. If the audio limit is reached, try
                  again later.
                </p>
              )}
            </>
          )}
        </div>
      )}
    </>
  );
});
