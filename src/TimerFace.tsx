import {
  useRef,
  useEffect,
  useLayoutEffect,
  useState,
  type CSSProperties,
  type PointerEvent,
} from "react";
import {
  Pin,
  PinOff,
  Minus,
  RotateCcw,
  SkipForward,
  Volume2,
  VolumeX,
  Headphones,
  GripVertical,
  Pause,
  Play,
  Square,
  Ellipsis,
  ExternalLink,
  Check,
  X,
} from "lucide-react";
import { reading, watchReading, type MiniState } from "./miniState.ts";
import "./tokens.css";
import "./fonts.css";
import "./mini.css";

type Props = {
  state: MiniState & { options?: number };
  send: (command: string) => void;
  host?: Window;
  prefs?: string[];
};
export function TimerFace({ state, send, host, prefs = [] }: Props) {
  const [{ time, progress, expired }, tick] = useState(() =>
      reading(state, Date.now()),
    ),
    [sheet, setSheet] = useState<"options" | "audio" | "">(""),
    [reset, confirm] = useState<number>(),
    [pinned, pin] = useState(prefs[0] !== "0"),
    [opacity, fade] = useState(Number(prefs[1] ?? 100)),
    [quiet, hide] = useState(prefs[2] !== "0");
  const {
    rev,
    from,
    paused,
    prompt,
    subject,
    end,
    theme,
    black,
    accent,
    onAccent,
  } = state;
  const win = host ?? window;
  useLayoutEffect(() => {
    if (host) return;
    void document.fonts
      .load("550 42px Inter")
      .catch(() => undefined)
      .then(() => document.fonts.ready)
      .then(() => send("ready"));
  }, [host, send]);
  useLayoutEffect(() => watchReading(state, win, tick), [state, win]);
  useEffect(() => {
    if (!expired || host) return;
    send("wake");
    const id = window.setInterval(() => send("wake"), 2000);
    return () => clearInterval(id);
  }, [expired, host, send]);
  const open = sheet === "options",
    audio = sheet === "audio";
  function panel(next: typeof sheet) {
    confirm(undefined);
    if (!!next !== !!sheet) send(next ? "expand" : "collapse");
    setSheet(next);
  }
  useEffect(() => {
    if (state.options) panel("options");
  }, [state.options]);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (reset === rev) confirm(undefined);
      else if (sheet) panel("");
      else send("restore");
    };
    win.addEventListener("keydown", key);
    return () => win.removeEventListener("keydown", key);
  });
  const digits = time.replace(/^0(?=\d:\d\d:)/, "");
  const finished = prompt === "finished" || prompt === "break";
  const label = from ? "Pause" : paused ? "Resume" : "Start";
  const status = paused
    ? "Paused"
    : !from
      ? "Ready"
      : end
        ? "Ends " +
          new Date(end).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          })
        : "Elapsed";
  const sound = state.audio;
  const percent = progress >= 1 ? 100 : Math.floor(progress * 100);
  const active = !!from || paused;
  const pinWindow = () => {
    pin(!pinned);
    send(pinned ? "unpin" : "pin");
  };
  const start = useRef<{ x: number; y: number } | null>(null);
  function drag(e: PointerEvent<HTMLElement>) {
    if (
      host ||
      e.button !== 0 ||
      (e.target as Element).closest("button,label,input")
    )
      return;
    e.preventDefault();
    if ((e.target as Element).closest(".grip")) send("size");
    else start.current = { x: e.clientX, y: e.clientY };
  }
  return (
    <main
      className="mini-face"
      data-theme={theme}
      data-ground={black ? "black" : undefined}
      style={{ "--accent": accent, "--on-accent": onAccent } as CSSProperties}
      data-quiet={quiet && !sheet && !prompt && reset !== rev}
      data-timed={!!state.target}
      data-paused={paused}
      data-motion={state.motion}
      data-finished={finished}
      data-browser={!!host}
      data-open={!!sheet}
      onPointerDown={drag}
      onPointerCancel={() => (start.current = null)}
      onPointerUp={() => (start.current = null)}
      onPointerMove={(e) => {
        const p = start.current;
        if (
          p &&
          e.buttons === 1 &&
          Math.hypot(e.clientX - p.x, e.clientY - p.y) > 2
        ) {
          start.current = null;
          send("move");
        }
      }}
      onDoubleClick={(e) => {
        if (!(e.target as Element).closest("button,label,.grip"))
          send("restore");
      }}
    >
      <div className="mini-tools" inert={reset === rev && !prompt}>
        {!host && <GripVertical aria-hidden />}
        <button aria-label="Open The Stoic" onClick={() => send("restore")}>
          <ExternalLink />
        </button>
        <b
          className="subject"
          title={[subject, state.task, state.next].filter(Boolean).join(" · ")}
        >
          {state.mode === "Break" ? "Break" : subject || "Focus"}
          {state.task && <span> · {state.task}</span>}
        </b>
        {sound && (
          <button
            aria-label="Sound controls"
            title={sound.title || "Sound controls"}
            aria-expanded={audio}
            onClick={() => panel(audio ? "" : "audio")}
          >
            {sound.master === 0 ? <VolumeX /> : <Headphones />}
          </button>
        )}
        <button
          aria-label="Options"
          title="Options"
          aria-expanded={open}
          onClick={() => panel(open ? "" : "options")}
        >
          <Ellipsis />
        </button>
        {!host && (
          <>
            <button
              aria-label="Pin window"
              title={pinned ? "Unpin" : "Always on top"}
              aria-pressed={pinned}
              onClick={pinWindow}
            >
              {pinned ? <Pin /> : <PinOff />}
            </button>
            <button
              aria-label="Minimise"
              title="Minimise"
              onClick={() => send("minimize")}
            >
              <Minus />
            </button>
          </>
        )}
        <button
          aria-label="Close mini timer"
          title="Close mini timer"
          onClick={() => send("close")}
        >
          <X />
        </button>
      </div>
      <div
        className="mini-row"
        inert={reset === rev && !prompt}
        title={subject}
      >
        <time
          role="timer"
          aria-label={digits + " " + (finished ? "Finished" : status)}
          data-length={digits.length}
        >
          {Array.from(digits, (digit, i) => (
            <span key={digits.length - i + digit} data-colon={digit === ":"}>
              {digit}
            </span>
          ))}
        </time>
        <div
          className="mini-info"
          title={[state.mode, status, state.next].filter(Boolean).join(" · ")}
        >
          <b>
            {state.mode}
            {state.mode === "Pomodoro" &&
              " " + state.round + "/" + state.rounds}
          </b>
          <small>{finished ? "Finished" : status}</small>
        </div>
        {prompt && prompt !== "blocked" ? (
          <button
            className="prompt"
            onClick={() =>
              send(prompt === "break" ? "toggle " + rev : "restore")
            }
          >
            {prompt === "break" ? "Start break" : "Open The Stoic"}
          </button>
        ) : (
          <div className="mini-actions">
            <button
              title="Reset"
              aria-label="Reset"
              disabled={!active || expired || prompt === "blocked"}
              onClick={() => confirm(rev)}
            >
              <RotateCcw />
            </button>
            <button
              className="mini-primary"
              aria-label={label}
              title={label}
              disabled={expired || prompt === "blocked"}
              onClick={() => send("toggle " + rev)}
            >
              {from ? (
                <Pause fill="currentColor" />
              ) : (
                <Play fill="currentColor" />
              )}
            </button>
            <button
              aria-label={state.mode === "Break" ? "Skip break" : "Finish"}
              title={state.mode === "Break" ? "Skip break" : "Finish"}
              disabled={!active || expired || prompt === "blocked"}
              onClick={() => send("stop " + rev)}
            >
              {state.mode === "Break" ? <SkipForward /> : <Square />}
            </button>
          </div>
        )}
      </div>
      <div
        className="mini-track"
        role="progressbar"
        aria-label={state.target ? "Session progress" : "Seconds this minute"}
        aria-valuenow={percent}
        title={percent + "%" + (state.next ? " · Next " + state.next : "")}
      >
        <i style={{ transform: "scaleX(" + progress + ")" }} />
      </div>
      {reset === rev && !prompt && (
        <div role="group" aria-label="Reset timer" className="mini-confirm">
          <span>Discard time and clear notes?</span>
          <button autoFocus onClick={() => confirm(undefined)}>
            Cancel
          </button>
          <button
            className="mini-primary"
            onClick={() => {
              confirm(undefined);
              send("reset " + rev);
            }}
          >
            Reset timer
          </button>
        </div>
      )}
      {open && (
        <section aria-label="Options">
          {!host && (
            <button aria-pressed={pinned} onClick={pinWindow}>
              Always on top{pinned && <Check />}
            </button>
          )}
          <button
            aria-pressed={quiet}
            onClick={() => {
              hide(!quiet);
              if (!host) send(quiet ? "always" : "auto");
            }}
          >
            Fade controls when idle{quiet && <Check />}
          </button>
          {!host && (
            <label>
              Opacity
              <input
                type="range"
                min="40"
                max="100"
                value={opacity}
                onChange={(e) => {
                  fade(+e.target.value);
                  send("opacity " + e.target.value);
                }}
              />
              <output>{opacity}%</output>
            </label>
          )}
        </section>
      )}
      {audio && sound && (
        <div
          className="mini-sound"
          role="group"
          aria-label="Listening controls"
        >
          <div>
            <button
              aria-label={sound.playing ? "Pause audio" : "Play audio"}
              onClick={() => send("audio play")}
            >
              {sound.playing ? <Pause /> : <Play />}
            </button>
            <b title={sound.title}>{sound.title}</b>
            <button
              title="Mute or restore"
              aria-label={sound.master ? "Mute" : "Unmute"}
              onClick={() => send("audio mute")}
            >
              {sound.master ? <Volume2 /> : <VolumeX />}
            </button>
            <button
              title="Done"
              aria-label="Close sound controls"
              onClick={() => panel("")}
            >
              <X />
            </button>
          </div>
          <div>
            {(["master", "music", "ambient", "clock"] as const).map((k) => {
              if (
                (k === "music" && !sound.hasMusic) ||
                (k === "ambient" && !sound.hasAmbient) ||
                (k === "clock" && !sound.hasClock)
              )
                return null;
              return (
                <label key={k}>
                  {k}
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={Math.round(sound[k] * 100)}
                    onChange={(e) => send("audio " + k + " " + e.target.value)}
                  />
                </label>
              );
            })}
          </div>
        </div>
      )}
      {!host && <div className="grip" title="Drag to resize" />}
    </main>
  );
}
