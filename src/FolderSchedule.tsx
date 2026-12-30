import { useEffect, useState } from "react";
import { useApp } from "./ui";
import {
  type Schedule,
  configure,
  failure,
  nextDue,
  runBackup,
  settings,
  subscribe,
  supported,
} from "./folderBackup";

export function FolderSchedule() {
  const { d } = useApp();
  const [s, set] = useState<Schedule>();
  const [busy, wait] = useState(false),
    [error, report] = useState("");
  const [ready, loaded] = useState(false);
  useEffect(() => {
    const refresh = () => {
      void settings()
        .then((v) => {
          set(v);
          loaded(true);
        })
        .catch((e) => report(failure(e)));
    };
    refresh();
    return subscribe(refresh);
  }, []);
  if (!supported())
    return (
      <small>
        Folder scheduling is unavailable here. Download a media archive to keep
        a separate copy.
      </small>
    );
  async function act(action: "choose" | "stop" | "update" | "now", value = s) {
    wait(true);
    report("");
    try {
      if (action === "now") await runBackup(() => d, s);
      else if ((await configure(value, action)) && action === "choose")
        await runBackup(() => d);
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError"))
        report(failure(e));
    } finally {
      // Show the saved values before the controls unlock, so the next change
      // does not write an older one back.
      await settings()
        .then(set)
        .catch((e) => report(failure(e)));
      wait(false);
    }
  }
  return (
    <details>
      <summary>
        Scheduled backups · {s ? (s.warning ? "Check folder" : "On") : "Off"}
      </summary>
      <fieldset className="stack dataPane" disabled={busy || !ready}>
        <small>
          Choose a local folder, including one you already sync. The first copy
          runs now, then while the app is open. Missed backups run once on
          return. Archives include tasks, sessions, reviews, settings, Trash,
          private notes and imported media. They are unencrypted. Undo,
          snapshots and offline sound packs stay on this device.
        </small>
        {s && (
          <>
            <strong style={{ overflowWrap: "anywhere" }}>{s.label}</strong>
            <div className="row wrap">
              <label>
                Frequency
                <select
                  value={s.hours}
                  onChange={(e) =>
                    act("update", { ...s, hours: +e.target.value })
                  }
                >
                  <option value={1}>Hourly</option>
                  <option value={6}>Every 6 hours</option>
                  <option value={24}>Daily</option>
                  <option value={168}>Weekly</option>
                </select>
              </label>
              <label>
                Keep
                <select
                  value={s.keep}
                  onChange={(e) =>
                    act("update", { ...s, keep: +e.target.value })
                  }
                >
                  {[2, 7, 14, 30, 90].map((n) => (
                    <option key={n} value={n}>
                      {n} copies
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <small>
              Last successful backup ·{" "}
              {s.last ? new Date(s.last).toLocaleString() : "None"}
              <br />
              Next due ·{" "}
              {nextDue(s) > Date.now()
                ? new Date(nextDue(s)).toLocaleString()
                : "Now"}
              {!!s.retry && <> · Retry {new Date(s.retry).toLocaleString()}</>}
            </small>
          </>
        )}
        <div className="row wrap">
          {s && (
            <button className="primary" onClick={() => act("now")}>
              Back up now
            </button>
          )}
          <button onClick={() => act("choose")}>
            {s ? "Change folder" : "Choose folder and enable"}
          </button>
          {s && <button onClick={() => act("stop")}>Stop backups</button>}
        </div>
      </fieldset>
      {busy && <small role="status">Working…</small>}
      {(error || s?.warning) && <p role="alert">{error || s?.warning}</p>}
    </details>
  );
}
