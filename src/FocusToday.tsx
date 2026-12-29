import { useMemo } from "react";
import { useApp } from "./ui.tsx";
import { subjectName, share } from "./model.ts";
import { workTime } from "./analysis.ts";
import { streakData, todayData } from "./progress.ts";
import { GoalTrack } from "./Progress.tsx";
import { indexFor } from "./revision";
import { Timer } from "lucide-react";
import { Flame } from "./Marks.tsx";

/** The day at a glance, under the clock: streak, goal and sessions. */
export function FocusToday() {
  const { d, rows, today, go, open } = useApp(),
    t = useMemo(() => todayData(d, rows, today), [d, rows, today]),
    lead = t.subjects[0],
    ready = useMemo(
      () => (d.timer ? [] : indexFor(d, today).ready),
      [d, today],
    ),
    s = useMemo(() => streakData(d, rows, today), [d, rows, today]),
    percent = Math.floor((t.n / (t.goal || 1)) * 100);
  return (
    <section className="focustoday" aria-label="Today">
      <button
        type="button"
        data-tip="Study streak"
        onClick={() => go("Analytics")}
      >
        <Flame lit={s.current > 0} sparks={s.done} />
        <b>{s.current}</b>
        <small>day streak</small>
      </button>
      <button
        type="button"
        className="goal"
        data-tip="Edit daily goal"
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
          {lead && (
            <span className="focusLead">
              {" "}
              · {subjectName(d, lead.key)} {share(lead.n, t.n)}%
            </span>
          )}
        </small>
      </button>
      <div className="focus-history">
        <button
          type="button"
          data-tip="Session history"
          onClick={() => go("Time log")}
        >
          <Timer />
          <b>{t.sessions}</b>
          <small>{t.sessions === 1 ? "session" : "sessions"}</small>
        </button>
        {!d.timer && !!ready.length && (
          <button
            className="focus-revise"
            data-tip={ready
              .slice(0, 3)
              .map((k) => k.name)
              .join(" · ")}
            onClick={() => go("Revision")}
          >
            {ready.length} to revise
          </button>
        )}
      </div>
    </section>
  );
}
