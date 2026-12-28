import { Recap } from "./Recap.tsx";
import { newTask } from "./model.ts";
import { flushSync } from "react-dom";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  Maximize,
  Minimize,
  NotebookPen,
  Pause,
  PictureInPicture2,
  Play,
  Square,
  Volume2,
} from "lucide-react";
import { useApp, Icon } from "./ui.tsx";
import { FocusToday } from "./FocusToday.tsx";
import { SoundPanel } from "./SoundStudio.tsx";
import { BackdropButton, ToolPanel } from "./Backdrop.tsx";
import { FocusQuote } from "./FocusQuote.tsx";
import { progress } from "./backdrop.ts";
import { desktopBridge } from "./miniState.ts";
import {
  display,
  intoSecond,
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
            ".topbar:focus-within,.studiofoot:focus-within,.modes:focus-within,.focustoday:focus-within,.backdrop-panel,.capture,dialog[open]",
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
      clearTimeout(timeout);
      if (cancelled || document.hidden || !canvas.clientWidth) return;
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
      if (falling || timer.current?.from)
        timeout = window.setTimeout(draw, falling ? 16 : 1000);
    }
    function reset() {
      if (!document.hidden) renderer.clear();
      draw();
    }
    const watch = new ResizeObserver(draw);
    watch.observe(canvas);
    document.addEventListener("visibilitychange", draw);
    media.addEventListener("change", draw);
    document.fonts.addEventListener("loadingdone", reset);
    void document.fonts.ready.then(draw);
    return () => {
      cancelled = true;
      clearTimeout(timeout);
      watch.disconnect();
      document.removeEventListener("visibilitychange", draw);
      media.removeEventListener("change", draw);
      document.fonts.removeEventListener("loadingdone", reset);
    };
  }, [
    d.timer?.id,
    d.timer?.from,
    motion,
    flip,
    d.settings.theme,
    d.wallpapers.ground,
  ]);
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

/**
 * A split-flap card. The real text is one plain number; the halves that fold
 * are painted from data attributes, so a reader never meets a digit twice.
 */
// Snow rests on the hours and minutes. Seconds turn too often to hold any.
function Card({ value, place }: { value: string; place: number }) {
  const last = useRef(value),
    before = last.current;
  useLayoutEffect(() => {
    last.current = value;
  }, [value]);
  return (
    <span className="card-flip" data-place={place > 1 ? place : undefined}>
      <span className="face">{value}</span>
      {before !== value && (
        <span key={value} aria-hidden>
          <i className="flap under" data-v={before} />
          <i className="flap fold" data-v={before} />
          <i className="flap land" data-v={value} />
        </span>
      )}
    </span>
  );
}

function Tools() {
  const { open, mini, setMini, go, toast } = useApp(),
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
        <SoundPanel />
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
function Intention() {
  const { d, save, toggle } = useApp();
  return (
    <input
      className="intention"
      aria-label="What will you finish?"
      placeholder="What will you finish?"
      defaultValue={d.draft.title || ""}
      onBlur={(e) => {
        const title = e.currentTarget.value.trim();
        if (title !== (d.draft.title || ""))
          void save((v) => {
            if (!v.timer) v.draft.title = title;
          }, "Intention saved");
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" && !e.nativeEvent.isComposing) {
          e.currentTarget.blur();
          toggle();
        }
      }}
    />
  );
}
function Capture() {
  const { d, save } = useApp(),
    [show, set] = useState(false);
  return (
    <>
      <button hidden data-key="c" onClick={() => set(true)}>
        Capture a thought
      </button>
      {show && (
        <form
          className="capture"
          onSubmit={async (e) => {
            e.preventDefault();
            const name = String(
              new FormData(e.currentTarget).get("thought"),
            ).trim();
            if (
              name &&
              (await save((v) => {
                v.tasks.push({
                  ...newTask("", (d.timer ?? d.draft).subject),
                  name,
                });
              }, "Task added"))
            )
              set(false);
          }}
        >
          <input
            name="thought"
            placeholder="Capture a thought"
            aria-label="Capture a thought"
            autoFocus
            onKeyDown={(e) => {
              if (e.key === "Escape") set(false);
            }}
          />
          <button>Add</button>
        </form>
      )}
    </>
  );
}
function Actions({ time }: { time: number }) {
  const { d, open, toggle, stop, modal, save } = useApp(),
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
    <div className="controls row transport">
      <button
        className="primary"
        aria-label={!t ? "Start " + d.draft.kind.toLowerCase() : undefined}
        onClick={toggle}
      >
        {t?.from ? <Pause /> : <Play />}
        {t?.from ? "Pause" : t ? "Resume" : "Start"}
      </button>
      {t?.from &&
      t.kind === "Focus" &&
      t.mode !== "Exam" &&
      t.limit > 0 &&
      t.minutes <= 1435 &&
      endAt(t) - time <= 2 * MIN &&
      endAt(t) > time ? (
        <button
          className="extend"
          onClick={() =>
            void save((v) => {
              const x = v.timer;
              if (
                !x ||
                x.id !== t.id ||
                x.from !== t.from ||
                x.limit !== t.limit ||
                Date.now() >= endAt(x)
              )
                throw Error("Timer already changed.");
              x.minutes += 5;
              x.limit += 5 * MIN;
            }, "Added 5 min")
          }
        >
          Add 5 min
        </button>
      ) : null}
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
  const idle = useIdle(d.settings.fade && !!t?.from && !modal),
    ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!clock && !t?.from) return;
    let id: number;
    function update() {
      const now = Date.now();
      id = window.setTimeout(
        () => flushSync(update),
        1000 - (t ? intoSecond(t, now) : now % 1000),
      );
      setTime(now);
    }
    update();
    document.addEventListener("visibilitychange", refresh);
    function refresh() {
      clearTimeout(id);
      update();
    }
    return () => {
      clearTimeout(id);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [clock, t?.from, t?.limit]);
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
        "hero studio" + (idle ? " idle" : "") + (finished ? " finished" : "")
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
        {t?.title && <p className="intent">{t.title}</p>}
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
              {flip
                ? value
                    .split(":")
                    .map((pair, i, all) => (
                      <Card
                        key={all.length - i}
                        value={pair}
                        place={all.length - i}
                      />
                    ))
                : Array.from(value, (char, i) => (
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
                {finished?.timer.kind === "Focus" ? (
                  <Recap />
                ) : (
                  <>
                    <About />
                    {ready && x.kind === "Focus" ? (
                      <Intention />
                    ) : (
                      t &&
                      x.kind === "Focus" && (
                        <span className="intention" aria-hidden>
                          &nbsp;
                        </span>
                      )
                    )}
                    <Actions time={time} />
                  </>
                )}
              </>
            )}
          </>
        )}
        {finished?.timer.kind !== "Focus" && <FocusToday />}
        {d.settings.quotes && <FocusQuote time={time} finished={!!finished} />}
      </div>
      <Tools />
      <Capture />
      <span role="status" className="focus-status">
        {notice && !modal ? notice : announcement}
      </span>
    </section>
  );
}
