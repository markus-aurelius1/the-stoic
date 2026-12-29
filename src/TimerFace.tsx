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
  Timer,
  Minimize2,
  Maximize2,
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
    [open, expand] = useState(false),
    [wide, format] = useState(prefs[3] === "1"),
    [reset, confirm] = useState<number>(),
    [audio, drawer] = useState(false),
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
      .load("600 34px Manrope")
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
  useEffect(() => {
    if (state.options && !open) panel(true);
  }, [state.options]);
  function resize() {
    expand(false);
    drawer(false);
    format(!wide);
    send(wide ? "small" : "wide");
  }
  function panel(show: boolean) {
    drawer(false);
    expand(show);
    send(show ? "expand" : "collapse");
  }
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (reset !== undefined) confirm(undefined);
        else if (audio) drawer(false);
        else if (open) panel(false);
        else send("restore");
      }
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
      data-quiet={quiet && !open}
      data-paused={paused}
      data-motion={state.motion}
      data-finished={finished}
      data-wide={wide}
      data-open={open}
      onPointerDown={drag}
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
      {wide && (
        <div className="mini-tools">
          <button
            aria-label="Open The Stoic"
            title="Open The Stoic"
            onClick={() => send("restore")}
          >
            <Timer />
            {state.mode}
          </button>
          <span>
            {finished
              ? "Finished"
              : paused
                ? "Paused"
                : from
                  ? "In progress"
                  : "Ready"}
            {state.mode === "Pomodoro"
              ? " · Session " + state.round + " of " + state.rounds
              : ""}
          </span>
          <button
            aria-label="Options"
            title="Options"
            aria-expanded={open}
            onClick={() => panel(!open)}
          >
            <Ellipsis />
          </button>
          <button
            aria-label="Ultra-compact mode"
            title="Ultra-compact mode"
            onClick={resize}
          >
            <Minimize2 />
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
      )}
      <div className="mini-row" title={subject}>
        {wide && (
          <div className="mini-info">
            <b className="subject">
              {state.mode === "Break" ? "Break" : subject || "Focus"}
            </b>
            <small title={state.task || status}>{state.task || status}</small>
          </div>
        )}
        <time
          role="timer"
          aria-label={digits + " " + (finished ? "Finished" : status)}
          data-length={digits.length}
        >
          {Array.from(digits, (digit, i) => (
            <span key={i}>{digit}</span>
          ))}
        </time>
        {wide && (
          <div
            className="mini-ring"
            aria-label={
              state.target ? percent + "% complete" : "Seconds this minute"
            }
          >
            <svg viewBox="0 0 44 44" aria-hidden="true">
              <circle cx="22" cy="22" r="19" />
              <circle
                pathLength="100"
                cx="22"
                cy="22"
                r="19"
                style={{ strokeDashoffset: 100 - progress * 100 }}
              />
            </svg>
            {state.target ? percent + "%" : digits.slice(-2) + "s"}
          </div>
        )}
        {prompt ? (
          <button
            key={rev}
            className="prompt"
            onClick={() =>
              send(prompt === "break" ? "toggle " + rev : "restore")
            }
          >
            {prompt === "break" ? "Start break" : "Open The Stoic"}
          </button>
        ) : (
          <>
            {!wide && (
              <div className="mini-info">
                <b className="subject">{subject}</b>
                <small>{status}</small>
              </div>
            )}
            <div className="mini-actions">
              {wide && (
                <button
                  title="Reset"
                  aria-label="Reset"
                  disabled={!active || expired}
                  onClick={() => confirm(rev)}
                >
                  <RotateCcw />
                </button>
              )}
              <button
                className="mini-primary"
                aria-label={label}
                title={label}
                disabled={expired}
                key={"toggle" + rev}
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
                disabled={(!from && !paused) || expired}
                key={"stop" + rev}
                onClick={() => send("stop " + rev)}
              >
                {state.mode === "Break" ? <SkipForward /> : <Square />}
              </button>
              {wide ? (
                <button
                  aria-label="Sound controls"
                  title={sound?.title || "Sound controls"}
                  aria-expanded={audio}
                  onClick={() => {
                    if (open) panel(false);
                    drawer(!audio);
                  }}
                >
                  {sound?.master === 0 ? <VolumeX /> : <Headphones />}
                </button>
              ) : (
                <>
                  <button
                    aria-label="Open The Stoic"
                    title="Open The Stoic"
                    onClick={() => send("restore")}
                  >
                    <ExternalLink />
                  </button>
                  <button
                    aria-label="Options"
                    title="Options"
                    aria-expanded={open}
                    onClick={() => panel(!open)}
                  >
                    {open ? <X /> : <Ellipsis />}
                  </button>
                </>
              )}
            </div>
          </>
        )}
      </div>
      {reset === rev && !prompt && (
        <div role="group" aria-label="Reset timer" className="mini-confirm">
          <span>Move elapsed time to Trash and clear notes?</span>
          <button onClick={() => confirm(undefined)}>Cancel</button>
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
            <button
              aria-pressed={pinned}
              onClick={() => {
                pin(!pinned);
                send(pinned ? "unpin" : "pin");
              }}
            >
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
          {!wide && (
            <button onClick={resize}>
              Expand timer
              <Maximize2 />
            </button>
          )}
          <button onClick={() => send("close")}>
            Close
            <X />
          </button>
        </section>
      )}
      <div className="mini-base">
        <div className="mini-track">
          <i style={{ transform: "scaleX(" + progress + ")" }} />
        </div>
        {wide && (
          <>
            {sound && (
              <button
                className="mini-title"
                title={sound.title}
                onClick={() => {
                  if (open) panel(false);
                  drawer(!audio);
                }}
              >
                <Headphones />
                <span>
                  {sound.active || sound.hasClock ? sound.title : "Sound"}
                </span>
              </button>
            )}
            {state.next && <span>Next · {state.next}</span>}
          </>
        )}
      </div>
      {wide && audio && sound && (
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
              onClick={() => drawer(false)}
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
