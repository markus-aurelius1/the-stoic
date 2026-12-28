import { useMemo } from "react";
import { useApp } from "./ui.tsx";
import { workTime } from "./analysis.ts";
import { streakData, todayData } from "./progress.ts";
import { GoalTrack } from "./Progress.tsx";
import { Flame } from "./Marks.tsx";

/** The day at a glance, under the clock: streak, goal and sessions. */
export function FocusToday() {
  const { d, rows, today, go, open } = useApp(),
    t = todayData(d, rows, today),
    s = useMemo(() => streakData(d, rows, today), [d, rows, today]),
    percent = Math.floor((t.n / (t.goal || 1)) * 100);
  return (
    <section className="focustoday" aria-label="Today">
      <button type="button" onClick={() => go("Analytics")}>
        <Flame lit={s.current > 0} sparks={s.done} />
        <b>{s.current}</b>
        <small>day streak</small>
      </button>
      <button
        type="button"
        className="goal"
        onClick={() => open({ type: "targets" })}
      >
        <span className="row between">
          <span>
            <b>{workTime(t.n)}</b>
            <small>
              {t.goal ? " of " + workTime(t.goal) : " on a rest day"}
            </small>
          </span>
          {!!t.goal && <b>{percent}%</b>}
        </span>
        <GoalTrack rows={t.r} goal={t.goal} />
        <small>
          {!t.goal
            ? "Edit goals"
            : t.left
              ? workTime(t.left) + " left today"
              : "Goal reached"}
        </small>
      </button>
      <button type="button" onClick={() => go("Time log")}>
        <b>{t.sessions}</b>
        <small>{t.sessions === 1 ? "session" : "sessions"}</small>
      </button>
    </section>
  );
}
