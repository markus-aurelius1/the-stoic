import { createRoot } from "react-dom/client";
import { useState, useEffect } from "react";
import {
  Eye,
  EyeOff,
  Pin,
  PinOff,
  Minus,
  X,
  GripHorizontal,
  MoveDiagonal2,
  ArrowUpRight,
  BookOpenCheck,
} from "lucide-react";
import { z } from "zod";
import { desktopBridge } from "./miniState.ts";
import { duration, themes } from "./model.ts";
import "./tokens.css";
import "./fonts.css";
import "./agenda.css";

const state = z.strictObject({
  theme: z.enum(themes),
  activeMs: z.number().nonnegative(),
  goalMs: z.number().nonnegative().nullable(),
  dueReviews: z.int().nonnegative(),
  session: z.boolean(),
  start: z.string().regex(/^(?:\d\d:\d\d)?$/),
  name: z.string().max(100),
  private: z.boolean(),
});
const send = (msg: string) => desktopBridge?.postMessage(msg);
function grip(kind: "move" | "size") {
  const label = kind === "move" ? "Move agenda" : "Resize agenda";
  return (
    <button
      className={kind}
      aria-label={label + " with arrow keys"}
      title={label + " · Arrow keys"}
      onPointerDown={(e) => {
        if (!e.button) send(kind);
      }}
      onKeyDown={(e) => {
        if (e.key.startsWith("Arrow")) {
          e.preventDefault();
          send(kind + " " + e.key);
        }
      }}
    >
      {kind === "move" ? <GripHorizontal /> : <MoveDiagonal2 />}
    </button>
  );
}
function Agenda() {
  const [info, set] = useState<z.infer<typeof state>>();
  const [pin, pinned] = useState(false);
  useEffect(() => {
    const listen = ({ data }: MessageEvent) => {
      if (data === "pinned" || data === "unpinned") {
        pinned(data === "pinned");
        return;
      }
      try {
        set(state.safeParse(JSON.parse(data)).data);
      } catch {
        set(undefined);
      }
    };
    desktopBridge?.addEventListener("message", listen);
    send("ready");
    return () => desktopBridge?.removeEventListener("message", listen);
  }, []);
  const goal = info?.goalMs;
  return (
    <main data-theme={info?.theme ?? "Dark"}>
      <header>
        {grip("move")}
        <strong>Today</strong>
        {info && (
          <button
            title="Hide task names"
            aria-label="Hide task names"
            aria-pressed={info.private}
            onClick={() => send(info.private ? "names" : "private")}
          >
            {info.private ? <EyeOff /> : <Eye />}
          </button>
        )}
        <button
          title="Pin agenda"
          aria-label="Pin agenda"
          aria-pressed={pin}
          onClick={() => send(pin ? "unpin" : "pin")}
        >
          {pin ? <Pin /> : <PinOff />}
        </button>
        <button
          title="Hide agenda"
          aria-label="Hide agenda"
          onClick={() => send("hide")}
        >
          <Minus />
        </button>
        <button
          title="Close agenda"
          aria-label="Close agenda"
          onClick={() => send("close")}
        >
          <X />
        </button>
      </header>
      {info ? (
        <>
          <button className="study" onClick={() => send("today")}>
            <span>
              <b>{duration(info.activeMs)}</b> studied
            </span>
            <small>
              {goal
                ? duration(goal) + " goal"
                : goal === null
                  ? "Rest day"
                  : "No goal"}
            </small>
            {goal ? (
              <progress
                aria-label="Daily goal"
                max={goal}
                value={Math.min(info.activeMs, goal)}
              />
            ) : null}
          </button>
          <button
            className="next"
            onClick={() => send(info.start ? "task" : "today")}
          >
            <span>
              <small>Up next {info.start}</small>
              <strong>
                {info.start
                  ? info.private
                    ? "Planned task"
                    : info.name
                  : "View today’s plan"}
              </strong>
            </span>
            <ArrowUpRight />
          </button>
          <button className="reviews" onClick={() => send("reviews")}>
            <BookOpenCheck />
            {info.dueReviews} {info.dueReviews === 1 ? "review" : "reviews"} due
            <ArrowUpRight />
          </button>
          {info.session && (
            <button className="resume" onClick={() => send("session")}>
              Return to session
            </button>
          )}
        </>
      ) : (
        <p role="status">Disconnected. Open the workspace to reconnect.</p>
      )}
      <footer>{grip("size")}</footer>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<Agenda />);
