import { useSelection, MovingRows } from "./motion";
import { lazy, Suspense } from "react";
import { BookOpenCheck } from "lucide-react";
import {
  RevisionSettings,
  SubjectsDialog,
  TopicDialog,
} from "./RevisionControls";
import { indexFor } from "./revision";
import "./revision.css";
import { windowVisibility } from "./renderVisibility";
import "./tokens.css";
import {
  useImperativeHandle,
  type Ref,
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
  Headphones,
  ArrowUpRight,
  CornerDownLeft,
  Sun,
  Timer,
  CalendarDays,
  ListChecks,
  ChartNoAxesColumn,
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
import { Rituals, useRituals, ThoughtJournal } from "./FocusTools.tsx";
import "./studyTools.css";
import { WeekReview } from "./WeekReview.tsx";
import { Recap } from "./Recap.tsx";
import { TimerFace } from "./TimerFace.tsx";
import {
  colorsFor,
  focusColors,
  customColors,
  rememberAppearance,
  recoveryTheme,
} from "./appearance.ts";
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
  claimReminder,
  cleanupDeferred,
  cleanup,
  type Snapshot,
  type WriteOptions,
} from "./store";
import { useAgenda } from "./useAgenda";
import { runBackup } from "./folderBackup";
import { Storage, Trash, BackupPreview } from "./Storage";
import { Manager, RecordActions, RecordEditor, DeleteDialog } from "./Manager";
import { discard, labels, collections } from "./management";
import "./management.css";
import { Appearance, Preferences, FirstRun, Shortcuts } from "./Settings.tsx";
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
  type Data,
  type Settings as Prefs,
} from "./model";
import {
  Empty,
  AppContext,
  useApp,
  Dialog,
  SubjectIcon,
  Icon,
  Check as Toggle,
  type Context,
  type Modal,
  type Page,
} from "./ui";
import { Today, Targets, widgets, TodayMore } from "./today";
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
  Calendar,
  EntryList,
  SessionDetails,
  newEntry,
} from "./history";
import { ProgressPage } from "./ProgressPage";
import { unlock, chime } from "./sound";
import "./motion.css";
import { SoundStudio, SoundControls, useEnvironmentAudio } from "./SoundStudio";
import { FocusScreen } from "./FocusScreen.tsx";
import { isScene } from "./snow.ts";
import { landscape } from "./seasons.ts";
import { useStudyWindow } from "./useStudyWindow";
import { desktopBridge, miniState } from "./miniState";

import "./finish.css";
import "./analysis.css";
const Revision = lazy(() => import("./RevisionPage"));
const navigation = {
  "Focus Studio": Timer,
  Today: Sun,
  Tasks: ListChecks,
  Calendar: CalendarDays,
  Revision: BookOpenCheck,
  Analytics: ChartNoAxesColumn,
};
const pages = Object.keys(navigation) as (keyof typeof navigation)[];
const inside: Page[] = ["Time log", "Reports", "Goals", "Achievements"];
const sectionFor = (page: Page) => (inside.includes(page) ? "Analytics" : page);
const pageLabel = (page: Page) =>
  ({
    "Focus Studio": "Focus",
    Analytics: "Progress",
    Reports: "Analytics",
    "Time log": "Sessions",
  })[page as string] ?? page;
const channel =
  typeof BroadcastChannel !== "undefined"
    ? new BroadcastChannel("stoic-data")
    : null;
