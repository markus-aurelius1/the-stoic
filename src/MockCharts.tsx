import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
} from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { format } from "./model.ts";
import { Icon } from "./ui.tsx";
import {
  fixed,
  pct,
  plotData,
  cutoffLabel,
  type Plot,
  type Analysis,
} from "./mocks.ts";

export function GhostMap() {
  return (
    <svg
      className="pm-ghost"
      viewBox="0 0 420 210"
      aria-hidden="true"
      fill="none"
    >
      {[1, 2, 3, 4, 5].map((i) => (
        <path
          key={i}
          stroke="var(--line)"
          d={`M15 ${35 * i}H400M${i * 70} 12V192`}
        />
      ))}
      {[1, 2, 3, 4, 5].map((i) => (
        <path
          key={i}
          stroke="var(--ice)"
          strokeWidth="2"
          d={`M${60 * i} 12 Q${i * 70} ${185 - 32 * i} 400 ${210 - 29 * i}`}
        />
      ))}
    </svg>
  );
}
const titles = {
  map: "Score map",
  trend: "Marks over time",
  attempts: "Marks against attempts",
};
export function MockChart({
  s,
  kind,
  sectional = false,
  animate = "",
}: {
  s: Analysis;
  kind: Plot;
  sectional?: boolean;
  animate?: string;
}) {
  const ref = useRef<HTMLDivElement>(null),
    clip = useId();
  const [width, resize] = useState(480),
    [cursor, select] = useState(-1);
  useLayoutEffect(() => {
    const ro = new ResizeObserver(([entry]) => resize(entry.contentRect.width));
    ro.observe(ref.current!);
    return () => ro.disconnect();
  }, []);
  const map = kind === "map",
    trend = kind === "trend";
  const { points, unit, lines, fitted, range, y, yticks, xticks, band } =
    plotData(s, kind, sectional);
  const n = points.length,
    index = cursor < 0 || cursor >= n ? n - 1 : cursor;
  const selected = points[index],
    active = selected.m;
  const left = map ? 39 : 33,
    right = width - (map ? (String(s.goal).length > 4 ? 56 : 38) : 17),
    top = 14,
    h = width < 400 ? 162 : 190;
  const X = (u: number) => left + (right - left) * u,
    Y = (v: number) => top + h * v;
  const path = (ps: { u: number; v: number }[]) =>
    ps.map(({ u, v }) => X(u) + "," + Y(v)).join(" ");
  const label = (p: typeof selected) =>
    p.m.name +
    ", " +
    format(p.m.date) +
    ", " +
    p.m.attempted +
    " of " +
    p.m.total +
    " attempted, " +
    pct(p.m.accuracy) +
    " accuracy, " +
    fixed(p.m.scaled) +
    (p.m.max === 200 ? " marks" : " scaled") +
    (p.average !== null ? ", average " + fixed(p.average) : "");
  function inspect(e: PointerEvent<SVGSVGElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    let best = Infinity,
      closest = 0;
    points.forEach(({ u, v }, i) => {
      const distance = Math.hypot(
        X(u) - e.clientX + box.left,
        Y(v) - e.clientY + box.top,
      );
      if (distance <= best) {
        best = distance;
        closest = i;
      }
    });
    select(closest);
  }
  const title = titles[kind];
  return (
    <div className="pm-chart" ref={ref}>
      <div className="row between wrap">
        <h2>{title}</h2>
        <small>
          {map
            ? "Curves show marks"
            : trend && n >= 3
              ? "Gap to 3-mock average"
              : !trend && fitted.length
                ? "Dashed line shows the fitted curve"
                : "Marks out of 200"}
        </small>
      </div>
      <div
        role="group"
        aria-label={title}
        tabIndex={0}
        className="pm-plot"
        onKeyDown={(e) => {
          const next =
            e.key === "Home"
              ? 0
              : e.key === "End"
                ? n - 1
                : ["ArrowLeft", "ArrowUp"].includes(e.key)
                  ? index - 1
                  : ["ArrowRight", "ArrowDown"].includes(e.key)
                    ? index + 1
                    : null;
          if (next !== null) {
            e.preventDefault();
            select(Math.max(0, Math.min(n - 1, next)));
          }
        }}
      >
        <svg
          width="100%"
          height={h + 48}
          aria-hidden="true"
          onPointerDown={inspect}
          onPointerMove={(e) => {
            if (e.pointerType === "mouse" || e.buttons) inspect(e);
          }}
        >
          <defs>
            <clipPath id={clip}>
              <rect
                x={left}
                y={top - 1}
                width={Math.max(1, right - left)}
                height={h + 2}
              />
            </clipPath>
          </defs>
          {yticks.map((t) => (
            <g key={t}>
              <path stroke="var(--hair)" d={`M${left} ${Y(y(t))}H${right}`} />
              <text x={left - 8} y={Y(y(t)) + 4} textAnchor="end">
                {t}
                {map ? "%" : ""}
              </text>
            </g>
          ))}
          {trend ? (
            n === 1 ? (
              <text x={X(0.5)} y={h + 36} textAnchor="middle">
                {format(active.date)}
              </text>
            ) : (
              <>
                <text x={left} y={h + 36}>
                  {format(points[0].m.date)}
                </text>
                <text x={right} y={h + 36} textAnchor="end">
                  {format(points[n - 1].m.date)}
                </text>
              </>
            )
          ) : (
            xticks.map(({ u, label }) => (
              <g key={u}>
                <path
                  stroke="var(--hair)"
                  strokeDasharray="2 4"
                  d={`M${X(u)} ${top}v${h}`}
                />
                <text x={X(u)} y={h + 36} textAnchor="middle">
                  {label}
                </text>
              </g>
            ))
          )}
          <g clipPath={`url(#${clip})`}>
            {range && (
              <rect
                x={X(range[0])}
                y={top}
                width={X(range[1]) - X(range[0])}
                height={h}
                fill="var(--pine)"
                opacity=".18"
              />
            )}
            {map ? (
              lines.map((l) => (
                <polyline
                  key={l.mark}
                  points={path(l.path)}
                  fill="none"
                  stroke={
                    l.mark === s.goal && s.goal ? "var(--pine)" : "var(--fill)"
                  }
                  strokeWidth={l.mark === s.goal && s.goal ? 2.6 : 1.3}
                />
              ))
            ) : s.goal ? (
              <path
                d={`M${left} ${Y(y(s.goal))}H${right}`}
                stroke="var(--pine)"
                strokeWidth="2"
              />
            ) : (
              <rect
                x={left}
                y={Y(band[0])}
                width={Math.max(1, right - left)}
                height={Y(band[1]) - Y(band[0])}
                fill="var(--pine)"
                opacity=".12"
              />
            )}
            {map ? (
              <polyline
                points={path(
                  points.slice(-5).filter((p) => p.m.accuracy !== null),
                )}
                fill="none"
                stroke="var(--ice)"
                opacity=".55"
                strokeWidth="2"
              />
            ) : trend ? (
              points.map(
                (p) =>
                  p.average !== null && (
                    <line
                      key={p.m.id}
                      x1={X(p.u)}
                      x2={X(p.u)}
                      y1={Y(y(p.average))}
                      y2={Y(p.v)}
                      stroke={
                        p.v <= y(p.average) ? "var(--pine)" : "var(--ember)"
                      }
                      strokeWidth={Math.min(9, ((right - left) / n) * 0.6)}
                      opacity=".62"
                    />
                  ),
              )
            ) : null}
            {!map && (
              <polyline
                fill="none"
                stroke="var(--warm)"
                strokeWidth="2.4"
                strokeDasharray="6 4"
                points={path(
                  trend
                    ? points.flatMap((p) =>
                        p.average === null ? [] : [{ u: p.u, v: y(p.average) }],
                      )
                    : fitted,
                )}
              />
            )}
          </g>
          {map &&
            lines.map((l) => (
              <g key={l.mark}>
                {l.mark === 200 && (
                  <circle cx={right} cy={top} r="4" fill="var(--pine)" />
                )}
                <text
                  className={s.goal && s.goal === l.mark ? "pm-target" : ""}
                  x={right + 6}
                  y={Y(l.end) + 4}
                >
                  {l.mark}
                </text>
              </g>
            ))}
          {points.map(({ m, u, v }, i) => (
            <g key={m.id} transform={`translate(${X(u)} ${Y(v)})`}>
              <g className={map && animate === m.id ? "pm-arrive" : ""}>
                {i === n - 1 && (
                  <circle
                    r="9"
                    fill="var(--paper)"
                    stroke="var(--ink)"
                    strokeWidth="1.6"
                  />
                )}
                {map && m.accuracy === null ? (
                  <text textAnchor="middle" y="4">
                    —
                  </text>
                ) : (
                  <circle
                    r={i === n - 1 ? 5 : n > 60 ? 2.6 : 4.5}
                    fill={i === n - 1 ? "var(--ember)" : "var(--ice)"}
                    stroke="var(--paper)"
                    strokeWidth={n > 60 ? 0.5 : 1.2}
                  />
                )}
              </g>
            </g>
          ))}
          {index !== n - 1 && (
            <circle
              cx={X(selected.u)}
              cy={Y(selected.v)}
              r="8"
              stroke="var(--ink)"
              fill="none"
              strokeWidth="2"
            />
          )}
        </svg>
        <div className="accessible">
          {points.map((p) => (
            <div key={p.m.id}>{label(p)}</div>
          ))}
        </div>
      </div>
      {!trend && (
        <small className="pm-axis">
          Questions attempted{s.scaled ? " (scaled to " + unit + ")" : ""}
          {range ? " / shaded range " + s.spot.range!.join("–") : ""}
        </small>
      )}
      {n > 1 ? (
        <div className="pm-read">
          <Icon
            i={ChevronLeft}
            label={"Previous point in " + title}
            disabled={!index}
            act={() => select(index - 1)}
          />
          <small aria-live="polite">
            {index === n - 1 && map ? "Latest, " : ""}
            {label(selected)}
          </small>
          <Icon
            i={ChevronRight}
            label={"Next point in " + title}
            disabled={index === n - 1}
            act={() => select(index + 1)}
          />
        </div>
      ) : (
        map && (
          <small className="pm-axis pm-guide">
            Move right for more attempts or up for higher accuracy.
          </small>
        )
      )}
      {!map && (
        <small>
          {s.goal
            ? (s.paper === "GS" ? "Goal " : "Qualifying mark ") + s.goal
            : cutoffLabel}
        </small>
      )}
    </div>
  );
}
