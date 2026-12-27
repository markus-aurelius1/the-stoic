import {
  useRef,
  useEffect,
  useLayoutEffect,
  useState,
  type CSSProperties,
  type PointerEvent,
} from "react";
import {
  Pause,
  Play,
  Square,
  Ellipsis,
  ExternalLink,
  Check,
  X,
} from "lucide-react";
import { reading, type MiniState } from "./miniState.ts";
import "./tokens.css";
import "./fonts.css";
import "./mini.css";

type Props = {
  state: MiniState;
  send: (command: string) => void;
  host?: Window;
  prefs?: string[];
};
export function TimerFace({ state, send, host, prefs = [] }: Props) {
  const [now, tick] = useState(Date.now),
    [open, expand] = useState(false),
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
  useEffect(() => {
    const update = () => tick(Date.now());
    update();
    const id = from ? win.setInterval(update, 200) : undefined;
    win.addEventListener("mini-wake", update);
    return () => {
      win.clearInterval(id);
      win.removeEventListener("mini-wake", update);
    };
  }, [from, win]);
  const { time, progress, expired } = reading(state, now);
  useEffect(() => {
    if (!expired || host) return;
    send("wake");
    const id = window.setInterval(() => send("wake"), 2000);
    return () => clearInterval(id);
  }, [expired, host, send]);
  function panel(show: boolean) {
    expand(show);
    send(show ? "expand" : "collapse");
  }
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (open) panel(false);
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
  const start = useRef<{ x: number; y: number } | null>(null);
  function drag(e: PointerEvent<HTMLElement>) {
    if (host || e.button !== 0 || (e.target as Element).closest("button,label"))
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
      <div className="mini-row" title={subject}>
        <time
          role="timer"
          aria-label={digits + " " + (finished ? "Finished" : status)}
          data-length={digits.length}
        >
          {Array.from(digits, (digit, i) => (
            <span key={i}>{digit}</span>
          ))}
        </time>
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
            <div className="mini-info">
              <b className="subject">{subject}</b>
              <small>{status}</small>
            </div>
            <div className="mini-actions">
              <button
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
                aria-label="Finish"
                title="Finish"
                disabled={(!from && !paused) || expired}
                key={"stop" + rev}
                onClick={() => send("stop " + rev)}
              >
                <Square />
              </button>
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
            </div>
          </>
        )}
      </div>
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
          <button onClick={() => send("close")}>
            Close
            <X />
          </button>
        </section>
      )}
      <i style={{ transform: "scaleX(" + progress + ")" }} />
      {!host && <div className="grip" title="Drag to resize" />}
    </main>
  );
}
