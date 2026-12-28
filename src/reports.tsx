import { useMemo, useState } from "react";
import { useApp, Tabs, Subjects, Field, WorkLinks, usePanels } from "./ui.tsx";
import {
  add,
  dates,
  day,
  time,
  format,
  inRange,
  week,
  weekday,
  HOUR,
  title,
  subjectName,
  taskName,
  type Entry,
} from "./model.ts";
import {
  reportData,
  completed,
  groups,
  hourly,
  insights,
  order,
  sessions as joined,
  total,
  workTime,
  percent,
  share,
  duration,
} from "./analysis.ts";
import { YearGrid, heatColor } from "./history.tsx";
import { download, csv } from "./export.ts";
import {
  Bars,
  Columns,
  Hours,
  Season,
  segments,
  subjectColor,
} from "./Charts.tsx";
import { BestDays, delta, Stat } from "./Progress.tsx";
import { DOT, dots, weeks } from "./progress.ts";
export function Insights({
  from,
  to,
  rows,
}: {
  from: string;
  to: string;
  rows: Entry[];
}) {
  const { d } = useApp();
  return (
    <section className="insights">
      <h2>Study insights</h2>
      {insights(d, rows, from, to).map((text) => (
        <p key={text}>{text}</p>
      ))}
    </section>
  );
}

/** Each subject or task as one bar. Bars share a scale, so lengths compare. */
export function Allocation({ rows }: { rows: Entry[] }) {
  const { d, open } = useApp(),
    [by, pick] = useState("Subject"),
    task = by === "Task",
    [all, more] = useState(false),
    slices = groups(rows, (x) => (task ? x.task : x.subject)),
    n = total(rows);
  return (
    <section className="allocation">
      <div className="row between">
        <h2>Study time by {by.toLowerCase()}</h2>
        <Tabs options={["Subject", "Task"]} value={by} pick={pick} />
      </div>
      {!n && (
        <p>
          {task
            ? "Start a task to compare your time."
            : "Choose a subject for your next session."}
        </p>
      )}
      {(all ? slices : slices.slice(0, 7)).map((x) => {
        const name = task
          ? taskName(d, x.key) || "Unassigned"
          : subjectName(d, x.key);
        return (
          <button
            key={x.key}
            type="button"
            className="slice"
            title={name}
            onClick={() =>
              open({ type: "sessions", rows: x.items, text: name })
            }
          >
            <i
              style={{
                background: task
                  ? subjectColor(d, x.items[0].subject)
                  : subjectColor(d, x.key),
              }}
            />
            <span className="truncate">{name}</span>
            <b>{workTime(x.n)}</b>
            <small>{share(x.n, n)}%</small>
            <span className="bar">
              <span
                style={{
                  width: (x.n / slices[0].n) * 100 + "%",
                  background: task
                    ? subjectColor(d, x.items[0].subject)
                    : subjectColor(d, x.key),
                }}
              />
            </span>
          </button>
        );
      })}
      {slices.length > 7 && (
        <button className="plain" onClick={() => more(!all)}>
          {all ? "Show fewer" : "Show all " + slices.length}
        </button>
      )}
    </section>
  );
}

