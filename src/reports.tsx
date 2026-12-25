import { useState } from "react";
import {
  Printer,
  Download,
  Lightbulb,
  ChartSpline,
  ChartPie,
  Clock,
  CalendarDays,
  Activity,
  Target,
} from "lucide-react";
import { useApp, Tabs, Subjects, Field, Tag } from "./ui";
import {
  day,
  time,
  format,
  dates,
  week,
  add,
  daily,
  inRange,
  focus,
  streak,
  weekday,
  MIN,
  HOUR,
  percent,
  total,
  duration,
  share,
  title,
  subjectName,
  taskName,
  tagsOf,
  type Entry,
  type Data,
} from "./model";
import {
  completed,
  groups,
  hours,
  insights,
  order,
  period,
  reportingPeriod,
  sessions as joined,
} from "./analysis";
import { EntryList, YearGrid, Timeline } from "./history";
export function download(
  name: string,
  text: BlobPart,
  type = "application/json",
) {
  const url = URL.createObjectURL(new Blob([text], { type })),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
export function csv(rows: Entry[], d: Data) {
  const escape = (s: string) =>
    '"' + (/^[\s]*[=+@-]/.test(s) ? "'" : "") + s.replaceAll('"', '""') + '"';
  return [
    "Start UTC,End UTC,Seconds,Activity,Subject,Task,Description,Notes,Tags,Session ID,Title,Project,Entry ID,Archived",
    ...rows.map((x) =>
      [
        new Date(x.start).toISOString(),
        new Date(x.end).toISOString(),
        String((x.end - x.start) / 1000),
        x.kind,
        subjectName(d, x.subject),
        taskName(d, x.task) || "",
        x.description,
        x.notes,
        x.tags,
        x.group,
        x.title || "",
        d.projects.find((p) => p.id === projectOf(d, x))?.name || "",
        x.id,
        x.archived ? "Yes" : "No",
      ]
        .map(escape)
        .join(","),
    ),
  ].join("\r\n");
}
export function Insights({
  from,
  to,
  rows,
  children,
}: {
  from: string;
  to: string;
  rows: Entry[];
  children?: React.ReactNode;
}) {
  const { d } = useApp();
  return (
    <div className="panel insights">
      <h2>
        <Lightbulb />
        Study insights
      </h2>
      {insights(d, rows, from, to).map((text) => (
        <p key={text}>{text}</p>
      ))}
      {children}
    </div>
  );
}
export function Allocation({
  rows,
  task = false,
}: {
  rows: Entry[];
  task?: boolean;
}) {
  const { d, open } = useApp(),
    slices = groups(rows, (x) => (task ? x.task : x.subject)),
    n = total(rows);
  let offset = 0;
  const color = (id: string) =>
    d.subjects.find((x) => x.id === id)?.color || "var(--accent)";
  return (
    <div className="panel">
      <h2>
        <ChartPie />
        {task ? "Time by task" : "Time by subject"}
      </h2>
      {!n ? (
        <div className="row quiet">
          <span className="emptydonut" />
          <small>
            {task
              ? "Start a task to compare your time."
              : "Choose a subject for your next session."}
          </small>
        </div>
      ) : (
        <div className="row allocation">
          {!task && (
            <svg viewBox="0 0 110 110" className="donut">
              {slices.map((x) => {
                const portion = (x.n / n) * 100,
                  start = offset;
                offset += portion;
                return (
                  <circle
                    key={x.key}
                    r="41"
                    cx="55"
                    cy="55"
                    pathLength="100"
                    transform="rotate(-90 55 55)"
                    fill="none"
                    strokeWidth="12"
                    stroke={color(x.key)}
                    strokeDasharray={
                      (portion === 100
                        ? 100
                        : portion - Math.min(0.7, portion * 0.1)) + " 100"
                    }
                    strokeDashoffset={-start}
                    onClick={() => open({ type: "sessions", rows: x.items })}
                  >
                    <title>
                      {subjectName(d, x.key)} · {duration(x.n)}
                    </title>
                  </circle>
                );
              })}
              <text
                x="55"
                y="58"
                textAnchor="middle"
                fontSize="11"
                fill="currentColor"
              >
                {duration(n)}
              </text>
            </svg>
          )}
          <div className="spacer slices">
            {slices.map((x) => (
              <button
                key={x.key}
                className="plain"
                title={duration(x.n)}
                onClick={() => open({ type: "sessions", rows: x.items })}
              >
                {task ? taskName(d, x.key) || "Unassigned" : <Tag id={x.key} />}
                <span className="spacer">
                  <i
                    style={{
                      width: (x.n / n) * 100 + "%",
                      background: color(task ? x.items[0]?.subject : x.key),
                    }}
                  />
                </span>
                {share(x.n, n)}% <small>{duration(x.n)}</small>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
export function Bars({
  rows,
  days,
  style = "Bars",
  unit = "Day",
  simple = false,
}: {
  rows: Entry[];
  days: string[];
  style?: string;
  unit?: string;
  simple?: boolean;
}) {
  const { d, open, today } = useApp(),
    map = daily(rows),
    bins = new Map<string, Entry[]>();
  for (const k of days) {
    const b =
      unit === "Day"
        ? k
        : unit === "Week"
          ? week(k)
          : unit === "Month"
            ? k.slice(0, 7) + "-01"
            : k.slice(0, 4) + "-01-01";
    if (!bins.has(b)) bins.set(b, []);
    bins.get(b)!.push(...(map[k] || []));
  }
  let sum = 0;
  const goal = d.settings.goal * HOUR,
    points = Array.from(bins, ([k, r]) => {
      let n = total(r);
      sum += n;
      return { k, r, n: style === "Growth" ? sum : n };
    });
  const max = Math.max(
      HOUR,
      unit === "Day" ? goal : 0,
      ...points.map((x) => x.n),
    ),
    line = ["Area", "Line", "Growth"].includes(style),
    step = 100 / points.length;
  const path = points
    .map(
      (p, i) =>
        (i ? "L" : "M") + (i + 0.5) * step + " " + (100 - (100 * p.n) / max),
    )
    .join(" ");
  return (
    <div className="scroll">
      <div
        className={"chart " + (line ? "trend" : "columns")}
        style={{ minWidth: simple ? 0 : points.length * 54 + 36 }}
      >
        <div className="axis">
          {[1, 0.75, 0.5, 0.25, 0].map((k) => (
            <small key={k}>{+((max * k) / HOUR).toFixed(1)}h</small>
          ))}
        </div>
        <div className="graph">
          {unit === "Day" && goal > 0 && (
            <div
              className="goalmark"
              title={"Daily goal · " + duration(goal)}
              style={{ bottom: (goal / max) * 100 + "%" }}
            />
          )}
          {line && (
            <svg viewBox="0 0 100 100" preserveAspectRatio="none">
              {style !== "Line" && (
                <path
                  d={
                    path +
                    " L" +
                    (100 - step / 2) +
                    " 100 L" +
                    step / 2 +
                    " 100 Z"
                  }
                  fill="var(--tint)"
                />
              )}
              <path
                d={path}
                stroke="var(--accent)"
                strokeWidth="2.5"
                vectorEffect="non-scaling-stroke"
                fill="none"
              />
            </svg>
          )}
          {points.map(({ k, r, n }, i) => {
            const caption = simple
              ? format(k, { weekday: "short" })
              : unit === "Year"
                ? k.slice(0, 4)
                : unit === "Month"
                  ? format(k, { month: "short" })
                  : format(k);
            // The spoken name starts with the caption people can read.
            const spoken =
              (caption === format(k) ? caption : caption + ", " + format(k)) +
              " · " +
              duration(n);
            return (
              <button
                className={"barcol " + (today === k ? "current" : "")}
                key={k}
                aria-label={spoken}
                data-tip={format(k) + " · " + duration(n)}
                onClick={() =>
                  open({
                    type: "sessions",
                    text: format(k),
                    rows:
                      style === "Growth"
                        ? points.slice(0, i + 1).flatMap((x) => x.r)
                        : r,
                    date: unit === "Day" ? k : undefined,
                  })
                }
              >
                {line ? (
                  <i style={{ bottom: (n / max) * 100 + "%" }} />
                ) : (
                  <div
                    className="barfill"
                    style={{
                      height: (n / max) * 100 + "%",
                      minHeight: n ? 4 : 0,
                    }}
                  >
                    {!simple &&
                      groups(r, (x) => x.subject).map((x) => (
                        <span
                          key={x.key}
                          data-tip={
                            subjectName(d, x.key) + " · " + duration(x.n)
                          }
                          style={{
                            height: (x.n / n) * 100 + "%",
                            background:
                              d.subjects.find((s) => s.id === x.key)?.color ||
                              "var(--accent)",
                          }}
                        />
                      ))}
                  </div>
                )}
                <small>{caption}</small>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
function Consistency({
  days,
  map,
}: {
  days: string[];
  map: Record<string, Entry[]>;
}) {
  const { d, open } = useApp(),
    goal = d.settings.goal * HOUR;
  const recent = days.slice(-31);
  return (
    <div className="panel">
      <h2>Daily goal progress</h2>
      <p>
        {days.length > 31 ? "Last 31 days in range · " : ""}
        {duration(goal)} target · striped columns are rest days
      </p>
      <div className="scroll">
        <div className="consistency" style={{ minWidth: recent.length * 24 }}>
          {recent.map((k) => {
            let r = map[k] || [],
              n = total(r),
              rest = d.settings.rest.includes(weekday(k));
            return (
              <button
                key={k}
                aria-label={
                  k +
                  " · " +
                  duration(n) +
                  (rest ? " · rest day" : " · " + percent(n, goal) + "%")
                }
                onClick={() =>
                  open({ type: "sessions", date: k, rows: r, text: format(k) })
                }
              >
                <span className={rest ? "rest" : ""}>
                  <i
                    style={{ height: Math.min(100, (n / goal) * 100) + "%" }}
                  />
                </span>
                <small>{+k.slice(-2)}</small>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
function Heat({ rows }: { rows: Entry[] }) {
  const { open } = useApp(),
    m = hours(rows),
    max = Math.max(1, ...m.flat().map(total)),
    days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    byHour = Array.from({ length: 24 }, (_, i) => m.flatMap((a) => a[i])),
    peak = Math.max(1, ...byHour.map(total));
  return (
    <div className="panel">
      <h2>Focus by time of day</h2>
      <div className="scroll">
        <div className="heat hours">
          {[...m, byHour].map((a, i) => (
            <div key={i}>
              <button
                className="plain"
                aria-label={
                  (days[i] || "All") + " · " + duration(total(a.flat()))
                }
                onClick={() => open({ type: "sessions", rows: a.flat() })}
              >
                {days[i] || "All"}
              </button>
              {a.map((r, h) => (
                <button
                  key={h}
                  aria-label={
                    (days[i] || "All") +
                    " · " +
                    h +
                    ":00 · " +
                    duration(total(r))
                  }
                  style={{
                    background:
                      "color-mix(in srgb,var(--accent) " +
                      (total(r) / (i === 7 ? peak : max)) * 100 +
                      "%,var(--soft))",
                  }}
                  onClick={() =>
                    open({ type: "sessions", rows: r, text: h + ":00" })
                  }
                />
              ))}
            </div>
          ))}
          <div>
            <span />
            {byHour.map((_, i) => (
              <small key={i}>{i}</small>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
import { since, available } from "./management";
import { projectOf } from "./model";
export function Reports() {
  const { d, rows, today, open } = useApp(),
    [view, choose] = useState("Overview"),
    [range, pick] = useState("Week"),
    [a, setA] = useState(week(today)),
    [b, setB] = useState(today),
    [subject, setSub] = useState(""),
    [project, pickProject] = useState(""),
    [task, pickTask] = useState(""),
    [tag, pickTag] = useState(""),
    [style, setStyle] = useState("Bars"),
    [unit, setUnit] = useState("Day"),
    [year, setYear] = useState(today.slice(0, 4));
  const projectMap = new Map(d.subjects.map((s) => [s.id, s.project]));
  const filtered = since(rows, d.analyticsSince).filter(
      (x) =>
        (!subject || x.subject === subject) &&
        (!project || project === (x.project ?? projectMap.get(x.subject))) &&
        (!task || x.task === task) &&
        (!tag || tagsOf(x.tags).includes(tag)),
    ),
    first = day(filtered.reduce((n, e) => Math.min(n, e.start), Date.now()));
  const [requested, end] =
    range === "Custom" ? [a, b] : period(range, today, first);
  const { from, to, beforeCutoff } = reportingPeriod(
    requested,
    end,
    d.analyticsSince,
  );
  const valid =
    from && to && from <= to && +to.slice(0, 4) - +from.slice(0, 4) < 100;
  const days = valid ? dates(from, to) : [],
    r = valid ? inRange(filtered, from, to) : [],
    f = focus(r),
    n = total(f),
    sessions = groups(f, (e) => e.group),
    breaks = total(r.filter((e) => e.kind === "Break")),
    previous = valid
      ? total(focus(inRange(filtered, add(from, -days.length), add(from, -1))))
      : 0;
  const map = daily(f),
    scheduled = days.filter(
      (k) =>
        (!d.analyticsSince || k >= day(d.analyticsSince)) &&
        !d.settings.rest.includes(weekday(k)),
    ),
    goals = scheduled.filter(
      (k) => total(map[k] || []) >= d.settings.goal * HOUR,
    ),
    studied = days.filter((k) => total(map[k] || []) >= MIN);
  const bestStreak = streak(
    d.streakSince ? daily(since(f, d.streakSince)) : map,
    to,
    d.settings.rest,
  ).best;
  const plan = d.tasks
    .filter(
      (t) =>
        available(d, t) &&
        (!d.analyticsSince || t.due >= day(d.analyticsSince)) &&
        t.due >= from &&
        t.due <= to &&
        (!project || projectMap.get(t.subject) === project) &&
        (!task || task === t.id) &&
        (!subject || subject === t.subject),
    )
    .reduce((sum, t) => sum + t.estimate * MIN, 0);
  const metrics = [
    ["Total tracked", duration(total(r))],
    ["Net focus", duration(n)],
    ["Daily average", duration(n / (days.length || 1))],
    ["Sessions", sessions.length],
    ["Average session", duration(n / (sessions.length || 1))],
    ["Longest session", duration(sessions[0]?.n || 0)],
    ["Break / focus", n ? percent(breaks, n) + "%" : "—"],
    ["Days studied", studied.length + " / " + days.length],
    [
      "Daily goals",
      scheduled.length ? percent(goals.length, scheduled.length) + "%" : "—",
    ],
    ["Best streak", bestStreak + (bestStreak === 1 ? " day" : " days")],
    ["Planned", tag ? "—" : duration(plan)],
    ["Actual vs plan", !tag && plan ? percent(n, plan) + "%" : "—"],
  ];
  const selectedYear =
    year >= from.slice(0, 4) && year <= to.slice(0, 4) ? year : to.slice(0, 4);
  const granularity =
    days.length > 1500 && ["Day", "Week"].includes(unit)
      ? "Month"
      : days.length > 150 && unit === "Day"
        ? "Week"
        : unit;
  return (
    <div className="stack report">
      {!!d.analyticsSince && (
        <small>
          Reporting since {new Date(d.analyticsSince).toLocaleString()} ·{" "}
          <button onClick={() => open({ type: "storage" })}>
            Data &amp; Storage
          </button>
        </small>
      )}
      <div className="row wrap screen">
        <Tabs
          options={["Overview", "Patterns", "Sessions"]}
          value={view}
          pick={choose}
        />
        <select
          aria-label="Report period"
          value={range}
          onChange={(e) => {
            pick(e.target.value);
            setYear(today.slice(0, 4));
          }}
        >
          {[
            "Today",
            "Yesterday",
            "Week",
            "Month",
            "Quarter",
            "Year",
            "All time",
            "Custom",
          ].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <Subjects all value={subject} pick={setSub} label="All subjects" />
        <span className="spacer" />
        <button
          disabled={!valid}
          onClick={() => download("stoic.csv", csv(r, d), "text/csv")}
        >
          <Download />
          CSV
        </button>
        <button
          disabled={!valid}
          onClick={() =>
            download(
              "report.json",
              JSON.stringify(
                {
                  from,
                  to,
                  filters: { subject, project, task, tag },
                  metrics,
                  entries: r,
                },
                null,
                2,
              ),
            )
          }
        >
          JSON
        </button>
        <button disabled={!valid} onClick={() => window.print()}>
          <Printer />
          Print / PDF
        </button>
      </div>
      <details className="screen">
        <summary>
          More filters{project || task || tag ? " · Applied" : ""}
        </summary>
        <div className="row wrap line">
          <select
            aria-label="Report project"
            value={project}
            onChange={(e) => pickProject(e.target.value)}
          >
            <option value="">All projects</option>
            {d.projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Report task"
            value={task}
            onChange={(e) => pickTask(e.target.value)}
          >
            <option value="">All tasks</option>
            {d.tasks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Report tag"
            value={tag}
            onChange={(e) => pickTag(e.target.value)}
          >
            <option value="">All tags</option>
            {d.tags.map((t) => (
              <option key={t.id}>{t.name}</option>
            ))}
          </select>
          <button
            onClick={() => {
              setSub("");
              pickProject("");
              pickTask("");
              pickTag("");
            }}
          >
            Clear filters
          </button>
        </div>
        {tag && (
          <small>Plans are unavailable when filtering by session tag.</small>
        )}
      </details>
      {range === "Custom" && (
        <div className="row wrap screen">
          <Field name="From" value={a} type="date" on={setA} />
          <Field name="Through" value={b} type="date" on={setB} />
        </div>
      )}
      {!valid ? (
        <p>
          {beforeCutoff
            ? "This period is before the analytics reset. Restore full reporting in Data & Storage to see it."
            : "Choose a valid range under 100 years."}
        </p>
      ) : (
        <>
          <div className="reporthero">
            <div>
              <small>
                {format(from, {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}{" "}
                –{" "}
                {format(to, {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}{" "}
                ·{" "}
                {[
                  subject ? subjectName(d, subject) : "All subjects",
                  d.projects.find((p) => p.id === project)?.name,
                  taskName(d, task),
                  tag,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </small>
              <div className="net">
                <strong>{duration(n)}</strong> focused
              </div>
              {previous > 0 && (
                <small>
                  {n >= previous ? "+" : ""}
                  {percent(n - previous, previous)}% vs previous {days.length}{" "}
                  days ({duration(previous)})
                </small>
              )}
            </div>
            <div className="metrics">
              {[0, 2, 3, 8].map((i, j) => {
                let I = [Clock, Activity, CalendarDays, Target][j];
                return (
                  <div key={i}>
                    <small>
                      <I size={14} /> {metrics[i][0]}
                    </small>
                    <strong>{metrics[i][1]}</strong>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="panel" hidden={view !== "Overview"}>
            <div className="row wrap historyhead">
              <h2 className="spacer">
                <ChartSpline />
                Focus history
              </h2>
              <Tabs
                options={["Bars", "Line", "Area", "Growth"]}
                value={style}
                pick={setStyle}
              />
              <select
                aria-label="Group by"
                value={granularity}
                onChange={(e) => setUnit(e.target.value)}
              >
                {["Day", "Week", "Month", "Year"].map((x) => (
                  <option
                    disabled={
                      (x === "Day" && days.length > 150) ||
                      (x === "Week" && days.length > 1500)
                    }
                    key={x}
                  >
                    {x}
                  </option>
                ))}
              </select>
            </div>
            {!n && (
              <div className="nohistory">
                <img alt="" src="/read.webp" />
                <p>No focus time in this period</p>
              </div>
            )}
            <Bars rows={f} days={days} style={style} unit={granularity} />
            <small>
              {style === "Growth" ? "Cumulative focus · " : ""}
              {granularity === "Day"
                ? "Dashed line shows the daily goal. "
                : ""}
              Select a point to inspect sessions.
            </small>
          </div>
          <div className="pair" hidden={view !== "Overview"}>
            <Allocation rows={f} />
            <Allocation rows={f} task />
          </div>
          <div hidden={view !== "Overview"} className="panel">
            <h2>Session statistics</h2>
            <div className="metrics detailed">
              {[4, 5, 6, 7, 9, 10, 11].map((i) => (
                <div key={i}>
                  <small>{metrics[i][0]}</small>
                  <strong>{metrics[i][1]}</strong>
                </div>
              ))}
            </div>
          </div>
          <div className="panel" hidden={view !== "Patterns"}>
            <div className="row between">
              <h2>Calendar intensity</h2>
              <select
                aria-label="Heatmap year"
                value={selectedYear}
                onChange={(e) => setYear(e.target.value)}
              >
                {Array.from(
                  new Set([selectedYear, ...days.map((k) => k.slice(0, 4))]),
                )
                  .sort()
                  .map((y) => (
                    <option key={y}>{y}</option>
                  ))}
              </select>
            </div>
            <YearGrid year={selectedYear} rows={f} />
            <small>Focus within this report · darker days have more time</small>
          </div>
          <div className="stack" hidden={view !== "Patterns"}>
            <Consistency days={days} map={map} />
            <Heat rows={f} />
          </div>
          <Insights from={from} to={to} rows={filtered} />
          <div className="panel" hidden={view !== "Sessions"}>
            <h2>Sessions</h2>
            {days.length === 1 && <Timeline date={from} rows={r} />}
            <div className="screen">
              <EntryList rows={r} bulk />
            </div>
            <div className="print">
              {order(joined(completed(r, d)), "Oldest").map((s) => (
                <p key={s.key}>
                  {day(s.start)} · {time(s.start)} – {time(s.end)} ·{" "}
                  {title(d, s.first)} · {s.first.kind} · {duration(s.n)}
                </p>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
