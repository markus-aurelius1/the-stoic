import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  Maximize,
  Minimize,
  NotebookPen,
  Pause,
  PictureInPicture2,
  Play,
  Shuffle,
  Square,
  Volume2,
} from "lucide-react";
import { useApp, Icon } from "./ui.tsx";
import { SoundControls } from "./SoundStudio.tsx";
import { BackdropButton, ToolPanel } from "./Backdrop.tsx";
import { progress } from "./backdrop.ts";
import { desktopBridge } from "./miniState.ts";
import {
  display,
  endAt,
  limit,
  subjectName,
  MIN,
  type Draft,
} from "./model.ts";
import {
  editTime,
  lengthLabel,
  numerals,
  parseTime,
  typedTime,
} from "./focusTime.ts";
import { createSettle } from "./settle.ts";
import { isScene, scenes } from "./snow.ts";

function useIdle(active: boolean) {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    if (!active) return;
    let timeout: number;
    // WebView2 can resend the same pointer location after a layout change.
    let x: number | undefined, y: number | undefined;
    function wake(event?: Event) {
      if (event?.type === "pointermove" && event instanceof PointerEvent) {
        if (event.screenX === x && event.screenY === y) return;
        x = event.screenX;
        y = event.screenY;
      }
      setIdle(false);
      clearTimeout(timeout);
      timeout = window.setTimeout(() => {
        if (
          !document.querySelector(
            ".topbar:focus-within,.studiofoot:focus-within,.modes:focus-within,.backdrop-panel,dialog[open]",
          )
        )
          setIdle(true);
      }, 4000);
    }
    const events = [
      "pointermove",
      "pointerdown",
      "keydown",
      "focusin",
      "focusout",
      "wheel",
      "fullscreenchange",
    ];
    events.forEach((name) =>
      window.addEventListener(name, wake, { capture: true, passive: true }),
    );
    wake();
    return () => {
      clearTimeout(timeout);
      events.forEach((name) => window.removeEventListener(name, wake, true));
      setIdle(false);
    };
  }, [active]);
  return active && idle;
}

function Caps() {
  const { d } = useApp(),
    ref = useRef<HTMLCanvasElement>(null),
    { flip, motion } = d.settings;
  const timer = useRef(d.timer);
  timer.current = d.timer;
  useEffect(() => {
    const canvas = ref.current!,
      host = canvas.parentElement!,
      renderer = createSettle(canvas),
      media = matchMedia("(prefers-reduced-motion: reduce)");
    let cancelled = false,
      timeout: number;
    function draw() {
      if (cancelled) return;
      const css = getComputedStyle(canvas);
      const falling = renderer.draw(
        Array.from(host.querySelectorAll<HTMLElement>("[data-place]")),
        {
          now: performance.now(),
          depth: progress(timer.current ?? undefined, Date.now()),
          still: !motion || media.matches,
          flip,
          color: css.getPropertyValue("--flake").trim(),
          under: css.getPropertyValue("--flake-under").trim(),
        },
      );
      timeout = window.setTimeout(draw, falling ? 34 : 1000);
    }
    function reset() {
      renderer.clear();
    }
    document.fonts.addEventListener("loadingdone", reset);
    void document.fonts.ready.then(draw);
    return () => {
      cancelled = true;
      clearTimeout(timeout);
      document.fonts.removeEventListener("loadingdone", reset);
      renderer.clear();
    };
  }, [d.timer?.id, motion, flip]);
  return <canvas aria-hidden ref={ref} className="caps" />;
}

function Digit({ char, place }: { char: string; place: number }) {
  const last = useRef(char);
  useLayoutEffect(() => {
    last.current = char;
  }, [char]);
  return (
    <span
      className={char === ":" ? "colon" : "number"}
      data-place={place >= 3 && char !== ":" ? place : undefined}
    >
      <span
        key={char}
        className={last.current === char ? undefined : "changed"}
      >
        {char}
      </span>
    </span>
  );
}

