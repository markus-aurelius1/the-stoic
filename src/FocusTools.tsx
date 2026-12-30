import { useMemo, useState } from "react";
import { Star } from "lucide-react";
import { Dialog, useApp } from "./ui";
import { activeSubjects, subjectName, scenes, uid } from "./model";
import { useEnvironmentAudio } from "./SoundStudio";
import {
  applyRitual,
  snapshotRitual,
  convertThought,
  type Preset,
} from "./focusTools";
import { background, environmentFiles } from "./store";

export function useRituals() {
  const { d, save, go, toast } = useApp(),
    audio = useEnvironmentAudio();
  const list = d.presets
    .filter((p) => !p.archived)
    .sort((a, b) => Number(!!b.favourite) - Number(!!a.favourite));
  async function apply(p: Preset) {
    if (d.timer) return toast("Finish the timer first.");
    const r = p.ritual,
      files = p.files
        ? await environmentFiles(p.files).catch(() => undefined)
        : undefined;
    const art = r?.scene === "custom" ? files?.art : undefined;
    const missing =
      !!(r?.subject && !activeSubjects(d).some((s) => s.id === r.subject)) ||
      !!(p.files && !files) ||
      (r?.scene === "custom" && !art);
    if (
      await save(
        (v) => applyRitual(v, p, !!art),
        missing
          ? "Setup ready · missing subject or media skipped"
          : "Timer ready",
        art ? { backup: true, media: [["scene", art]] } : false,
      )
    ) {
      go("Focus Studio");
      window.dispatchEvent(new Event("ritual-applied"));
      if (missing) toast("Setup ready · missing subject or media skipped");
      if (r) audio.prepare(r, p.name, files?.song);
    }
  }
  async function record(name: string, subject: boolean, old?: Preset) {
    const art =
      d.settings.scene === "custom"
        ? await background().catch(() => undefined)
        : undefined;
    if (!art && d.settings.scene === "custom")
      return toast("Choose an available backdrop first.");
    const song = audio.localSong,
      files = art || song ? uid() : undefined;
    const preset = snapshotRitual(d, name, audio.snapshot, subject, files);
    return save(
      (v) => {
        if (old) {
          const index = v.presets.findIndex((p) => p.name === old.name);
          if (index < 0) throw Error("Ritual changed.");
          v.presets[index] = { ...preset, favourite: old.favourite };
        } else v.presets.push(preset);
      },
      old ? "Ritual updated" : "Ritual saved",
      {
        backup: !!old,
        media: files ? [["environment:" + files, { art, song }]] : undefined,
      },
    );
  }
  return { list, apply, record };
}

export function Rituals() {
  const { list, apply, record } = useRituals(),
    { d, open, save } = useApp();
  const [name, set] = useState(""),
    [subject, include] = useState(true),
    clean = name.trim();
  const draft = d.timer ?? d.draft;
  return (
    <Dialog name="Focus rituals">
      <p>
        Save the timer, backdrop and sound mix. Applying a ritual leaves
        playback paused.
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (clean && (await record(clean, subject))) set("");
        }}
      >
        <label>
          Ritual name
          <input
            data-autofocus
            value={name}
            onChange={(e) => set(e.target.value)}
            placeholder="Morning reading"
            required
          />
        </label>
        <div className="row between wrap">
          <label>
            <input
              type="checkbox"
              checked={subject}
              onChange={(e) => include(e.target.checked)}
            />{" "}
            Include {subjectName(d, draft.subject)}
          </label>
          <button
            className="primary"
            disabled={!clean || d.presets.some((p) => p.name === clean)}
          >
            Save current
          </button>
        </div>
      </form>
      {d.timer && <p>Finish the current timer to apply a setup.</p>}
      {list.map((p) => (
        <div key={p.name} className="line ritual">
          <div className="row wrap">
            <button
              type="button"
              className="icon"
              aria-label={"Favourite " + p.name}
              aria-pressed={!!p.favourite}
              onClick={() =>
                void save((v) => {
                  v.presets.find((x) => x.name === p.name)!.favourite =
                    !p.favourite;
                }, "Favourite changed")
              }
            >
              <Star fill={p.favourite ? "currentColor" : "none"} />
            </button>
            <button
              className="ritual-name"
              disabled={!!d.timer}
              onClick={() => void apply(p)}
            >
              {p.name}
            </button>
            <details>
              <summary>Manage</summary>
              <div className="row wrap">
                <button
                  onClick={() =>
                    open({ type: "record", collection: "presets", id: p.name })
                  }
                >
                  Rename
                </button>
                <button onClick={() => void record(p.name, subject, p)}>
                  Update from current
                </button>
                <button
                  onClick={() =>
                    open({
                      type: "delete",
                      collection: "presets",
                      ids: [p.name],
                    })
                  }
                >
                  Delete
                </button>
              </div>
            </details>
          </div>
          <small>
            {p.mode}
            {!["Stopwatch", "Flowtime"].includes(p.mode)
              ? " · " + p.minutes + " min"
              : ""}
            {p.ritual
              ? " · " + (scenes[p.ritual.scene] ?? "Unavailable")
              : " · Timer only"}
          </small>
        </div>
      ))}
      <button className="plain" onClick={() => open({ type: "timer" })}>
        Timer settings
      </button>
    </Dialog>
  );
}

