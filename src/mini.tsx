import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowUpRight,
  Check,
  Ellipsis,
  Pause,
  Pin,
  Play,
  Square,
  X,
  EyeOff,
  PanelTop,
} from "lucide-react";
import { desktopBridge, reading, type MiniState } from "./miniState";
import "./mini.css";

const send = (m: string) => desktopBridge?.postMessage(m);

function Widget() {
  const [state, update] = useState<MiniState>();
  const [now, tick] = useState(Date.now);
  const [open, expand] = useState(false);
  const [pinned, pin] = useState(true);
  const [opacity, fade] = useState(100);
  const [hide, autoHide] = useState(false);

  useEffect(() => {
    function message({ data }: MessageEvent<string>) {
      if (data.startsWith("prefs ")) {
        const [, top, alpha, auto] = data.split(" ");
        pin(top === "1");
        fade(Number(alpha));
        autoHide(auto === "1");
      } else if (data.startsWith("state ")) {
        tick(Date.now());
        update(JSON.parse(data.slice(6)));
      } else if (data === "wake") tick(Date.now());
    }
    desktopBridge?.addEventListener("message", message);
    send("ready");
    return () => desktopBridge?.removeEventListener("message", message);
  }, []);
  useEffect(() => {
    if (!state?.from) return;
    const id = window.setInterval(() => tick(Date.now()), 200);
    return () => clearInterval(id);
  }, [state?.from]);
  const value = state && reading(state, now);
  useEffect(() => {
    if (!value?.expired) return;
    send("wake");
    const retry = window.setInterval(() => send("wake"), 2000);
    return () => clearInterval(retry);
  }, [value?.expired]);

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
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [open]);
  if (!state || !value) return null;

  const { from, paused, prompt, mode, subject, rev, target } = state;
  const label = from ? "Pause" : paused ? "Resume" : "Start";
  const status = paused
    ? "Paused"
    : from
      ? target
        ? "Remaining"
        : "Elapsed"
      : "Ready";
  const drag = (action: string) => (e: React.PointerEvent) => {
    if (e.button === 0) {
      e.preventDefault();
      send(action);
    }
  };
  return (
    <main
      className={state.motion ? "" : "still"}
      data-quiet={hide && !open && !prompt}
    >
      <div className="bar">
        <div
          className="face"
          onPointerDown={drag("move")}
          title={subject + " · " + mode + " · " + status + " · Drag to move"}
        >
          <div className="dial">
            <svg viewBox="0 0 48 48" aria-hidden>
              <circle cx="24" cy="24" r="22" />
              <circle
                cx="24"
                cy="24"
                r="22"
                pathLength="1"
                strokeDasharray="1"
                strokeDashoffset={1 - value.progress}
                stroke={paused ? "#ffcc9e" : "#c9b3ff"}
              />
            </svg>
            <img src="/read.webp" alt="" draggable={false} />
          </div>
          <div className="info">
            <div className="subject">{subject}</div>
            <div
              role="timer"
              aria-label={status}
              className={value.time.length > 5 ? "long" : ""}
            >
              {value.time}
            </div>
          </div>
        </div>
        <div className="summary" onPointerDown={drag("move")}>
          <b>{mode}</b>
          {status}
        </div>
        <div className="actions">
          {prompt ? (
            <button className="prompt" onClick={() => send("restore")}>
              {prompt}
              <ArrowUpRight />
            </button>
          ) : (
            <>
              <button
                className="primary"
                title={label}
                aria-label={label}
                disabled={value.expired}
                onClick={() => send("toggle " + rev)}
              >
                {from ? (
                  <Pause fill="currentColor" />
                ) : (
                  <Play fill="currentColor" />
                )}
              </button>
              <button
                className="stop"
                title="Stop and save"
                aria-label="Stop and save"
                disabled={(!from && !paused) || value.expired}
                onClick={() => send("stop " + rev)}
              >
                <Square fill="currentColor" />
              </button>
              <button
                title="Restore The Stoic"
                aria-label="Restore The Stoic"
                onClick={() => send("restore")}
              >
                <ArrowUpRight />
              </button>
            </>
          )}
          <button
            title="Window settings"
            aria-label="Window settings"
            aria-expanded={open}
            onClick={() => panel(!open)}
          >
            {open ? <X /> : <Ellipsis />}
          </button>
        </div>
      </div>
      {open && (
        <section aria-label="Window settings">
          <button
            aria-pressed={pinned}
            onClick={() => {
              pin(!pinned);
              send(pinned ? "unpin" : "pin");
            }}
          >
            <Pin />
            Always on top<span>{pinned && <Check />}</span>
          </button>
          <button
            aria-pressed={hide}
            onClick={() => {
              autoHide(!hide);
              send(hide ? "always" : "auto");
            }}
          >
            <EyeOff />
            Auto-hide controls<span>{hide && <Check />}</span>
          </button>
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
          <button onClick={() => send(state.radio ? "attach" : "close")}>
            {state.radio ? (
              <>
                <PanelTop />
                Attach to floating radio
              </>
            ) : (
              <>
                <X />
                Close mini timer
              </>
            )}
          </button>
        </section>
      )}
      <div
        className="grip"
        title="Drag to resize"
        onPointerDown={drag("size")}
      />
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<Widget />);