const quotes = {
  begin: [
    ["Press on! a better fate awaits thee.", "Victor Hugo"],
    [
      "No man is born into the world, whose work Is not born with him.",
      "James Russell Lowell",
    ],
  ],
  work: [
    [
      "Unless a tree has borne blossoms in spring, you will vainly look for fruit on it in autumn.",
      "Augustus William Hare",
    ],
    ["To do two things at once is to do neither.", "Publilius Syrus"],
  ],
  rest: [
    ["The noblest mind the best contentment has.", "Edmund Spenser"],
    ["For life is not to live, but to be well.", "Martial"],
  ],
  done: [
    [
      "Wisdom is ofttimes nearer when we stoop than when we soar.",
      "William Wordsworth",
    ],
    [
      "Our acts make or mar us,—we are the children of our own deeds.",
      "Victor Hugo",
    ],
  ],
};
function Quote({ mood }: { mood: keyof typeof quotes }) {
  const [index, next] = useState(0),
    item = quotes[mood][index % quotes[mood].length],
    [shown, setShown] = useState(item),
    [text, author] = shown;
  const { d } = useApp();
  useEffect(() => {
    if (shown === item) return;
    if (
      !d.settings.motion ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setShown(item);
      return;
    }
    const id = setTimeout(() => setShown(item), 420);
    return () => clearTimeout(id);
  }, [item, shown, d.settings.motion]);
  return (
    <figure className="focus-quote">
      <div className={shown !== item ? "swap" : undefined}>
        <blockquote>{text}</blockquote>
        <figcaption>{author}</figcaption>
      </div>
      <button
        className="icon"
        aria-label="Next quote"
        data-key="q"
        onClick={() => next((i) => i + 1)}
      >
        <Shuffle />
      </button>
    </figure>
  );
}

function Tools() {
  const { open, d, save, mini, setMini, go, toast } = useApp(),
    [full, setFull] = useState(!!document.fullscreenElement);
  useEffect(() => {
    const update = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, []);
  async function expand() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      toast("Fullscreen is unavailable here.");
    }
  }
  return (
    <div className="studiofoot dock">
      <button onClick={() => open({ type: "notes" })}>
        <NotebookPen />
        Notes
      </button>
      <ToolPanel name="Sound" shortcut="s" icon={<Volume2 />}>
        <div className="row">
          <label>
            Master volume
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round((d.studio.master ?? 0.72) * 100)}
              onChange={(e) => {
                const value = +e.target.value / 100;
                void save(
                  (v) => {
                    v.studio.master = value;
                  },
                  undefined,
                  { group: "volume:master" },
                );
              }}
            />
          </label>
          <SoundControls />
        </div>
        <button className="plain" onClick={() => open({ type: "sounds" })}>
          Sound Studio
        </button>
      </ToolPanel>
      <BackdropButton />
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
        data-key="f"
        aria-label={full ? "Exit fullscreen" : "Full screen focus"}
        onClick={expand}
      >
        {full ? <Minimize /> : <Maximize />}
        {full ? "Exit" : "Full screen"}
      </button>
    </div>
  );
}

