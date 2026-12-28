import { tone } from "./tones.ts";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { useApp } from "./ui.tsx";
import { HOUR, duration, format, type Data, type Entry } from "./model.ts";
import {
  groups,
  series,
  hourly,
  workTime,
  season,
  seasonHeights,
  ridgePath,
} from "./analysis.ts";

export function navigate(e: KeyboardEvent<Element>) {
  const targets = Array.from(
    e.currentTarget.querySelectorAll<HTMLElement | SVGElement>(".hit"),
  );
  const i = targets.indexOf(e.target as HTMLElement);
  if (i < 0) return;
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    targets[i].dispatchEvent(new MouseEvent("click", { bubbles: true }));
    return;
  }
  const next =
    e.key === "Home"
      ? 0
      : e.key === "End"
        ? targets.length - 1
        : ["ArrowLeft", "ArrowUp"].includes(e.key)
          ? i - 1
          : ["ArrowRight", "ArrowDown"].includes(e.key)
            ? i + 1
            : null;
  if (next === null) return;
  e.preventDefault();
  targets[Math.max(0, Math.min(targets.length - 1, next))].focus();
}

/** Charts draw themselves the first time they are scrolled into view. */
export function useSeen<T extends Element>() {
  const ref = useRef<T>(null),
    [seen, see] = useState(false);
  useEffect(() => {
    if (seen || !ref.current) return;
    const watch = new IntersectionObserver(
      ([entry]) => entry.intersectionRatio >= 0.2 && see(true),
      { threshold: 0.2 },
    );
    watch.observe(ref.current);
    return () => watch.disconnect();
  }, [seen]);
  return [ref, seen] as const;
}

