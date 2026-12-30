import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Minus, Plus, LocateFixed } from "lucide-react";
import { useApp } from "./ui.tsx";
import {
  format,
  time,
  title,
  total,
  focus,
  duration,
  reschedule,
  newTask,
  MIN,
  type Entry,
  type Task,
} from "./model.ts";
import {
  calendarBlocks,
  dayPosition,
  dayScale,
  dayTicks,
  planInterval,
} from "./calendar.ts";
import { tone } from "./tones.ts";

type Drag = {
  task?: Task;
  resize: boolean;
  date: string;
  start: number;
  end: number;
  origin: number;
  offset: number;
};
export function Schedule({
  days,
  plans,
  map,
  subject,
  pick,
}: {
  days: string[];
  plans: Task[];
  map: Record<string, Entry[]>;
  subject: string;
  pick: (date: string) => void;
}) {
  const { d, save, open, today, now } = useApp(),
    ref = useRef<HTMLDivElement>(null),
    [drag, set] = useState<Drag>(),
    [zoom, setZoom] = useState(1.2),
    moved = useRef(false);
  const anchor = useRef<number | null>(null);
  function magnify(next: number) {
    const el = ref.current;
    if (!el || next === zoom) return;
    anchor.current = (el.scrollTop + el.clientHeight / 2) / height;
    setZoom(next);
  }
  const height = 1440 * zoom;
  const layouts = useMemo(
    () => days.map((k) => calendarBlocks(k, plans, map[k] || [], 18 / zoom)),
    [days.join(), plans, map, zoom],
  );
  useLayoutEffect(() => {
    const el = ref.current!;
    if (anchor.current !== null) {
      el.scrollTop = anchor.current * height - el.clientHeight / 2;
      anchor.current = null;
      return;
    }
    const at = days.includes(today)
      ? dayPosition(today, now)
      : layouts.flat().length
        ? dayPosition(
            days[layouts.findIndex((x) => x.length)],
            layouts.flat()[0].start,
          )
        : 8 / 24;
    el.scrollTop = Math.max(0, at * height - el.clientHeight * 0.32);
  }, [days[0], days.length, zoom]);
  const position = (e: React.PointerEvent) => {
    const box = e.currentTarget.getBoundingClientRect();
    const date =
      days[
        Math.min(
          days.length - 1,
          Math.max(
            0,
            Math.floor(((e.clientX - box.left) * days.length) / box.width),
          ),
        )
      ];
    const scale = dayScale(date);
    const offset = Math.max(
      0,
      Math.min(
        scale.minutes - 15,
        15 *
          Math.round(
            (((e.clientY - box.top) / box.height) * scale.minutes) / 15,
          ),
      ),
    );
    return { date, at: scale.start + offset * MIN };
  };
  return (
    <div
      className="scheduleGrid"
      style={
        {
          "--days": days.length,
          "--calendar-height": height + "px",
          "--hour-height": 60 * zoom + "px",
        } as React.CSSProperties
      }
    >
      <div className="calendarDensity">
        <small>{Intl.DateTimeFormat().resolvedOptions().timeZone} </small>
        <div className="row">
          {days.includes(today) && (
            <button
              className="jump-now"
              data-tip="Jump to current time"
              onClick={() => {
                const el = ref.current!;
                el.scrollTop =
                  dayPosition(today, Date.now()) * height -
                  el.clientHeight * 0.32;
              }}
            >
              <LocateFixed />
              Now
            </button>
          )}
          <button
            aria-label="Zoom calendar out"
            disabled={zoom <= 0.8}
            onClick={() => magnify(Math.max(0.8, zoom - 0.4))}
          >
            <Minus size={14} />
          </button>
          <button data-tip="Reset zoom" onClick={() => magnify(1.2)}>
            {Math.round((zoom / 1.2) * 100)}%
          </button>
          <button
            aria-label="Zoom calendar in"
            disabled={zoom >= 2}
            onClick={() => magnify(Math.min(2, zoom + 0.4))}
          >
            <Plus size={14} />
          </button>
        </div>
      </div>
      <div className="dayTitles">
        {days.map((k) => (
          <button
            key={k}
            aria-current={k === today ? "date" : undefined}
            onClick={() => pick(k)}
          >
            <span>{format(k, { weekday: "short" })}</span>
            <strong>{Number(k.slice(-2))}</strong>
            <small>{duration(total(focus(map[k] || [])))}</small>
            {layouts[days.indexOf(k)].length > 10 && (
              <small>{layouts[days.indexOf(k)].length} blocks · open day</small>
            )}
            {dayScale(k).minutes !== 1440 && (
              <small>{dayScale(k).minutes / 60} hour day</small>
            )}
          </button>
        ))}
      </div>
      <div className="timeScroll" ref={ref}>
        <div className="hourAxis" style={{ height }}>
          {dayTicks(days[0]).map((t) => (
            <small key={t.at} style={{ top: t.position * height }}>
              {time(t.at)}
            </small>
          ))}
        </div>
        <div
          className="timeGrid"
          onPointerDown={(e) => {
            moved.current = false;
            if (e.button !== 0 || e.pointerType === "touch") return;
            const el = (e.target as HTMLElement).closest<HTMLButtonElement>(
              "button",
            );
            if (el && (!el.dataset.task || el.dataset.continuation)) return;
            const task = plans.find((t) => t.id === el?.dataset.task),
              { at, date } = position(e),
              start = task ? planInterval(task)!.start : at;
            set({
              date,
              task,
              start,
              end: start + (task?.estimate || 15) * MIN,
              origin: at,
              offset: at - start,
              resize: (e.target as Element).matches(".resize"),
            });
          }}
          onPointerMove={(e) => {
            if (!drag || !e.buttons) return;
            const { at, date } = position(e);
            if (at === drag.origin && date === drag.date && !moved.current)
              return;
            e.currentTarget.setPointerCapture(e.pointerId);
            moved.current = true;
            if (drag.resize)
              set({ ...drag, end: Math.max(drag.start + 15 * MIN, at) });
            else if (drag.task) {
              const scale = dayScale(date),
                start = Math.max(
                  scale.start,
                  Math.min(scale.end - 15 * MIN, at - drag.offset),
                );
              set({
                ...drag,
                date,
                start,
                end: start + drag.task.estimate * MIN,
              });
            } else if (date === drag.date)
              set({
                ...drag,
                start: Math.min(drag.origin, at),
                end: Math.max(drag.origin + 15 * MIN, at),
              });
          }}
          onPointerCancel={() => set(undefined)}
          onPointerUp={() => {
            if (!drag) return;
            set(undefined);
            const { task, start, end, date } = drag,
              at = time(start),
              estimate = Math.max(15, (end - start) / MIN);
            if (!task) {
              open({
                type: "task",
                task: { ...newTask(date, subject), at, estimate, event: true },
              });
              return;
            }
            if (!moved.current) return;
            void save((v) => {
              const x = v.tasks.find((t) => t.id === task.id);
              if (x?.flex && !x.at && task.flex?.start === x.flex.start) {
                x.flex = {
                  ...x.flex,
                  start,
                  minutes: Math.round(estimate),
                  locked: true,
                };
                return;
              }
              if (
                !x ||
                x.due !== task.due ||
                x.at !== task.at ||
                x.estimate !== task.estimate
              )
                throw Error("Plan already changed.");
              reschedule(x, date);
              Object.assign(x, { at, estimate, starter: false });
            }, "Plan updated");
          }}
        >
          {days.map((k, index) => (
            <div
              key={k}
              className={"dayColumn" + (k === today ? " isToday" : "")}
            >
              {dayTicks(k).map((t) => (
                <i key={t.at} style={{ top: t.position * height }}>
                  {dayScale(k).minutes !== 1440 && (
                    <small>
                      {time(t.at)} {new Date(t.at).toTimeString().split(" ")[1]}
                    </small>
                  )}
                </i>
              ))}
              {layouts[index].map(
                ({
                  task,
                  entry,
                  start,
                  end,
                  slot,
                  columns,
                  continuesBefore,
                  continuesAfter,
                }) => {
                  const originalEntry =
                    entry && d.entries.find((x) => x.id === entry.id);
                  continuesBefore ||=
                    !!originalEntry && originalEntry.start < start;
                  continuesAfter ||= !!originalEntry && originalEntry.end > end;
                  const item = (task || entry)!,
                    top = dayPosition(k, start) * height,
                    actualHeight =
                      (dayPosition(k, end) - dayPosition(k, start)) * height;
                  const label =
                    (task ? "Planned, " + task.name : title(d, entry!)) +
                    ", " +
                    format(k) +
                    ", " +
                    time(start) +
                    " – " +
                    (end === dayScale(k).end ? "24:00" : time(end)) +
                    ", " +
                    duration(end - start) +
                    (continuesBefore ? ", continued from previous day" : "") +
                    (continuesAfter ? ", continues next day" : "");
                  return (
                    <button
                      key={(task ? "plan:" : "entry:") + item.id + ":" + start}
                      data-motion-id={
                        task && !continuesBefore ? "plan:" + task.id : undefined
                      }
                      data-moving={
                        (!!task &&
                          moved.current &&
                          drag?.task?.id === task.id) ||
                        undefined
                      }
                      data-task={task?.id}
                      data-continuation={(task && continuesBefore) || undefined}
                      data-entry={entry?.id}
                      aria-label={label}
                      data-tip={label}
                      className={
                        (task ? "planBlock" : "doneBlock") +
                        (actualHeight < 26 ? " shortBlock" : "")
                      }
                      style={
                        {
                          top: Math.min(top, height - 18),
                          height: Math.max(18, actualHeight),
                          left: `min(calc(${(slot * 100) / columns}% + 3px), calc(100% - 6px))`,
                          width: `max(5px, calc(${100 / columns}% - 6px))`,
                          "--tone":
                            entry && entry.kind !== "Focus"
                              ? "var(--muted)"
                              : tone(d, item.subject),
                        } as React.CSSProperties
                      }
                      onClick={(e) => {
                        if (e.detail && moved.current) return;
                        const original = d.entries.find(
                          (x) => x.id === item.id,
                        );
                        open(
                          task
                            ? { type: "task", task }
                            : original
                              ? { type: "entry", entry: original }
                              : { type: "notes" },
                        );
                      }}
                    >
                      <span>
                        {continuesBefore ? "↳ " : ""}
                        {task?.name || title(d, entry!)}
                        {continuesAfter ? " ↴" : ""}
                      </span>
                      {actualHeight >= 48 && (
                        <small>
                          {time(start)} · {duration(end - start)}
                        </small>
                      )}
                      {task && actualHeight >= 24 && <i className="resize" />}
                    </button>
                  );
                },
              )}
              {k === today && (
                <div
                  className="currentTime"
                  style={{ top: dayPosition(k, now) * height }}
                >
                  <span>{time(now)}</span>
                </div>
              )}
              {drag?.date === k && (
                <div
                  className="previewBlock"
                  aria-hidden
                  style={{
                    top: dayPosition(k, drag.start) * height,
                    height:
                      (dayPosition(k, drag.end) - dayPosition(k, drag.start)) *
                      height,
                  }}
                >
                  {time(drag.start)} – {time(drag.end)}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