function TimeEditor({ close }: { close: () => void }) {
  const { d, open, save } = useApp(),
    [digits, set] = useState(
      numerals(display(d, Date.now())).replaceAll(":", ""),
    ),
    [error, fail] = useState(false),
    input = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => {
    input.current?.select();
  }, []);
  async function apply(minutes?: number) {
    if (minutes === undefined) {
      fail(true);
      input.current?.focus();
      return;
    }
    if (
      await save((v) => {
        if (v.timer) throw Error("Timer already changed.");
        v.draft.minutes = minutes;
      }, "Timer ready")
    )
      close();
  }
  return (
    <>
      <div className="digits editor" data-size={typedTime(digits).length}>
        <input
          aria-label="Duration in hours, minutes and seconds"
          autoComplete="off"
          inputMode="numeric"
          ref={input}
          value={typedTime(digits)}
          aria-invalid={error}
          onKeyDown={(e) => {
            const el = e.currentTarget;
            if (e.key === "Enter") {
              e.preventDefault();
              void apply(parseTime(digits));
              return;
            }
            if (
              !["Backspace", "Delete", "Escape"].includes(e.key) &&
              !/^\d$/.test(e.key)
            )
              return;
            e.preventDefault();
            const next = editTime(
              digits,
              e.key,
              el.selectionEnd !== el.selectionStart,
            );
            if (next === null) close();
            else {
              el.setSelectionRange(el.value.length, el.value.length);
              set(next);
              fail(false);
            }
          }}
          onChange={(e) => {
            const raw = e.target.value
              .replace(/:/g, "")
              .replace(/^0+(?=\d)/, "");
            if (/^\d{0,6}$/.test(raw)) {
              set(raw);
              fail(false);
            }
          }}
        />
      </div>
      <div className="about lengths">
        {[15, 25, 45, 60, 90].map((n) => (
          <button key={n} onClick={() => void apply(n)}>
            {n}
          </button>
        ))}
        <button
          onClick={() => {
            close();
            open({ type: "timer" });
          }}
        >
          More options
        </button>
      </div>
      {error && (
        <span role="alert">
          Enter 01:00 to 24:00:00. Seconds must be below 60.
        </span>
      )}
      <div className="controls row">
        <button
          className="primary"
          onClick={() => void apply(parseTime(digits))}
        >
          Save
        </button>
        <button onClick={close}>Cancel</button>
      </div>
    </>
  );
}

const formatter = new Intl.DateTimeFormat(undefined, {
  hour: "2-digit",
  minute: "2-digit",
});
const localTime = (stamp: number) => formatter.format(stamp);
function About() {
  const { d, open, modal } = useApp(),
    t = d.timer,
    x = t ?? d.draft,
    finished = modal?.finished,
    rest = x.kind === "Break",
    name = x.subject ? subjectName(d, x.subject) : "Select subject";
  if (finished) {
    const { timer, used } = finished;
    return (
      <div className="about saved">
        {lengthLabel(Math.round(used / 1000) / 60)} of{" "}
        <strong title={subjectName(d, timer.subject)}>
          {timer.kind === "Break" ? "break" : subjectName(d, timer.subject)}
        </strong>{" "}
        saved
      </div>
    );
  }
  return (
    <div className="about">
      {rest ? (
        "Break"
      ) : (
        <button title={name} onClick={() => open({ type: "chooseSubject" })}>
          {name}
        </button>
      )}
      <span>
        {!t
          ? limit(x)
            ? ", " + lengthLabel(x.minutes)
            : ""
          : !t.from
            ? ", paused"
            : t.limit
              ? " until " + localTime(endAt(t))
              : " since " + localTime(t.parts[0]?.start ?? t.from)}
        {x.mode === "Pomodoro" && ", round " + x.round + " of " + x.rounds}
      </span>
    </div>
  );
}
function Actions() {
  const { d, open, toggle, stop, modal } = useApp(),
    t = d.timer;
  if (modal?.finished)
    return (
      <div className="controls row">
        {modal.action && (
          <button
            className="primary"
            onClick={() => {
              open(null);
              modal.action?.();
            }}
          >
            {modal.id === "break" ? "Start focus" : "Start break"}
          </button>
        )}
        <button
          className={modal.action ? "plain" : "primary"}
          onClick={() => open(null)}
        >
          Done
        </button>
      </div>
    );
  return (
    <div className="controls row">
      <button
        className="primary"
        aria-label={!t ? "Start " + d.draft.kind.toLowerCase() : undefined}
        onClick={toggle}
      >
        {t?.from ? <Pause /> : <Play />}
        {t?.from ? "Pause" : t ? "Resume" : "Start"}
      </button>
      {t && (
        <Icon
          i={Square}
          label={t.kind === "Break" ? "End break" : "Finish session"}
          act={stop}
        />
      )}
    </div>
  );
}

