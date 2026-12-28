import "./tokens.css";
import {
  useState,
  useEffect,
  useRef,
  useMemo,
  useLayoutEffect,
  Component,
  type ReactNode,
} from "react";
import { createPortal, flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import {
  Sun,
  Sunrise,
  Sunset,
  Timer,
  CalendarDays,
  ListChecks,
  ChartNoAxesColumn,
  Clock3,
  BookOpen,
  ChevronRight,
  CircleHelp,
  Search,
  Bell,
  SlidersHorizontal,
  Settings,
  Plus,
  Ellipsis,
  Play,
} from "lucide-react";

import "./style.css";
import { TimerFace } from "./TimerFace.tsx";
import { focusColors, customColors, rememberAppearance } from "./appearance.ts";
import "./studio.css";
import "./workspace.css";
import "./layout.css";
import {
  load,
  change,
  historyFor,
  backups,
  snapshot,
  recoverSnapshot,
  readBackup,
  checkpoint,
  cleanupDeferred,
  cleanup,
  type Snapshot,
  type WriteOptions,
} from "./store";
import { Storage, Trash } from "./Storage";
import { Manager, RecordActions, RecordEditor, DeleteDialog } from "./Manager";
import { discard, labels, collections } from "./management";
import "./management.css";
import {
  day,
  format,
  activeSubjects,
  blank,
  display,
  elapsed,
  endAt,
  live,
  finish,
  begin,
  toggle,
  parts,
  uid,
  MIN,
  HOUR,
  duration,
  newTask,
  focus,
  total,
  projectOf,
  themes,
  type Data,
  type Settings as Prefs,
} from "./model";
import {
  Choice,
  AppContext,
  useApp,
  Tabs,
  Dialog,
  SubjectIcon,
  Field,
  Icon,
  Check as Toggle,
  type Context,
  type Modal,
  type Page,
} from "./ui";
import { Today, Goals, Targets, widgets } from "./today";
import {
  Environment,
  Clock,
  useReading,
  Controls,
  Picker,
  Scene,
  TimerForm,
  Notes,
} from "./focus";
import {
  TaskRow,
  Planner,
  TaskEditor,
  LibraryEditor,
  Library,
  available,
} from "./planner";
import {
  EntryEditor,
  Log,
  Calendar,
  EntryList,
  SessionDetails,
  newEntry,
} from "./history";
import { Reports } from "./reports";
import { unlock, chime } from "./sound";
import { SoundStudio, SoundControls } from "./SoundStudio";
import { FocusScreen } from "./FocusScreen.tsx";
import { isScene } from "./snow.ts";
import { useStudyWindow } from "./useStudyWindow";
import { desktopBridge, miniState } from "./miniState";

const navigation = {
  Today: Sun,
  "Focus Studio": Timer,
  Tasks: ListChecks,
  Calendar: CalendarDays,
  "Time log": Clock3,
  Analytics: ChartNoAxesColumn,
};
const pages = Object.keys(navigation) as (keyof typeof navigation)[];
const sectionFor = (page: Page) => (page === "Goals" ? "Analytics" : page);
const pageLabel = (page: Page) =>
  page === "Focus Studio" ? "Focus" : page === "Analytics" ? "Progress" : page;
const channel =
  typeof BroadcastChannel !== "undefined"
    ? new BroadcastChannel("stoic-data")
    : null;
function Navigation() {
  const { page, go, open, d } = useApp();
  const current = sectionFor(page);
  return (
    <header className="topbar">
      <a className="skip" href="#content">
        Skip to content
      </a>
      <span className="brand">The Stoic</span>
      <nav aria-label="Workspace">
        {pages.map((k) => {
          const I = navigation[k],
            running = k === "Focus Studio" && k !== page && d.timer?.from;
          return (
            <button
              key={k}
              className={
                k === "Calendar" || k === "Time log"
                  ? "desktop-page"
                  : undefined
              }
              aria-current={current === k ? "page" : undefined}
              onClick={() => go(k)}
            >
              <span>{pageLabel(k)}</span>
              {running ? (
                <time>
                  <Readout />
                </time>
              ) : (
                <I />
              )}
            </button>
          );
        })}
        <button
          className="more"
          aria-haspopup="dialog"
          data-current={page === "Calendar" || page === "Time log"}
          onClick={() => open({ type: "more" })}
        >
          <Ellipsis />
          More
        </button>
      </nav>
      <Icon
        i={SlidersHorizontal}
        label="Settings"
        act={() => open({ type: "settings" })}
      />
    </header>
  );
}

function WorkspaceMenu() {
  const { d, now, open: show, go, set, page } = useApp(),
    s = d.settings;
  const due = d.tasks.filter(
    (t) =>
      available(d, t) && !t.done && t.remind && Date.parse(t.remind) <= now,
  );
  return (
    <Dialog name="More">
      <div className="choices">
        <button
          aria-current={page === "Calendar" ? "page" : undefined}
          onClick={() => go("Calendar")}
        >
          <CalendarDays />
          Calendar
        </button>
        <button
          aria-current={page === "Time log" ? "page" : undefined}
          onClick={() => go("Time log")}
        >
          <Clock3 />
          Time log
        </button>
        <button onClick={() => show({ type: "command" })}>
          <Search />
          Search and commands
        </button>
        <button onClick={() => show({ type: "alerts" })}>
          <Bell />
          Reminders{due.length ? " (" + due.length + ")" : ""}
        </button>
        <div className="row between">
          <button onClick={() => show({ type: "sounds" })}>Sound Studio</button>
          <SoundControls />
        </div>
        <div className="row between">
          <button onClick={() => show({ type: "library" })}>
            <BookOpen />
            Projects & subjects
          </button>
          <Icon
            i={Plus}
            label="New subject"
            act={() => show({ type: "subject" })}
          />
        </div>
        <button
          className="plain"
          aria-expanded={!s.collapsed}
          onClick={() => set({ collapsed: !s.collapsed })}
        >
          <ChevronRight
            style={{ transform: s.collapsed ? "none" : "rotate(90deg)" }}
          />
          Subjects
        </button>
        {!s.collapsed &&
          activeSubjects(d).map((x) => (
            <button
              key={x.id}
              onClick={() => show({ type: "subjectDetail", subject: x })}
            >
              <SubjectIcon s={x} />
              {x.name}
            </button>
          ))}
        <button onClick={() => show({ type: "manage" })}>Manage records</button>
        <button onClick={() => show({ type: "trash" })}>
          Trash ({d.trash.length})
        </button>
        <button onClick={() => show({ type: "welcome" })}>
          <CircleHelp />
          Getting started
        </button>
        <button onClick={() => show({ type: "settings" })}>
          <Settings />
          Settings
        </button>
      </div>
    </Dialog>
  );
}
function Header() {
  const { page, d, now, today, open } = useApp(),
    hour = new Date(now).getHours(),
    greeting =
      hour < 12
        ? "Good morning"
        : hour < 17
          ? "Good afternoon"
          : "Good evening",
    SunIcon = hour < 12 ? Sunrise : hour < 17 ? Sun : Sunset;
  const home = page === "Today",
    I = navigation[sectionFor(page)];
  return (
    <div className="pagehead row between">
      <div>
        <h1>
          {home ? (
            <>
              {greeting}
              {d.settings.name ? ", " + d.settings.name : ""}{" "}
              <SunIcon className="sun" />
            </>
          ) : (
            <>
              <I />
              {pageLabel(sectionFor(page))}
            </>
          )}
        </h1>
        {home && (
          <small>
            {format(today, {
              weekday: "long",
              month: "long",
              day: "numeric",
              year: "numeric",
            })}
          </small>
        )}
      </div>
      <div className="row">
        {home ? (
          <button onClick={() => open({ type: "widgets" })}>
            <SlidersHorizontal />
            Customize
          </button>
        ) : (
          <>
            <button
              className="plain librarylink"
              onClick={() => open({ type: "library" })}
            >
              <BookOpen />
              Subjects
            </button>
            <button
              onClick={() => open({ type: "quick" })}
              aria-label="Open timer"
            >
              <Timer />
              <Readout />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
function Appearance({
  value,
  pick,
}: {
  value: string;
  pick: (theme: string) => void;
}) {
  const { accent } = useApp().d.settings;
  return (
    <div>
      <h3>Appearance</h3>
      <div className="swatches" role="group" aria-label="Appearance">
        {themes.map((theme) => (
          <button
            type="button"
            key={theme}
            data-theme={theme}
            style={
              customColors({ theme, accent }) as React.CSSProperties | undefined
            }
            aria-pressed={theme === value}
            onClick={() => pick(theme)}
          >
            <span aria-hidden="true">
              25:00
              <i />
            </span>
            {theme}
          </button>
        ))}
      </div>
    </div>
  );
}
function Preferences() {
  const { d, open, save, set: commit } = useApp(),
    [s, local] = useState(d.settings);
  function set(patch: Partial<Prefs>) {
    local((v) => ({ ...v, ...patch }));
    commit(patch);
  }
  return (
    <Dialog name="Settings" wide>
      <div className="stack preferences">
        <div className="row wrap">
          <button onClick={() => open({ type: "more" })}>Workspace menu</button>
          <button onClick={() => open({ type: "storage" })}>
            Data &amp; Storage
          </button>
          <button onClick={() => open({ type: "manage" })}>
            Manage records
          </button>
          <button onClick={() => open({ type: "trash" })}>
            Trash ({d.trash.length})
          </button>
        </div>
        <button
          onClick={() => open({ type: "manage", collection: "profiles" })}
        >
          Custom themes &amp; preference profiles
        </button>
        <div className="two">
          <Field
            name="Your name"
            value={s.name}
            on={(name) => set({ name })}
            placeholder="Optional"
          />
          <Field
            name="Workspace"
            value={s.workspace}
            on={(workspace) => set({ workspace })}
          />
        </div>
        <Appearance value={s.theme} pick={(theme) => set({ theme })} />
        <h3>Focus screen</h3>
        <div className="two">
          <Choice
            name="Quotes"
            value={
              !d.settings.quotes
                ? "Off"
                : d.quotes.pool === "Focus"
                  ? "For focus"
                  : "Full library"
            }
            items={["Off", "For focus", "Full library"]}
            on={(value) =>
              save((v) => {
                v.settings.quotes = value !== "Off";
                if (v.settings.quotes)
                  v.quotes.pool = value === "For focus" ? "Focus" : "Full";
              }, "Quotes updated")
            }
          />
          {d.settings.quotes && (
            <Choice
              name="Change every"
              value={
                d.quotes.every ? d.quotes.every + " minutes" : "Only when I ask"
              }
              items={[
                "5 minutes",
                "10 minutes",
                "20 minutes",
                "Only when I ask",
              ]}
              on={(value) =>
                save((v) => {
                  v.quotes.every =
                    value === "5 minutes"
                      ? 5
                      : value === "10 minutes"
                        ? 10
                        : value === "20 minutes"
                          ? 20
                          : 0;
                }, "Quote interval updated")
              }
            />
          )}
        </div>
        <Toggle
          name="Motion effects"
          value={s.motion}
          on={(motion) => set({ motion })}
        />
        <h3>Timer</h3>
        <Choice
          name="When I switch to another app"
          value={s.follow ? "Show the mini timer" : "Do nothing"}
          items={["Show the mini timer", "Do nothing"]}
          on={(value) => set({ follow: value === "Show the mini timer" })}
        />
        {!desktopBridge && (
          <small>
            In a browser, the small window opens when a timer starts if this
            setting is on.
          </small>
        )}
        <Toggle
          name="Timer completion sound"
          value={s.chime}
          on={(chime) => set({ chime })}
        />
        <div className="two">
          <Field
            name="Timer reminder (min)"
            type="number"
            min={0}
            value={s.reminder}
            on={(v) => set({ reminder: Math.max(0, +v) })}
          />
          <Field
            name="Inactivity check (min)"
            min={0}
            type="number"
            value={s.idle}
            on={(v) => set({ idle: Math.max(0, +v) })}
          />
        </div>
        <small>
          Zero disables a check. Inactivity uses input in this tab only.
          Reminders appear while the app is open.
        </small>
        <div className="row wrap">
          <button onClick={() => open({ type: "welcome" })}>
            Getting started
          </button>
          <button onClick={() => open({ type: "library" })}>
            Projects & subjects
          </button>
          <button onClick={() => open({ type: "targets" })}>Study goals</button>
          <button onClick={() => open({ type: "scene" })}>
            Focus environment
          </button>
        </div>
        <details>
          <summary>About</summary>
          <p>
            Each quote lists the book where it appeared. Some historical
            attributions cannot be proven.
          </p>
        </details>
      </div>
    </Dialog>
  );
}
function Palette() {
  const { d, open, go, start, undo } = useApp(),
    [q, query] = useState("");
  const actions: [string, () => void][] = [
    ...pages.map((k) => [pageLabel(k), () => go(k)] as [string, () => void]),
    ["Goals", () => go("Goals")],
    ["Reminders", () => open({ type: "alerts" })],
    ["New task (N)", () => open({ type: "task" })],
    ["Manual time entry (M)", () => open({ type: "entry" })],
    [
      "Next quote",
      () => {
        if (!d.settings.quotes) {
          open({ type: "settings" });
          return;
        }
        flushSync(() => go("Focus Studio"));
        document
          .querySelector<HTMLButtonElement>('.studio [data-key="q"]')
          ?.click();
      },
    ],
    ["Timer controls (Space)", () => open({ type: "quick" })],
    ["Sound Studio (ambient sounds and radio)", () => open({ type: "sounds" })],
    ["Playlists (Sound Studio)", () => open({ type: "sounds", text: "Saved" })],
    ["New playlist", () => open({ type: "record", collection: "playlists" })],
    ["Projects and subjects", () => open({ type: "library" })],
    ["Settings", () => open({ type: "settings" })],
    ["Data & Storage (reset and backups)", () => open({ type: "storage" })],
    ["Trash (restore deleted records)", () => open({ type: "trash" })],
    ["Undo (Ctrl Z)", () => undo()],
    ["Redo (Ctrl Shift Z)", () => undo(true)],
    ...collections.map(
      (collection) =>
        [
          "Manage " + labels[collection],
          () => open({ type: "manage", collection }),
        ] as [string, () => void],
    ),
    ["Getting started", () => open({ type: "welcome" })],
    ...d.tasks
      .filter((t) => !t.done && available(d, t))
      .map(
        (t) =>
          [
            "Start " + t.name,
            () => {
              open(null);
              start({ ...blank, task: t.id, subject: t.subject });
            },
          ] as [string, () => void],
      ),
  ];
  const results = actions
    .filter(([x]) => x.toLowerCase().includes(q.toLowerCase()))
    .slice(0, 65);
  return (
    <Dialog name="Quick actions">
      <input
        data-autofocus
        aria-label="Search pages, tasks and actions"
        placeholder="Search pages, tasks and actions…"
        value={q}
        onChange={(e) => query(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
          e.preventDefault();
          if (!e.repeat) results[0]?.[1]();
        }}
      />
      <div className="choices">
        {results.map(([k, fn], i) => (
          <button key={i} onClick={fn}>
            {k}
          </button>
        ))}
        {!results.length && <p>No matching actions.</p>}
      </div>
    </Dialog>
  );
}
function Modals({ m }: { m: Modal }) {
  const { open, d, save, set, start, go, today, rows, stop } = useApp(),
    s = d.settings,
    x = m.subject;
  switch (m.type) {
    case "storage":
      return <Storage />;
    case "trash":
      return <Trash />;
    case "manage":
      return <Manager initial={m.collection} />;
    case "record":
      return <RecordEditor collection={m.collection!} id={m.id} />;
    case "actions":
      return <RecordActions collection={m.collection!} id={m.id!} />;
    case "delete":
      return (
        <DeleteDialog
          collection={m.collection!}
          ids={m.ids!}
          transfer={m.transfer}
        />
      );
    case "welcome":
      return (
        <Dialog name="Welcome to The Stoic">
          <h3>Start with one thing</h3>
          <p>
            Choose a subject or task in Focus and press Space to start. Pause
            anytime. The stop button saves your time.
          </p>
          <p>
            Open Today to plan your day or clear the starter tasks. Only focus
            time counts toward study goals.
          </p>
          <p>
            <kbd>Ctrl K</kbd> Quick actions &nbsp; <kbd>N</kbd> New task
          </p>
          <p>
            Sessions stay in this browser. Download a backup in Settings before
            switching devices.
          </p>
          <div className="row wrap">
            <button onClick={() => open({ type: "targets" })}>Set goals</button>
            <button className="primary" onClick={() => go("Today")}>
              Go to Today
            </button>
          </div>
        </Dialog>
      );
    case "more":
      return <WorkspaceMenu />;
    case "settings":
      return <Preferences />;
    case "command":
      return <Palette />;
    case "library":
      return (
        <Dialog name="Projects & subjects" wide>
          <Library />
        </Dialog>
      );
    case "task":
      return <TaskEditor task={m.task || newTask(m.date || today)} />;
    case "project":
      return (
        <LibraryEditor
          p={
            m.project || {
              id: uid(),
              name: "",
              target: 0,
              archived: false,
              exam: "",
            }
          }
        />
      );
    case "subject":
      return <LibraryEditor s={m.subject} />;
    case "projectDetail": {
      const p = m.project!,
        subjects = new Set(
          d.subjects.filter((s) => s.project === p.id).map((s) => s.id),
        ),
        entries = rows.filter((r) => projectOf(d, r) === p.id);
      return (
        <Dialog wide name={p.name}>
          <p>{p.description}</p>
          <div className="row wrap">
            <b>{duration(total(focus(entries)))} focused</b>
            <button onClick={() => open({ type: "project", project: p })}>
              Edit project
            </button>
          </div>
          <h3>Tasks</h3>
          {d.tasks
            .filter((t) => subjects.has(t.subject))
            .map((t) => (
              <TaskRow key={t.id} t={t} compact />
            ))}
          <h3>Time entries</h3>
          <EntryList rows={entries} />
        </Dialog>
      );
    }
    case "subjectDetail":
      return (
        x && (
          <Dialog name={x.name}>
            <div className="row wrap">
              <button
                className="primary"
                onClick={() => {
                  open(null);
                  start({ ...blank, subject: x.id });
                }}
              >
                <Play />
                Start focus
              </button>
              <button onClick={() => open({ type: "subject", subject: x })}>
                Edit subject
              </button>
              <button
                onClick={() =>
                  open({ type: "task", task: newTask(today, x.id) })
                }
              >
                <Plus />
                Task
              </button>
            </div>
            <p>{x.description}</p>
            <h3>
              {duration(total(focus(rows.filter((r) => r.subject === x.id))))}{" "}
              focused · Tasks
            </h3>
            {d.tasks
              .filter((t) => t.subject === x.id)
              .map((t) => (
                <TaskRow key={t.id} t={t} compact />
              ))}
            <h3>Recent time</h3>
            <EntryList rows={rows.filter((r) => r.subject === x.id)} />
          </Dialog>
        )
      );
    case "entry":
      return <EntryEditor entry={m.entry || newEntry(m.date)} />;
    case "session":
      return <SessionDetails ids={m.ids || []} />;
    case "sessions":
      return (
        <Dialog name={m.text || "Recorded sessions"} wide>
          <EntryList rows={m.rows || []} />
          {m.date && m.date <= today && (
            <button onClick={() => open({ type: "entry", date: m.date })}>
              <Plus />
              Add time
            </button>
          )}
        </Dialog>
      );
    case "timer":
      return <TimerForm />;
    case "notes":
      return <Notes />;
    case "quick":
      return (
        <Dialog name="Timer">
          <div className="quick">
            <Clock />
            <Controls />
          </div>
        </Dialog>
      );
    case "scene":
      return <Scene />;
    case "chooseTask":
    case "chooseSubject":
      return <Picker tasks={m.type === "chooseTask"} />;
    case "targets":
      return <Targets />;
    case "widgets":
      return (
        <Dialog name="Customize Today">
          <div className="stack">
            {widgets.map((w) => (
              <Toggle
                key={w}
                name={w}
                value={!s.hidden.includes(w)}
                on={(v) =>
                  set({
                    hidden: v
                      ? s.hidden.filter((x) => x !== w)
                      : [...s.hidden, w],
                  })
                }
              />
            ))}
            <Appearance value={s.theme} pick={(theme) => set({ theme })} />
            <button onClick={() => open({ type: "settings" })}>
              Personalize workspace
            </button>
            <button onClick={() => open({ type: "welcome" })}>
              Getting started
            </button>
          </div>
        </Dialog>
      );
    case "alerts":
      return (
        <Dialog name="Reminders">
          {d.tasks.some(
            (t) => available(d, t) && !t.done && (t.remind || t.due),
          ) ? (
            d.tasks
              .filter((t) => available(d, t) && !t.done && (t.remind || t.due))
              .sort((a, b) => a.due.localeCompare(b.due))
              .map((t) => (
                <div key={t.id}>
                  <TaskRow t={t} compact />
                  <small>
                    {t.remind
                      ? "Reminder · " + t.remind.replace("T", " ")
                      : "Due · " + format(t.due)}
                  </small>
                </div>
              ))
          ) : (
            <p>No upcoming reminders.</p>
          )}
          <p>In-app reminders work while The Stoic is open.</p>
        </Dialog>
      );
    case "reset":
    case "confirm":
      return (
        <Dialog name={m.type === "reset" ? "Reset timer?" : "Confirm change"}>
          <p>
            {m.text ||
              (d.timer
                ? "Discard the current session and its paused segments?"
                : "Return to a 25-minute Pomodoro and clear the selection?")}
          </p>
          <footer className="row">
            <button onClick={() => open(null)}>Cancel</button>
            <button
              className="primary"
              onClick={() => {
                if (m.type === "reset")
                  save(
                    (v) => {
                      if (v.timer?.id !== d.timer?.id)
                        throw Error("Timer already changed.");
                      if (!v.timer)
                        Object.assign(v.draft, blank, {
                          title: "",
                          project: undefined,
                          mode: "Pomodoro",
                          minutes: 25,
                          round: 1,
                        });
                      discard(v, Date.now());
                      Object.assign(v.draft, {
                        description: "",
                        notes: "",
                        title: "",
                      });
                    },
                    "Timer reset",
                    true,
                  );
                else m.action?.();
                open(null);
              }}
            >
              Confirm
            </button>
          </footer>
        </Dialog>
      );
    case "complete":
      return (
        <Dialog name={m.id === "break" ? "Break complete" : "Session saved"}>
          <div className="success">
            <h2>{m.text}</h2>
            <p>
              {m.id === "break"
                ? "Ready for another round?"
                : "Take a moment to reset."}
            </p>
            <div className="row wrap">
              <button onClick={() => open(null)}>Done</button>
              {m.action && (
                <button
                  className="primary"
                  onClick={() => {
                    open(null);
                    m.action?.();
                  }}
                >
                  {m.id === "break" ? "Start focus" : "Start break"}
                </button>
              )}
            </div>
          </div>
        </Dialog>
      );
    case "review":
      return (
        <Dialog name="Check your timer">
          <p>{m.text}</p>
          <div className="row wrap">
            <button onClick={() => open(null)}>Keep timing</button>
            <button
              onClick={() => {
                open(null);
                stop();
              }}
            >
              Save elapsed time
            </button>
            <button
              onClick={() => {
                m.action?.();
                open(null);
              }}
            >
              Pause at last check
            </button>
          </div>
        </Dialog>
      );
    default:
      return null;
  }
}
function Tooltips() {
  const [tip, show] = useState<{
    text: string;
    x: number;
    y: number;
    above: boolean;
    dialog: HTMLDialogElement | null;
  }>();
  useEffect(() => {
    const clear = () => show(undefined);
    function inspect(e: Event) {
      const target =
        e.target instanceof Element &&
        e.target.closest<HTMLElement>(
          "[data-tip], :is(.heat, .timeline, .consistency, .month, .streakdays) button[aria-label], button.icon[aria-label]",
        );
      if (!target || target.matches(":disabled")) return clear();
      if (e.type === "focusin" && !target.matches(":focus-visible"))
        return clear();
      const r = target.getBoundingClientRect(),
        text = target.dataset.tip || target.getAttribute("aria-label"),
        above = r.y > 96;
      if (!text) return clear();
      show({
        text,
        x: Math.min(innerWidth - 125, Math.max(125, r.x + r.width / 2)),
        y: above ? r.y - 6 : r.bottom + 6,
        above,
        dialog: target.closest("dialog"),
      });
    }
    document.addEventListener("pointerover", inspect);
    document.addEventListener("focusin", inspect);
    document.addEventListener("focusout", clear);
    document.documentElement.addEventListener("pointerleave", clear);
    document.addEventListener("scroll", clear, true);
    document.addEventListener("pointerdown", clear);
    document.addEventListener("keydown", clear);
    return () => {
      document.removeEventListener("pointerover", inspect);
      document.removeEventListener("focusin", inspect);
      document.removeEventListener("focusout", clear);
      document.documentElement.removeEventListener("pointerleave", clear);
      document.removeEventListener("scroll", clear, true);
      document.removeEventListener("pointerdown", clear);
      document.removeEventListener("keydown", clear);
    };
  }, []);
  if (!tip) return null;
  const bubble = (
    <div
      className={tip.above ? "tip above" : "tip"}
      role="tooltip"
      style={{ left: tip.x, top: tip.y }}
    >
      {tip.text}
    </div>
  );
  return tip.dialog ? createPortal(bubble, tip.dialog) : bubble;
}
function Readout() {
  return <>{useReading()}</>;
}
function App({ initial }: { initial: Data }) {
  const [d, render] = useState(initial),
    current = useRef(d),
    queue = useRef(Promise.resolve()),
    [page, route] = useState<Page>("Focus Studio"),
    [modal, setModal] = useState<Modal | null>(null),
    [now, tick] = useState(Date.now()),
    [msg, message] = useState(""),
    [reversible, mark] = useState(false),
    timeout = useRef(0),
    lastInput = useRef(initial.timer?.from || now),
    seen = useRef(new Set<string>()),
    busy = useRef(false);
  const { pip, mini, pop, onStart, radio, floating } = useStudyWindow(
    toast,
    d.settings.follow,
    d.timer?.id,
  );
  const today = day(now),
    t = d.timer,
    s = d.settings,
    rows = useMemo(() => [...d.entries, ...live(d, now)], [d, t ? now : 0]);
  const accentStyle = useMemo(
    () => customColors(s) as React.CSSProperties | undefined,
    [s.theme, s.accent],
  );
  useLayoutEffect(() => rememberAppearance(s.theme), [s.theme]);
  function open(m: Modal | null) {
    if (m) message("");
    setModal(m);
  }
  function toast(s: string, can = false) {
    mark(can);
    message(s);
    clearTimeout(timeout.current);
    timeout.current = window.setTimeout(() => message(""), 4200);
  }
  function accept(v: Data, external = false) {
    if (v.rev <= current.current.rev) return;
    if (external) {
      mark(false);
      setModal((m) =>
        m &&
        [
          "task",
          "entry",
          "project",
          "subject",
          "delete",
          "confirm",
          "record",
          "actions",
          "sessions",
          "subjectDetail",
          "notes",
          "targets",
          "timer",
          "reset",
          "review",
        ].includes(m.type)
          ? null
          : m,
      );
      toast("Workspace updated in another window.");
    }
    const photoChanged =
      current.current.wallpapers.photo !== v.wallpapers.photo;
    const before = current.current.settings;
    current.current = v;
    if (
      (before.theme !== v.settings.theme ||
        before.accent !== v.settings.accent) &&
      v.settings.motion &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches &&
      document.startViewTransition
    ) {
      document.startViewTransition(() =>
        flushSync(() => render(current.current)),
      );
    } else render(v);
    if (external && photoChanged) window.dispatchEvent(new Event("new-scene"));
    tick(Date.now());
  }
  function commit(
    fn: (v: Data) => void,
    msg?: string,
    options: boolean | WriteOptions = false,
    direction?: "past" | "future",
  ) {
    const requestedRevision = current.current.rev;
    const result = queue.current.then(async () => {
      try {
        const opts =
          typeof options === "boolean" ? { backup: options } : options;
        const previous = current.current;
        if ((opts.reset || opts.restore) && previous.rev !== requestedRevision)
          throw Error("Workspace changed. Review it before replacing data.");
        const v = await change(previous, fn, {
          ...opts,
          direction,
          label: msg,
        });
        const reversible =
          historyFor(v).past.at(-1)?.key !==
            historyFor(previous).past.at(-1)?.key &&
          !!historyFor(v).past.length;
        accept(v);
        channel?.postMessage(opts.reset || opts.restore ? "reload" : v.rev);
        if (opts.reset || opts.restore) {
          rememberAppearance(v.settings.theme);
          try {
            await cleanup();
          } catch {
            alert(
              "Workspace saved. Some local caches could not be cleared. Cleanup will retry at startup.",
            );
          }
          location.reload();
        }
        if (opts.media || direction)
          window.dispatchEvent(new Event("new-scene"));
        if (msg) toast(msg, reversible && direction !== "past");
        else if (!opts.passive) mark(false);
        return true;
      } catch (err) {
        toast(
          err instanceof Error
            ? err.message
            : "Save failed. Check free storage.",
        );
        try {
          accept(await load(), true);
        } catch {}
        return false;
      }
    });
    queue.current = result.then(() => {});
    return result;
  }
  const save: Context["save"] = (fn, msg, opts) => commit(fn, msg, opts);
  function undo(redo = false) {
    open(null);
    void commit(
      () => {},
      redo ? "Change redone" : "Change undone",
      true,
      redo ? "future" : "past",
    );
  }
  const set = (patch: Partial<Prefs>) => {
    void save((v) => Object.assign(v.settings, patch), undefined, {
      group: "settings:" + Object.keys(patch).sort().join(","),
    });
  };
  function go(p: Page) {
    if (p !== "Focus Studio" && document.fullscreenElement)
      void document.exitFullscreen();
    message("");
    route(p);
    if (modal?.type !== "complete") open(null);
    window.scrollTo(0, 0);
  }
  const start: Context["start"] = (patch = {}) => {
    unlock();
    const stamp = Date.now();
    tick(stamp);
    lastInput.current = stamp;
    open(null);
    onStart(
      save(
        (v) => {
          if (v.timer?.id !== t?.id) throw Error("Timer already changed.");
          begin(v, stamp, patch);
        },
        t ? "Previous session saved · Timer started" : "Timer started",
      ),
    );
  };
  const pause = () => {
    unlock();
    const stamp = Date.now();
    tick(stamp);
    lastInput.current = stamp;
    const saved = save((v) => {
      if (v.timer?.id !== t?.id || v.timer?.from !== t?.from)
        throw Error("Timer already changed.");
      toggle(v, stamp);
    });
    if (!t) onStart(saved);
  };
  async function end(auto = false) {
    if (!t || busy.current) return;
    busy.current = true;
    const stamp = Date.now(),
      used = elapsed(t, stamp),
      flow = t.mode === "Flowtime",
      pomo = t.mode === "Pomodoro",
      rest = t.kind === "Break",
      long = t.round >= t.rounds;
    const next = {
      ...d.draft,
      kind: "Focus" as const,
      round:
        rest && d.draft.kind === "Focus"
          ? d.draft.round
          : long
            ? 1
            : t.round + 1,
      description: "",
      title: "",
      notes: "",
    };
    const minutes = flow
      ? Math.min(1440, Math.max(1, Math.round(used / (5 * MIN))))
      : long
        ? t.long
        : t.short;
    const ok = await save((v) => {
      if (v.timer?.id !== t.id) throw Error("Timer already changed.");
      finish(v, stamp);
      if (
        (pomo && auto && t.kind === "Focus") ||
        (v.draft.kind === "Break" && pomo)
      )
        v.draft = next;
      else Object.assign(v.draft, { notes: "", description: "", title: "" });
    });
    busy.current = false;
    if (!ok) return;
    if (auto && s.chime) chime(d.studio.bell);
    if (auto || (flow && !rest)) {
      const action =
        rest && pomo
          ? () => {
              unlock();
              onStart(
                save((v) => {
                  if (v.timer) throw Error("Timer already changed.");
                  begin(v, Date.now(), next);
                }, "Timer started"),
              );
            }
          : !rest && (pomo || flow) && t.kind === "Focus"
            ? () => {
                unlock();
                const at = Date.now();
                onStart(
                  save((v) => {
                    if (v.timer) throw Error("Timer already changed.");
                    const draft = v.draft;
                    begin(v, at, {
                      ...blank,
                      mode: flow ? "Countdown" : "Pomodoro",
                      kind: "Break",
                      minutes,
                      round: t.round,
                    });
                    v.draft = pomo ? next : draft;
                  }),
                );
              }
            : undefined;
      // An expiry should not throw away an unrelated form that is being edited.
      if (modal && !["quick", "review", "reset"].includes(modal.type)) {
        toast(duration(used) + " saved to Time log");
        return;
      }
      open({
        type: "complete",
        finished: { timer: t, used, auto },
        id: rest ? "break" : "focus",
        text:
          duration(used) +
          " · " +
          t.kind +
          (action && !rest ? " · " + minutes + "m break available" : ""),
        action,
      });
    } else {
      setModal(null);
      toast(duration(used) + " saved to Time log");
    }
  }
  useEffect(() => {
    const on = () => {
      lastInput.current = Date.now();
    };
    const reload = (event: Event) =>
      event instanceof MessageEvent && event.data === "reload"
        ? location.reload()
        : load()
            .then((v) => accept(v, true))
            .catch(() => toast("Could not read the latest changes."));
    channel?.addEventListener("message", reload);
    window.addEventListener("focus", reload);
    for (const k of ["pointerdown", "keydown", "pointermove"])
      window.addEventListener(k, on);
    let stamp = Date.now(),
      mono = performance.now();
    const active = current.current.timer;
    if (active?.from && !active.limit) {
      let check = active.from;
      try {
        const saved = JSON.parse(localStorage.getItem("stoic-check") || "null");
        if (
          saved?.id === active.id &&
          saved.at >= active.from &&
          saved.at < stamp
        )
          check = saved.at;
      } catch {}
      lastInput.current = check;
      if (stamp - check > 5 * MIN) {
        seen.current.add(active.id + "late");
        open({
          type: "review",
          text:
            "An open-ended timer was running when you left. The last check was " +
            new Date(check).toLocaleString() +
            ". Keep the elapsed time or pause at that point.",
          action: () =>
            save((v) => {
              if (v.timer?.id === active.id) {
                v.timer.parts = parts(v.timer, check);
                v.timer.from = 0;
              }
            }),
        });
      }
    }
    const checkClock = (wake = false) => {
      const at = Date.now(),
        m = performance.now(),
        diff = at - stamp - (m - mono),
        active = current.current.timer;
      if (active?.from && (wake || at - stamp > 3000 || Math.abs(diff) > 40))
        window.dispatchEvent(new Event("stoic-wake"));
      if (active?.from && (diff < -5000 || at < active.from)) {
        const cut = stamp;
        void save((v) => {
          if (v.timer?.id === active.id) {
            v.timer.parts = parts(v.timer, cut);
            v.timer.from = 0;
          }
        }, "Clock moved back. Timer paused.");
      } else if (
        active?.from &&
        (at - stamp > 5 * MIN || diff > 5000) &&
        !active.limit
      ) {
        const cut = stamp;
        lastInput.current = cut;
        open({
          type: "review",
          text:
            "The clock advanced by " +
            duration(at - cut) +
            ". Include this interval or pause at " +
            new Date(cut).toLocaleTimeString() +
            "?",
          action: () =>
            save((v) => {
              if (v.timer?.id === active.id) {
                v.timer.parts = parts(v.timer, cut);
                v.timer.from = 0;
              }
            }),
        });
      }
      if (active?.from) {
        const slot = Math.floor(at / 10000);
        document.title = display(current.current, at) + " · The Stoic";
        if (at >= endAt(active) || slot !== Math.floor(stamp / 10000)) tick(at);
      } else if (Math.floor(at / 15000) !== Math.floor(stamp / 15000)) tick(at);
      stamp = at;
      mono = m;
    };
    // Keep the last verified clock reading on exit, before any gap on reload.
    const rememberTimer = () => {
      const active = current.current.timer;
      if (active?.from && !active.limit && stamp >= active.from)
        try {
          localStorage.setItem(
            "stoic-check",
            JSON.stringify({ id: active.id, at: stamp }),
          );
        } catch {}
    };
    window.addEventListener("pagehide", rememberTimer);
    const timer = setInterval(checkClock, 500);
    const wake = (event: MessageEvent) => {
      if (event.data === "mini:wake") checkClock(true);
    };
    desktopBridge?.addEventListener("message", wake);
    return () => {
      desktopBridge?.removeEventListener("message", wake);
      window.removeEventListener("pagehide", rememberTimer);
      clearInterval(timer);
      channel?.removeEventListener("message", reload);
      window.removeEventListener("focus", reload);
      for (const k of ["pointerdown", "keydown", "pointermove"])
        window.removeEventListener(k, on);
    };
  }, []);
  useEffect(() => {
    document.title = t
      ? display(d, now) + " · The Stoic"
      : "The Stoic · " + pageLabel(page);
    if (t?.from && now >= endAt(t)) {
      void end(true);
      return;
    }
    function once(key: string, act: () => void) {
      if (!seen.current.has(key)) {
        seen.current.add(key);
        act();
      }
    }
    if (t?.from) {
      const ms = elapsed(t, now);
      if (t.mode === "Exam" && t.limit > 5 * MIN && ms >= t.limit - 5 * MIN)
        once(t.id + "exam", () => {
          if (s.chime) chime(d.studio.bell);
          toast("Five minutes left in your exam.");
        });
      const idle = s.idle > 0 && now - lastInput.current >= s.idle * MIN,
        late = s.reminder > 0 && ms >= s.reminder * MIN;
      if (
        !modal &&
        (idle || late || (!t.limit && now - lastInput.current > 3 * HOUR))
      ) {
        const at = Math.max(t.from, lastInput.current);
        once(t.id + (idle ? "idle" : "late"), () =>
          open({
            type: "review",
            text:
              "Your timer shows " +
              duration(ms) +
              ". Last input in this tab was at " +
              new Date(at).toLocaleTimeString() +
              ".",
            action: () =>
              save((v) => {
                if (v.timer?.id === t.id) {
                  v.timer.parts = parts(v.timer, at);
                  v.timer.from = 0;
                }
              }),
          }),
        );
      }
    }
    for (const task of d.tasks)
      if (
        available(d, task) &&
        !task.done &&
        task.remind &&
        Date.parse(task.remind) <= now
      )
        once(task.id + task.remind, () => toast("Reminder · " + task.name));
  }, [Math.floor(now / 1000), t, page]);
  useEffect(() => {
    if (cleanupDeferred)
      toast("Download or layout cleanup is pending. Reopen the app to retry.");
    const check = () => {
      void checkpoint().catch(() =>
        toast(
          "Automatic snapshot failed. Check free space and export a backup.",
        ),
      );
    };
    const checkId = setInterval(check, 60000);
    const expire = () => {
      const v = current.current;
      if (
        v.retention &&
        v.trash.some((b) => Date.now() - b.at >= v.retention * 86400000)
      )
        void save(() => {}, "Expired Trash cleared", {
          backup: true,
          irreversible: true,
        });
    };
    expire();
    const interval = setInterval(expire, 3600000);
    return () => {
      clearInterval(interval);
      clearInterval(checkId);
    };
  }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const completionShuffle =
        modal?.finished &&
        page === "Focus Studio" &&
        e.key.toLowerCase() === "q" &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey;
      if (
        (modal && !completionShuffle) ||
        document.querySelector("dialog[open]") ||
        (e.target as HTMLElement).closest(
          "input,textarea,select,[contenteditable]",
        )
      )
        return;
      if (
        (e.ctrlKey || e.metaKey) &&
        ["z", "y"].includes(e.key.toLowerCase())
      ) {
        e.preventDefault();
        if (!e.repeat) undo(e.shiftKey || e.key.toLowerCase() === "y");
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        open({ type: "command" });
        return;
      }
      if (page === "Focus Studio" && !e.altKey && !e.ctrlKey && !e.metaKey) {
        const shortcut = e.key.toLowerCase();
        if (["f", "s", "b", "q"].includes(shortcut)) {
          e.preventDefault();
          if (!e.repeat)
            document
              .querySelector<HTMLButtonElement>(
                '.studio [data-key="' + shortcut + '"]',
              )
              ?.click();
          return;
        }
      }
      if (e.key === "Escape") {
        if (
          !e.defaultPrevented &&
          document.fullscreenElement &&
          location.hostname === "app.thestoic.local"
        ) {
          e.preventDefault();
          void document.exitFullscreen();
        }
        return;
      }
      if (
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        (e.target as HTMLElement).closest("button,summary,a")
      )
        return;
      if (e.code === "Space") {
        e.preventDefault();
        if (!e.repeat) pause();
      }
      if (e.key === "n") open({ type: "task" });
      if (e.key === "m") open({ type: "entry" });
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  // Only the main document can change a timer. A control from an outdated
  // snapshot must never toggle the next session or dismiss a pending review.
  const black = d.wallpapers.ground === "Black";
  const colors = useMemo(() => focusColors(s, black), [s, black]);
  const snapshot = useMemo(
    () =>
      miniState(
        d,
        colors,
        modal?.type === "complete"
          ? modal.action && modal.id === "focus"
            ? "break"
            : "finished"
          : modal
            ? "return"
            : "",
      ),
    [d, modal, colors],
  );
  function transport(command: string) {
    if (busy.current || current.current.rev !== d.rev) return;
    const toggle = command === "toggle " + d.rev;
    if (!toggle && command !== "stop " + d.rev) return;
    if (snapshot.prompt === "break" && toggle) {
      open(null);
      modal?.action?.();
      return;
    }
    if (modal) return;
    if (t?.from && Date.now() >= endAt(t)) void end(true);
    else if (toggle) pause();
    else void end();
  }
  useLayoutEffect(() => {
    if (!desktopBridge || !floating) return;
    const receive = ({ data }: MessageEvent<string>) => {
      if (typeof data === "string" && data.startsWith("mini:"))
        transport(data.slice(5));
    };
    desktopBridge.addEventListener("message", receive);
    return () => desktopBridge?.removeEventListener("message", receive);
  });
  useEffect(() => {
    desktopBridge?.postMessage(
      floating ? "mini-show " + JSON.stringify(snapshot) : "mini-hide",
    );
  }, [floating, snapshot]);
  return (
    <AppContext.Provider
      value={{
        d,
        now,
        today,
        rows,
        page,
        go,
        save,
        set,
        open,
        toast,
        undo,
        canUndo: !!historyFor(d).past.length,
        canRedo: !!historyFor(d).future.length,
        notice: msg,
        reversible,
        start,
        stop: () => void end(),
        toggle: pause,
        modal,
        mini,
        floating,
        setMini: pop,
        snapshot,
        radio,
      }}
    >
      <div
        className={
          "app " +
          (!s.motion ? "still " : "") +
          (s.accent ? "custom-accent " : "") +
          (page === "Focus Studio" ? "immersive" : "")
        }
        data-theme={s.theme}
        data-ground={
          page === "Focus Studio" && d.wallpapers.ground === "Black"
            ? "black"
            : undefined
        }
        data-drawn={isScene(s.scene) || undefined}
        style={
          page === "Focus Studio" && black && s.accent
            ? ({
                ...accentStyle,
                "--accent": colors.accent,
                "--on-accent": colors.onAccent,
              } as React.CSSProperties)
            : accentStyle
        }
      >
        <SoundStudio>
          <Environment />
          <Tooltips key={page} />
          <Navigation />
          {page === "Focus Studio" ? (
            <FocusScreen />
          ) : (
            <main id="content" tabIndex={-1} key={sectionFor(page)}>
              <Header />
              {(page === "Analytics" || page === "Goals") && (
                <Tabs
                  label="Progress"
                  options={["Reports", "Goals"]}
                  value={page === "Analytics" ? "Reports" : "Goals"}
                  pick={(tab) => go(tab === "Reports" ? "Analytics" : "Goals")}
                />
              )}
              {page === "Today" ? (
                <Today />
              ) : page === "Tasks" ? (
                <Planner />
              ) : page === "Time log" ? (
                <Log />
              ) : page === "Calendar" ? (
                <Calendar />
              ) : page === "Analytics" ? (
                <Reports />
              ) : (
                <Goals />
              )}
            </main>
          )}
          {pip &&
            !radio.host &&
            mini &&
            createPortal(
              <TimerFace
                state={snapshot}
                host={pip}
                send={(command) => {
                  if (command === "restore") {
                    window.focus();
                    if (!modal || modal.type === "complete") go("Focus Studio");
                    void pop(false);
                  } else if (command === "close") void pop(false);
                  else if (command === "expand" || command === "collapse") {
                    try {
                      pip.resizeBy(0, command === "expand" ? 140 : -140);
                    } catch {
                      /* Browser controls sizing. */
                    }
                  } else transport(command);
                }}
              />,
              pip.document.body,
            )}
          {modal &&
            !(page === "Focus Studio" && modal.type === "complete") &&
            modal.type !== "sounds" && (
              <Modals
                key={modal.type + (modal.entry?.id || modal.task?.id || "")}
                m={modal}
              />
            )}
        </SoundStudio>
        {msg && !modal && (
          <div
            role={page === "Focus Studio" ? undefined : "status"}
            className="toast"
          >
            <span>{msg}</span>{" "}
            {reversible && <button onClick={() => undo()}>Undo</button>}
          </div>
        )}
      </div>
    </AppContext.Provider>
  );
}
class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <div className="app fallback" data-theme="Light">
        <section className="recovery stack" role="alert">
          <h2>This view couldn’t open</h2>
          <p>Your saved workspace is still in this browser.</p>
          <button className="primary" onClick={() => location.reload()}>
            Reload The Stoic
          </button>
        </section>
      </div>
    ) : (
      this.props.children
    );
  }
}
function Recovery() {
  const [keys, setKeys] = useState<number[]>([]),
    [error, setError] = useState("");
  useEffect(() => {
    backups()
      .then(setKeys)
      .catch(() =>
        setError("Check browser storage permissions and available space."),
      );
  }, []);
  async function restore(source: Promise<Snapshot>) {
    try {
      const value = await source;
      if (confirm("Replace this workspace with the selected backup?")) {
        await recoverSnapshot(value);
        channel?.postMessage("reload");
        location.reload();
      }
    } catch {
      setError("This copy could not be restored. Try another backup.");
    }
  }
  return (
    <div className="app fallback" data-theme="Light">
      <section className="stack recovery">
        <h2>Recover your workspace</h2>
        <p>
          The Stoic couldn’t read the latest save. You can retry or restore a
          previous copy.
        </p>
        <button onClick={() => location.reload()}>Retry</button>
        {keys.map((key) => (
          <button key={key} onClick={() => restore(snapshot(key))}>
            Restore {new Date(key).toLocaleString()}
          </button>
        ))}
        <label>
          Restore a JSON backup or .stoic archive
          <input
            type="file"
            accept=".json,.stoic"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void restore(readBackup(f));
            }}
          />
        </label>
        <p role="alert">{error}</p>
      </section>
    </div>
  );
}
const root = createRoot(document.getElementById("root")!);
load()
  .then((data) =>
    root.render(
      <Boundary>
        <App initial={data} />
      </Boundary>,
    ),
  )
  .catch(() => root.render(<Recovery />));
if (
  import.meta.env.PROD &&
  location.hostname !== "app.thestoic.local" &&
  "serviceWorker" in navigator
)
  navigator.serviceWorker
    .register("/sw.js")
    .catch(() => console.warn("Offline cache unavailable."));
