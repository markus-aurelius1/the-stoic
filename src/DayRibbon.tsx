import { useState, type CSSProperties } from "react";
import {
  add,
  inRange,
  midnight,
  MIN,
  time,
  title,
  duration,
  type Entry,
  type Task,
} from "./model.ts";
import { available } from "./management.ts";
import { tone } from "./tones.ts";
import { useApp } from "./ui.tsx";
import { navigate } from "./Charts.tsx";
export function DayRibbon({
  date,
  rows,
  size = "row",
  plans,
  hot,
  highlight,
  passive = false,
  invite,
  land,
}: {
  date: string;
  rows: Entry[];
  size?: "hair" | "row" | "stage";
  plans?: Task[];
  hot?: string;
  highlight?: (group: string) => void;
  passive?: boolean;
  invite?: () => void;
  land?: string;
}) {
  const { d, open, now } = useApp(),
    [active, set] = useState(0);
  const end = midnight(add(date, 1)),
    blocks = [
      ...(
        plans ??
        (size === "stage" ? d.tasks.filter((t) => available(d, t)) : [])
      )
        .filter((t) => t.due === date && t.at)
        .map((task) => {
          const start = Date.parse(date + "T" + task.at);
          return {
            start,
            end: Math.min(end, start + task.estimate * MIN),
            name: task.name,
            task,
            subject: task.subject,
            id: task.id,
            group: "",
            pause: false,
          };
        }),
      ...inRange(rows, date).map((x) => ({
        ...x,
        task: undefined,
        name: title(d, x),
        pause: x.kind !== "Focus",
      })),
    ].sort((a, b) => a.start - b.start);
  const a = Math.min(
      Date.parse(date + "T06:00"),
      ...blocks.map((b) => b.start),
    ),
    b = Math.max(Date.parse(date + "T22:00"), ...blocks.map((b) => b.end));
  const pct = (x: number) => (100 * x) / (b - a) + "%";
  return (
    <div
      className={"ribbon " + size}
      role={passive ? undefined : "group"}
      aria-label={passive ? undefined : "Day ribbon, " + date}
      onKeyDown={navigate}
      onPointerLeave={() => highlight?.("")}
      onBlur={() => highlight?.("")}
    >
      {size === "stage" && (
        <>
          {[0, 1, 2, 3, 4].map((i) => (
            <small key={i} style={{ left: i * 25 + "%" }}>
              {time(a + ((b - a) * i) / 4)}
            </small>
          ))}
          <div className="planlane" />
          {invite && !blocks.some((x) => x.task) && (
            <button className="invite" onClick={invite}>
              Plan your first block
            </button>
          )}
        </>
      )}
      <div className="recordlane" />
      {blocks.map((x, i) => {
        const text =
          (x.task ? "Planned, " : "") +
          x.name +
          ", " +
          time(x.start) +
          " – " +
          time(x.end) +
          ", " +
          duration(x.end - x.start);
        const props = {
          className:
            "piece " +
            (x.task ? "planned" : x.pause ? "pause" : "recorded") +
            (land && x.group === land ? " landing" : ""),
          style: {
            left: pct(x.start - a),
            width: pct(x.end - x.start),
            "--tone": tone(d, x.subject),
          } as CSSProperties,
          "data-subject": x.subject,
        };
        return passive ? (
          <i key={x.id} {...props} />
        ) : (
          <button
            type="button"
            key={x.id}
            {...props}
            className={props.className + " hit"}
            data-hot={(!!hot && hot === x.group) || undefined}
            tabIndex={i === Math.min(blocks.length - 1, active) ? 0 : -1}
            aria-label={text}
            data-tip={text}
            onPointerEnter={() => highlight?.(x.group)}
            onFocus={() => {
              set(i);
              highlight?.(x.group);
            }}
            onClick={() => {
              const entry = d.entries.find((e) => e.id === x.id);
              open(
                x.task
                  ? { type: "task", task: x.task }
                  : entry
                    ? { type: "entry", entry }
                    : { type: "notes" },
              );
            }}
          >
            {size === "stage" && <span>{x.name}</span>}
          </button>
        );
      })}
      {now >= a && now < b && (
        <i className="ribbon-now" style={{ left: pct(now - a) }} />
      )}
    </div>
  );
}
