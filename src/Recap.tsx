import { useEffect, useMemo, useRef } from "react";
import { useApp, Measure } from "./ui.tsx";
import { complete, duration, subjectName, type Entry } from "./model.ts";
import { medals, earned, streakData, todayData } from "./progress.ts";
import { GoalTrack } from "./Progress.tsx";
import { DayRibbon } from "./DayRibbon.tsx";
export const ratings = ["Scattered", "Steady", "Deep"] as const;
export function Recap() {
  const { d, modal, open, save, start, today } = useApp(),
    { timer: t, used } = modal!.finished!,
    task = d.tasks.find((x) => x.id === t.task);
  const quality = d.entries.find((x) => x.group === t.id)?.quality;
  const [summary, reward, previousRows] = useMemo(() => {
    const before = d.entries.filter((x) => x.group !== t.id),
      after = todayData(d, d.entries, today),
      previous = todayData(d, before, today);
    const newly = () => {
      if (after.goal && previous.left && !after.left)
        return "Daily goal reached";
      const streak = streakData(d, d.entries, today);
      if (streak.done && !streakData(d, before, today).done)
        return streak.current + " day streak";
      if (d.settings.game) {
        const old = new Set(
          medals(d, before, today)
            .filter(earned)
            .map((x) => x.id),
        );
        const medal = medals(d, d.entries, today).find(
          (x) => earned(x) && !old.has(x.id),
        );
        if (medal) return "Medal earned, " + medal.name;
      }
      return "";
    };
    return [after, newly(), previous.r] as const;
  }, [d, t.id, today]);
  const ref = useRef<HTMLDivElement>(null);
  function rate(n: Entry["quality"]) {
    void save((v) => {
      for (const x of v.entries) if (x.group === t.id) x.quality = n;
    });
  }
  useEffect(() => {
    const el = ref.current!;
    const skip = () => {
      el.closest(".studio")?.classList.add("skipped");
      el.classList.add("skipped");
      window.dispatchEvent(new Event("skip-recap"));
    };
    const key = (e: KeyboardEvent) => {
      skip();
      if (
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        (e.target as HTMLElement).closest(
          "textarea,input,select,[contenteditable]",
        )
      )
        return;
      if (!e.repeat && /^[123]$/.test(e.key)) {
        e.preventDefault();
        rate(Number(e.key) as Entry["quality"]);
      }
      if (e.key === "Escape") open(null);
    };
    window.addEventListener("keydown", key);
    window.addEventListener("pointerdown", skip);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("pointerdown", skip);
      el.closest(".studio")?.classList.remove("skipped");
    };
  }, [t.id]);
  return (
    <div className="recap" ref={ref}>
      <div className="about saved">
        <span title={t.title || task?.name || subjectName(d, t.subject)}>
          {t.title || task?.name || subjectName(d, t.subject)}
        </span>{" "}
        <strong>{duration(used)} saved</strong>
      </div>
      {task && (
        <label className="row">
          <input
            type="checkbox"
            checked={!!task.done}
            onChange={() =>
              void save((v) => complete(v, t.task, Date.now()), "Task updated")
            }
          />
          <span title={task.name}>Done with {task.name}</span>
        </label>
      )}
      <DayRibbon date={today} rows={d.entries} land={t.id} />
      <div className="row between">
        <small className={reward ? "earned" : undefined}>
          {reward || "Today"}
        </small>
        <b>
          <Measure value={duration(summary.n)} />
          {!!summary.goal && " / " + duration(summary.goal)}
        </b>
      </div>
      <GoalTrack rows={summary.r} goal={summary.goal} previous={previousRows} />
      <div className="row between">
        <p>How was your focus?</p>
        <button
          className="plain recap-replay"
          onClick={() => open({ type: "weekReview", date: today, text: "Day" })}
        >
          Replay day
        </button>
      </div>
      <div className="tabs" aria-label="Focus quality" role="group">
        {ratings.map((name, i) => (
          <button
            key={name}
            className={quality === i + 1 ? "selected" : ""}
            aria-pressed={quality === i + 1}
            aria-keyshortcuts={String(i + 1)}
            onClick={() =>
              rate(
                quality === i + 1 ? undefined : ((i + 1) as Entry["quality"]),
              )
            }
          >
            {name}
          </button>
        ))}
      </div>
      <div className="controls row">
        {modal?.action && (
          <button
            autoFocus
            className="primary"
            onClick={() => {
              open(null);
              modal.action?.();
            }}
          >
            Start break
          </button>
        )}
        <button
          autoFocus={!modal?.action}
          onClick={() =>
            start({
              mode: "Stopwatch",
              kind: "Focus",
              task: t.task,
              subject: t.subject,
              project: t.project,
              title: t.title,
              tags: t.tags,
            })
          }
        >
          Keep going
        </button>
        <button className="plain" onClick={() => open(null)}>
          Done
        </button>
      </div>
    </div>
  );
}
