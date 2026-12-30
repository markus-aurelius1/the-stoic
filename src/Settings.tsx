import { useState, useRef, type ReactNode } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Search,
  Palette,
  Mountain,
  Timer,
  Headphones,
  Target,
  Database,
  Info,
} from "lucide-react";
import {
  useApp,
  Dialog,
  Empty,
  Field,
  Check,
  Choice,
  type Modal,
} from "./ui.tsx";
import { themes, type Settings, type Data } from "./model.ts";
import { colorsFor, customColors } from "./appearance.ts";
import { sceneName } from "./wallpaper.ts";
import { desktopBridge } from "./miniState.ts";

import { resetLabels, type Reset } from "./management.ts";
import { version } from "../package.json";
import licence from "../LICENSE?raw";
import notices from "../NOTICES.txt?raw";
import "./settings.css";

export function Appearance({ pick }: { pick: (theme: string) => void }) {
  const { theme: value, accent } = useApp().d.settings;
  return (
    <div className="swatches" role="group" aria-label="Appearance">
      {themes.map((theme) => (
        <button
          type="button"
          key={theme}
          data-theme={theme}
          style={customColors({ theme, accent }) as React.CSSProperties}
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
  );
}

export function FirstRun({ done }: { done: () => void }) {
  const { set, save, notice } = useApp(),
    [name, change] = useState(""),
    [busy, wait] = useState(false);
  return (
    <main className="first-run">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          wait(true);
          if (
            !name.trim() ||
            (await save((v) => {
              v.settings.name = name.trim();
            }, "Name saved"))
          )
            done();
          else wait(false);
        }}
      >
        <img
          className="welcome-mark"
          width="68"
          height="68"
          alt=""
          src="/icon.svg"
        />
        <h1>The Stoic</h1>
        <p>Choose your appearance</p>
        <Appearance pick={(theme) => set({ theme })} />
        <Field name="Your name (optional)" value={name} on={change} autoFocus />
        <button className="primary" disabled={busy}>
          Start
        </button>
        {notice && <p role="status">{notice}</p>}
      </form>
    </main>
  );
}

export function Shortcuts() {
  return (
    <Dialog name="Keyboard shortcuts">
      <div className="shortcuts">
        {Object.entries({
          "Ctrl K": "Quick actions",
          Space: "Start or pause",
          N: "New task",
          M: "Add time",
          "Ctrl Z": "Undo",
          "Ctrl Shift Z": "Redo",
          Escape: "Close",
          F: "Full screen in Focus",
          S: "Sound in Focus",
          B: "Backdrop in Focus",
          Q: "Next quote in Focus",
          C: "Capture a thought in Focus",
          R: "Focus rituals",
        }).map(([key, text]) => (
          <div className="row between line" key={key}>
            {text}
            <kbd>{key}</kbd>
          </div>
        ))}
      </div>
    </Dialog>
  );
}

function Sources() {
  const [books, show] = useState<string[]>([]);
  return (
    <details
      onToggle={(e) => {
        if (e.currentTarget.open && !books.length)
          void import("./quotes.json")
            .then((m) => show(m.default.sources.map((s) => s.title)))
            .catch(() => show(["Close and reopen Settings to try again."]));
      }}
    >
      <summary>Quotation sources</summary>
      <p>Some historical attributions are uncertain.</p>
      {books.map((book) => (
        <p key={book}>{book}</p>
      ))}
    </details>
  );
}

const rotation = {
  Off: "Never",
  "New session": "Each session",
  Interval: "On a schedule",
  "Time of day": "Time of day",
};
const sections = [
  "Appearance",
  "Focus screen",
  "Timer",
  "Sound",
  "Goals and days off",
  "Your data",
  "About",
];
type Row = { name: string; control: ReactNode; hint?: string };
const row = (name: string, control: ReactNode, hint?: string): Row => ({
  name,
  control,
  hint,
});
export function Preferences() {
  const {
      d,
      open,
      save,
      set: commit,
      mini,
      setMini,
      miniOptions,
      modal,
    } = useApp(),
    [section, visit] = useState(modal?.text || ""),
    [query, search] = useState(""),
    [s, local] = useState(d.settings);
  const results = useRef<HTMLDivElement>(null),
    menu = useRef<HTMLDivElement>(null);
  const p = d.wallpapers;
  function set(patch: Partial<Settings>) {
    local((v) => ({ ...v, ...patch }));
    commit(patch);
  }
  function wall(patch: Partial<typeof p>) {
    void save((v) => Object.assign(v.wallpapers, patch));
  }
  const link = (name: string, label: string, m: Modal, hint?: string) =>
    row(
      name + " " + label,
      <div className="setting-link">
        <span>{name}</span>
        <button onClick={() => open(m)}>
          {label}
          <ChevronRight />
        </button>
      </div>,
      hint,
    );
  const choice = (
    name: string,
    value: string,
    items: readonly string[],
    on: (x: string) => void,
    hint?: string,
  ) =>
    row(
      name + " " + items.join(" "),
      <Choice {...{ name, value, items, on }} />,
      hint,
    );
  const check = (name: string, value: boolean, on: (x: boolean) => void) =>
    row(name, <Check {...{ name, value, on }} />);
  const data = (name: string, label: string, id: string, hint?: string) =>
    link(name, label, { type: "storage", id }, hint);
  const groups: Row[][] = [
    [
      row(
        "Appearance theme light dark OLED pastel cozy minimal",
        <Appearance pick={(theme) => set({ theme })} />,
      ),
      row(
        "Accent colour default",
        <div className="setting-link">
          <label>
            Accent
            <input
              type="color"
              value={s.accent || colorsFor(s.theme).accent}
              onChange={(e) => set({ accent: e.target.value })}
            />
          </label>
          <button
            disabled={!s.accent}
            onClick={() => set({ accent: undefined })}
          >
            Use the default
          </button>
        </div>,
      ),
      check("Motion effects", s.motion, (motion) => set({ motion })),
      row(
        "Your name",
        <Field
          name="Your name"
          value={s.name}
          on={(name) => set({ name })}
          placeholder="Optional"
        />,
      ),
      row(
        "Workspace",
        <Field
          name="Workspace"
          value={s.workspace}
          on={(workspace) => set({ workspace })}
        />,
      ),
      link("Today", "Choose widgets", { type: "widgets" }),
    ],
    [
      link(
        "Backdrop",
        sceneName(s.scene),
        { type: "scene" },
        "Landscapes, images and video",
      ),
      choice(
        "Amount",
        p.amount,
        ["Light", "Medium", "Heavy"],
        (amount) => wall({ amount: amount as typeof p.amount }),
        "Effect intensity",
      ),
      choice(
        "Background colour",
        p.ground === "Black" ? "Always black" : "Match appearance",
        ["Match appearance", "Always black"],
        (x) => wall({ ground: x === "Always black" ? "Black" : "Appearance" }),
      ),
      choice(
        "Change backdrop",
        rotation[p.rotation],
        Object.values(rotation),
        (x) =>
          wall({
            rotation: (Object.keys(rotation) as (keyof typeof rotation)[]).find(
              (k) => rotation[k] === x,
            ),
          }),
      ),
      ...(p.rotation === "Interval"
        ? [
            choice(
              "Backdrop interval",
              p.minutes + " min",
              [1, 5, 15, 30, 60, 120].map((n) => n + " min"),
              (x) => wall({ minutes: parseInt(x) }),
            ),
          ]
        : []),
      ...(p.rotation !== "Off"
        ? [
            choice(
              "Rotate through",
              p.pool,
              ["All", "Current season", "Favourites"],
              (pool) => wall({ pool }),
            ),
          ]
        : []),
      link(
        "Picture adjustments",
        "Adjust",
        { type: "scene", text: "Adjust" },
        "Position, brightness, contrast, saturation and blur",
      ),
      link("Saved environments", "Environments", {
        type: "scene",
        text: "Environments",
      }),
      choice(
        "Clock style",
        s.flip ? "Flip clock" : "Digital",
        ["Digital", "Flip clock"],
        (x) => set({ flip: x === "Flip clock" }),
      ),
      choice(
        "Quotes",
        !d.settings.quotes
          ? "Off"
          : d.quotes.pool === "Focus"
            ? "For focus"
            : "Full library",
        ["Off", "For focus", "Full library"],
        (x) => {
          void save((v) => {
            v.settings.quotes = x !== "Off";
            if (v.settings.quotes)
              v.quotes.pool = x === "For focus" ? "Focus" : "Full";
          }, "Quotes updated");
        },
      ),
      choice(
        "Quote interval",
        d.quotes.every ? d.quotes.every + " minutes" : "Only when I ask",
        ["5 minutes", "10 minutes", "20 minutes", "Only when I ask"],
        (x) => {
          void save((v) => {
            v.quotes.every = (parseInt(x) || 0) as Data["quotes"]["every"];
          }, "Quote interval updated");
        },
      ),
      check("Fade controls while running", s.fade, (fade) => set({ fade })),
    ],
    [
      link("Revision schedule and reminders", "Revision settings", {
        type: "revision-settings",
      }),
      link("Timer mode and length", "Timer settings", { type: "timer" }),
      link("Break lengths and rounds", "Pomodoro", {
        type: "timer",
        text: "Pomodoro",
      }),
      link("Timer presets", "Manage presets", {
        type: "manage",
        collection: "presets",
      }),
      ...(["reminder", "idle"] as const).map((key, i) => {
        const name = i ? "Inactivity check (min)" : "Timer reminder (min)";
        return row(
          name,
          <Field
            name={name}
            type="number"
            min={0}
            value={s[key]}
            on={(x) => set({ [key]: Math.max(0, +x) })}
          />,
          i
            ? "Task focus pauses at the last input in this tab. Set to zero to turn off."
            : "Reminders appear while the app is open. Set to zero to turn off.",
        );
      }),
      choice(
        "When I switch to another app",
        s.follow ? "Show the mini timer" : "Do nothing",
        ["Show the mini timer", "Do nothing"],
        (x) => set({ follow: x === "Show the mini timer" }),
        desktopBridge
          ? undefined
          : "In a browser, the mini timer opens when a timer starts.",
      ),
      ...(desktopBridge
        ? [
            row(
              "Daily agenda desktop widget",
              <div className="setting-link">
                Daily agenda
                <button
                  onClick={() => {
                    open(null);
                    desktopBridge?.postMessage("agenda-show");
                  }}
                >
                  Show agenda
                </button>
              </div>,
              "Task names start hidden. Pinning yields to the mini timer and full screen.",
            ),
          ]
        : []),
      row(
        "Mini timer show hide",
        <div className="setting-link">
          Mini timer
          <button
            onClick={() => {
              open(null);
              setMini(!mini);
            }}
          >
            {mini ? "Hide mini timer" : "Show mini timer"}
          </button>
        </div>,
      ),
      row(
        "Mini timer options opacity always on top fade controls when idle",
        <div className="setting-link">
          Mini timer options
          <button
            onClick={() => {
              open(null);
              miniOptions();
            }}
          >
            Open options
            <ChevronRight />
          </button>
        </div>,
        desktopBridge
          ? "Pin, opacity and control visibility"
          : "Fade controls when idle. Opacity and always on top are in the Windows app.",
      ),
    ],
    [
      link("Master volume and layer levels", "Mixer", {
        type: "sounds",
        text: "Mixer",
      }),
      link("Ticking volume and breaks", "Ticking", {
        type: "sounds",
        text: "Ticking",
      }),
      link("Timer completion sound", "Alarm", {
        type: "sounds",
        text: "Alarm",
      }),
      link(
        "Focus start and break audio",
        "Sound settings",
        { type: "sounds", text: "Settings" },
        "Choose a soundscape or mix and manage offline pack downloads.",
      ),
      link(
        "Ambience, radio and music",
        "Sound Studio",
        { type: "sounds" },
        "Mixes, playlists and playback settings.",
      ),
    ],
    [
      link(
        "Study targets",
        "Study goals",
        { type: "targets" },
        "Daily, weekly, monthly and yearly hours.",
      ),
      row(
        "Days off rest days",
        <div>
          <h3>Days off</h3>
          <div className="row wrap">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day, i) => (
              <button
                key={day}
                aria-pressed={s.rest.includes(i)}
                className={s.rest.includes(i) ? "selected" : ""}
                onClick={() =>
                  set({
                    rest: s.rest.includes(i)
                      ? s.rest.filter((x) => x !== i)
                      : [...s.rest, i],
                  })
                }
              >
                {day}
              </button>
            ))}
          </div>
        </div>,
      ),
      check("This season and achievements", s.game, (game) => set({ game })),
      row(
        "Monthly session challenge",
        <Field
          name="Monthly session challenge"
          type="number"
          min={0}
          value={s.challenge}
          on={(x) => set({ challenge: Math.max(0, +x) })}
        />,
        "Set to zero to turn off.",
      ),
      link("Goals and milestones", "Manage goals", {
        type: "manage",
        collection: "goals",
      }),
      link("Habits", "Manage habits", { type: "manage", collection: "habits" }),
    ],
    [
      data("Restore", "Choose a backup", "restore"),
      data("Automatic snapshots", "View snapshots", "snapshots"),
      link(
        "Deleted records",
        "Trash (" + d.trash.length + ")",
        { type: "trash" },
        "Restore items or set automatic cleanup.",
      ),
      data(
        "Storage",
        "Data and storage",
        "storage",
        "Schedule folder backups, download archives or export CSV.",
      ),
      data("Edit history", "Undo and redo", "edits"),
      link("Library", "Manage records", { type: "manage" }),
      link("Projects and subjects", "Projects & subjects", { type: "library" }),
      link(
        "Preference profiles",
        "Manage profiles",
        { type: "manage", collection: "profiles" },
        "Save custom themes and settings.",
      ),
      row("Resets", <h3>Resets</h3>),
      ...(Object.keys(resetLabels) as Reset[]).map((k) => {
        const label = resetLabels[k][0];
        return row(
          "Reset " + label,
          <button
            className="danger"
            onClick={() => open({ type: "storage", reset: k })}
          >
            {k === "factory" ? label : "Reset " + label.toLowerCase()}
          </button>,
        );
      }),
    ],
    [
      row(
        "Version The Stoic",
        <div className="setting-link">
          The Stoic<span>Version {version}</span>
        </div>,
      ),
      row(
        "Credits",
        <details>
          <summary>Credits</summary>
          <p>
            Icons by Lucide. Type set in Inter and Manrope. Field recordings
            from Freesound.
          </p>
          <p>
            Meditation Impromptu 01–03 by Kevin MacLeod (incompetech.com), CC BY
            4.0. Filtered, normalised and re-encoded.
          </p>
        </details>,
      ),
      row("Quotation sources books quotes", <Sources />),
      row(
        "Licences",
        <details>
          <summary>Licences</summary>
          <pre>{licence + "\n" + notices}</pre>
        </details>,
      ),
      link("Keyboard shortcuts", "View shortcuts", { type: "shortcuts" }),
      link("Help", "Getting started", { type: "welcome" }),
      link("Navigation", "Workspace menu", { type: "more" }),
    ],
  ];
  const q = query.trim().toLowerCase();
  const matches = groups.map((group, i) =>
    group.filter((r) =>
      q
        .split(/\s+/)
        .every((word) =>
          [sections[i], r.name, r.hint].join(" ").toLowerCase().includes(word),
        ),
    ),
  );
  return (
    <Dialog name="Settings" wide>
      <div className="preferences" data-detail={!!section || !!q}>
        <label className="settings-search">
          <Search size={18} />
          <input
            data-autofocus={
              matchMedia("(min-width:760px)").matches || undefined
            }
            type="search"
            aria-label="Search settings"
            placeholder="Search settings"
            value={query}
            onChange={(e) => {
              search(e.target.value);
              results.current?.scrollTo(0, 0);
            }}
          />
        </label>
        <div className="settings-menu choices" ref={menu}>
          {sections.map((item, i) => {
            const Glyph = [
              Palette,
              Mountain,
              Timer,
              Headphones,
              Target,
              Database,
              Info,
            ][i];
            return (
              <button
                key={item}
                aria-current={
                  !q && item === (section || sections[0]) ? "true" : undefined
                }
                onClick={() => {
                  visit(item);
                  search("");
                  requestAnimationFrame(() => {
                    results.current?.scrollTo(0, 0);
                    results.current?.focus();
                  });
                }}
              >
                <Glyph className="pref-icon" />
                {item}
                <ChevronRight />
              </button>
            );
          })}
        </div>
        <div ref={results} tabIndex={-1} className="settings-results">
          <button
            className="settings-back plain"
            onClick={() => {
              visit("");
              search("");
              requestAnimationFrame(() =>
                menu.current
                  ?.querySelectorAll("button")
                  [Math.max(0, sections.indexOf(section))]?.focus(),
              );
            }}
          >
            <ChevronLeft />
            Back
          </button>
          {matches.map((rows, i) =>
            rows.length && (q || sections[i] === (section || sections[0])) ? (
              <section key={sections[i]}>
                <h3>{sections[i]}</h3>
                {rows.map((r) => (
                  <div className="setting-row" key={r.name}>
                    {r.control}
                    {r.hint && <small>{r.hint}</small>}
                  </div>
                ))}
              </section>
            ) : null,
          )}
          {!matches.some((rows) => rows.length) && (
            <Empty act={() => search("")} label="Clear search">
              No settings match. Try a shorter search.
            </Empty>
          )}
        </div>
      </div>
    </Dialog>
  );
}
