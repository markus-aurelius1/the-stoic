import { useApp, Tabs } from "./ui.tsx";
import { useState } from "react";
import { subjectName, taskName, type Entry } from "./model.ts";
import { insights, groups, total, workTime, share } from "./analysis.ts";
import { segments, subjectColor } from "./Charts.tsx";
export function Insights({
  from,
  to,
  rows,
}: {
  from: string;
  to: string;
  rows: Entry[];
}) {
  const { d, now } = useApp();
  return (
    <section className="insights">
      <h2>Study insights</h2>
      {insights(d, rows, from, to, now).map((text) => (
        <p key={text}>{text}</p>
      ))}
    </section>
  );
}

/** Each subject or task as one bar. Bars share a scale, so lengths compare. */
export function Allocation({ rows }: { rows: Entry[] }) {
  const { d, open } = useApp(),
    [by, pick] = useState("Subject"),
    task = by === "Task",
    [all, more] = useState(false),
    parts = segments(d, rows),
    slices = task
      ? groups(rows, (x) => x.task)
      : parts.map((s) => ({
          ...s,
          items: rows.filter((x) =>
            s.key === "Other"
              ? !parts.some((p) => p.key === x.subject)
              : x.subject === s.key,
          ),
        })),
    n = total(rows);
  return (
    <section className="allocation slices">
      <div className="row between">
        <h2>Study time by {by.toLowerCase()}</h2>
        <Tabs options={["Subject", "Task"]} value={by} pick={pick} />
      </div>
      {!n && (
        <p>
          {task
            ? "Start a task to compare your time."
            : "Choose a subject for your next session."}
        </p>
      )}
      {(all ? slices : slices.slice(0, 7)).map((x) => {
        const name = task
          ? taskName(d, x.key) || "Unassigned"
          : x.key === "Other"
            ? "Other"
            : subjectName(d, x.key);
        return (
          <button
            key={x.key}
            type="button"
            className="slice"
            data-subject={task ? x.items[0].subject : x.key}
            title={name}
            onClick={() =>
              open({ type: "sessions", rows: x.items, text: name })
            }
          >
            <i
              style={{
                background: task
                  ? subjectColor(d, x.items[0].subject)
                  : subjectColor(d, x.key),
              }}
            />
            <span className="truncate">{name}</span>
            <b>{workTime(x.n)}</b>
            <small>{share(x.n, n)}%</small>
            <span className="bar">
              <span
                style={{
                  width:
                    (x.n / Math.max(...slices.map((a) => a.n))) * 100 + "%",
                  background: task
                    ? subjectColor(d, x.items[0].subject)
                    : subjectColor(d, x.key),
                }}
              />
            </span>
          </button>
        );
      })}
      {slices.length > 7 && (
        <button className="plain" onClick={() => more(!all)}>
          {all ? "Show fewer" : "Show all " + slices.length}
        </button>
      )}
    </section>
  );
}

export function Legend({ rows }: { rows: Entry[] }) {
  const { d } = useApp(),
    list = segments(d, rows);
  return list.length ? (
    <ul className="legend">
      {list.map((s) => (
        <li key={s.key}>
          <button className="plain" data-subject={s.key}>
            <i style={{ background: s.color }} />
            {s.key === "Other" ? "Other" : subjectName(d, s.key)}
          </button>
        </li>
      ))}
    </ul>
  ) : null;
}
