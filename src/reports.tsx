import { useState, type ReactNode } from "react";
import {
  useApp,
  Tabs,
  Subjects,
  Field,
  Tag,
  WorkLinks,
  usePanels,
} from "./ui.tsx";
import {
  day,
  time,
  format,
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
  openingSentence,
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
import { EntryList, YearGrid, Timeline } from "./history.tsx";
import { download, csv } from "./export.ts";
import { Bars, Season, Hours } from "./Charts.tsx";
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
    <div className="insights">
      <h2>Study insights</h2>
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
  return (
    <section>
      <h2>{task ? "Time by task" : "Time by subject"}</h2>
      {!n ? (
        <p>
          {task
            ? "Start a task to compare your time."
            : "Choose a subject for your next session."}
        </p>
      ) : (
        <table className="summary">
          <thead>
            <tr>
              <th>{task ? "Task" : "Subject"}</th>
              <th>Share</th>
              <th>Focus</th>
            </tr>
          </thead>
          <tbody>
            {slices.map((x) => {
              const name = task
                ? taskName(d, x.key) || "Unassigned"
                : subjectName(d, x.key);
              return (
                <tr key={x.key}>
                  <th>
                    <button
                      className="plain"
                      title={name}
                      onClick={() =>
                        open({ type: "sessions", rows: x.items, text: name })
                      }
                    >
                      {task ? (
                        <span className="truncate">{name}</span>
                      ) : (
                        <Tag id={x.key} />
                      )}
                    </button>
                  </th>
                  <td>{share(x.n, n)}%</td>
                  <td>{workTime(x.n)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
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
    goal = d.settings.goal * HOUR;
  return (
    <section>
      <h2>Daily goal progress</h2>
      <p>
        {days.length > 31 ? "Last 31 days in range, " : ""}
        {workTime(goal)} target
      </p>
      <div className="scroll">
        <table>
          <tbody>
            <tr>
              {days.slice(-31).map((k) => {
                const r = map[k] || [],
                  n = total(r),
                  rest = d.settings.rest.includes(weekday(k));
                return (
                  <td key={k}>
                    <button
                      className="plain"
                      title={format(k) + ", " + workTime(n)}
                      onClick={() =>
                        open({
                          type: "sessions",
                          date: k,
                          rows: r,
                          text: format(k),
                        })
                      }
                    >
                      {format(k)}
                      <br />
                      {rest ? "Rest" : percent(n, goal) + "%"}
                    </button>
                  </td>
                );
              })}
            </tr>
          </tbody>
        </table>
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
    <div className="patterns">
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
                  aria-label={
                    (days[i] || "All") + ", " + h + ":00, " + duration(total(r))
                  }

                  onClick={() =>
                    open({ type: "sessions", rows: r, text: h + ":00" })
                  }
                >
                  <svg aria-hidden="true" width="100%" height="100%">
                    <rect
                      width="100%"
                      height="100%"
                      fill="var(--accent)"
                      opacity={total(r) / (i === 7 ? peak : max)}
                    />
                  </svg>
                </button>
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

export function Reports({ goals }: { goals: ReactNode }) {
  const { d, rows, today, open, go, page } = useApp(),
    { panel, trigger, close } = usePanels(),
    [tab, choose] = useState("Overview"),
    view = page === "Goals" ? "Goals" : tab,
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
  } = reportData(d, rows, today, {
    subject,
    project,
    task,
    tag,
    range,
    a,
    b,
    unit,
    year,
  });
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
  return (
    <div className="stack report">
      <h1>{openingSentence(filtered, today)}</h1>
      <div className="workbar screen">
        <Tabs
          label="Progress"
          options={["Overview", "Subjects", "Goals", "Sessions"]}
          value={view}
          pick={(next) => {
            close();
            if (next === "Goals") {
              clear();
              go("Goals");
            } else {
              choose(next);
              if (page === "Goals") go("Analytics");
            }
          }}
        />
        {view !== "Goals" && (
          <>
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
            {trigger("Filter", filters)}
          </>
        )}
        {trigger("More")}
      </div>
      {panel === "More" && (
        <div className="workpanel screen">
          {view !== "Sessions" && <WorkLinks />}
          {view !== "Goals" && (
            <>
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
              {view === "Overview" && (
                <>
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
                </>
              )}
            </>
          )}
        </div>
      )}
      {view === "Goals" ? (
        goals
      ) : (
        <>
          {panel === "Filter" && (
            <div className="workpanel screen">
              <Subjects
                all
                value={subject}
                pick={setSub}
                label="All subjects"
              />{" "}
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
                <small>
                  Plans are unavailable when filtering by session tag.
                </small>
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
              <div className="reportRange">
                <span className="truncate" title={description}>
                  {from} – {to}
                  {description ? ", " + description : ""}
                </span>
                <strong>{duration(n)}</strong> focused
              </div>
              {view !== "Sessions" &&
                !r.length &&
                (filters ? (
                  <p>
                    No sessions match.{" "}
                    <button className="plain" onClick={clear}>
                      Clear filters
                    </button>
                  </p>
                ) : (
                  <p>
                    No sessions in this period. Start focus or choose another
                    period.
                  </p>
                ))}
              <div className="stack overview" hidden={view !== "Overview"}>
                <section>
                  <div className="row between wrap">
                    <h2>Focus by {granularity.toLowerCase()}</h2>
                    <small>
                      {style === "Growth" ? "Cumulative focus. " : ""}
                      {granularity === "Day"
                        ? "Daily goal " + workTime(d.settings.goal * HOUR)
                        : ""}
                    </small>
                  </div>
                  <Bars rows={f} days={days} style={style} unit={granularity} />
                </section>
                {d.settings.game && <Season rows={filtered} />}
                <Hours rows={f} />
                <section>
                  <h2>Session statistics</h2>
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
                </section>
                <section>
                  <div className="row between">
                    <h2>Calendar intensity</h2>
                    <select
                      aria-label="Heatmap year"
                      value={selectedYear}
                      onChange={(e) => setYear(e.target.value)}
                    >
                      {Array.from(
                        new Set([
                          selectedYear,
                          ...days.map((k) => k.slice(0, 4)),
                        ]),
                      )
                        .sort()
                        .map((y) => (
                          <option key={y}>{y}</option>
                        ))}
                    </select>
                  </div>
                  <YearGrid year={selectedYear} rows={f} />
                </section>
                <Consistency days={days} map={map} />
                <Heat rows={f} />
              </div>
              <div className="pair" hidden={view !== "Subjects"}>
                <Allocation rows={f} />
                <Allocation rows={f} task />
              </div>
              <div hidden={view !== "Sessions"}>
                {days.length === 1 && (
                  <Timeline date={from} rows={r} subject={subject} />
                )}
                <div className="screen">
                  <EntryList
                    rows={r}
                    bulk
                    tools={panel === "More"}
                    clear={filters ? clear : undefined}
                  />
                </div>
                <div className="print">
                  {order(joined(completed(r, d)), "Oldest").map((s) => (
                    <p key={s.key}>
                      {day(s.start)}, {time(s.start)} – {time(s.end)},{" "}
                      {title(d, s.first)}, {s.first.kind}, {duration(s.n)}
                    </p>
                  ))}
                </div>
              </div>
              <Insights from={from} to={to} rows={filtered} />
            </>
          )}
        </>
      )}
    </div>
  );
}