export function FocusScreen() {
  const { d, save, open, modal, notice } = useApp(),
    t = d.timer,
    x = t ?? d.draft,
    { scene, flip } = d.settings,
    finished = modal?.finished;
  const [time, setTime] = useState(Date.now),
    [wall, show] = useState(false),
    [editing, edit] = useState(false),
    clock = wall && !t && !finished,
    ready = !t && !finished && !clock;
  const idle = useIdle(!!t?.from && !modal),
    ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!clock && !t?.from) return;
    setTime(Date.now());
    const id = setInterval(() => setTime(Date.now()), clock ? 1000 : 200);
    return () => clearInterval(id);
  }, [clock, t?.from]);
  useEffect(() => {
    if (t || finished) {
      edit(false);
      show(false);
    }
  }, [t, finished]);
  const mode = clock ? "Clock" : x.mode;
  const parts = clock ? formatter.formatToParts(time) : [];
  const value = finished
    ? "00:00"
    : clock
      ? parts
          .filter((p) => p.type === "hour" || p.type === "minute")
          .map((p) => p.value)
          .join(":")
      : numerals(display(d, time));
  const period = parts.find((p) => p.type === "dayPeriod")?.value;
  const snow = t && isScene(scene) && "settle" in scenes[scene];
  const [announcement, announce] = useState("");
  useEffect(() => {
    announce(
      finished
        ? "Session finished"
        : !t
          ? ""
          : t.from
            ? "Timer started"
            : "Timer paused",
    );
  }, [t?.id, t?.from, finished]);
  useEffect(() => {
    if (t?.from && t.limit > 5 * MIN && value === "05:00")
      announce("5 minutes left");
  }, [t?.from, t?.limit, value]);
  function select(name: Draft["mode"] | "Clock") {
    edit(false);
    show(name === "Clock");
    if (name === "Clock" || (clock && name === x.mode)) return;
    if (x.mode === name) {
      open({ type: "timer" });
      return;
    }
    void save((v) => {
      if (v.timer) throw Error("Timer already changed.");
      Object.assign(v.draft, {
        mode: name,
        kind: "Focus",
        minutes: 25,
        round: 1,
      });
    });
  }
  function close() {
    edit(false);
    requestAnimationFrame(() => ref.current?.focus());
  }
  return (
    <section
      id="content"
      tabIndex={-1}
      aria-label="Focus timer"
      className={
        "hero studio" +
        (idle ? " idle" : "") +
        (finished?.auto ? " finished" : "")
      }
    >
      <div className="timerbody">
        <div className="modes" role="group" aria-label="Timer mode">
          {(
            [
              x.mode === "Pomodoro" || x.mode === "Stopwatch"
                ? "Countdown"
                : x.mode,
              "Pomodoro",
              "Stopwatch",
              "Clock",
            ] as const
          ).map((name) => (
            <button
              key={name}
              disabled={!!finished || (!!t && mode !== name)}
              aria-pressed={mode === name}
              onClick={() => (t ? open({ type: "notes" }) : select(name))}
            >
              {name === "Countdown" ? "Timer" : name}
            </button>
          ))}
        </div>
        {editing && ready ? (
          <TimeEditor close={close} />
        ) : (
          <>
            <div
              className={
                "digits" +
                (flip ? " flip" : "") +
                (t && !t.from ? " paused" : "")
              }
              role="timer"
              aria-label={clock ? localTime(time) : value}
              data-size={value.length}
            >
              {Array.from(value, (char, i) => (
                <Digit
                  key={value.length - i}
                  char={char}
                  place={value.length - i - 1}
                />
              ))}
              {period && <small>{period}</small>}
              {snow && <Caps />}
              {ready && (
                <button
                  ref={ref}
                  className="edit-clock"
                  aria-label={"Edit time " + value}
                  onClick={() =>
                    limit(x) ? edit(true) : open({ type: "timer" })
                  }
                />
              )}
            </div>
            {clock ? (
              <div className="about">
                {new Date(time).toLocaleDateString(undefined, {
                  dateStyle: "full",
                })}
              </div>
            ) : (
              <>
                <About />
                <Actions />
              </>
            )}
          </>
        )}
        {d.settings.quotes && (
          <Quote
            mood={
              finished
                ? "done"
                : !t
                  ? "begin"
                  : !t.from || t.kind === "Break"
                    ? "rest"
                    : "work"
            }
          />
        )}
      </div>
      <Tools />
      <span role="status" className="focus-status">
        {notice && !modal ? notice : announcement}
      </span>
    </section>
  );
}