export const subjectColor = tone;
export function segments(d: Data, rows: Entry[], scope = rows) {
  const parts = groups(rows, (x) => x.subject);
  const keys = scope === rows ? parts : groups(scope, (x) => x.subject);
  const keep = new Set(
    keys.slice(0, keys.length > 8 ? 7 : 8).map((x) => x.key),
  );
  const order = d.subjects.map((x) => x.id);
  const out = parts
    .filter((x) => keep.has(x.key))
    .sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key))
    .map(({ key, n }) => ({ key, n, color: tone(d, key) }));
  const other = parts.reduce((n, x) => (keep.has(x.key) ? n : n + x.n), 0);
  if (other) out.push({ key: "Other", n: other, color: "var(--fill)" });
  return out;
}
export type Column = {
  k: string;
  n: number;
  r: Entry[];
  /** Spoken and shown on hover, for example "Mon 28 Dec, 1 h 20 min". */
  tip: string;
  label?: string;
  /** Printed above the column. Keep to the one or two that matter. */
  value?: string;
  tone?: "now" | "best";
  parts?: { key: string; n: number; color: string }[];
  /** Break time, drawn under the baseline. */
  below?: number;
};
export function Columns({
  points,
  label,
  height = 170,
  goal = 0,
  style = "Bars",
  pick,
  children,
}: {
  points: Column[];
  label: string;
  height?: number;
  goal?: number;
  style?: string;
  pick: (p: Column, i: number) => void;
  children?: ReactNode;
}) {
  const [active, set] = useState(-1),
    [ref, seen] = useSeen<HTMLDivElement>();
  const max = Math.max(goal || 1, ...points.map((p) => p.n)),
    low = Math.max(0, ...points.map((p) => p.below || 0)),
    up = (n: number) => (n / max) * 100,
    bars = style === "Bars",
    // Tab lands on the newest column, which is usually the interesting one.
    stop = active < 0 ? points.length - 1 : Math.min(active, points.length - 1);
  const x = (i: number) => ((i + 0.5) / points.length) * 100;
  const path = points
    .map((p, i) => {
      if (!i) return "M" + x(0) + " " + (100 - up(p.n));
      const mid = (x(i - 1) + x(i)) / 2;
      return `C${mid} ${100 - up(points[i - 1].n)} ${mid} ${100 - up(p.n)} ${x(i)} ${100 - up(p.n)}`;
    })
    .join("");
  return (
    <div
      ref={ref}
      className={"plot" + (seen ? " seen" : "") + (bars ? "" : " lines")}
    >
      <div className="scroll">
        <div
          className="cols"
          role="group"
          aria-label={label}
          onKeyDown={navigate}
          data-dense={points.length > 45 || undefined}
          style={
            {
              "--n": points.length,
              "--h": height + "px",
              "--low": low ? Math.max(6, (low / max) * height) + "px" : "0px",
            } as CSSProperties
          }
        >
          {!bars && (
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
              {style !== "Line" && (
                <path
                  className="area"
                  d={path + `L${x(points.length - 1)} 100L${x(0)} 100Z`}
                />
              )}
              <path className="stroke" d={path} pathLength={1} />
            </svg>
          )}
          {goal > 0 && (
            <span
              className="goalline"
              style={{ top: height * (1 - goal / max) + "px" }}
            >
              <small>Goal {duration(goal)}</small>
            </span>
          )}
          {points.map((p, i) => (
            <button
              key={i}
              type="button"
              className={"hit" + (p.tone ? " " + p.tone : "")}
              tabIndex={i === stop ? 0 : -1}
              aria-label={
                p.label && !p.tip.includes(p.label)
                  ? p.label + ", " + p.tip
                  : p.tip
              }
              data-tip={p.tip}
              onFocus={() => set(i)}
              onClick={() => pick(p, i)}
              style={{ "--i": i / points.length } as CSSProperties}
            >
              <span className="stem">
                {p.value && (
                  <b style={{ bottom: `calc(${up(p.n)}% + 6px)` }}>{p.value}</b>
                )}
                {bars ? (
                  <i
                    className={p.n ? undefined : "zero"}
                    style={{ height: p.n ? `max(4px, ${up(p.n)}%)` : 4 }}
                  >
                    {p.parts &&
                      p.parts.map((s) => (
                        <i
                          key={s.key}
                          data-subject={s.key}
                          style={{ flexGrow: s.n, background: s.color }}
                        />
                      ))}
                  </i>
                ) : (
                  <i className="dot" style={{ bottom: up(p.n) + "%" }} />
                )}
              </span>
              {low > 0 && (
                <span className="below">
                  <i
                    style={{
                      height: p.below
                        ? `max(2px, ${(p.below / low) * 100}%)`
                        : 0,
                    }}
                  />
                </span>
              )}
              {p.label && <small>{p.label}</small>}
            </button>
          ))}
        </div>
      </div>
      {children}
    </div>
  );
}

const long = (k: string) =>
  format(k, { weekday: "short", day: "numeric", month: "short" });
