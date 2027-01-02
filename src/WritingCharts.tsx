import {
  memo,
  useMemo,
  useState,
  type KeyboardEvent,
  type CSSProperties,
} from "react";
import { Feather, Check } from "lucide-react";
import { add, format, dates, papers, weekday } from "./model";
import { period } from "./analysis";
import { Tabs, useApp } from "./ui";
import {
  regular,
  volumes,
  units,
  gap,
  conventional,
  studyOverlap,
  writingStats,
  type Unit,
  type Stats,
  type Progress,
  type WritingDay,
} from "./writing";

export const fullDate = (date: string) =>
  format(date, { day: "numeric", month: "short", year: "numeric" });
export const rate = (n: number) =>
  n > 0 && n < 0.01 ? "<0.01" : String(+n.toFixed(2));
const tone = (i: number) => "var(--aw" + i + ")";
const rangeLabel = (a: string, b: string) =>
  fullDate(a) + (a === b ? "" : " – " + fullDate(b));
const amount = (n: number) => n + (n === 1 ? " answer" : " answers");
const essays = (n: number) => n + (n === 1 ? " essay" : " essays");
const info = (text: string) => ({ "data-tip": text, "aria-label": text });
function arrows(e: KeyboardEvent<HTMLElement>) {
  const direction: Record<string, number> = {
    ArrowRight: 1,
    ArrowLeft: -1,
    ArrowUp: -1,
    ArrowDown: 1,
  };
  if (!direction[e.key]) return;
  const items = Array.from(
    e.currentTarget.querySelectorAll<HTMLElement>("[data-tip]"),
  );
  const target = e.target as HTMLElement;
  const step =
    e.currentTarget.classList.contains("aw-year") &&
    ["ArrowLeft", "ArrowRight"].includes(e.key)
      ? 7
      : 1;
  const next = items[items.indexOf(target) + direction[e.key] * step];
  if (next) {
    e.preventDefault();
    target.tabIndex = -1;
    next.tabIndex = 0;
    next.focus();
  }
}
function comparison(s: Stats) {
  if (!s.previous) return s.answers ? "No answers in the previous period" : "";
  const growth = (100 * (s.answers - s.previous)) / s.previous;
  return (
    (growth > 0 ? "+" : "") +
    rate(growth) +
    "% vs previous " +
    s.length +
    (s.length === 1 ? " day" : " days")
  );
}
function Bars({ s }: { s: Stats }) {
  const [unit, choose] = useState<Unit | "Auto">("Auto");
  const resolved =
    unit !== "Auto"
      ? unit
      : s.length <= 42
        ? "Day"
        : s.length <= 250
          ? "Week"
          : s.length <= 1200
            ? "Month"
            : "Year";
  const series = useMemo(
    () => volumes(s.selected, s.from, s.to, resolved),
    [s, resolved],
  );
  const max = series.reduce((a, b) => Math.max(a, conventional(b.counts)), 1);
  return (
    <div>
      <div className="row between wrap">
        <h2>{amount(s.answers)}</h2>
        <select
          aria-label="Group writing by"
          value={unit}
          onChange={(e) => choose(e.target.value as Unit | "Auto")}
        >
          <option value="Auto">By {resolved.toLowerCase()}</option>
          {units.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </div>
      <small>{comparison(s) || rangeLabel(s.from, s.to)}</small>
      {s.answers ? (
        <div className="aw-scroll aw-volume">
          <small className="aw-scale">{max}</small>
          <div
            className="aw-bars"
            key={resolved + s.from + s.to}
            style={{ minWidth: series.length * 9 }}
            onKeyDown={arrows}
          >
            {series.map(({ date, end, counts }, j) => {
              const label =
                rangeLabel(date, end) +
                " · " +
                amount(conventional(counts)) +
                "\n" +
                regular
                  .flatMap((p, i) => (counts[i] ? [p + " · " + counts[i]] : []))
                  .join(" / ");
              return (
                <div
                  role="img"
                  key={date}
                  tabIndex={j === 0 ? 0 : -1}
                  {...info(label)}
                >
                  <i
                    style={{
                      height: (100 * conventional(counts)) / max + "%",
                      opacity: conventional(counts) ? 1 : 0,
                      background: "var(--ice)",
                    }}
                  />
                </div>
              );
            })}
          </div>
          <div className="row between" style={{ minWidth: series.length * 9 }}>
            <small>{fullDate(s.from)}</small>
            {s.to !== s.from && <small>{fullDate(s.to)}</small>}
          </div>
        </div>
      ) : (
        <p className="aw-empty">Use +1 after writing or add earlier answers.</p>
      )}
    </div>
  );
}

// Recursively split the longer side near half the remaining answer count.
function paperTiles(counts: number[]) {
  const tiles: { i: number; x: number; y: number; w: number; h: number }[] = [];
  function split(
    items: { i: number; n: number }[],
    x: number,
    y: number,
    w: number,
    h: number,
  ) {
    if (!items.length) return;
    if (items.length === 1) {
      tiles.push({ i: items[0].i, x, y, w, h });
      return;
    }
    const sum = items.reduce((a, b) => a + b.n, 0);
    let n = items[0].n,
      j = 1;
    while (j < items.length - 1 && n + items[j].n / 2 < sum / 2)
      n += items[j++].n;
    const a = w >= h ? (w * n) / sum : w,
      b = w >= h ? h : (h * n) / sum;
    split(items.slice(0, j), x, y, a, b);
    if (w >= h) split(items.slice(j), x + a, y, w - a, h);
    else split(items.slice(j), x, y + b, w, h - b);
  }
  split(
    counts
      .map((n, i) => ({ n, i }))
      .filter((x) => x.n)
      .sort((a, b) => b.n - a.n),
    0,
    0,
    100,
    100,
  );
  return tiles;
}
function Distribution({ s }: { s: Stats }) {
  const [hover, set] = useState(-1);
  const label = (i: number) =>
    papers[i] +
    " · " +
    amount(s.counts[i]) +
    " · " +
    (s.answers ? rate((100 * s.counts[i]) / s.answers) + "%" : "—");
  return (
    <div>
      <h2>Paper mix</h2>
      <div
        className="aw-mix"
        onPointerLeave={() => set(-1)}
        onBlur={() => set(-1)}
      >
        <div>
          <div className="paperMap" aria-label="Share of conventional answers">
            {s.answers ? (
              paperTiles(s.counts.slice(0, regular.length)).map(
                ({ i, x, y, w, h }) => (
                  <span
                    key={i}
                    {...info(label(i))}
                    style={{
                      left: x + "%",
                      top: y + "%",
                      width: w + "%",
                      height: h + "%",
                      background: tone(i),
                      opacity: hover < 0 || hover === i ? 1 : 0.26,
                    }}
                    onPointerEnter={() => set(i)}
                  >
                    {w > 25 && h > 22 && <b>{s.counts[i]}</b>}
                  </span>
                ),
              )
            ) : (
              <small>No answers yet</small>
            )}
          </div>
        </div>
        <div>
          {regular.map((p, i) => (
            <div
              className="aw-key"
              key={p}
              tabIndex={0}
              {...info(label(i))}
              onFocus={() => set(i)}
              onPointerEnter={() => set(i)}
            >
              <i style={{ background: tone(i) }} />
              {p}
              <b>{s.counts[i]}</b>
              <small>
                {s.answers
                  ? Math.round((100 * s.counts[i]) / s.answers) + "%"
                  : "—"}
              </small>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// One keyboard stop per plot. Pointer and arrow keys inspect the same samples.
type Curve = {
  label: string;
  color: string;
  dash?: string;
  values: (number | null)[];
};
function Plot({
  labels,
  series,
  title,
  step = false,
}: {
  labels: string[];
  series: Curve[];
  title: string;
  step?: boolean;
}) {
  const [cursor, set] = useState<number | null>(null);
  const n = labels.length;
  const x = (date: string) =>
    n === 1
      ? 500
      : (1000 * gap(labels[0], date)) / gap(labels[0], labels[n - 1]);
  const max = series.reduce(
    (m, s) => s.values.reduce<number>((v, y) => Math.max(y ?? 0, v), m),
    0.01,
  );
  const y = (value: number) => 158 - (value / max) * 148;
  const selected = cursor === null ? null : Math.min(cursor, n - 1);
  const desc =
    selected === null
      ? title
      : fullDate(labels[selected]) +
        " · " +
        series
          .flatMap((s) =>
            s.values[selected] === null
              ? []
              : [s.label + " " + rate(s.values[selected]!)],
          )
          .join(" · ");
  return (
    <div className="aw-plot">
      <div className="row wrap">
        {series.map((c) => (
          <small key={c.label}>
            <i
              style={{
                borderColor: c.color,
                borderStyle: c.dash ? "dashed" : "solid",
              }}
            />
            {c.label}
          </small>
        ))}
      </div>
      <div
        className="aw-lines"
        role="group"
        aria-label={title}
        tabIndex={0}
        onPointerMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const tx = (1000 * (e.clientX - rect.left)) / rect.width;
          let a = 0,
            b = n - 1;
          while (a < b) {
            const m = (a + b) >>> 1;
            if ((x(labels[m]) + x(labels[m + 1])) / 2 < tx) a = m + 1;
            else b = m;
          }
          set(a);
        }}
        onPointerLeave={() => set(null)}
        onFocus={() => set(n - 1)}
        onBlur={() => set(null)}
        onKeyDown={(e) => {
          if (["ArrowRight", "ArrowLeft"].includes(e.key)) {
            e.preventDefault();
            set(
              Math.max(
                0,
                Math.min(
                  n - 1,
                  (selected ?? n - 1) + (e.key === "ArrowLeft" ? -1 : 1),
                ),
              ),
            );
          }
        }}
      >
        <svg
          viewBox="0 0 1000 166"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {[10, 84, 158].map((v) => (
            <path key={v} d={"M0 " + v + "H1000"} stroke="var(--line)" />
          ))}
          {!step &&
            series.length === 2 &&
            labels.map((date, i) => {
              const a = series[0].values[i],
                b = series[1].values[i];
              if (a === null || b === null || i === 0) return null;
              const prevA = series[0].values[i - 1] ?? a,
                prevB = series[1].values[i - 1] ?? b;
              const start = x(labels[i - 1]),
                end = x(date);
              return (
                <polygon
                  key={date}
                  points={[
                    start + "," + y(prevA),
                    end + "," + y(a),
                    end + "," + y(b),
                    start + "," + y(prevB),
                  ].join(" ")}
                  fill={a >= b ? "var(--ice)" : "var(--ember)"}
                  opacity=".32"
                />
              );
            })}
          {series.map((c) => {
            let start = true;
            const d = c.values
              .map((value, i) => {
                if (value === null) {
                  start = true;
                  return "";
                }
                const cmd = start
                  ? "M" + x(labels[i]) + " " + y(value) + "h0.01"
                  : step && c.label === "Actual"
                    ? "H" + x(labels[i]) + "V" + y(value)
                    : "L" + x(labels[i]) + " " + y(value);
                start = false;
                return cmd;
              })
              .join(" ");
            return (
              <path
                key={c.label}
                d={d}
                stroke={c.color}
                strokeWidth={step ? 3 : 1.6}
                strokeLinejoin="round"
                strokeLinecap="round"
                strokeDasharray={c.dash}
                fill="none"
                vectorEffect="non-scaling-stroke"
              />
            );
          })}
          {selected !== null && (
            <path
              d={"M" + x(labels[selected]) + " 0v166"}
              stroke="var(--ink)"
              strokeWidth="2"
            />
          )}
        </svg>
        <small className="aw-top">{rate(max)}</small>
        {selected !== null && (
          <span role="tooltip" aria-live="polite">
            {desc}
          </span>
        )}
      </div>
      <div className="row between">
        <small>{fullDate(labels[0])}</small>
        {n > 1 && <small>{fullDate(labels[n - 1])}</small>}
      </div>
    </div>
  );
}
function Growth({ p }: { p: Progress }) {
  const { goal, today, points, projected, start, total } = p;
  const { deadline, target } = goal;
  const labels = [
    ...new Set(
      [
        add(start, -1),
        ...points.filter((x) => x.date >= start).map((x) => x.date),
        today,
        deadline,
        projected,
      ].filter((d) => d && d >= add(start, -1)),
    ),
  ].sort();
  let current = 0,
    index = 0;
  const actual = labels.map((date) => {
    while (index < points.length && points[index].date <= date)
      current = points[index++].value;
    return date <= today ? current : null;
  });
  const lines: Curve[] = [
    { label: "Actual", color: "var(--ice)", values: actual },
  ];
  if (deadline)
    lines.unshift({
      label: "Expected",
      dash: "6 6",
      color: "var(--muted)",
      values: labels.map(p.expected),
    });
  if (p.remaining && projected)
    lines.push({
      label: "Projected",
      color: "var(--pine)",
      dash: "3 6",
      values: labels.map((d) =>
        d >= today && d <= projected
          ? total + (p.remaining * gap(today, d)) / gap(today, projected)
          : null,
      ),
    });
  return (
    <div className="aw-spread">
      <div>
        <h2>Path to {target.toLocaleString()}</h2>
        {total ? (
          <Plot
            title="Cumulative writing progress"
            labels={labels}
            series={lines}
            step
          />
        ) : (
          <p className="aw-empty">
            Your first eligible answer starts the curve.
          </p>
        )}
        <p>
          {deadline
            ? "Expected pace runs from " +
              fullDate(start) +
              " to " +
              fullDate(deadline) +
              "."
            : "Set a finish date to see the expected pace."}{" "}
          {p.remaining > 0 &&
            !projected &&
            "Projection needs two calendar days and recent writing."}
        </p>
      </div>
      <div>
        <h2>Milestones</h2>
        <div className="aw-track">
          {p.milestones.map((m) => (
            <div
              key={m.n}
              tabIndex={0}
              {...info(
                m.date
                  ? amount(m.n) + " reached on " + fullDate(m.date)
                  : amount(m.n - total) + " to go",
              )}
              className={m.date ? "earned" : ""}
            >
              <i>{m.date && <Check size={13} />}</i>
              <b>{m.n === target ? "Target · " + m.n : amount(m.n)}</b>
              <small>{m.date ? fullDate(m.date) : m.n - total + " left"}</small>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
function Calendar({ days, today }: { days: WritingDay[]; today: string }) {
  const [choice, set] = useState("");
  const year = choice || today.slice(0, 4);
  const years = Array.from(
    new Set([today.slice(0, 4), year, ...days.map((d) => d.date.slice(0, 4))]),
  )
    .sort()
    .reverse();
  const all = dates(year + "-01-01", year + "-12-31");
  const index = new Map(days.map((d) => [d.date, d]));
  return (
    <div className="aw-calendar">
      <div className="row between wrap">
        <h2>Writing calendar</h2>
        <small>Answers per date · ◆ Essay</small>
        <select
          aria-label="Writing calendar year"
          value={year}
          onChange={(e) => set(e.target.value)}
        >
          {years.map((y) => (
            <option key={y}>{y}</option>
          ))}
        </select>
      </div>
      <div className="aw-scroll">
        <div className="writingBook" onKeyDown={arrows}>
          {all.map((date, i) => {
            const row = index.get(date),
              n = row?.answers ?? 0;
            return (
              <div
                key={date}
                role="img"
                tabIndex={i === 0 ? 0 : -1}
                {...info(
                  fullDate(date) +
                    (date > today
                      ? " · Upcoming"
                      : " · " + amount(n) + " · " + essays(row?.essays || 0)),
                )}
                data-written={!!(n || row?.essays) || undefined}
              >
                <small>{format(date)}</small>
                <b>
                  {date > today ? "—" : n}
                  {row?.essays ? " ◆" : ""}
                </b>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
function Rhythm({
  s,
  today,
  days,
}: {
  s: Stats;
  today: string;
  days: WritingDay[];
}) {
  const last = s.momentum.at(-1)!;
  return (
    <>
      <div className="aw-spread">
        <div>
          <h2>Answers per day</h2>
          {last.seven === null ? (
            <p className="aw-empty">No answer history yet.</p>
          ) : (
            <Plot
              title="Rolling averages"
              labels={s.momentum.map((x) => x.date)}
              series={[
                {
                  label: "7 days · " + rate(last.seven),
                  color: "var(--ice)",
                  values: s.momentum.map((x) => x.seven),
                },
                {
                  label: "30 days · " + rate(last.thirty!),
                  color: "var(--ember)",
                  dash: "5 5",
                  values: s.momentum.map((x) => x.thirty),
                },
              ]}
            />
          )}
          <small>Ice when the 7-day rate leads · Ember when it trails</small>
        </div>
        <div>
          <h2>Consistency</h2>
          <div className="aw-stats">
            {[
              ["Active days", s.active],
              ["Inactive days", s.length - s.active],
              ["Frequency", Math.round((100 * s.active) / s.length) + "%"],
              [
                s.to === today ? "Current streak" : "Ending streak",
                s.current + "d",
              ],
              ["Longest streak", s.longest + "d"],
            ].map(([label, value]) => (
              <span key={label}>
                {label}
                <b>{value}</b>
              </span>
            ))}
          </div>
          <small>
            Includes essay days. Streaks are limited to this period.
          </small>
        </div>
      </div>
      <Calendar days={days} today={today} />
    </>
  );
}

function Coverage({ s }: { s: Stats }) {
  const { d } = useApp();
  const links = useMemo(() => studyOverlap(d, s.from, s.to), [d, s]);
  const unit =
    s.length <= 31
      ? "Day"
      : s.length <= 196
        ? "Week"
        : s.length <= 800
          ? "Month"
          : "Year";
  const bins = volumes(s.selected, s.from, s.to, unit);
  return (
    <>
      <div className="row between wrap">
        <h2>Paper activity</h2>
        <small>
          By {unit.toLowerCase()} · through {fullDate(s.to)}
        </small>
      </div>
      <div className="aw-scroll">
        <div
          className="aw-matrix"
          style={{ minWidth: Math.max(635, 395 + bins.length * 11) }}
        >
          <div>
            <small>Paper</small>
            <small className="row between">
              {format(s.from)}
              <span>{s.to !== s.from && format(s.to)}</span>
            </small>
            <small>Days</small>
            <small>Written</small>
            <small>Last practice</small>
          </div>
          {s.coverage.map(({ paper, frequency, total, last, elapsed }, i) => (
            <div key={paper} style={{ "--tone": tone(i) } as CSSProperties}>
              <span>{paper}</span>
              <div onKeyDown={arrows}>
                {bins.map((b, j) => (
                  <i
                    key={b.date}
                    role="img"
                    tabIndex={j === 0 ? 0 : -1}
                    {...info(
                      paper +
                        " · " +
                        rangeLabel(b.date, b.end) +
                        " · " +
                        b.counts[i],
                    )}
                    style={{
                      background: b.counts[i]
                        ? "color-mix(in srgb,var(--tone) " +
                          Math.min(100, 50 + b.counts[i] * 12) +
                          "%,var(--bg))"
                        : "var(--line)",
                    }}
                  />
                ))}
              </div>
              <b>{frequency}</b>
              <span>{total}</span>
              <span
                tabIndex={0}
                {...info(last ? fullDate(last) : "No practice by this date")}
              >
                {elapsed === null
                  ? "Never"
                  : elapsed === 0
                    ? "Same day"
                    : elapsed + "d ago"}
              </span>
            </div>
          ))}
        </div>
      </div>
      {s.quiet.length > 0 && (
        <p>
          Practised on fewer than half the median number of active days across
          the six papers · {s.quiet.map((c) => c.paper).join(", ")}
        </p>
      )}
      <div className="aw-spread">
        <div>
          <h2>Best in period</h2>
          <div className="aw-stats">
            {s.records.map((r) => (
              <span key={r.unit}>
                {r.unit}
                {r.date
                  ? " · " +
                    (r.unit === "Month"
                      ? format(r.date, { month: "short", year: "numeric" })
                      : fullDate(r.date))
                  : ""}
                <b>{r.best ? amount(r.best) : "—"}</b>
              </span>
            ))}
          </div>
        </div>
        <div>
          <h2>Answers per Focus hour</h2>
          {links.length ? (
            <div className="aw-stats">
              {links.map((l) => (
                <span key={l.paper}>
                  {l.paper} · {l.n} in {rate(l.hours)}h
                  <b>{rate(l.n / l.hours)}/h</b>
                </span>
              ))}
            </div>
          ) : (
            <p>
              No live increments matched a saved Focus session for the same
              paper.
            </p>
          )}
          <small>
            Live +1s during matching sessions divided by all recorded Focus
            hours for that paper. This measures overlap only.
          </small>
        </div>
      </div>
    </>
  );
}

function Essays({ s }: { s: Stats }) {
  const first = s.essays[0],
    last = s.essays.at(-1);
  let number = 0;
  return (
    <div className="aw-spread">
      <div>
        <h2>
          <Feather />
          {essays(s.counts[6])}
        </h2>
        <div className="aw-stats">
          <span>
            Writing days<b>{s.essays.length}</b>
          </span>
          <span>
            Latest essay<b>{last ? fullDate(last.date) : "—"}</b>
          </span>
          <span>
            Mean gap between writing days
            <b>
              {s.essays.length > 1
                ? rate(gap(first.date, last!.date) / (s.essays.length - 1)) +
                  " days"
                : "—"}
            </b>
          </span>
        </div>
      </div>
      <div>
        <h2>Essay journal</h2>
        {!last ? (
          <p>No essays in this period.</p>
        ) : (
          <div className="aw-track aw-essays">
            {s.essays.map((row) => {
              number += row.essays;
              return (
                <div
                  key={row.date}
                  tabIndex={0}
                  {...info(
                    fullDate(row.date) +
                      " · " +
                      essays(row.essays) +
                      " · " +
                      number +
                      " in period so far",
                  )}
                >
                  <i />
                  <b>{fullDate(row.date)}</b>
                  <small>{essays(row.essays)}</small>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

const sections = [
  "Volume",
  "Trajectory",
  "Consistency",
  "Coverage",
  "Essays",
] as const;
export const WritingCharts = memo(function WritingCharts({
  days,
  progress: p,
}: {
  days: WritingDay[];
  progress: Progress;
}) {
  const today = p.today;
  const [view, select] = useState<(typeof sections)[number]>("Volume");
  const [range, setRange] = useState("Last 30 days");
  const [a, setA] = useState(add(today, -29)),
    [b, setB] = useState(today);
  const [from, to] =
    range === "Custom" ? [a, b] : period(range, today, days[0]?.date || today);
  const valid =
    from.length === 10 &&
    to.length === 10 &&
    from >= "1900-01-01" &&
    from <= to &&
    to <= today &&
    Number.isFinite(gap(from, to));
  const stats = useMemo(
    () =>
      valid && view !== "Trajectory"
        ? writingStats(days, from, to, today)
        : null,
    [valid, days, from, to, today, view === "Trajectory"],
  );
  return (
    <div className="aw-charts">
      <div className="row between wrap">
        <Tabs
          label="Writing insights"
          options={sections}
          pick={select}
          value={view}
        />
        {view === "Trajectory" ? (
          <small>Lifetime target</small>
        ) : (
          <div className="row wrap">
            {range === "Custom" && (
              <>
                <input
                  aria-label="Writing from"
                  type="date"
                  min="1900-01-01"
                  max={today}
                  value={a}
                  onChange={(e) => setA(e.target.value)}
                />
                <input
                  aria-label="Writing through"
                  type="date"
                  min={a}
                  max={today}
                  value={b}
                  onChange={(e) => setB(e.target.value)}
                />
              </>
            )}
            <select
              value={range}
              aria-label="Writing period"
              onChange={(e) => setRange(e.target.value)}
            >
              {[
                "Today",
                "Yesterday",
                "Last 7 days",
                "Last 30 days",
                "Last 90 days",
                "Week",
                "Last week",
                "Month",
                "Year",
                "All time",
                "Custom",
              ].map((r) => (
                <option value={r} key={r}>
                  {["Week", "Month", "Year"].includes(r)
                    ? "This " + r.toLowerCase()
                    : r}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
      <div key={view + from + to} className="aw-graphs">
        {view === "Trajectory" ? (
          <Growth p={p} />
        ) : !stats ? (
          <p role="alert">Choose a valid period ending today or earlier.</p>
        ) : view === "Volume" ? (
          <div className="aw-spread">
            <Bars s={stats} />
            <Distribution s={stats} />
          </div>
        ) : view === "Consistency" ? (
          <Rhythm s={stats} days={days} today={today} />
        ) : view === "Coverage" ? (
          <Coverage s={stats} />
        ) : (
          <Essays s={stats} />
        )}
      </div>
    </div>
  );
});