export function ThoughtJournal() {
  const { d, open, save } = useApp(),
    [edit, set] = useState(""),
    [confirm, ask] = useState(""),
    [limit, more] = useState(30);
  const notes = useMemo(
    () => Object.entries(d.thoughts).sort((a, b) => b[1].at - a[1].at),
    [d.thoughts],
  );
  const links = useMemo(() => {
    const related = new Set(notes.slice(0, limit).map(([, n]) => n.group));
    const map = new Map<string, typeof d.entries>();
    for (const e of d.entries)
      if (related.has(e.group)) {
        if (!map.has(e.group)) map.set(e.group, []);
        map.get(e.group)!.push(e);
      }
    return map;
  }, [notes, limit, d.entries]);
  return (
    <Dialog name="Distraction journal">
      <p>
        Private on this device and included in backups. Press C in Focus to
        capture a thought.
      </p>
      {!notes.length && <p>No thoughts yet.</p>}
      {notes.slice(0, limit).map(([id, n]) => {
        const rows = links.get(n.group) ?? [];
        return (
          <div key={id} className="line thought">
            <small>
              {new Date(n.at).toLocaleString()} · {subjectName(d, n.subject)}
              {n.group && n.group === d.timer?.id ? " · Current session" : ""}
            </small>
            {edit === id ? (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const text = String(
                    new FormData(e.currentTarget).get("text"),
                  ).trim();
                  if (
                    text &&
                    (await save((v) => {
                      v.thoughts[id].text = text;
                    }, "Thought updated"))
                  )
                    set("");
                }}
              >
                <textarea
                  name="text"
                  aria-label="Edit thought"
                  autoFocus
                  required
                  defaultValue={n.text}
                />
                <div className="row">
                  <button>Save</button>
                  <button type="button" onClick={() => set("")}>
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <>
                <p>{n.text}</p>
                <div className="row wrap">
                  {confirm === id ? (
                    <>
                      <button onClick={() => ask("")}>Cancel</button>
                      <button
                        className="danger"
                        onClick={() =>
                          void save((v) => {
                            delete v.thoughts[id];
                          }, "Thought deleted")
                        }
                      >
                        Confirm delete
                      </button>
                    </>
                  ) : (
                    <>
                      <button onClick={() => set(id)}>Edit</button>
                      <button
                        onClick={() =>
                          void save(
                            (v) => convertThought(v, id),
                            "Moved to Tasks",
                          )
                        }
                      >
                        Move to Tasks
                      </button>
                      {!!rows.length && (
                        <button
                          onClick={() =>
                            open({
                              type: "sessions",
                              text: "Linked session",
                              rows,
                            })
                          }
                        >
                          Session
                        </button>
                      )}
                      <button className="plain" onClick={() => ask(id)}>
                        Delete
                      </button>
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        );
      })}
      {notes.length > limit && (
        <button onClick={() => more(limit + 30)}>Show more</button>
      )}
    </Dialog>
  );
}
