import { useLayoutEffect, useRef, useState } from "react";
import { useApp } from "./ui.tsx";
import {
  format,
  pad,
  time,
  title,
  total,
  focus,
  duration,
  reschedule,
  newTask,
  type Entry,
  type Task,
} from "./model.ts";
import { tone } from "./tones.ts";
const minute = (t: number) =>
  new Date(t).getHours() * 60 + new Date(t).getMinutes();
const clock = (n: number) => pad(Math.floor(n / 60)) + ":" + pad(n % 60);
type Block = {
  start: number;
  end: number;
  task?: Task;
  entry?: Entry;
  slot: number;
  columns: number;
};
function columns(plans: Task[], rows: Entry[]) {
  const blocks: Block[] = [];
  for (const task of plans) {
    if (!task.at) continue;
    const start = minute(Date.parse(task.due + "T" + task.at));
    blocks.push({
      start,
      end: Math.min(1440, start + task.estimate),
      task,
      slot: 0,
      columns: 1,
    });
  }
  for (const entry of rows)
    blocks.push({
      start: minute(entry.start),
      end: minute(entry.end) || 1440,
      entry,
      slot: 0,
      columns: 1,
    });
  const slots: number[] = [];
  let group: Block[] = [];
  for (const block of blocks.sort((a, b) => a.start - b.start)) {
    if (slots.every((end) => end <= block.start)) {
      slots.length = 0;
      group = [];
    }
    const free = slots.findIndex((end) => end <= block.start);
    block.slot = free < 0 ? slots.length : free;
    slots[block.slot] = block.end;
    group.push(block);
    for (const b of group) b.columns = slots.length;
  }
  return blocks;
}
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
    moved = useRef(false);
  useLayoutEffect(() => {
    const el = ref.current!;
    el.scrollTop = minute(now) * 1.2 - el.clientHeight * 0.42;
  }, [days[0], days.length]);
  const position = (e: React.PointerEvent) => {
    const box = e.currentTarget.getBoundingClientRect();
    return {
      date: days[
        Math.min(
          days.length - 1,
          Math.max(
            0,
            Math.floor(((e.clientX - box.left) * days.length) / box.width),
          ),
        )
      ],
      at: Math.max(
        0,
        Math.min(
          1440,
          15 * Math.round(((e.clientY - box.top) * 96) / box.height),
        ),
      ),
    };
  };
  return (
    <div
      className="scheduleGrid"
      style={{ "--days": days.length } as React.CSSProperties}
    >
      <div className="dayTitles">
        {days.map((k) => (
          <button
            key={k}
            aria-current={k === today ? "date" : undefined}
            onClick={() => pick(k)}
          >
            {format(k, { weekday: "short", day: "numeric" })}
            <small>{duration(total(focus(map[k] || [])))}</small>
          </button>
        ))}
      </div>
      <div className="timeScroll" ref={ref}>
        <div className="hourAxis">
          {Array.from({ length: 24 }, (_, i) => (
            <small key={i}>{pad(i)}:00</small>
          ))}
        </div>
        <div
          className="timeGrid"
          onPointerDown={(e) => {
            moved.current = false;
            if (e.button !== 0) return;
            const el = (e.target as HTMLElement).closest<HTMLButtonElement>(
              "button",
            );
            if (el && !el.dataset.task) return;
            const task = plans.find((t) => t.id === el?.dataset.task),
              { at, date } = position(e),
              start = task
                ? minute(Date.parse(date + "T" + task.at))
                : Math.min(at, 1425);
            set({
              date,
              task,
              start,
              end: start + (task?.estimate || 15),
              origin: at,
              offset: at - start,
              resize: (e.target as Element).matches(".resize"),
            });
          }}
          onPointerMove={(e) => {
            if (!drag || !e.buttons) return;
            const { at, date } = position(e);
            if (at === drag.origin && drag.date === date && !moved.current)
              return;
            e.currentTarget.setPointerCapture(e.pointerId);
            moved.current = true;
            if (drag.resize)
              set({ ...drag, end: Math.max(drag.start + 15, at) });
            else if (drag.task) {
              const start = Math.max(
                0,
                Math.min(1425, 15 * Math.round((at - drag.offset) / 15)),
              );
              set({ ...drag, date, start, end: start + drag.task.estimate });
            } else
              set({
                ...drag,
                start: Math.min(1425, drag.origin, at),
                end: Math.max(15, drag.origin, at),
              });
          }}
          onPointerCancel={() => set(undefined)}
          onPointerUp={() => {
            if (!drag) return;
            set(undefined);
            const { task, start, end, date } = drag,
              at = clock(start),
              estimate = Math.max(15, end - start);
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
          {days.map((k) => (
            <div key={k} className="dayColumn">
              {Array.from({ length: 24 }, (_, i) => (
                <i key={i} />
              ))}
              {columns(
                plans.filter((t) => t.due === k),
                map[k] || [],
              ).map(({ task, entry, start, end, slot, columns }) => {
                const item = (task || entry)!,
                  label =
                    (task ? "Planned, " + task.name : title(d, entry!)) +
                    ", " +
                    clock(start) +
                    " – " +
                    clock(end);
                return (
                  <button
                    key={item.id}
                    data-task={task?.id}
                    aria-label={label}
                    data-tip={label}
                    className={task ? "planBlock" : "doneBlock"}
                    style={
                      {
                        top: start * 1.2,
                        height: Math.max(3, (end - start) * 1.2),
                        left: (slot * 100) / columns + "%",
                        width: 100 / columns + "%",
                        "--tone":
                          entry && entry.kind !== "Focus"
                            ? "var(--fill)"
                            : tone(d, item.subject),
                      } as React.CSSProperties
                    }
                    onClick={(e) => {
                      if (e.detail && moved.current) return;
                      const original = d.entries.find((x) => x.id === item.id);
                      open(
                        task
                          ? { type: "task", task }
                          : original
                            ? { type: "entry", entry: original }
                            : { type: "notes" },
                      );
                    }}
                  >
                    {end - start >= 21 && (
                      <span>{task?.name || title(d, entry!)}</span>
                    )}
                    {task && <i className="resize" />}
                  </button>
                );
              })}
              {k === today && (
                <div
                  className="currentTime"
                  style={{ top: minute(now) * 1.2 }}
                />
              )}
              {drag?.date === k && (
                <div
                  className="previewBlock"
                  style={{
                    top: drag.start * 1.2,
                    height: (drag.end - drag.start) * 1.2,
                  }}
                >
                  {clock(drag.start)} – {clock(drag.end)}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