/** One dot is ten minutes. A day is a row, a colour is a subject. */
function Week({ rows, recorded }: { rows: Entry[]; recorded: Entry[] }) {
  const { d, today, open } = useApp(),
    [when, pick] = useState("Last 7 days"),
    end = when === "Before" ? add(today, -7) : today,
    days = dates(add(end, -6), end).map((k) => {
      const r = inRange(rows, k);
      return { k, r, dots: dots(r) };
    }),
    r = days.flatMap((x) => x.r),
    widest = Math.max(24, ...days.map((x) => x.dots.length));
  return (
    <section className="card week">
      <div className="row between wrap">
        <h2>Where the week went</h2>
        <Tabs options={["Last 7 days", "Before"]} value={when} pick={pick} />
      </div>
      <p className="lead">
        {total(r)
          ? workTime(total(r)) + ". One dot is " + DOT / 60000 + " minutes."
          : recorded.length
            ? "No focus in these seven days."
            : "Each ten minutes of focus becomes a dot."}
      </p>
      <div className="dotgrid" style={{ "--n": widest } as React.CSSProperties}>
        {days.map((x) => (
          <button
            key={x.k}
            type="button"
            aria-label={
              format(x.k, { weekday: "short", day: "numeric" }) +
              ", " +
              workTime(total(x.r))
            }
            onClick={() =>
              open({
                type: "sessions",
                date: x.k,
                rows: x.r,
                text: format(x.k),
              })
            }
          >
            <small>{format(x.k, { weekday: "short", day: "numeric" })}</small>
            <span>
              {Array.from({ length: widest }, (_, i) => (
                <i
                  key={i}
                  style={{
                    background:
                      i < x.dots.length
                        ? subjectColor(d, x.dots[i])
                        : undefined,
                  }}
                />
              ))}
            </span>
            <small>{total(x.r) ? workTime(total(x.r)) : ""}</small>
          </button>
        ))}
      </div>
      <Legend rows={r} />
    </section>
  );
}
export function Legend({ rows }: { rows: Entry[] }) {
  const { d } = useApp(),
    list = segments(d, rows);
  return list.length ? (
    <ul className="legend">
      {list.map((s) => (
        <li key={s.key}>
          <i style={{ background: s.color }} />
          {subjectName(d, s.key)}
        </li>
      ))}
    </ul>
  ) : null;
}

