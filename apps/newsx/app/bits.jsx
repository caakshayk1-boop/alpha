import { useState } from "preact/hooks";
import { Bookmark, Check, ExternalLink, ListPlus, Share2 } from "lucide-preact";
import { topics } from "../topics.mjs";
import { figure, told } from "../signal.mjs";

export const CALLS = { act: "Act", watch: "Watch", know: "Know" };
export const headline = (s) => s.short || s.title;
export function age(t) {
  const n = Math.max(0, Math.floor((Date.now() - t) / 60000));
  return n < 1
    ? "now"
    : n < 60
      ? n + "m"
      : n < 1440
        ? Math.floor(n / 60) + "h"
        : Math.floor(n / 1440) + "d";
}
export const publishers = (s) =>
  s.sources[0].source +
  (s.sources.length > 1 ? " +" + (s.sources.length - 1) : "");
/** Topic, age and the call, when there is something to do or to keep an eye on. */
export function Meta({ s, fresh }) {
  return (
    <div className="meta">
      <span className="topic">{topics[s.topic]}</span>
      <span>{age(s.at)}</span>
      {fresh && <span className="new">New</span>}
      {s.call !== "know" && (
        <span className={"call " + s.call}>{CALLS[s.call]}</span>
      )}
    </div>
  );
}
function Picture({ src, near, onFail }) {
  return (
    <img
      src={src}
      alt=""
      loading={near ? "eager" : "lazy"}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={onFail}
    />
  );
}
/** One story, one screen: picture or key number, plain headline, the short, and what to do. */
export function Short({
  s,
  at,
  of,
  fresh,
  saved,
  planned,
  pictures,
  near,
  busy,
  on,
}) {
  const [broken, setBroken] = useState(false),
    pic = pictures && s.image && !broken,
    big = !pic && figure(s),
    title = (
      <h2>
        <button onClick={() => on.open(s)}>{headline(s)}</button>
      </h2>
    );
  return (
    <article
      className={"short t" + s.topic + (pic ? " pic" : big ? " fig" : " plain")}
      aria-label={`Story ${at} of ${of}`}
    >
      {pic ? (
        <div className="cover">
          <Picture src={s.image} near={near} onFail={() => setBroken(true)} />
        </div>
      ) : big ? (
        <div className="cover" aria-hidden="true">
          <b className={big[0].length > 7 ? "long" : ""}>{big[0]}</b>
          {big[1] && <span>{big[1]}</span>}
        </div>
      ) : (
        <div className="cover">{title}</div>
      )}
      <div className="body">
        <Meta s={s} fresh={fresh} />
        {(pic || big) && title}
        {told(s) ? (
          <p className="copy">{s.summary}</p>
        ) : (
          <p className="copy none">
            {s.sources[0].source} shared only this headline.{" "}
            <a href={s.sources[0].link} target="_blank" rel="noreferrer">
              Read the report <ExternalLink aria-hidden="true" />
            </a>
          </p>
        )}
        {s.next ? (
          <p className="point">
            <b>Do this</b> {s.next}
          </p>
        ) : (
          s.why && (
            <p className="point">
              <b>Why it matters</b> {s.why}
            </p>
          )
        )}
      </div>
      <footer>
        <button className="by" onClick={() => on.open(s)}>
          <span>{publishers(s)}</span>
          {s.ai && <small>AI short</small>}
        </button>
        <button
          aria-label={planned ? "On your desk" : "Add to desk"}
          aria-pressed={planned}
          disabled={busy}
          onClick={() => (planned ? on.open(s) : on.desk(s))}
        >
          {planned ? <Check /> : <ListPlus />}
        </button>
        <button
          aria-label={saved ? "Remove bookmark" : "Bookmark"}
          aria-pressed={saved}
          disabled={busy}
          onClick={() => on.save(s, !saved)}
        >
          <Bookmark fill={saved ? "currentColor" : "none"} />
        </button>
        <button aria-label="Share" onClick={() => on.share(s)}>
          <Share2 />
        </button>
      </footer>
    </article>
  );
}
/** The same story as a row, for lists and search. */
export function Row({ s, fresh, read, active, pictures, onOpen }) {
  const [broken, setBroken] = useState(false);
  return (
    <button
      className={"item t" + s.topic + (active ? " active" : "")}
      onClick={() => onOpen(s)}
    >
      <span className="words">
        <Meta s={s} fresh={fresh} />
        <b>{headline(s)}</b>
        {told(s) && <span className="two">{s.summary}</span>}
        <span className="from">
          {publishers(s)}
          {read && (
            <>
              <Check aria-hidden="true" /> Read
            </>
          )}
        </span>
      </span>
      {pictures && s.image && !broken && (
        <Picture src={s.image} onFail={() => setBroken(true)} />
      )}
    </button>
  );
}