export function Bars({
  rows,
  days,
  style = "Bars",
  unit = "Day",
  color = false,
  breaks,
}: {
  rows: Entry[];
  days: string[];
  style?: string;
  unit?: string;
  color?: boolean;
  breaks?: Entry[];
}) {
  const { d, today, open } = useApp(),
    points = series(rows, days, unit, style),
    rest = breaks && series(breaks, days, unit, "Bars");
  const name = (k: string) =>
    unit === "Year"
      ? k.slice(0, 4)
      : unit === "Month"
        ? format(k, { month: "long", year: "numeric" })
        : unit === "Week"
          ? "Week of " + format(k)
          : long(k);
  const label = (k: string, i: number) => {
    const last = i === points.length - 1;
    if (unit === "Year") return k.slice(0, 4);
    if (unit === "Month")
      return points.length <= 12
        ? format(k, { month: "short" })
        : i % 6 === 0
          ? format(k, { month: "short", year: "2-digit" })
          : undefined;
    if (unit === "Day" && points.length <= 7)
      return format(k, { weekday: "short" });
    if (last && k === today) return "Today";
    // Leave clear space around the final label.
    const step = Math.ceil(points.length / 6);
    return last || (i % step === 0 && points.length - 1 - i >= step * 0.7)
      ? format(k)
      : undefined;
  };
  return (
    <Columns
      label="Focus history"
      style={style}
      goal={unit === "Day" && style !== "Growth" ? d.settings.goal * HOUR : 0}
      points={points.map((p, i) => ({
        ...p,
        label: label(p.k, i),
        tone: unit === "Day" && p.k === today ? "now" : undefined,
        parts: color && style === "Bars" ? segments(d, p.r) : undefined,
        below: rest ? rest[i].n : undefined,
        tip:
          name(p.k) +
          ", " +
          workTime(p.n) +
          (style === "Growth" ? " in total" : "") +
          (rest?.[i].n ? ", " + workTime(rest[i].n) + " of breaks" : ""),
      }))}
      pick={(p, i) =>
        open({
          type: "sessions",
          date: unit === "Day" ? p.k : undefined,
          text: name(p.k),
          rows:
            style === "Growth"
              ? points.slice(0, i + 1).flatMap((x) => x.r)
              : p.r,
        })
      }
    />
  );
}
export function Season({ rows }: { rows: Entry[] }) {
  const { today, open } = useApp(),
    points = season(rows, today),
    heights = seasonHeights(points.map((p) => p.n)),
    path = ridgePath(heights),
    [active, set] = useState(89),
    [ref, seen] = useSeen<HTMLElement>();
  const label = ({ k, n }: { k: string; n: number }) =>
    format(k, { month: "short", day: "numeric", year: "numeric" }) +
    ", " +
    workTime(n);
  return (
    <section ref={ref} className={"card season" + (seen ? " seen" : "")}>
      <div className="row between wrap">
        <h2>This season</h2>
        <small>{label(points[active])}</small>
      </div>
      <svg
        width="100%"
        height="150"
        viewBox="-.5 -3 90 104"
        preserveAspectRatio="none"
        role="group"
        aria-label="Focus over the last 90 days"
        onKeyDown={navigate}
      >
        <path className="ridge" d={path + " L89 100 L0 100 Z"} />
        {points.map((p, i) => (
          <rect
            className="hit"
            key={p.k}
            x={i - 0.5}
            width="1"
            y="-3"
            height="104"
            role="button"
            tabIndex={i === active ? 0 : -1}
            aria-label={label(p)}
            onPointerEnter={() => set(i)}
            onFocus={() => set(i)}
            onClick={() =>
              open({
                type: "sessions",
                text: format(p.k),
                date: p.k,
                rows: p.r,
              })
            }
          />
        ))}
      </svg>
      <div className="row between">
        <small>{format(points[0].k)}</small>
        <small>Today</small>
      </div>
      <div className="accessible">
        <table>
          <caption>Daily focus over the last 90 days</caption>
          <thead>
            <tr>
              <th>Date</th>
              <th>Focus</th>
            </tr>
          </thead>
          <tbody>
            {points.map((p) => (
              <tr key={p.k}>
                <th scope="row">{p.k}</th>
                <td>{workTime(p.n)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
export function Hours({ rows }: { rows: Entry[] }) {
  const { open } = useApp(),
    { points } = hourly(rows),
    peak = points.reduce((a, p) => (p.n > a.n ? p : a), points[0]);
  const hour = (k: string) => k.padStart(5, "0");
  return (
    <section className="card">
      <div className="row between">
        <h2>Time of day</h2>
        {peak.n > 0 && <small>Peak at {hour(peak.k)}</small>}
      </div>
      <Columns
        label="Focus by hour"
        height={150}
        points={points.map((p, i) => ({
          ...p,
          label: i % 6 === 0 ? hour(p.k) : i === 23 ? "24:00" : undefined,
          tone: p.n && p === peak ? "best" : undefined,
          tip: hour(p.k) + ", " + workTime(p.n),
        }))}
        pick={(p) => open({ type: "sessions", text: hour(p.k), rows: p.r })}
      />
    </section>
  );
}
