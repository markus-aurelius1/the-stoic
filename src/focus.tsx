import { newTask } from "./model.ts";
import { useState, useEffect } from "react";
import {
  Play,
  Pause,
  Square,
  RotateCcw,
  SlidersHorizontal,
  Plus,
  NotebookPen,
} from "lucide-react";
import {
  useApp,
  Dialog,
  Field,
  Footer,
  Icon,
  SubjectIcon,
  Choice,
} from "./ui.tsx";
import {
  modes,
  kinds,
  display,
  activeSubjects,
  subjectName,
  metadata,
  type Draft,
  type Meta,
} from "./model.ts";
export { Environment, Scene } from "./Wallpapers.tsx";
import { available } from "./planner.tsx";
export function useReading() {
  const { d, now } = useApp(),
    [value, refresh] = useState(Date.now);
  useEffect(() => {
    if (!d.timer?.from) return;
    const id = setInterval(() => refresh(Date.now()), 240);
    return () => clearInterval(id);
  }, [d.timer?.from]);
  return display(d, Math.max(now, value));
}
export function Clock() {
  const value = useReading();
  return (
    <div role="timer" className="readout">
      {value}
    </div>
  );
}
export function Controls() {
  const { d, open, toggle, stop } = useApp(),
    t = d.timer;
  const label = t?.from
    ? "Pause"
    : t
      ? "Resume"
      : "Start " + d.draft.kind.toLowerCase();
  return (
    <div className="row controls">
      <button className="primary" aria-label={label} onClick={toggle}>
        {t?.from ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
        {label}
      </button>
      {t && <Icon i={Square} cls="stop" label="Stop and save" act={stop} />}

      <Icon
        i={RotateCcw}
        label="Reset timer"
        act={() => open({ type: "reset" })}
      />
      <Icon
        i={t ? NotebookPen : SlidersHorizontal}
        label={t ? "Session notes" : "Timer settings"}
        act={() => open({ type: t ? "notes" : "timer" })}
      />
    </div>
  );
}
import { configuration } from "./focusTools";
import { useRituals } from "./FocusTools.tsx";
export function TimerForm() {
  const rituals = useRituals();
  const { d, save, open, modal, toast } = useApp(),
    [x, update] = useState<Draft>({
      ...d.draft,
      mode: (modal?.text as Draft["mode"]) || d.draft.mode,
    }),
    [name, setName] = useState("");
  const field = (patch: Partial<Draft>) => update({ ...x, ...patch });
  return (
    <Dialog name="Timer settings">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!x.minutes || x.short < 1 || x.long < 1 || x.rounds < 1)
            return toast("Durations must be positive.");
          if (
            await save(
              (v) => {
                if (v.timer) throw Error("Finish the current timer first.");
                v.draft = { ...x, round: 1 };
                if (name.trim()) {
                  const old = v.presets.find((p) => p.name === name.trim());
                  if (old) Object.assign(old, configuration(x));
                  else
                    v.presets.push({ name: name.trim(), ...configuration(x) });
                }
              },
              "Timer ready",
              !!name.trim(),
            )
          )
            open(null);
        }}
      >
        <div className="row wrap presets">
          <button
            type="button"
            onClick={() => open({ type: "manage", collection: "presets" })}
          >
            Manage presets
          </button>
          <button type="button" onClick={() => open({ type: "rituals" })}>
            Focus rituals
          </button>
          {rituals.list.map((p) => (
            <div className="row" key={p.name}>
              <button
                type="button"
                onClick={() =>
                  p.ritual ? void rituals.apply(p) : field(configuration(p))
                }
              >
                {p.name}
              </button>
            </div>
          ))}
        </div>
        <div className="two">
          <Choice
            name="Timer mode"
            items={modes}
            value={x.mode}
            on={(v) =>
              field({
                mode: v as Draft["mode"],
                minutes: v === "Exam" ? 180 : v === "Deep work" ? 90 : 25,
              })
            }
          />
          <Choice
            name="Track as"
            value={x.kind}
            items={kinds}
            on={(v) => field({ kind: v as Meta["kind"] })}
          />
          {x.mode !== "Stopwatch" && x.mode !== "Flowtime" && (
            <Field
              type="number"
              name="Duration (minutes)"
              step="any"
              value={x.minutes || ""}
              required
              min={1}
              max={1440}
              on={(v) => field({ minutes: +v })}
            />
          )}
          {x.mode === "Pomodoro" && (
            <>
              <Field
                name="Short break (min)"
                type="number"
                value={x.short || ""}
                min={1}
                max={240}
                required
                on={(v) => field({ short: +v })}
              />
              <Field
                name="Long break (min)"
                type="number"
                value={x.long || ""}
                min={1}
                max={240}
                required
                on={(v) => field({ long: +v })}
              />
              <Field
                name="Rounds"
                type="number"
                min={1}
                max={50}
                required
                value={x.rounds || ""}
                on={(v) => field({ rounds: +v })}
              />
            </>
          )}
        </div>
        {x.mode === "Flowtime" && (
          <p>
            Work at your own pace. When you stop, take a break equal to one
            fifth of your focus time.
          </p>
        )}
        {x.mode === "Exam" && (
          <p>
            Simulate a timed paper. A reminder appears with five minutes left.
            Pauses are recorded separately.
          </p>
        )}
        <Field name="Save as a preset (optional)" value={name} on={setName} />
        {d.presets.some((p) => p.name === name.trim()) && (
          <small>
            Applying updates the timer in this preset. Undo is available.
          </small>
        )}
        <Footer label="Apply timer" />
      </form>
    </Dialog>
  );
}
export function Picker({ tasks }: { tasks: boolean }) {
  const { d, save, open, start } = useApp(),
    x = d.timer || d.draft;
  const choose = async (subject: string, task = "") => {
    const patch = {
      task,
      subject,
      description: "",
      title: "",
      project: undefined,
    };
    if (d.timer && (subject !== x.subject || task !== x.task)) {
      start({ ...patch, notes: "", tags: "" });
      open(null);
    } else if (await save((v) => Object.assign(v.draft, patch))) open(null);
  };
  const latest = new Map<string, number>();
  for (const x of d.entries)
    for (const id of [x.subject, x.task])
      latest.set(id, Math.max(x.end, latest.get(id) || 0));
  const recent = (id: string) => latest.get(id) || 0;
  return (
    <Dialog name={tasks ? "Select task" : "Select subject"}>
      <div className="choices focus-picker">
        <button onClick={() => choose(tasks ? x.subject : "")}>
          {tasks ? "No task" : "General focus"}
        </button>
        {tasks
          ? d.tasks
              .filter((t) => !t.done && available(d, t))
              .sort(
                (a, b) =>
                  Number(b.subject === x.subject) -
                    Number(a.subject === x.subject) ||
                  recent(b.id) - recent(a.id),
              )
              .map((t) => (
                <button
                  aria-pressed={x.task === t.id}
                  key={t.id}
                  onClick={() => choose(t.subject, t.id)}
                >
                  {t.name}
                  <span className="spacer" />
                  <small>{subjectName(d, t.subject)}</small>
                </button>
              ))
          : [...d.projects, null].map((project) => {
              const members = activeSubjects(d)
                .filter((item) => (item.project || "") === (project?.id || ""))
                .sort(
                  (a, b) =>
                    Number(b.fav) - Number(a.fav) ||
                    recent(b.id) - recent(a.id),
                );
              if (!members.length) return null;
              return (
                <div key={project?.id || "general"}>
                  <div
                    style={{
                      textAlign: "left",
                      padding: "10px 12px",
                      fontWeight: 700,
                      background:
                        "color-mix(in srgb, currentColor 8%, transparent)",
                      width: "100%",
                      borderRadius: 10,
                    }}
                  >
                    {project?.name || "Independent subjects"}{" "}
                    <small> · {members.length}</small>
                  </div>
                  <div
                    className="choices"
                    style={{
                      marginInlineStart: 28,
                      borderInlineStart: "2px solid var(--line)",
                    }}
                  >
                    {members.map((s) => (
                      <button
                        type="button"
                        aria-pressed={x.subject === s.id}
                        key={s.id}
                        onClick={() => choose(s.id)}
                      >
                        <SubjectIcon s={s} />
                        {s.name}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
        <button
          className="plain"
          onClick={() =>
            open(
              tasks
                ? {
                    type: "task",
                    task: newTask(undefined, x.subject),
                    selectOnSave: !d.timer,
                  }
                : { type: "subject" },
            )
          }
        >
          <Plus />
          New {tasks ? "task" : "subject"}
        </button>
      </div>
      {d.timer && (
        <p>Switching saves your current session and starts another.</p>
      )}
    </Dialog>
  );
}
export function Notes() {
  const { d, save, open } = useApp(),
    [source] = useState(d.timer?.id),
    [x, update] = useState(metadata(d.timer || d.draft));
  return (
    <Dialog name="Session details">
      <div className="row wrap">
        <button onClick={() => open({ type: "journal" })}>
          Distraction journal
        </button>
        <button onClick={() => open({ type: "rituals" })}>Focus rituals</button>
      </div>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            await save((v) => {
              if (source && v.timer?.id !== source) {
                const rows = v.entries.filter((e) => e.group === source);
                if (!rows.length)
                  throw Error("This session changed. Reopen its details.");
                for (const r of rows) Object.assign(r, x);
                return;
              }
              if (v.timer?.kind !== "Break" || v.draft.kind === "Break")
                Object.assign(v.draft, x);
              if (v.timer) Object.assign(v.timer, x);
            }, "Details saved")
          )
            open(null);
        }}
      >
        <div className="row wrap">
          {x.kind !== "Break" && (
            <>
              <button
                type="button"
                onClick={() => open({ type: "chooseSubject" })}
              >
                Select subject
              </button>
              <button
                type="button"
                onClick={() => open({ type: "chooseTask" })}
              >
                Select task
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => open({ type: d.timer ? "reset" : "timer" })}
          >
            {d.timer ? "Reset timer" : "Timer settings"}
          </button>
        </div>
        <div className="two">
          <Field
            name="Title"
            value={x.title || ""}
            on={(title) => update({ ...x, title })}
          />
          <Field
            name="Tags"
            value={x.tags}
            on={(tags) => update({ ...x, tags })}
          />
        </div>
        <Field
          name="Description"
          value={x.description}
          on={(description) => update({ ...x, description })}
        />

        <label>
          Notes
          <textarea
            value={x.notes}
            rows={5}
            onChange={(e) => update({ ...x, notes: e.target.value })}
          />
        </label>
        <Footer label="Save details" />
      </form>
    </Dialog>
  );
}
