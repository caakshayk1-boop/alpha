import { useState } from "preact/hooks";
import { Check, Copy, RotateCcw, Trash2, ExternalLink } from "lucide-preact";
import { topics } from "../topics.mjs";
import { agenda, WHEN } from "../signal.mjs";

const nice = (due, day) => {
  if (!due) return "Someday";
  const n = Math.round((Date.parse(due) - Date.parse(day)) / 864e5);
  return n < 0
    ? -n + (n === -1 ? " day late" : " days late")
    : n === 0
      ? "Today"
      : n === 1
        ? "Tomorrow"
        : new Date(due).toLocaleDateString("en-GB", {
            weekday: "short",
            day: "numeric",
            month: "short",
            timeZone: "UTC",
          });
};
export const due = (tasks, day) =>
  tasks.filter((t) => !t.done && t.due && t.due <= day).length;
/** When to act on a story. Tapping the current choice keeps it. */
export function When({ task, day, onPick, busy }) {
  return (
    <div className="when" role="group" aria-label="When to act">
      {WHEN.map(([id, name, add]) => {
        const on =
          task &&
          (add === null
            ? !task.due
            : task.due ===
              new Date(Date.parse(day) + add * 864e5)
                .toISOString()
                .slice(0, 10));
        return (
          <button
            key={id}
            aria-pressed={!!on}
            disabled={busy}
            onClick={() => onPick(id)}
          >
            {name}
          </button>
        );
      })}
    </div>
  );
}
export function Note({ task, onSave }) {
  const [text, setText] = useState(task.note);
  return (
    <form
      className="note"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(text);
        e.currentTarget.querySelector("input").blur();
      }}
    >
      <input
        aria-label="Note to self"
        placeholder="Add a note: who, what, by when"
        maxLength={240}
        value={text}
        onInput={(e) => setText(e.currentTarget.value)}
      />
      {text.trim() !== task.note && <button>Save</button>}
    </form>
  );
}
export function Desk({ tasks, day, busy, update, open, copy }) {
  const list = agenda(tasks),
    todo = list.filter((t) => !t.done),
    done = list.filter((t) => t.done);
  const groups = [
    ["Due now", todo.filter((t) => t.due && t.due <= day)],
    ["Coming up", todo.filter((t) => t.due && t.due > day)],
    ["Someday", todo.filter((t) => !t.due)],
    ["Done", done.slice(0, 15)],
  ].filter((g) => g[1].length);
  if (!groups.length)
    return (
      <div className="empty">
        <h2>Nothing to act on yet</h2>
        <p>
          Open a story and choose when to act. It lands here with its next step
          and source.
        </p>
      </div>
    );
  return (
    <>
      {groups.map(([name, rows]) => (
        <div className="shelf" key={name}>
          <div className="sub">
            <h2>{name}</h2>
            {name === groups[0][0] && !!todo.length && (
              <button onClick={copy}>
                <Copy /> Copy list
              </button>
            )}
          </div>
          <div className="group">
            {rows.map((t) => (
              <div className={"task " + (t.done ? "finished" : "")} key={t.id}>
                <button
                  className="tick"
                  disabled={busy}
                  aria-label={(t.done ? "Reopen: " : "Mark done: ") + t.title}
                  aria-pressed={!!t.done}
                  onClick={() => update({ id: t.id, done: !t.done })}
                >
                  {!!t.done && <Check />}
                </button>
                <div className="what">
                  <small
                    className={t.due && t.due < day && !t.done ? "late" : ""}
                  >
                    {t.done ? "Done" : nice(t.due, day)}
                    <span> · {topics[t.topic]}</span>
                  </small>
                  <button className="headline" onClick={() => open(t)}>
                    <b>{t.note || t.next || t.title}</b>
                    {(t.note || t.next) && <span>{t.title}</span>}
                  </button>
                  <a href={t.link} target="_blank" rel="noreferrer">
                    {t.source} <ExternalLink />
                  </a>
                </div>
                {t.done ? (
                  <button
                    aria-label={"Remove: " + t.title}
                    disabled={busy}
                    onClick={() => update({ id: t.id, remove: true })}
                  >
                    <Trash2 />
                  </button>
                ) : (
                  t.due &&
                  t.due <= day && (
                    <button
                      aria-label={"Move to tomorrow: " + t.title}
                      disabled={busy}
                      onClick={() => update({ id: t.id, when: "tomorrow" })}
                    >
                      <RotateCcw />
                    </button>
                  )
                )}
              </div>
            ))}
          </div>
        </div>
      ))}
    </>
  );
}
