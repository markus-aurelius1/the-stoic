import { useId, useMemo } from "react";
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
  const ridge = useId();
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
        <div
          className="dayHorizon"
          data-reached={t.goal && t.n >= t.goal ? true : undefined}
        >
          <svg viewBox="0 0 400 32" preserveAspectRatio="none" aria-hidden>
            <defs>
              <path
                id={ridge}
                d="M0 30L32 24 47 25 73 16 82 18 104 10 125 20 131 19 163 26 186 22 193 23 214 17 228 19 245 13 259 15 285 5 307 17 322 13 343 22 353 20 375 28 400 30V32H0Z"
              />
            </defs>
            <use href={"#" + ridge} fill="currentColor" opacity=".18" />
            <path
              d="M0 31Q24 31 61 27T112 25L146 20 183 27 203 26 212 27 241 22 264 24 282 19 302 23 313 21 354 28 400 31V32H0Z"
              fill="currentColor"
              opacity=".29"
            />
          </svg>
          {!!t.goal && (
            <i style={{ left: Math.min(100, (t.n / t.goal) * 100) + "%" }} />
          )}
          <GoalTrack rows={t.r} goal={t.goal} />
        </div>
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
