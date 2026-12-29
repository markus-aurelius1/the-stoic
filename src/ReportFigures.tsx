import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { useApp, Measure } from "./ui.tsx";
import {
  duration,
  format,
  total,
  share,
  subjectName,
  taskName,
  HOUR,
  type Entry,
  focus,
  projectOf,
} from "./model.ts";
import { weekdayTotals, distribution, workTime } from "./analysis.ts";
import { subjectColor } from "./Charts.tsx";
import type { ReportState } from "./ReportControls.tsx";

export function DurationFigure({ value }: { value: number }) {
  const { d } = useApp(),
    out = useRef<HTMLSpanElement>(null),
    last = useRef(0);
  useLayoutEffect(() => {
    const node = out.current!,
      from = last.current;
    last.current = value;
    if (
      !d.settings.motion ||
      matchMedia("(prefers-reduced-motion: reduce)").matches ||
      Math.abs(from - value) < 60000
    )
      return;
    let frame = 0;
    const start = performance.now(),
      step = (t: number) => {
        const progress = Math.max(0, Math.min(1, (t - start) / 420));
        if (progress === 1) {
          delete node.dataset.count;
          return;
        }
        node.dataset.count = duration(
          from + (value - from) * (1 - (1 - progress) ** 3),
        );
        frame = requestAnimationFrame(step);
      };
    step(start);
    return () => {
      cancelAnimationFrame(frame);
      delete node.dataset.count;
    };
  }, [value, d.settings.motion]);
  return (
    <span className="countTime" ref={out} aria-label={duration(value)}>
      <Measure value={duration(value)} />
    </span>
  );
}

export const dateLabel = (k: string) =>
  format(k, { month: "short", day: "numeric", year: "numeric" });
export const spanLabel = (a: string, b: string) =>
  a === b
    ? dateLabel(a)
    : format(a, {
        month: "short",
        day: "numeric",
        year: a.slice(0, 4) === b.slice(0, 4) ? undefined : "numeric",
      }) +
      " – " +
      dateLabel(b);

type Sample = { rows: Entry[]; days: string[] };
export function Comparison({
  current,
  prior,
}: {
  current: Sample;
  prior: Sample;
}) {
  const { open } = useApp(),
    [average, set] = useState(false),
    [dayIndex, highlight] = useState<number>();
  const samples = [prior, current].map((x) => weekdayTotals(x.rows, x.days));
  const value = (v: ReturnType<typeof weekdayTotals>[number]) =>
    v.n / (average ? v.days || 1 : 1);
  const peak = Math.max(1, ...samples.flat().map(value));
  return (
    <section className="paired">
      <div className="row between wrap">
        <h2>By weekday</h2>
        <select
          aria-label="Weekday measure"
          value={average ? "Average" : "Total"}
          onChange={(e) => set(e.target.value === "Average")}
        >
          <option>Total</option>
          <option>Average</option>
        </select>
      </div>
      <div className="duets">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day, i) => (
          <div
            key={day}
            onPointerEnter={() => highlight(i)}
            onFocus={() => highlight(i)}
            onPointerLeave={() => highlight(undefined)}
            onBlur={() => highlight(undefined)}
            data-current={dayIndex === i || undefined}
          >
            {samples.map((s, j) => {
              const bin = s[i],
                n = value(bin),
                label =
                  (j ? "Selected" : "Comparison") +
                  " · " +
                  day +
                  " · " +
                  (bin.days
                    ? workTime(n) +
                      (average ? " average" : "") +
                      " across " +
                      bin.days +
                      (bin.days === 1 ? " day" : " days")
                    : "outside period");
              return (
                <button
                  key={j}
                  data-tip={label}
                  aria-label={label}
                  disabled={!bin.days}
                  onClick={() =>
                    open({ type: "sessions", rows: bin.rows, text: label })
                  }
                >
                  <i style={{ height: (100 * n) / peak + "%" }} />
                </button>
              );
            })}
            <small>{day}</small>
          </div>
        ))}
      </div>
      <div className="duetKey">
        {["Comparison", "Selected"].map((text, i) => (
          <small key={text}>
            {text}
            {dayIndex !== undefined && (
              <b>
                {" "}
                {samples[i][dayIndex].days
                  ? duration(value(samples[i][dayIndex]))
                  : "—"}
              </b>
            )}
          </small>
        ))}
        <small>Peak {peak === 1 ? "0m" : duration(peak)}</small>
      </div>
    </section>
  );
}

