import { BackdropButton } from "./Backdrop.tsx";
import { useState, useEffect, useRef } from "react";
import {
  Play,
  Pause,
  Square,
  RotateCcw,
  SlidersHorizontal,
  Maximize,
  Minimize,
  ChevronDown,
  BookOpen,
  ListChecks,
  PictureInPicture2,
  Image,
  Plus,
  NotebookPen,
  AudioLines,
  Bird,
  Expand,
  Timer,
} from "lucide-react";
import {
  useApp,
  Dialog,
  Field,
  Footer,
  Icon,
  SubjectIcon,
  Choice,
  Bar,
} from "./ui";
import {
  modes,
  kinds,
  display,
  activeSubjects,
  taskName,
  subjectName,
  total,
  focus,
  inRange,
  duration,
  HOUR,
  elapsed,
  metadata,
  type Draft,
  type Meta,
} from "./model";
import { useAudioStatus } from "./SoundStudio";
import { Environment, sceneName } from "./Wallpapers";
export { Environment, Scene } from "./Wallpapers";
import { available } from "./planner";
import { desktopBridge } from "./miniState";
export const reflections = [
  "Give your full attention to the work in front of you.",
  "Choose what deserves your attention today.",
  "A quiet mind begins with a single, deliberate act.",
  "Leave the outcome open. Give care to the effort.",
  "Let the next small action be enough.",
];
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
function Flap({ value }: { value: string }) {
  const last = useRef(value),
    prev = last.current;
  const [before, from] = useState(value);
  useEffect(() => {
    from(last.current);
    last.current = value;
  }, [value]);
  const old = prev === value ? before : prev;
  return (
    <span className="flap">
      <span>{value}</span>
      {old !== value && (
        <span key={value} className="leaves" aria-hidden>
          <i className="lower">{old}</i>
          <i className="out">{old}</i>
          <i className="in">{value}</i>
        </span>
      )}
    </span>
  );
}
export function Clock() {
  const { d } = useApp(),
    value = useReading(),
    parts = value.split(":");
  return (
    <div
      role="timer"
      aria-label={value}
      className={
        "digits " +
        (d.settings.flip ? "flip " : "") +
        (parts.length > 2 ? "long" : "")
      }
    >
      {d.settings.flip
        ? parts.map((v, i) => <Flap key={i} value={v} />)
        : parts.map((v, i) => <span key={i}>{v}</span>)}
    </div>
  );
}
export function Controls({ small = false }: { small?: boolean }) {
  const { d, open, toggle, stop } = useApp(),
    t = d.timer;
  const label = t?.from
    ? "Pause"
    : t
      ? "Resume"
      : "Start " + d.draft.kind.toLowerCase();
  return (
    <div className="row controls">
      <button
        className="primary"
        aria-label={label}
        data-tip={small ? label : undefined}
        onClick={toggle}
      >
        {t?.from ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
        {!small && label}
      </button>
      {t && <Icon i={Square} cls="stop" label="Stop and save" act={stop} />}
      {!small && (
        <>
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
        </>
      )}
    </div>
  );
}
export function Hero({ studio = false }: { studio?: boolean }) {
  const { d, open, go, now, rows, today, setMini, mini, toast, modal } =
      useApp(),
    t = d.timer,
    x = t || d.draft,
    s = d.settings,
    [full, fullscreen] = useState(!!document.fullscreenElement),
    [idle, setIdle] = useState(false);
  useEffect(() => {
    const on = () => fullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", on);
    return () => document.removeEventListener("fullscreenchange", on);
  }, []);
  useEffect(() => {
    if (!studio || !full || modal) return;
    let timeout: number;
    // WebView2 can resend the same pointer location after a layout change.
    let x: number | undefined, y: number | undefined;
    const wake = (event?: Event) => {
      if (event?.type === "pointermove" && event instanceof PointerEvent) {
        if (event.screenX === x && event.screenY === y) return;
        x = event.screenX;
        y = event.screenY;
      }
      setIdle(false);
      window.clearTimeout(timeout);
      timeout = window.setTimeout(() => setIdle(true), 3000);
    };
    const events = [
      "pointermove",
      "pointerdown",
      "keydown",
      "focusin",
      "wheel",
    ];
    for (const event of events)
      window.addEventListener(event, wake, { capture: true, passive: true });
    wake();
    return () => {
      window.clearTimeout(timeout);
      for (const event of events) window.removeEventListener(event, wake, true);
      setIdle(false);
    };
  }, [studio, full, modal]);
  const expand = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
      return;
    }
    go("Focus Studio");
    if (document.fullscreenEnabled)
      void document.documentElement
        .requestFullscreen()
        .catch(() => toast("Fullscreen is unavailable here."));
    else toast("Fullscreen is unavailable here.");
  };
  const playing = useAudioStatus();
  const used = total(focus(inRange(rows, today))),
    goal = s.rest.includes((new Date(now).getDay() + 6) % 7)
      ? 0
      : s.goal * HOUR;
  const modeNames = modes.slice(0, 3).includes(x.mode)
    ? modes.slice(0, 3)
    : [x.mode, "Pomodoro", "Stopwatch"];
  const task = taskName(d, x.task);
  return (
    <section
      id={studio ? "content" : undefined}
      tabIndex={studio ? -1 : undefined}
      aria-label="Focus timer"
      className={
        studio ? "hero studio" + (idle ? " idle" : "") : "hero compact"
      }
    >
      {!studio && (
        <>
          <Environment embedded />
          <div className="row heroicons">
            <Icon
              i={Image}
              label="Wallpapers"
              act={() => open({ type: "scene" })}
            />
            <Icon
              i={AudioLines}
              label="Sound Studio"
              act={() => open({ type: "sounds" })}
            />
            <Icon
              i={Expand}
              label="Open Focus"
              act={() => go("Focus Studio")}
            />
            <Icon i={Maximize} label="Full screen focus" act={expand} />
          </div>
        </>
      )}
      <div className="timerbody">
        <div className="row modes">
          {t ? (
            <>
              <Mode name={t.kind === "Focus" ? t.mode : t.kind} />
              <span>{t.from ? "In session" : "Paused"}</span>
            </>
          ) : (
            <>
              {modeNames.map((mode) => (
                <Mode name={mode} key={mode} />
              ))}
              <Icon
                i={ChevronDown}
                label="All timer modes"
                act={() => open({ type: "timer" })}
              />
            </>
          )}
        </div>
        {studio && x.mode === "Pomodoro" && (
          <div
            className="rounds"
            aria-label={"Round " + x.round + " of " + x.rounds}
          >
            {x.rounds <= 8
              ? Array.from({ length: x.rounds }, (_, i) => (
                  <i key={i} className={i < x.round ? "lit" : ""} />
                ))
              : null}
            Session {x.round} of {x.rounds}
          </div>
        )}
        <Clock />
        {t && !!t.limit && <Bar n={elapsed(t, now)} max={t.limit} />}
        <Controls />
        <div className="row context">
          <button
            disabled={x.kind === "Break"}
            aria-label="Select subject"
            data-tip={x.subject ? subjectName(d, x.subject) : undefined}
            onClick={() => open({ type: "chooseSubject" })}
          >
            <BookOpen />
            <span>
              {x.subject ? subjectName(d, x.subject) : "Select subject"}
            </span>
            <ChevronDown />
          </button>
          <button
            disabled={x.kind === "Break"}
            aria-label="Select task"
            data-tip={task || undefined}
            onClick={() => open({ type: "chooseTask" })}
          >
            <ListChecks />
            <span>{task || "Select task"}</span>
            <ChevronDown />
          </button>
        </div>
      </div>
      {studio && (
        <>
          {s.quotes && (
            <blockquote>
              {reflections[new Date(now).getDate() % reflections.length]}
            </blockquote>
          )}
          <div className="studiofoot">
            <button className="daytotal" onClick={() => go("Today")}>
              <Timer />
              {goal
                ? duration(Math.max(0, goal - used)) + " left today"
                : "Rest day"}
              {s.companion && <Bird className="bird" />}
            </button>
            <div className="row dock">
              <BackdropButton />
              <button onClick={() => open({ type: "notes" })}>
                <NotebookPen />
                Notes
              </button>
              <button
                aria-label="Sound Studio"
                className={playing ? "playing" : ""}
                onClick={() => open({ type: "sounds" })}
              >
                <AudioLines />
                Sound
              </button>
              <button onClick={() => open({ type: "scene" })}>
                <Image />
                Wallpapers
              </button>
              <button
                aria-label="Mini timer"
                aria-pressed={mini}
                onClick={() => {
                  setMini(!mini);
                  if (!desktopBridge) go("Today");
                }}
              >
                <PictureInPicture2 />
                Mini
              </button>
              <button
                aria-label={full ? "Exit fullscreen" : "Full screen focus"}
                onClick={expand}
              >
                {full ? <Minimize /> : <Maximize />}
                {full ? "Exit" : "Full screen"}
              </button>
            </div>
            <button
              className="scenelabel"
              onClick={() => open({ type: "scene" })}
            >
              <Image />
              {sceneName(s.scene)}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
function Mode({ name }: { name: string }) {
  const { d, save, open } = useApp(),
    x = d.timer || d.draft;
  return (
    <button
      aria-pressed={!!d.timer || x.mode === name}
      className={d.timer || x.mode === name ? "active" : ""}
      onClick={() => {
        if (d.timer) return open({ type: "notes" });
        if (x.mode === name || !modes.slice(0, 2).some((m) => m === name))
          return open({ type: "timer", text: name });
        save((v) =>
          Object.assign(v.draft, {
            mode: name,
            kind: "Focus",
            minutes: 25,
            round: 1,
          }),
        );
      }}
    >
      {name}
      {!d.timer && x.mode === name && x.kind !== "Focus" ? " · " + x.kind : ""}
    </button>
  );
}
import { removeRows } from "./management";
export function TimerForm() {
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
                v.draft = { ...x, round: 1 };
                if (name.trim()) {
                  v.presets = v.presets.filter((p) => p.name !== name.trim());
                  const { mode, minutes, short, long, rounds } = x;
                  v.presets.push({
                    name: name.trim(),
                    mode,
                    minutes,
                    short,
                    long,
                    rounds,
                    round: 1,
                  });
                }
              },
              "Timer ready",
              !!name.trim(),
            )
          )
            open(null);
        }}
      >
        <div className="row wrap">
          <button
            type="button"
            onClick={() => open({ type: "manage", collection: "presets" })}
          >
            Manage presets
          </button>
          {d.presets
            .filter((p) => !p.archived)
            .map((p) => (
              <div className="row" key={p.name}>
                <button type="button" onClick={() => field(p)}>
                  {p.name}
                </button>
                <button
                  type="button"
                  aria-label={"Remove " + p.name}
                  onClick={() =>
                    save(
                      (v) => removeRows(v, "presets", [p.name]),
                      "Moved to Trash",
                      true,
                    )
                  }
                >
                  ×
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
            Applying replaces the existing preset of this name. Undo is
            available.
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
      <div className="choices">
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
                <button key={t.id} onClick={() => choose(t.subject, t.id)}>
                  {t.name}
                  <span className="spacer" />
                  <small>{subjectName(d, t.subject)}</small>
                </button>
              ))
          : activeSubjects(d)
              .sort(
                (a, b) =>
                  Number(b.fav) - Number(a.fav) || recent(b.id) - recent(a.id),
              )
              .map((s) => (
                <button key={s.id} onClick={() => choose(s.id)}>
                  <SubjectIcon s={s} />
                  {s.name}
                </button>
              ))}
        <button onClick={() => open({ type: tasks ? "task" : "subject" })}>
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
        <Field
          name="Title"
          value={x.title || ""}
          on={(title) => update({ ...x, title })}
        />
        <Field
          name="Description"
          value={x.description}
          on={(description) => update({ ...x, description })}
        />
        <Field
          name="Tags"
          value={x.tags}
          on={(tags) => update({ ...x, tags })}
        />
        <label>
          Notes
          <textarea
            value={x.notes}
            rows={5}
            onChange={(e) => update({ ...x, notes: e.target.value })}
          />
        </label>
        <Footer />
      </form>
    </Dialog>
  );
}