function Weekly({ rows }: { rows: Entry[] }) {
  const { d, today, open } = useApp(),
    goal = d.settings.weekly * HOUR,
    list = weeks(rows, today),
    now = list[list.length - 1],
    met = list.filter((x) => x.n >= goal).length;
  return (
    <section>
      <div className="row between">
        <h2>Weekly goal</h2>
        <button className="plain" onClick={() => open({ type: "targets" })}>
          Edit goals
        </button>
      </div>
      <p className="lead">
        {percent(now.n, goal)}% of {workTime(goal)} this week. Reached in {met}{" "}
        of the last {list.length} weeks.
      </p>
      <Columns
        label="Weekly focus against the goal"
        height={150}
        goal={goal}
        points={list.map((x, i) => ({
          ...x,
          label:
            i === list.length - 1
              ? "This week"
              : i % 3 === 0 && i < list.length - 2
                ? format(x.k)
                : undefined,
          tone: x === now ? "now" : undefined,
          tip:
            "Week of " +
            format(x.k) +
            ", " +
            workTime(x.n) +
            ", " +
            percent(x.n, goal) +
            "% of the goal",
        }))}
        pick={(p) =>
          open({ type: "sessions", text: "Week of " + format(p.k), rows: p.r })
        }
      />
    </section>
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
    goal = d.settings.goal * HOUR,
    list = days.slice(-35);
  return (
    <section className="card">
      <div className="row between wrap">
        <h2>Daily goal progress</h2>
        <small>
          {days.length > 35 ? "Last 35 days in range, " : ""}
          {workTime(goal)} a day
        </small>
      </div>
      <div className="goaldays">
        {list.map((k) => {
          const r = map[k] || [],
            n = total(r),
            rest = d.settings.rest.includes(weekday(k)),
            tip =
              format(k, { weekday: "short", day: "numeric", month: "short" }) +
              ", " +
              workTime(n) +
              ", " +
              (rest ? "rest day" : percent(n, goal) + "%");
          return (
            <button
              key={k}
              type="button"
              className={n >= goal ? "met" : rest ? "rest" : ""}
              aria-label={tip}
              data-tip={tip}
              onClick={() =>
                open({ type: "sessions", date: k, rows: r, text: format(k) })
              }
            >
              <i style={{ height: Math.min(100, (n / goal) * 100) + "%" }} />
              <span>{+k.slice(-2)}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
function Heat({ rows }: { rows: Entry[] }) {
  const { open } = useApp(),
    { matrix: m, points } = hourly(rows),
    max = Math.max(1, ...m.flat().map(total)),
    days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    byHour = points.map((p) => p.r),
    peak = Math.max(1, ...byHour.map(total));
  return (
    <section className="card patterns">
      <h2>Weekday and hour</h2>
      <div className="scroll">
        <div className="heat hours">
          {[...m, byHour].map((a, i) => (
            <div key={i}>
              <button
                className="plain"
                aria-label={
                  (days[i] || "All") + ", " + duration(total(a.flat()))
                }
                onClick={() => open({ type: "sessions", rows: a.flat() })}
              >
                {days[i] || "All"}
              </button>
              {a.map((r, h) => (
                <button
                  key={h}
                  style={{
                    backgroundColor: heatColor(
                      total(r) / (i === 7 ? peak : max),
                    ),
                  }}
                  aria-label={
                    (days[i] || "All") + ", " + h + ":00, " + duration(total(r))
                  }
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
              <small key={i}>{i % 3 ? "" : i}</small>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/** Filters live in Progress, so they survive a visit to another section. */
export function useReport() {
  const { today } = useApp(),
    [range, pick] = useState("Last 30 days"),
    [a, setA] = useState(week(today)),
    [b, setB] = useState(today),
    [subject, setSub] = useState(""),
    [project, pickProject] = useState(""),
    [task, pickTask] = useState(""),
    [tag, pickTag] = useState(""),
    [style, setStyle] = useState("Bars"),
    [unit, setUnit] = useState("Day"),
    [year, setYear] = useState(today.slice(0, 4));
  return {
    range,
    pick,
    a,
    setA,
    b,
    setB,
    subject,
    setSub,
    project,
    pickProject,
    task,
    pickTask,
    tag,
    pickTag,
    style,
    setStyle,
    unit,
    setUnit,
    year,
    setYear,
  };
}
export function Reports({ state }: { state: ReturnType<typeof useReport> }) {
  const { d, rows, today, open } = useApp(),
    { panel, trigger } = usePanels(),
    {
      range,
      pick,
      a,
      setA,
      b,
      setB,
      subject,
      setSub,
      project,
      pickProject,
      task,
      pickTask,
      tag,
      pickTag,
      style,
      setStyle,
      unit,
      setUnit,
      year,
      setYear,
    } = state;
  const {
    from,
    to,
    valid,
    beforeCutoff,
    days,
    r,
    f,
    n,
    metrics,
    selectedYear,
    granularity,
    map,
    filtered,
    figures: x,
  } = useMemo(
    () =>
      reportData(d, rows, today, {
        subject,
        project,
        task,
        tag,
        range,
        a,
        b,
        unit,
        year,
      }),
    [d, rows, today, subject, project, task, tag, range, a, b, unit, year],
  );
  const filters = [subject, project, task, tag].filter(Boolean).length;
  function clear() {
    setSub("");
    pickProject("");
    pickTask("");
    pickTag("");
  }
  const description = [
    subject ? subjectName(d, subject) : "",
    d.projects.find((p) => p.id === project)?.name,
    taskName(d, task),
    tag,
  ]
    .filter(Boolean)
    .join(", ");
  const recorded = filtered.filter((e) => e.kind === "Focus"),
    span = days.length + (days.length === 1 ? " day" : " days");
  return (
    <div className="stack report">
      <header className="pagehead">
        <div>
          <h1>Analytics</h1>
          <p>Where your hours go, by day and by subject.</p>
        </div>
        <div className="row wrap screen">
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
              "Last 7 days",
              "Last 30 days",
              "Last 90 days",
              "Week",
              "Month",
              "Quarter",
              "Year",
              "All time",
              "Custom",
            ].map((x) => (
              <option key={x} value={x}>
                {["Week", "Month", "Quarter", "Year"].includes(x)
                  ? "This " + x.toLowerCase()
                  : x}
              </option>
            ))}
          </select>
          {trigger("Filter", filters)}
          {trigger("More")}
        </div>
      </header>
      {panel === "More" && (
        <div className="workpanel screen">
          <WorkLinks />
          <button
            disabled={!valid}
            onClick={() => download("stoic.csv", csv(r, d), "text/csv")}
          >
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
            Print / PDF
          </button>
        </div>
      )}
      {panel === "Filter" && (
        <div className="workpanel screen">
          <Subjects all value={subject} pick={setSub} label="All subjects" />{" "}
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
          <button onClick={clear}>Clear</button>
          {tag && (
            <small>Plans are unavailable when filtering by session tag.</small>
          )}
        </div>
      )}
      {range === "Custom" && (
        <div className="row wrap screen">
          <Field name="From" value={a} type="date" on={setA} />
          <Field name="Through" value={b} type="date" on={setB} />
        </div>
      )}
      {!!d.analyticsSince && (
        <small>
          Reporting since {new Date(d.analyticsSince).toLocaleString()}.{" "}
          <button onClick={() => open({ type: "storage" })}>
            Data &amp; Storage
          </button>
        </small>
      )}
      {!valid ? (
        <p>
          {beforeCutoff
            ? "This period is before the analytics reset. Show complete analytics history in Data and storage."
            : "Choose a valid range under 100 years."}
        </p>
      ) : (
        <>
          <section className="total reportRange">
            <p>
              {range === "Custom" ||
              ["Week", "Month", "Quarter", "Year"].includes(range)
                ? format(from) + (from === to ? "" : " – " + format(to))
                : range}
              {description ? ", " + description : ""}
            </p>
            <strong className="heroic">{duration(n)}</strong>
            <p>
              {!r.length ? (
                filters ? (
                  <>
                    No sessions match.{" "}
                    <button className="plain" onClick={clear}>
                      Clear filters
                    </button>
                  </>
                ) : (
                  "No sessions in this period. Start focus or choose another period."
                )
              ) : x.previous ? (
                delta(
                  n,
                  x.previous,
                  days.length === 1
                    ? "the day before"
                    : "the " + span + " before",
                )
              ) : (
                "Your first recorded " + span + "."
              )}
            </p>
          </section>
          <div className="stats">
            <Stat
              name="Days studied"
              value={x.studied + " of " + days.length}
              note={
                "best run " +
                x.bestStreak +
                (x.bestStreak === 1 ? " day" : " days")
              }
            />
            <Stat
              name="Daily goals"
              value={
                x.scheduled.length
                  ? percent(x.goals, x.scheduled.length) + "%"
                  : "Rest"
              }
              note={x.goals + " of " + x.scheduled.length + " reached"}
            />
            <Stat
              name="Sessions"
              value={x.sessions}
              note={"longest " + duration(x.longest)}
              act={() =>
                open({ type: "sessions", rows: f, text: "Focus sessions" })
              }
            />
            <Stat
              name="Average session"
              value={duration(n / (x.sessions || 1))}
              note={"daily average " + duration(n / (days.length || 1))}
            />
          </div>
          <section className="card overview">
            <div className="row between wrap">
              <h2>Study by {granularity.toLowerCase()}</h2>
              <div className="row wrap screen">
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
            </div>
            <Bars
              rows={f}
              days={days}
              style={style}
              unit={granularity}
              color
              breaks={
                x.breaks && style === "Bars"
                  ? r.filter((e) => e.kind === "Break")
                  : undefined
              }
            />
            {style === "Bars" ? (
              <div className="row between wrap">
                <Legend rows={f} />
                {x.breaks > 0 && (
                  <small>Below the line: {workTime(x.breaks)} of breaks</small>
                )}
              </div>
            ) : (
              style === "Growth" && <small>Cumulative focus.</small>
            )}
          </section>
          <div className="pair">
            <div className="card">
              <Allocation rows={f} />
            </div>
            <div className="card">
              <Weekly rows={recorded} />
            </div>
          </div>
          <Week rows={recorded} recorded={recorded} />
          <div className="pair">
            <Hours rows={f} />
            <BestDays rows={f} />
          </div>
          <Heat rows={f} />
          {d.settings.game && <Season rows={filtered} />}
          <Consistency days={days} map={map} />
          <section className="card">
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
          </section>
          <div className="card">
            <Insights from={from} to={to} rows={filtered} />
            <details className="figures">
              <summary>All figures</summary>
              <table className="summary">
                <tbody>
                  {metrics.map(([key, value]) => (
                    <tr key={key}>
                      <th>{key}</th>
                      <td>{value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </div>
          <div className="print">
            {order(joined(completed(r, d)), "Oldest").map((s) => (
              <p key={s.key}>
                {day(s.start)}, {time(s.start)} – {time(s.end)},{" "}
                {title(d, s.first)}, {s.first.kind}, {duration(s.n)}
              </p>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
