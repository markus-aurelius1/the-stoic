import { useState, type KeyboardEvent } from "react";
import { useApp } from "./ui.tsx";
import { HOUR, format, type Entry } from "./model.ts";
import {
  series,
  hourly,
  workTime,
  season,
  seasonHeights,
  ridgePath,
} from "./analysis.ts";

function navigate(e: KeyboardEvent<SVGSVGElement>) {
  const targets = Array.from(
    e.currentTarget.querySelectorAll<SVGRectElement>('[role="button"]'),
  );
  const i = targets.indexOf(e.target as SVGRectElement);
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
type Point = { k: string; r: Entry[]; n: number };
function Plot({
  points,
  style = "Bars",
  unit,
  goal = 0,
  label,
}: {
  points: Point[];
  style?: string;
  unit: string;
  goal?: number;
  label: string;
}) {
  const { open } = useApp(),
    [active, set] = useState(0);
  const max = Math.max(goal || 1, ...points.map((p) => p.n)),
    step = 100 / points.length,
    line = style !== "Bars",
    y = (n: number) => 18 + 140 * (1 - n / max);
  const path = points
    .map((p, i) => (i ? "L" : "M") + (i + 0.5) * step + " " + y(p.n))
    .join(" ");
  const caption = (k: string) =>
    unit === "Hour"
      ? k
      : unit === "Year"
        ? k.slice(0, 4)
        : unit === "Month"
          ? format(k, { month: "short" })
          : points.length <= 7 && unit === "Day"
            ? format(k, { weekday: "short" })
            : format(k);
  return (
    <div className="plot">
      <div className="scale">
        <small>{workTime(max)}</small>
        <small>0</small>
      </div>
      <div className="scroll">
        <svg
          role="group"
          aria-label={label}
          onKeyDown={navigate}
          width="100%"
          height="192"
          style={{
            minWidth:
              points.length *
              (unit === "Hour" ? 40 : points.length <= 7 ? 42 : 54),
          }}
        >
          {line && (
            <svg
              width="100%"
              height="192"
              viewBox="0 0 100 192"
              preserveAspectRatio="none"
            >
              {style !== "Line" && (
                <path
                  d={
                    path +
                    " L" +
                    (100 - step / 2) +
                    " 158 L" +
                    step / 2 +
                    " 158 Z"
                  }
                  fill="var(--tint)"
                />
              )}
              <path
                d={path}
                fill="none"
                stroke="var(--accent)"
                strokeWidth={2}
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          )}
          {points.map(({ k, r, n }, i) => {
            const x = (i + 0.5) * step + "%",
              text =
                (unit === "Hour"
                  ? k
                  : format(k, {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })) +
                ", " +
                workTime(n);
            return (
              <g key={k}>
                {line ? (
                  <circle cx={x} cy={y(n)} r="3" fill="var(--accent)" />
                ) : (
                  <rect
                    x={(i + 0.5) * step - Math.min(6, step / 4) + "%"}
                    y={y(n)}
                    width={Math.min(12, step / 2) + "%"}
                    height={n ? Math.max(1, 158 - y(n)) : 0}
                    fill="var(--accent)"
                    rx={3}
                  />
                )}
                <text x={x} y={180} textAnchor="middle">
                  {caption(k)}
                </text>
                <rect
                  className="hit"
                  x={i * step + "%"}
                  width={step + "%"}
                  height="190"
                  tabIndex={Math.min(active, points.length - 1) === i ? 0 : -1}
                  role="button"
                  aria-label={caption(k) + ", " + text}
                  data-tip={text}
                  onFocus={() => set(i)}
                  onClick={() =>
                    open({
                      type: "sessions",
                      date: unit === "Day" ? k : undefined,
                      text: unit === "Hour" ? k : format(k),
                      rows:
                        style === "Growth"
                          ? points.slice(0, i + 1).flatMap((p) => p.r)
                          : r,
                    })
                  }
                />
              </g>
            );
          })}
          {goal > 0 && (
            <line
              x1="0"
              x2="100%"
              y1={y(goal)}
              y2={y(goal)}
              stroke="var(--ink)"
              strokeDasharray="5 5"
              pointerEvents="none"
            />
          )}
        </svg>
      </div>
    </div>
  );
}
export function Bars({
  rows,
  days,
  style = "Bars",
  unit = "Day",
}: {
  rows: Entry[];
  days: string[];
  style?: string;
  unit?: string;
}) {
  const { d } = useApp();
  return (
    <Plot
      points={series(rows, days, unit, style)}
      style={style}
      unit={unit}
      goal={unit === "Day" ? d.settings.goal * HOUR : 0}
      label="Focus history"
    />
  );
}
export function Season({ rows }: { rows: Entry[] }) {
  const { today, open } = useApp(),
    points = season(rows, today),
    heights = seasonHeights(points.map((p) => p.n)),
    path = ridgePath(heights),
    [active, set] = useState(89);
  const label = ({ k, n }: Point) =>
    format(k, { month: "short", day: "numeric", year: "numeric" }) +
    ", " +
    workTime(n);
  return (
    <section className="season">
      <div className="row between wrap">
        <h2>This season</h2>
        <small>{label(points[active])}</small>
      </div>
      <svg
        width="100%"
        height="126"
        viewBox="-.5 -3 90 104"
        preserveAspectRatio="none"
        role="group"
        aria-label="Focus over the last 90 days"
        onKeyDown={navigate}
      >
        <path d={path + " L89 100 L0 100 Z"} fill="var(--digit)" />
        <path
          d={path}
          stroke="var(--flake)"
          fill="none"
          strokeWidth="1.5"
          vectorEffect="non-scaling-stroke"
        />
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
      <table className="accessible">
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
    </section>
  );
}
export function Hours({ rows }: { rows: Entry[] }) {
  const { points } = hourly(rows);
  return (
    <section>
      <h2>Focus by time of day</h2>
      <Plot points={points} unit="Hour" label="Focus by hour" />
    </section>
  );
}
