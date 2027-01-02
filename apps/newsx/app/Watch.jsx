import { useState } from "preact/hooks";
import { Plus, X } from "lucide-preact";
import { cleanWatch, finds, WATCH_MAX } from "../signal.mjs";
const IDEAS = ["RBI", "GST", "FP&A", "Claude", "Ringgit", "Visa", "Metro"];
/** Companies, people or phrases that lift a story and can trigger an alert. */
export function Watch({ list, items, onChange }) {
  const [text, setText] = useState("");
  const add = (t) => {
    onChange(cleanWatch([...list, t]));
    setText("");
  };
  const count = (t) => items.filter((s) => finds(s.title, t)).length;
  const ideas = IDEAS.filter((i) => !list.some((t) => finds(t, i)));
  return (
    <div className="watch">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) add(text);
        }}
      >
        <input
          aria-label="Add a watchlist term"
          placeholder="Company, person or phrase"
          maxLength={40}
          value={text}
          disabled={list.length >= WATCH_MAX}
          onInput={(e) => setText(e.currentTarget.value)}
        />
        <button
          className="solid"
          disabled={!text.trim() || list.length >= WATCH_MAX}
        >
          Add
        </button>
      </form>
      <div className="chips">
        {list.map((t) => (
          <button
            key={t}
            aria-pressed="true"
            aria-label={"Stop watching " + t}
            onClick={() => onChange(list.filter((x) => x !== t))}
          >
            {t} <em>{count(t)}</em>
            <X />
          </button>
        ))}
        {list.length < WATCH_MAX &&
          ideas.slice(0, list.length ? 3 : 7).map((t) => (
            <button key={t} onClick={() => add(t)}>
              <Plus />
              {t}
            </button>
          ))}
      </div>
      <p className="quiet">
        {list.length} of {WATCH_MAX}. The number is how many current headlines
        match. A match scores a quarter higher, so it can alert you sooner.
      </p>
    </div>
  );
}
