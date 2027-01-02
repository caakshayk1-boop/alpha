import { Bell, Check, ChevronDown, Plus } from "lucide-preact";
import { topics } from "../topics.mjs";
import { Watch } from "./Watch.jsx";
const ZONES = [
  "Asia/Kuala_Lumpur",
  "Asia/Kolkata",
  "Asia/Dubai",
  "Asia/Riyadh",
];
const pad = (v) => String(v).padStart(2, 0) + ":00";
const status = (c, note) =>
  note === "nothing new" || (!c && !note)
    ? "No recent reports"
    : note
      ? c
        ? c + " via search"
        : "Not loading: " + note
      : c;
/** Look changes apply at once. Topics, watchlist and alerts wait for Save. */
export function Settings({ data, draft, set, save, look, push, alerts }) {
  const dirty = JSON.stringify(draft) !== JSON.stringify(data.prefs),
    due = data.items.filter(
      (s) => s.score >= draft.threshold && Date.now() - s.at < 3 * 36e5,
    ).length;
  return (
    <div className="settings">
      <h1>{data.prefs.onboard ? "Settings" : "Choose your topics"}</h1>
      <section>
        <h2>Topics</h2>
        <div className="chips">
          {topics.map((t, i) => {
            const on = draft.topics.includes(i);
            return (
              <button
                key={t}
                aria-pressed={on}
                onClick={() =>
                  set({
                    ...draft,
                    topics: on
                      ? draft.topics.filter((x) => x !== i)
                      : [...draft.topics, i],
                  })
                }
              >
                {on ? <Check /> : <Plus />}
                {t}
              </button>
            );
          })}
        </div>
      </section>
      <section>
        <h2>Watchlist</h2>
        <Watch
          list={draft.watch || []}
          items={data.items}
          onChange={(watch) => set({ ...draft, watch })}
        />
      </section>
      <section>
        <h2>Look</h2>
        <div className="group">
          <div className="line">
            <span>Theme</span>
            <div className="seg" role="group" aria-label="Theme">
              {["Auto", "Light", "Dark"].map((t) => (
                <button
                  key={t}
                  aria-pressed={look.theme === t}
                  onClick={() => look.setTheme(t)}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
          <label className="line">
            <span>
              Pictures
              <small>Loaded from the publishers. Off saves data.</small>
            </span>
            <input
              type="checkbox"
              role="switch"
              checked={look.pictures}
              onChange={(e) => look.setPictures(e.currentTarget.checked)}
            />
          </label>
        </div>
      </section>
      <section>
        <h2>Alerts</h2>
        <div className="group">
          <div className="line">
            <span>Alerts on this device</span>
            <button className="soft" onClick={alerts}>
              <Bell /> {push ? "Turn off" : "Turn on"}
            </button>
          </div>
          {[
            ["threshold", "Minimum score", 9, (j) => 50 + j * 5, String],
            ["max", "Most per day", 11, (j) => j, String],
            ["start", "Quiet from", 24, (j) => j, pad],
            ["end", "Until", 24, (j) => j, pad],
          ].map(([k, name, n, value, show]) => (
            <label className="line" key={k}>
              <span>{name}</span>
              <select
                value={draft[k]}
                onChange={(e) =>
                  set({ ...draft, [k]: Number(e.currentTarget.value) })
                }
              >
                {Array.from({ length: n }, (_, j) => value(j)).map((v) => (
                  <option key={v} value={v}>
                    {show(v)}
                  </option>
                ))}
              </select>
            </label>
          ))}
          <label className="line">
            <span>Time zone</span>
            <select
              value={draft.zone}
              onChange={(e) => set({ ...draft, zone: e.currentTarget.value })}
            >
              {ZONES.map((z) => (
                <option key={z} value={z}>
                  {z.split("/")[1].replace("_", " ")}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="quiet">
          {due
            ? `${due} ${due === 1 ? "story" : "stories"} from the last 3 hours would qualify.`
            : "Nothing from the last 3 hours would qualify. 70 is a balanced start."}{" "}
          On iPhone, add NewsX to your Home Screen first, then turn alerts on
          there.
        </p>
      </section>
      <details>
        <summary>
          How stories are chosen <ChevronDown />
        </summary>
        <p>
          Fresher stories, several publishers and your watchlist rank higher.
          The deck then mixes topics and subjects. “Act” needs a date, a rule or
          travel change, or a real next step, and more than one unconfirmed
          report.
        </p>
        <p>
          {data.ai
            ? `Shorts are written by ${data.ai} from the publishers’ text. Any short with a number that is not in that text is thrown away.`
            : "AI is offline, so you see the publishers’ own text."}
        </p>
        <div className="group">
          {data.health.map(([n, c, note], i) => (
            <div className="line" key={i}>
              <span>{n}</span>
              <span className="quiet">{status(c, note)}</span>
            </div>
          ))}
        </div>
        <button className="soft" onClick={() => set({ ...draft, weights: {} })}>
          Reset what More and Less taught it
        </button>
      </details>
      <p className="quiet">
        Your desk, bookmarks and settings belong to this browser. Clearing its
        cookies starts again.
      </p>
      {dirty && (
        <div className="savebar">
          <button
            className="solid"
            disabled={!draft.topics.length}
            onClick={save}
          >
            {draft.topics.length ? "Save changes" : "Choose at least one topic"}
          </button>
        </div>
      )}
    </div>
  );
}
