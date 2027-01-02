import {
  Bookmark,
  Check,
  ExternalLink,
  Headphones,
  Minus,
  Plus,
  Share2,
  Sparkles,
  VolumeX,
  X,
} from "lucide-preact";
import { Note, When } from "./Desk.jsx";
import { Meta, headline } from "./bits.jsx";
import { told } from "../signal.mjs";
/** Everything about one story: the short, what to do, and every publisher's own headline. */
export function Sheet({
  s,
  task,
  day,
  saved,
  saving,
  pending,
  problem,
  canExplain,
  offline,
  on,
}) {
  return (
    <div className={"sheet t" + s.topic}>
      <div className="top">
        <Meta s={s} />
        <button
          aria-label={saved ? "Remove bookmark" : "Bookmark"}
          aria-pressed={saved}
          disabled={saving}
          onClick={() => on.save(s, !saved)}
        >
          <Bookmark fill={saved ? "currentColor" : "none"} />
        </button>
        <button aria-label="Close" onClick={on.close}>
          <X />
        </button>
      </div>
      <h2>{headline(s)}</h2>
      {s.summary && <p className="copy">{s.summary}</p>}
      {s.why && (
        <p className="point">
          <b>Why it matters</b> {s.why}
        </p>
      )}
      {s.next && (
        <p className="point">
          <b>Do this</b> {s.next}
        </p>
      )}
      {(s.call !== "know" || !!s.hit.length) && (
        <p className="quiet">
          {s.because}
          {s.hit.length ? " · Watching " + s.hit.join(", ") : ""}
        </p>
      )}
      {problem && (
        <p className="quiet" role="status">
          {problem}
        </p>
      )}
      <div className="acts">
        <button className="soft" onClick={() => on.listen(s)}>
          <Headphones /> Listen
        </button>
        {!s.ai && canExplain && told(s) && (
          <button
            className="soft"
            disabled={!!pending}
            onClick={() => on.explain(s)}
          >
            <Sparkles /> {pending === s.id ? "Writing…" : "Write the short"}
          </button>
        )}
        <button className="soft" onClick={() => on.share(s)}>
          <Share2 /> Share
        </button>
      </div>
      {!offline && (
        <section>
          <h3>{task ? "On your desk" : "Act on it"}</h3>
          <When
            task={task}
            day={day}
            busy={saving}
            onPick={(when) => on.plan({ id: s.id, when, done: false })}
          />
          {task && (
            <>
              <Note
                key={s.id}
                task={task}
                onSave={(note) => on.plan({ id: s.id, note }, "Note saved")}
              />
              <div className="acts">
                <button
                  className="soft"
                  disabled={saving}
                  onClick={() => on.plan({ id: s.id, done: true }, "Done")}
                >
                  <Check /> Done
                </button>
                <button
                  className="soft"
                  disabled={saving}
                  onClick={() =>
                    on.plan(
                      { id: s.id, remove: true },
                      "Removed from your desk",
                    )
                  }
                >
                  <X /> Remove
                </button>
              </div>
            </>
          )}
        </section>
      )}
      <section>
        <h3>{s.sources.length > 1 ? "Read the reports" : "Read the report"}</h3>
        {s.disputed.length > 1 && (
          <p className="point warn">
            Headlines give different figures ({s.disputed.join(", ")}). Check
            before you quote one.
          </p>
        )}
        {s.sources.map((r) => (
          <a
            key={r.link}
            className="report"
            href={r.link}
            target="_blank"
            rel="noreferrer"
          >
            <b>{r.source}</b>
            <span>{r.title}</span>
            <ExternalLink aria-hidden="true" />
          </a>
        ))}
        <p className="quiet">
          {s.coverage}
          {s.ai
            ? ". The short above was written by AI from these reports."
            : ". The text above is the publisher’s own."}
        </p>
      </section>
      <div className="acts tune">
        <button onClick={() => on.lean(s, 1)}>
          <Plus /> More like this
        </button>
        <button onClick={() => on.lean(s, -1)}>
          <Minus /> Less
        </button>
        <button onClick={() => on.mute(s.topic)}>
          <VolumeX /> Mute topic
        </button>
      </div>
    </div>
  );
}
