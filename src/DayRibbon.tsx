import { calendarTasks, planInterval } from "./calendar.ts";
import { useRef, useState, type CSSProperties } from "react";
import {
  add,
  inRange,
  midnight,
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
  fullDay = false,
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
  fullDay?: boolean;
  passive?: boolean;
  invite?: () => void;
  land?: string;
}) {
  const { d, open, now } = useApp(),
    drag = useRef<{ x: number; moved: boolean } | null>(null),
    [active, set] = useState(0);
  const end = midnight(add(date, 1)),
    blocks = [
      ...(
        plans ??
        (size === "stage"
          ? calendarTasks(d, date).filter((t) => available(d, t))
          : [])
      )
        .filter((t) => {
          const interval = planInterval(t);
          return (
            interval && interval.start < end && interval.end > midnight(date)
          );
        })
        .map((task) => {
          const interval = planInterval(task)!;
          const start = Math.max(midnight(date), interval.start);
          return {
            start,
            end: Math.min(end, interval.end),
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
  const a = fullDay
      ? midnight(date)
      : Math.min(Date.parse(date + "T06:00"), ...blocks.map((b) => b.start)),
    b = fullDay
      ? end
      : Math.max(Date.parse(date + "T22:00"), ...blocks.map((b) => b.end));
  const pct = (x: number) => (100 * x) / (b - a) + "%";
  return (
    <div
      className={"ribbon " + size}
      role={passive ? undefined : "group"}
      aria-label={passive ? undefined : "Day ribbon, " + date}
      onKeyDown={navigate}
      onPointerDown={(e) => {
        if (
          passive ||
          e.button !== 0 ||
          (e.target as Element).closest(".invite")
        )
          return;
        drag.current = { x: e.clientX, moved: false };
      }}
      onPointerMove={(e) => {
        if (!drag.current || !e.buttons || !blocks.length) return;
        if (Math.abs(e.clientX - drag.current.x) < 4 && !drag.current.moved)
          return;
        drag.current.moved = true;
        const root = e.currentTarget,
          box = root.getBoundingClientRect();
        root.setPointerCapture(e.pointerId);
        const instant = a + ((b - a) * (e.clientX - box.left)) / box.width;
        const plan = size === "stage" && e.clientY - box.top < 44;
        let closest = 0,
          distance = Infinity;
        blocks.forEach((x, i) => {
          const n =
            Math.max(0, x.start - instant, instant - x.end) +
            (!!x.task === plan ? 0 : b - a);
          if (n < distance) {
            distance = n;
            closest = i;
          }
        });
        set(closest);
        highlight?.(blocks[closest].group);
        root
          .querySelectorAll(".piece")
          [closest]?.dispatchEvent(new Event("scrub", { bubbles: true }));
      }}
      onPointerUp={() => {
        if (drag.current?.moved) highlight?.("");
        drag.current = null;
      }}
      onPointerCancel={() => {
        highlight?.("");
        drag.current = null;
      }}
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