export function Breakdown({
  rows,
  before,
  days,
  previousDays,
  state,
}: {
  rows: Entry[];
  before: Entry[];
  days: number;
  previousDays: number;
  state: ReportState;
}) {
  const { d, open, rows: all } = useApp(),
    {
      view: { by, scale, kind },
      patch,
    } = state;
  const [limit, more] = useState(7);
  const list = useMemo(
    () => distribution(d, rows, before, by),
    [d, rows, before, by],
  );
  const n = total(rows),
    prior = total(before);
  const measure = (time: number, previous = false) =>
    scale === "Daily average"
      ? time / (previous ? previousDays || 1 : days)
      : scale === "Share"
        ? time / (previous ? prior || 1 : n || 1)
        : time;
  const label = (time: number, previous = false) =>
    scale === "Share"
      ? (previous ? !prior : !n)
        ? "—"
        : share(time, previous ? prior : n) + "%"
      : workTime(measure(time, previous));
  const max =
    list.reduce(
      (m, x) => Math.max(m, measure(x.n), measure(x.previous?.n || 0, true)),
      0,
    ) || 1;
  const goals = useMemo(() => {
    if ((kind && kind !== "Focus") || by === "Task")
      return new Map<string, number>();
    const result = new Map<string, number>();
    for (const x of focus(all)) {
      const id = by === "Project" ? projectOf(d, x) : x.subject;
      result.set(id, (result.get(id) || 0) + x.end - x.start);
    }
    return result;
  }, [d, all, kind, by]);
  const name = (key: string) =>
    by === "Task"
      ? taskName(d, key) || "Unassigned"
      : by === "Project"
        ? d.projects.find((p) => p.id === key)?.name || "Unassigned"
        : subjectName(d, key);
  const active = list.filter((x) => x.n);
  return (
    <section className="breakdown">
      <div className="row wrap between">
        <h2>Time allocation</h2>
        <div className="row wrap">
          <select
            aria-label="Allocate by"
            value={by}
            onChange={(e) => {
              patch({ by: e.target.value as typeof by });
              more(7);
            }}
          >
            {["Subject", "Project", "Task"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <select
            aria-label="Allocation measure"
            value={scale}
            onChange={(e) => patch({ scale: e.target.value as typeof scale })}
          >
            {["Time", "Share", "Daily average"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </div>
      </div>
      <p>
        {!n
          ? "No matching time in the selected range."
          : active.length > 1 && active[0].n !== active.at(-1)!.n
            ? name(active[0].key) +
              " led with " +
              share(active[0].n, n) +
              "%. " +
              name(active.at(-1)!.key) +
              " had the least recorded time (" +
              duration(active.at(-1)!.n) +
              ")."
            : active.length +
              " " +
              by.toLowerCase() +
              (active.length === 1 ? "" : "s") +
              " with recorded time."}
      </p>
      <small>
        Active days contain at least one minute.{" "}
        {previousDays > 0 ? "The lower bar shows the comparison period." : ""}
      </small>
      {list.slice(0, limit).map((x) => {
        const row = x.items[0] ?? x.previous!.items[0],
          title = name(x.key),
          color =
            by === "Project" ? "var(--ice)" : subjectColor(d, row.subject),
          old = x.previous?.n || 0;
        const target = (by === "Project" ? d.projects : d.subjects).find(
          (a) => a.id === x.key,
        )?.target;
        return (
          <div
            key={x.key}
            className="allocationLine"
            data-subject={by === "Subject" ? x.key : undefined}
          >
            <button
              disabled={!x.n}
              data-tip={
                title + " · " + workTime(x.n) + " · " + share(x.n, n) + "%"
              }
              onClick={() =>
                open({ type: "sessions", text: title, rows: x.items })
              }
            >
              <span className="truncate">{title}</span>
              <b>{label(x.n)}</b>
              <i
                style={{
                  width: (100 * measure(x.n)) / max + "%",
                  background: color,
                }}
              />
            </button>
            {previousDays > 0 && (
              <button
                className="oldBar"
                disabled={!old}
                aria-label={title + " comparison " + label(old, true)}
                data-tip={title + " · " + workTime(old) + " previously"}
                onClick={() =>
                  open({
                    type: "sessions",
                    text: title + " · comparison",
                    rows: x.previous?.items,
                  })
                }
              >
                <i style={{ width: (100 * measure(old, true)) / max + "%" }} />
              </button>
            )}
            <small>
              {x.active} of {days} days · {share(x.n, n)}%
              {previousDays > 0 ? " · Previously " + label(old, true) : ""}
              {!!target && goals.has(x.key)
                ? " · Lifetime " +
                  duration(goals.get(x.key)!) +
                  " of " +
                  duration(target * HOUR)
                : ""}
            </small>
          </div>
        );
      })}
      {list.length > 7 && (
        <button onClick={() => more(limit >= list.length ? 7 : limit + 30)}>
          {limit >= list.length ? "Show fewer" : "Show more"}
        </button>
      )}
    </section>
  );
}