type IndicatePage = (next?: Page) => void;
function BrowserTimer(props: Parameters<typeof TimerFace>[0]) {
  const { miniAudio, audioCommand } = useEnvironmentAudio();
  return (
    <TimerFace
      {...props}
      state={{ ...props.state, audio: miniAudio }}
      send={(command) =>
        command.startsWith("audio ")
          ? audioCommand(command.slice(6))
          : props.send(command)
      }
    />
  );
}
function Navigation({ ref }: { ref: Ref<IndicatePage> }) {
  // Moving the indicator should not render the outgoing page a second time.
  const [pending, indicate] = useState<Page>();
  useImperativeHandle(ref, () => indicate, []);
  const { page, go, open, d } = useApp();
  const current = sectionFor(pending ?? page);
  const selection = useSelection<HTMLElement>(current);
  return (
    <header className="topbar">
      <a className="skip" href="#content">
        Skip to content
      </a>
      <button
        className="brand"
        aria-label="The Stoic workspace menu"
        data-tip="Workspace menu"
        onClick={() => open({ type: "more" })}
      >
        <img src="/icon.svg" width="28" height="28" alt="" />
        The Stoic <ChevronRight />
      </button>
      <nav ref={selection} aria-label="Workspace">
        {pages.map((k) => {
          const I = navigation[k],
            running = k === "Focus Studio" && k !== page && d.timer?.from;
          return (
            <button
              key={k}
              className={k === "Calendar" ? "desktop-page" : undefined}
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
          data-current={page === "Calendar"}
          onClick={() => open({ type: "more" })}
        >
          <Ellipsis />
          More
        </button>
      </nav>
      <button
        className="find-action icon"
        aria-label="Search and commands · Ctrl K"
        data-tip="Quick actions · Ctrl K"
        onClick={() => open({ type: "command" })}
      >
        <Search />
        <kbd>Ctrl K</kbd>
      </button>
      <div className="now-audio">
        <SoundControls />
        <Icon
          label="Study music"
          i={Headphones}
          act={() => open({ type: "sounds" })}
        />
      </div>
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
        <button onClick={() => show({ type: "command" })}>
          <Search />
          Search and commands
        </button>
        <button onClick={() => show({ type: "alerts" })}>
          <Bell />
          Reminders{due.length ? " (" + due.length + ")" : ""}
        </button>
        <div className="row between">
          <button onClick={() => show({ type: "sounds" })}>
            <Headphones />
            Sound Studio
          </button>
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
let recent: string[] = [];
function Palette() {
  const [index, move] = useState(0);
  const rituals = useRituals();
  const { d, today, open, go, start, undo, save, mini, setMini } = useApp(),
    [q, query] = useState("");
  type Command = [string, () => void, boolean?];

  const groups: Record<string, Command[]> = {
    Pages: [
      ...pages.map((k) => [pageLabel(k), () => go(k)] as [string, () => void]),
      ...inside
        .filter((k) => k !== "Achievements" || d.settings.game)
        .map(
          (k) =>
            [
              k === "Time log" ? "Sessions (time log)" : pageLabel(k),
              () => go(k),
            ] as [string, () => void],
        ),
    ],
    Actions: [
      [
        "Add mock",
        () => {
          go("Reports");
          open({ type: "mock" });
        },
      ],
      ["Focus rituals", () => open({ type: "rituals" })],
      ["Distraction journal", () => open({ type: "journal" })],
      [
        "Capture a thought",
        () => {
          flushSync(() => go("Focus Studio"));
          document
            .querySelector<HTMLButtonElement>('.studio [data-key="c"]')
            ?.click();
        },
      ],
      ["Study replay", () => open({ type: "weekReview", date: today })],
      ["Reminders", () => open({ type: "alerts" })],
      ["New task (N)", () => open({ type: "task" })],
      ["Manual time entry (M)", () => open({ type: "entry" })],
      [
        "Next quote",
        () => {
          if (!d.settings.quotes) {
            open({ type: "settings", text: "Focus screen" });
            return;
          }
          flushSync(() => go("Focus Studio"));
          document
            .querySelector<HTMLButtonElement>('.studio [data-key="q"]')
            ?.click();
        },
      ],
      ["Change backdrop", () => open({ type: "scene" })],
      ["Ticking", () => open({ type: "sounds", text: "Ticking" })],
      [
        mini ? "Hide mini timer" : "Show mini timer",
        () => {
          open(null);
          setMini(!mini);
        },
        mini,
      ],
      ["Timer controls (Space)", () => open({ type: "quick" })],
      [
        "Sound Studio (ambient sounds and radio)",
        () => open({ type: "sounds" }),
      ],
      [
        "Playlists (Sound Studio)",
        () => open({ type: "sounds", text: "Saved" }),
      ],
      ["New playlist", () => open({ type: "record", collection: "playlists" })],
      ["Projects and subjects", () => open({ type: "library" })],
      ["Settings", () => open({ type: "settings" })],
      ["Keyboard shortcuts", () => open({ type: "shortcuts" })],
      ["Data and storage (reset and backups)", () => open({ type: "storage" })],
      ["Trash (restore deleted records)", () => open({ type: "trash" })],
      ["Undo (Ctrl Z)", () => undo()],
      ["Redo (Ctrl Shift Z)", () => undo(true)],
      ["Getting started", () => open({ type: "welcome" })],
    ],
    Library: [
      ...collections.map(
        (collection) =>
          [
            "Manage " + labels[collection],
            () => open({ type: "manage", collection }),
          ] as [string, () => void],
      ),
    ],
    Rituals: rituals.list.map((p) => [
      "Apply ritual · " + p.name,
      () => void rituals.apply(p),
    ]),
    Subjects: activeSubjects(d).map((s) => [
      "Subject · " + s.name,
      async () => {
        if (d.timer) {
          open({ type: "subject", subject: s });
          return;
        }
        if (
          await save((v) => {
            if (v.timer) throw Error("Timer already changed.");
            v.draft.subject = s.id;
            v.draft.task = "";
            delete v.draft.project;
          }, "Subject selected")
        )
          go("Focus Studio");
      },
    ]),
    "Due reviews": indexFor(d, today).ready.map((k) => [
      "Review · " + k.name,
      () => open({ type: "knowledge", id: k.id }),
    ]),
    Tasks: [
      ...d.tasks
        .filter((t) => !t.event && available(d, t))
        .map(
          (t) =>
            [
              (d.timer || t.done ? "Task · " : "Start ") + t.name,
              () => {
                if (d.timer || t.done) {
                  open({ type: "task", task: t });
                  return;
                }
                open(null);
                start({
                  ...blank,
                  task: t.id,
                  subject: t.subject,
                  tags: t.tags,
                });
              },
            ] as [string, () => void],
        ),
    ],
  };
  const term = q.trim().toLowerCase();
  function score([name]: Command) {
    const key = name.toLowerCase(),
      short = key
        .replace(/^(?:start |(?:review|subject|task|apply ritual) · )/, "")
        .replace(/ \([^)]*\)$/, "");
    const last = recent.indexOf(name);
    return (
      (term && (key === term || short === term) ? -30 : 0) +
      (last >= 0 ? last - 10 : 0) +
      (term && (short.startsWith(term) || key.startsWith(term)) ? -1 : 0)
    );
  }
  const actions = Object.values(groups)
    .flatMap((items) =>
      items
        .filter(([name]) =>
          (name === "Ticking" ? "Ticking on or off" : name)
            .toLowerCase()
            .includes(term),
        )
        .sort((a, b) => score(a) - score(b))
        .slice(0, 65),
    )
    .sort((a, b) => score(a) - score(b));
  const typed = /^(\d{1,4})\s+(.+)$/i.exec(q.trim());
  const match =
    typed &&
    activeSubjects(d).find((x) =>
      x.name.toLowerCase().startsWith(typed[2].toLowerCase()),
    );
  if (!d.timer && typed && match && +typed[1] >= 1 && +typed[1] <= 1440)
    actions.unshift([
      "Start " + typed[1] + " min of " + match.name,
      () =>
        start({
          ...blank,
          subject: match.id,
          minutes: +typed[1],
          mode: "Countdown",
        }),
    ]);
  function run(i: number) {
    const command = actions[i];
    if (!command) return;
    recent = [command[0], ...recent.filter((x) => x !== command[0])].slice(
      0,
      6,
    );
    command[1]();
  }
  useLayoutEffect(() => {
    document
      .querySelector(".commands .selected")
      ?.scrollIntoView({ block: "nearest" });
  }, [index, q]);

  return (
    <Dialog name="Quick actions">
      <input
        data-autofocus
        aria-label="Search pages, tasks and actions"
        placeholder="Search pages, tasks and actions…"
        value={q}
        onChange={(e) => {
          move(0);
          query(e.target.value);
        }}
        aria-controls="commands"
        aria-activedescendant={actions.length ? "command" + index : undefined}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === "Enter") {
            e.preventDefault();
            if (!e.repeat) run(index);
          } else if (
            actions.length &&
            ["ArrowDown", "ArrowUp"].includes(e.key)
          ) {
            e.preventDefault();
            move(
              (index + actions.length + (e.key === "ArrowDown" ? 1 : -1)) %
                actions.length,
            );
          }
        }}
      />
      <div className="choices commands" id="commands">
        {(q.trim() ? ["Results"] : ["Recent", ...Object.keys(groups)]).map(
          (group) => {
            const commands = actions
              .map((a, i) => ({ a, i }))
              .filter(
                ({ a }) =>
                  q.trim() ||
                  (recent.includes(a[0])
                    ? group === "Recent"
                    : groups[group]?.includes(a)),
              );
            return (
              !!commands.length && (
                <section key={group} className="choices" aria-label={group}>
                  <h3>{group}</h3>
                  {commands.map(({ a: [name, fn, state], i }) => {
                    const shortcut = / \((Ctrl (?:Shift )?Z|N|M|Space)\)$/.exec(
                      name,
                    );
                    return (
                      <button
                        key={i}
                        id={"command" + i}
                        className={index === i ? "selected" : ""}
                        aria-label={state === undefined ? name : undefined}
                        aria-pressed={state}
                        onClick={() => run(i)}
                      >
                        {index === i ? <CornerDownLeft /> : <ArrowUpRight />}
                        {shortcut ? name.slice(0, -shortcut[0].length) : name}
                        {shortcut && <kbd>{shortcut[1]}</kbd>}
                        {state !== undefined && (
                          <strong>{state ? "On" : "Off"}</strong>
                        )}
                      </button>
                    );
                  })}
                </section>
              )
            );
          },
        )}
        {!actions.length && (
          <Empty act={() => query("")} label="Clear search">
            No matching actions. Try another word.
          </Empty>
        )}
      </div>
    </Dialog>
  );
}
function Modals({ m }: { m: Modal }) {
  const { open, d, save, set, start, go, today, rows, stop } = useApp(),
    s = d.settings,
    x = m.subject;
  switch (m.type) {
    case "unseen": {
      const task = m.task!;
      return (
        <Dialog name={task.name}>
          <p>
            No qualifying study session yet. Finish at least one minute of focus
            to start this topic’s schedule.
          </p>
          <div className="row wrap">
            <button onClick={() => open({ type: "task", task })}>
              Edit task
            </button>
            <button
              className="primary"
              disabled={!!d.timer}
              onClick={() => {
                start({
                  ...blank,
                  subject: task.subject,
                  task: task.id,
                  tags: task.tags,
                });
                go("Focus Studio");
              }}
            >
              Start study
            </button>
          </div>
        </Dialog>
      );
    }
    case "knowledge":
      return <TopicDialog key={m.id} id={m.id!} />;
    case "revision-settings":
      return <RevisionSettings />;
    case "revision-subjects":
      return <SubjectsDialog />;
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
    case "shortcuts":
      return <Shortcuts />;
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
      return (
        <TaskEditor
          selectOnSave={m.selectOnSave}
          task={
            m.task?.flex
              ? (d.tasks.find((t) => t.id === m.task!.id) ?? m.task)
              : m.task || newTask(m.date || today)
          }
        />
      );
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
          {!d.tasks.some((t) =>
            t.project !== undefined
              ? t.project === p.id
              : subjects.has(t.subject),
          ) && (
            <Empty
              label={subjects.size ? "New task" : "New subject"}
              act={() =>
                subjects.size
                  ? open({
                      type: "task",
                      task: newTask(today, [...subjects][0]),
                    })
                  : open({
                      type: "subject",
                      subject: {
                        id: uid(),
                        name: "",
                        project: p.id,
                        color: colorsFor(s.theme).accent,
                        icon: "Book",
                        fav: false,
                        target: 0,
                        archived: false,
                      },
                    })
              }
            >
              {subjects.size
                ? "No tasks in this project."
                : "Add a subject to start planning tasks."}
            </Empty>
          )}
          {d.tasks
            .filter((t) =>
              t.project !== undefined
                ? t.project === p.id
                : subjects.has(t.subject),
            )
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
              focused
            </h3>
            <h3>Tasks</h3>
            {!d.tasks.some((t) => t.subject === x.id) && (
              <p>No tasks yet. Choose Task to add one.</p>
            )}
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
    case "journal":
      return <ThoughtJournal />;
    case "rituals":
      return <Rituals />;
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
        <Dialog name="More for today">
          <TodayMore />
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
            <h3>Appearance</h3>
            <Appearance pick={(theme) => set({ theme })} />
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
                      ? "Reminder, " + t.remind.replace("T", " ")
                      : "Due, " + format(t.due)}
                  </small>
                </div>
              ))
          ) : (
            <Empty label="New task" act={() => open({ type: "task" })}>
              No upcoming reminders. Add one to a task.
            </Empty>
          )}
          <p>In-app reminders work while The Stoic is open.</p>
        </Dialog>
      );
    case "reset":
    case "confirm":
      return (
        <Dialog name={m.type === "reset" ? "Reset timer?" : m.id + "?"}>
          <p>
            {m.text ||
              (d.timer
                ? "Elapsed time moves to Trash. The timer and notes are cleared."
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
              {m.type === "reset" ? "Reset timer" : m.id}
            </button>
          </footer>
        </Dialog>
      );
    case "weekReview":
      return <WeekReview />;
    case "complete":
      if (m.finished?.timer.kind === "Focus")
        return (
          <Dialog name="Session saved">
            <Recap />
          </Dialog>
        );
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
          "[data-tip], :is(.heat, .timeline, .month, .streakdays) button[aria-label], button.icon[aria-label]",
        );
      if (!target || target.matches(":disabled,.dialoghead .icon"))
        return clear();
      if (e.type === "focusin" && !target.matches(":focus-visible"))
        return clear();
      const r = target.getBoundingClientRect(),
        text = target.dataset.tip || target.getAttribute("aria-label"),
        above = r.y > 96;
      if (!text) return clear();
      show({
        text,
        x: Math.max(
          Math.min(125, innerWidth / 2),
          Math.min(innerWidth - 125, r.x + r.width / 2),
        ),
        y: above ? r.y - 6 : r.bottom + 6,
        above,
        dialog: target.closest("dialog"),
      });
    }
    document.addEventListener("pointerover", inspect);
    document.addEventListener("scrub", inspect);
    document.addEventListener("pointerup", clear);
    document.addEventListener("pointercancel", clear);
    document.addEventListener("focusin", inspect);
    document.addEventListener("focusout", clear);
    document.documentElement.addEventListener("pointerleave", clear);
    document.addEventListener("scroll", clear, true);
    document.addEventListener("pointerdown", clear);
    document.addEventListener("keydown", clear);
    return () => {
      document.removeEventListener("pointerover", inspect);
      document.removeEventListener("scrub", inspect);
      document.removeEventListener("pointerup", clear);
      document.removeEventListener("pointercancel", clear);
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
function App({ initial, created }: { initial: Data; created: boolean }) {
  const [first, welcome] = useState(created);
  const [options, requestOptions] = useState(0);
  const [d, render] = useState(initial),
    current = useRef(d),
    queue = useRef(Promise.resolve()),
    [page, route] = useState<Page>("Focus Studio"),
    indicator = useRef<IndicatePage>(null),
    visit = useRef(0),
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
  useEffect(() => {
    if (!mini) requestOptions(0);
  }, [mini]);
  const today = day(now),
    t = d.timer,
    s = d.settings,
    rows = useMemo(
      () => (t ? [...d.entries, ...live(d, now)] : d.entries),
      [d, t ? now : 0],
    );
  const [queueVisit, resetQueue] = useState(0);
  useAgenda(d, rows, today, now, (action, task) => {
    if (modal && modal.type !== "complete") {
      toast("Close the open dialog to continue.");
      return;
    }
    if (modal?.type === "complete") open(null);
    if (action === "reviews") resetQueue((n) => n + 1);
    go(
      action === "reviews"
        ? "Revision"
        : action === "session"
          ? "Focus Studio"
          : "Today",
    );
    if (action === "task" && task) open({ type: "task", task });
  });
  const accentStyle = useMemo(
    () =>
      customColors(
        s,
        page === "Focus Studio" && d.wallpapers.ground === "Black",
      ) as React.CSSProperties | undefined,
    [s.theme, s.accent, page, d.wallpapers.ground],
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
          "knowledge",
          "revision-settings",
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
      const root = document.documentElement;
      root.classList.add("changing-theme");
      void document
        .startViewTransition(() => flushSync(() => render(current.current)))
        .finished.finally(() => root.classList.remove("changing-theme"));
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
            // Startup retries pending cleanup and shows a notice if it fails again.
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
  // Reflow missed flexible blocks once per minute at most. Never touch the live timer.
  const planMinute = Math.floor(now / MIN);
  useEffect(() => {
    if (!d.revision.autoPlan || t || modal) return;
    if (
      d.revision.planDate !== today ||
      d.tasks.some(
        (x) =>
          x.flex &&
          !x.flex.locked &&
          x.flex.start + x.flex.minutes * MIN <= now &&
          !x.at &&
          !x.event &&
          !x.series &&
          !x.next &&
          x.repeat === "Never",
      )
    )
      void save(() => {}, "Missed blocks replanned");
  }, [planMinute, today]);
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
    message("");
    const sequence = ++visit.current;
    if (
      page !== p &&
      s.motion &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches &&
      document.startViewTransition &&
      page !== "Focus Studio" &&
      p !== "Focus Studio"
    ) {
      indicator.current?.(p);
      document.startViewTransition(() => {
        if (visit.current === sequence)
          flushSync(() => {
            indicator.current?.();
            route(p);
          });
      });
    } else {
      indicator.current?.();
      route(p);
    }
    if (modal?.type !== "complete") open(null);
    window.scrollTo(0, 0);
  }
  const start: Context["start"] = (patch = {}, revising = false) => {
    unlock();
    const stamp = Date.now();
    tick(stamp);
    lastInput.current = stamp;
    open(null);
    const started = save(
      (v) => {
        if (v.timer?.id !== t?.id) throw Error("Timer already changed.");
        begin(v, stamp, patch, revising);
      },
      t ? "Previous session saved, Timer started" : "Timer started",
    );
    onStart(started);
    if (
      revising ||
      page === "Today" ||
      page === "Analytics" ||
      modal?.finished ||
      modal?.type === "command"
    )
      void started.then((ok) => {
        if (ok) go("Focus Studio");
      });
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
      if (
        v.timer?.id !== t.id ||
        v.timer.limit !== t.limit ||
        v.timer.from !== t.from
      )
        throw Error("Timer already changed.");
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
    if (auto || t.kind === "Focus" || (flow && !rest)) {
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
      if (
        (modal && !["quick", "review", "reset"].includes(modal.type)) ||
        (document.querySelector("dialog[open]") && !modal)
      ) {
        toast(duration(used) + " saved to Sessions");
        return;
      }
      open({
        type: "complete",
        finished: { timer: t, used, auto },
        id: rest ? "break" : "focus",
        text:
          duration(used) +
          ", " +
          t.kind +
          (action && !rest ? ", " + minutes + "m break available" : ""),
        action,
      });
    } else {
      setModal(null);
      toast(duration(used) + " saved to Sessions");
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
        document.title = display(current.current, at) + ", The Stoic";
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
    desktopBridge?.addEventListener("message", windowVisibility);
    return () => {
      desktopBridge?.removeEventListener("message", wake);
      desktopBridge?.removeEventListener("message", windowVisibility);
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
      ? display(d, now) + ", The Stoic"
      : "The Stoic, " + pageLabel(page);
    const summary = d.revision.reminder;
    if (
      summary &&
      !modal &&
      !t &&
      new Date(now).toTimeString().slice(0, 5) >= summary
    ) {
      const n = indexFor(d, today).ready.length;
      if (n)
        once("revision-" + today, async () => {
          if (!(await claimReminder("", today).catch(() => true))) return;
          try {
            if (localStorage.getItem("stoic-revision-summary") === today)
              return;
            localStorage.setItem("stoic-revision-summary", today);
          } catch {}
          toast(
            "Revision · " +
              n +
              (n === 1 ? " topic" : " topics") +
              " ready to revisit",
          );
        });
    }
    // An opted-in idle cutoff must also win over countdown expiry after sleep.
    if (
      t?.from &&
      t.task &&
      t.kind === "Focus" &&
      s.idle > 0 &&
      Math.min(now, endAt(t)) - Math.max(t.from, lastInput.current) >=
        s.idle * MIN
    ) {
      const cut = Math.max(t.from, lastInput.current);
      once(
        t.id + "idle" + t.from,
        () =>
          void save((v) => {
            if (v.timer?.id === t.id && v.timer.from === t.from) {
              v.timer.parts = parts(v.timer, cut);
              v.timer.from = 0;
            }
          }, "Paused at last input · idle time excluded"),
      );
      return;
    }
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
        once(task.id + task.remind, () => {
          void claimReminder(task.id, task.remind!)
            .then((show) => {
              if (show) toast("Reminder, " + task.name);
            })
            .catch(() => toast("Reminder, " + task.name));
        });
  }, [Math.floor(now / 1000), t, page]);
  useEffect(() => {
    if (cleanupDeferred)
      toast("Download or layout cleanup is pending. Reopen the app to retry.");
    const scheduled = () =>
      void runBackup(() => current.current)
        .then((warning) => {
          if (warning) toast("Check scheduled backups in Data and storage.");
        })
        .catch(() => toast("Backup unavailable. Check Data and storage."));
    scheduled();
    const check = () => {
      scheduled();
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
      if (first || e.defaultPrevented || e.isComposing || e.altKey) return;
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
      if (
        !e.shiftKey &&
        e.ctrlKey !== e.metaKey &&
        e.key.toLowerCase() === "k"
      ) {
        e.preventDefault();
        open({ type: "command" });
        return;
      }
      if (page === "Focus Studio" && !e.altKey && !e.ctrlKey && !e.metaKey) {
        const shortcut = e.key.toLowerCase();
        if (["f", "s", "b", "q", "c", "r"].includes(shortcut)) {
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
    () => ({
      options,
      ...miniState(
        d,
        colors,
        modal?.type === "complete"
          ? modal.action && modal.id === "focus"
            ? "break"
            : "finished"
          : modal?.type === "review"
            ? "return"
            : modal
              ? "blocked"
              : "",
      ),
    }),
    [d, modal, colors, options],
  );
  function transport(command: string) {
    if (busy.current || current.current.rev !== d.rev) return;
    const toggle = command === "toggle " + d.rev;
    if (command === "reset " + d.rev && t && !modal) {
      void save(
        (v) => {
          if (v.timer?.id !== t.id || v.timer.from !== t.from)
            throw Error("Timer already changed.");
          discard(v, Date.now());
          Object.assign(v.draft, { description: "", notes: "", title: "" });
        },
        "Timer reset",
        true,
      );
      return;
    }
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
    if (!floating) desktopBridge?.postMessage("mini-hide");
  }, [floating]);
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
        miniOptions: () => {
          requestOptions(Date.now());
          void pop(true);
        },
        snapshot,
        radio,
      }}
    >
      <div
        data-page={sectionFor(page)}
        data-view={page}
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
        data-drawn={isScene(s.scene) || !!landscape(s.scene) || undefined}
        data-landscape={landscape(s.scene)?.season}
        style={accentStyle}
      >
        <SoundStudio>
          <Environment />
          {first ? (
            <FirstRun done={() => welcome(false)} />
          ) : (
            <>
              <Tooltips key={"tips-" + page} />
              <Navigation ref={indicator} />
              {page === "Focus Studio" ? (
                <FocusScreen />
              ) : (
                <MovingRows
                  revision={d.rev}
                  motion={
                    s.motion &&
                    (page === "Calendar" ||
                      page === "Tasks" ||
                      page === "Today")
                  }
                  key={sectionFor(page)}
                >
                  {page === "Today" ? (
                    <Today />
                  ) : page === "Tasks" ? (
                    <Planner />
                  ) : page === "Calendar" ? (
                    <Calendar />
                  ) : page === "Revision" ? (
                    <Suspense fallback={<p role="status">Opening revision…</p>}>
                      <Revision key={queueVisit} />
                    </Suspense>
                  ) : (
                    <ProgressPage />
                  )}
                </MovingRows>
              )}
              {pip &&
                !radio.host &&
                mini &&
                createPortal(
                  <BrowserTimer
                    state={snapshot}
                    host={pip}
                    send={(command) => {
                      if (command === "restore") {
                        window.focus();
                        if (!modal || modal.type === "complete")
                          go("Focus Studio");
                        void pop(false);
                      } else if (command === "close") void pop(false);
                      else if (command === "expand" || command === "collapse") {
                        try {
                          pip.resizeBy(
                            0,
                            (command === "expand" ? 248 : 108) -
                              pip.innerHeight,
                          );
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
            </>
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
  const [keys, setKeys] = useState<number[]>(),
    [pending, ask] = useState<{ value: Snapshot; name: string }>(),
    [error, setError] = useState("");
  useEffect(() => {
    backups()
      .then(setKeys)
      .catch(() =>
        setError("Check browser storage permissions and available space."),
      );
  }, []);
  async function restore(source: Promise<Snapshot>, name: string) {
    setError("");
    try {
      ask({ value: await source, name });
    } catch {
      setError("This copy could not be read. Choose another backup.");
    }
  }
  async function replace(value: Snapshot) {
    ask(undefined);
    try {
      await recoverSnapshot({ ...value, expectedDamaged: true });
      channel?.postMessage("reload");
      location.reload();
    } catch {
      setError("This copy could not be restored. Try another backup.");
    }
  }
  return (
    <div className="app fallback" data-theme={recoveryTheme()}>
      {pending && (
        <Dialog name="Restore workspace?" dismiss={() => ask(undefined)}>
          <p>
            “{pending.name}” will replace the entire workspace, including
            settings and Trash.
          </p>
          <BackupPreview copy={pending.value} />
          <footer className="row">
            <button onClick={() => ask(undefined)}>Cancel</button>
            <button className="primary" onClick={() => replace(pending.value)}>
              Restore backup
            </button>
          </footer>
        </Dialog>
      )}
      <section className="stack recovery">
        <h2>Recover your workspace</h2>
        <p>
          The Stoic couldn’t read the latest save. You can retry or restore a
          previous copy.
        </p>
        <button className="primary" onClick={() => location.reload()}>
          Retry
        </button>
        {keys?.length === 0 && (
          <p>
            No local snapshots are available. Choose a backup from this device.
          </p>
        )}
        {keys?.map((key) => (
          <button
            key={key}
            onClick={() =>
              restore(snapshot(key), new Date(key).toLocaleString())
            }
          >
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
              e.target.value = "";
              if (f) void restore(readBackup(f), f.name);
            }}
          />
        </label>
        {error && <p role="alert">{error}</p>}
      </section>
    </div>
  );
}
const root = createRoot(document.getElementById("root")!);
let created = false;
load(() => {
  created = true;
})
  .then((data) =>
    root.render(
      <Boundary>
        <App initial={data} created={created} />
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
