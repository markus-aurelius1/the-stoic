import { useId, useMemo } from "react";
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
import {
  total,
  midnight,
  add,
  time,
  subjectName,
  pad,
  HOUR,
  duration,
  format,
  off,
  type Data,
  type Entry,
} from "./model.ts";
import { groups, series, hourly, workTime, season } from "./analysis.ts";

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
export function segments(
  d: Data,
  rows: Entry[],
  scope = rows,
  known?: string[],
) {
  const parts = groups(rows, (x) => x.subject);
  const keys = scope === rows ? parts : groups(scope, (x) => x.subject);
  const keep = new Set(
    known ?? keys.slice(0, keys.length > 8 ? 7 : 8).map((x) => x.key),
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
  windows?: { start: number; end: number; color: string; key?: string }[];
  parts?: { key: string; n: number; color: string }[];
  /** Break time, drawn under the baseline. */
  below?: number;
};
export function Columns({
  points,
  label,
  height = 170,
  average = false,
  goal = 0,
  style = "Bars",
  pick,
  children,
}: {
  points: Column[];
  label: string;
  height?: number;
  average?: boolean;
  goal?: number;
  style?: string;
  pick: (p: Column, i: number) => void;
  children?: ReactNode;
}) {
  const gradient = useId();
  const { open } = useApp(),
    drag = useRef<number | null>(null),
    [range, select] = useState<number[]>([]),
    [active, set] = useState(-1),
    [inspecting, inspect] = useState(false),
    [ref, seen] = useSeen<HTMLDivElement>();
  const low = Math.max(0, ...points.map((p) => p.below || 0)),
    max = Math.max(low, goal || 1, ...points.map((p) => p.n)),
    up = (n: number) => (n / max) * 100,
    bars = style === "Bars",
    // Tab lands on the newest column, which is usually the interesting one.
    stop = active < 0 ? points.length - 1 : Math.min(active, points.length - 1);
  const x = (i: number) => ((i + 0.5) / points.length) * 100;
  const selected = range.length
    ? points
        .slice(Math.min(...range), Math.max(...range) + 1)
        .flatMap((p) => p.r)
    : [];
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
      <div className="plotScale" aria-hidden>
        <small>
          {points[0]?.windows
            ? "00:00 – 24:00"
            : label === "Session counts by length"
              ? Math.max(0, ...points.map((p) => p.n)) + " sessions"
              : duration(max === 1 ? 0 : max)}
        </small>
        <strong className="truncate">
          {inspecting && points[active]?.tip}
        </strong>
      </div>
      <div className="scroll">
        <div
          className="cols"
          onPointerEnter={() => inspect(true)}
          onPointerLeave={() => inspect(false)}
          onFocus={() => inspect(true)}
          onBlur={() => inspect(false)}
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            const el = e.currentTarget,
              r = el.getBoundingClientRect();
            drag.current = Math.floor(
              ((e.clientX - r.left) * points.length) / r.width,
            );
            select([]);
            (e.target as Element).setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect(),
              i = Math.max(
                0,
                Math.min(
                  points.length - 1,
                  Math.floor(((e.clientX - r.left) * points.length) / r.width),
                ),
              );
            set(i);
            if (drag.current !== null) {
              if (i !== drag.current || range.length) select([drag.current, i]);
              e.currentTarget
                .querySelectorAll(".hit")
                [i]?.dispatchEvent(new Event("scrub", { bubbles: true }));
            }
          }}
          onPointerUp={(e) => {
            if (
              drag.current !== null &&
              !range.length &&
              points[drag.current]
            ) {
              const i = drag.current;
              pick(points[i], i);
            }
            drag.current = null;
          }}
          onPointerCancel={() => (drag.current = null)}
          onClickCapture={(e) => {
            if (e.detail && range.length) e.stopPropagation();
          }}
          role="group"
          aria-label={label}
          onKeyDown={(e) => {
            if (e.shiftKey && e.key.startsWith("Arrow")) {
              const i = Array.from(
                e.currentTarget.querySelectorAll(".hit"),
              ).indexOf(e.target as Element);
              const next = Math.min(
                points.length - 1,
                Math.max(
                  0,
                  i + (["ArrowRight", "ArrowDown"].includes(e.key) ? 1 : -1),
                ),
              );
              select([range[0] ?? i, next]);
            }
            navigate(e);
          }}
          data-dense={points.length > 45 || undefined}
          style={
            {
              "--n": points.length,
              "--h": height + "px",
              "--low": low ? (low / max) * height + "px" : "0px",
            } as CSSProperties
          }
        >
          <div className="plotGuides" aria-hidden>
            <i
              data-visible={
                (inspecting && active >= 0 && active < points.length) ||
                undefined
              }
              style={{
                transform:
                  "translateX(" +
                  (points.length ? x(Math.max(0, stop)) : 0) +
                  "%)",
              }}
            />
          </div>
          {average && (
            <svg
              className="mean"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              aria-label="Seven-day average"
            >
              <polyline
                points={points
                  .map((p, i) => {
                    const list = points.slice(Math.max(0, i - 6), i + 1);
                    return (
                      x(i) +
                      "," +
                      (100 -
                        up(list.reduce((n, x) => n + x.n, 0) / list.length))
                    );
                  })
                  .join(" ")}
              />
            </svg>
          )}
          {!bars && (
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
              <defs>
                <linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1">
                  <stop stopColor="var(--ice)" stopOpacity=".36" />
                  <stop offset="1" stopColor="var(--ice)" stopOpacity=".025" />
                </linearGradient>
              </defs>
              {style !== "Line" && (
                <path
                  className="area"
                  style={{ fill: "url(#" + gradient + ")" }}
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
              data-inspecting={(inspecting && i === active) || undefined}
              onFocus={() => set(i)}
              data-selected={
                (range.length > 0 &&
                  i >= Math.min(...range) &&
                  i <= Math.max(...range)) ||
                undefined
              }
              onClick={(e) => {
                if (!e.detail) pick(p, i);
              }}
              style={{ "--i": i / points.length } as CSSProperties}
            >
              <span className="stem">
                {p.value && (
                  <b style={{ bottom: `calc(${up(p.n)}% + 6px)` }}>{p.value}</b>
                )}
                {p.windows ? (
                  <span className="windows">
                    {p.windows.length ? (
                      p.windows.map((x, j) => (
                        <span
                          key={j}
                          data-subject={x.key}
                          style={{
                            top: x.start + "%",
                            height: x.end - x.start + "%",
                            background: x.color,
                          }}
                        />
                      ))
                    ) : (
                      <i className="zero" />
                    )}
                  </span>
                ) : bars ? (
                  <i
                    className={p.n ? undefined : "zero"}
                    style={{ height: up(p.n) + "%" }}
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
                      height: p.below ? (p.below / low) * 100 + "%" : 0,
                    }}
                  />
                </span>
              )}
              {p.label && <small>{p.label}</small>}
            </button>
          ))}
        </div>
      </div>
      {range.length > 0 && (
        <div className="row wrap">
          <b>{workTime(total(selected))}</b>
          <button
            onClick={() =>
              open({ type: "sessions", text: "Selected range", rows: selected })
            }
          >
            Open sessions
          </button>
          <button onClick={() => select([])}>Clear selection</button>
        </div>
      )}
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
  average = false,
  breaks,
  height,
  windows = false,
  activity = "Focus",
}: {
  rows: Entry[];
  days: string[];
  style?: string;
  unit?: string;
  color?: boolean;
  average?: boolean;
  breaks?: Entry[];
  height?: number;
  windows?: boolean;
  activity?: string;
}) {
  const { d, today, open } = useApp(),
    points = series(rows, days, unit, style),
    rest = breaks && series(breaks, days, unit, "Bars"),
    scope = segments(d, rows).map((p) => p.key),
    parts = points.map((p) => segments(d, p.r, p.r, scope));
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
    if (unit === "Year")
      return i % Math.ceil(points.length / 8) === 0 ? k.slice(0, 4) : undefined;
    if (unit === "Month")
      return points.length <= 12
        ? format(k, { month: "short" })
        : i % Math.ceil(points.length / 7) === 0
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
      key={[activity, days[0], days.at(-1), unit].join("-")}
      label={activity + " history"}
      height={height}
      average={!windows && average}
      style={style}
      goal={
        !windows &&
        activity === "Focus" &&
        unit === "Day" &&
        style !== "Growth" &&
        days.some((k) => !off(d.settings, k))
          ? d.settings.goal * HOUR
          : 0
      }
      points={points.map((p, i) => ({
        ...p,
        label: label(p.k, i),

        windows: windows
          ? p.r.map((e) => {
              const lo = midnight(p.k),
                span = midnight(add(p.k, 1)) - lo;
              const part = scope.includes(e.subject) ? e.subject : "Other";
              return {
                start: (100 * (e.start - lo)) / span,
                end: (100 * (e.end - lo)) / span,
                color: color ? subjectColor(d, part) : "var(--ice)",
                key: color ? part : undefined,
              };
            })
          : undefined,
        parts: color && style === "Bars" ? parts[i] : undefined,
        below: rest ? rest[i].n : undefined,
        tip:
          name(p.k) +
          (windows && p.r.length
            ? ", " +
              time(Math.min(...p.r.map((e) => e.start))) +
              " – " +
              time(Math.max(...p.r.map((e) => e.end)))
            : "") +
          (windows && average
            ? ", rolling average " +
              workTime(
                points
                  .slice(Math.max(i - 6, 0), i + 1)
                  .reduce((n, a) => n + a.n, 0) / Math.min(i + 1, 7),
              )
            : "") +
          (color
            ? parts[i]
                .map(
                  (x) =>
                    ", " +
                    (x.key === "Other" ? "Other" : subjectName(d, x.key)) +
                    " " +
                    workTime(x.n),
                )
                .join("")
            : "") +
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
              : rest
                ? [...p.r, ...rest[i].r]
                : p.r,
        })
      }
    />
  );
}
export function Season({ rows, end }: { rows: Entry[]; end?: string }) {
  const { today, open } = useApp(),
    points = season(rows, end || today),
    values = points.map((p, i) => {
      const a = points.slice(Math.max(0, i - 6), i + 1);
      return a.reduce((s, x) => s + x.n, 0) / a.length;
    }),
    difference = points.map((p, i) => p.n - values[i]),
    max = Math.max(1, ...difference.map(Math.abs)),
    [active, set] = useState(89),
    [ref, seen] = useSeen<HTMLElement>();
  const label = ({ k, n }: { k: string; n: number }, i: number) =>
    format(k, { month: "short", day: "numeric", year: "numeric" }) +
    ", " +
    workTime(n) +
    " · Mean " +
    workTime(values[i]);
  return (
    <section ref={ref} className={"season" + (seen ? " seen" : "")}>
      <div className="row between wrap">
        <h2>90 days through {format(end || today)}</h2>
        <small>Above / below trailing 7-day mean</small>
        <small>{label(points[active], active)}</small>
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
        <path d="M-.5 50H90" stroke="var(--fill)" strokeWidth=".5" />
        {difference.map((delta, i) => (
          <path
            key={i}
            d={
              "M" +
              (i - 0.45) +
              " 50 L" +
              i +
              " " +
              (50 - (48 * delta) / max) +
              " L" +
              (i + 0.45) +
              " 50 Z"
            }
            fill={delta < 0 ? "var(--ember)" : "var(--ice)"}
            opacity={i === active ? 1 : 0.72}
          />
        ))}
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
            aria-label={label(p, i)}
            data-tip={label(p, i)}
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
        <small>{end && end !== today ? format(end) : "Today"}</small>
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
export function Dial({
  rows,
  activity = "Focus",
}: {
  rows: Entry[];
  activity?: string;
}) {
  const { d, now, open } = useApp(),
    { points } = useMemo(() => hourly(rows), [rows]),
    scope = useMemo(() => segments(d, rows).map((x) => x.key), [d, rows]),
    peak = points.reduce((a, p) => (p.n > a.n ? p : a)),
    [active, set] = useState(-1);
  const stamp = new Date(now),
    hand = 15 * (stamp.getHours() + stamp.getMinutes() / 60);
  return (
    <section>
      <h2>{activity === "Focus" ? "When you focus" : activity + " by hour"}</h2>
      <svg
        className="hourDial"
        viewBox="-152 -152 304 304"
        role="group"
        aria-label="24 hours, midnight at the top"
        onKeyDown={navigate}
        onPointerLeave={() => set(-1)}
        onBlur={() => set(-1)}
      >
        {points.map((p, i) => {
          const parts = segments(d, p.r, p.r, scope),
            label =
              pad(i) +
              ":00, " +
              workTime(p.n) +
              parts
                .map(
                  (x) =>
                    ", " +
                    (x.key === "Other" ? "Other" : subjectName(d, x.key)) +
                    " " +
                    workTime(x.n),
                )
                .join("");
          let y = 62;
          return (
            <g
              key={i}
              transform={"rotate(" + i * 15 + ")"}
              role="button"
              className="hit"
              aria-label={label}
              data-tip={label}
              tabIndex={i === (active < 0 ? 0 : active) ? 0 : -1}
              onFocus={() => set(i)}
              onPointerEnter={() => set(i)}
              onClick={() => open({ type: "sessions", rows: p.r, text: p.k })}
            >
              <rect
                x="-7"
                y="-126"
                width="14"
                height="64"
                rx="5"
                fill="var(--well)"
              />
              {parts.map((x) => {
                const h = (x.n / (peak.n || 1)) * 64;
                y += h;
                return (
                  <rect
                    key={x.key}
                    data-subject={x.key}
                    x="-7"
                    y={-y}
                    width="14"
                    height={h}
                    rx="3"
                    fill={x.color}
                  />
                );
              })}
              {i % 3 === 0 && (
                <text y="-139" transform={"rotate(" + -i * 15 + " 0 -139)"}>
                  {pad(i)}
                </text>
              )}
            </g>
          );
        })}
        <path
          transform={"rotate(" + hand + ")"}
          d="M0 -53V-134"
          stroke="var(--ember)"
          strokeWidth={2}
          pointerEvents="none"
        />
        <text y="-15">{active < 0 ? "Peak" : "Hour"}</text>
        <text y="5" className="big">
          {active < 0 && !peak.n ? "—" : (points[active] ?? peak).k}
        </text>
        <text y="25">{workTime((points[active] ?? peak).n)}</text>
      </svg>
      <small>Midnight at the top. Each spoke totals one hour of the day.</small>
    </section>
  );
}
