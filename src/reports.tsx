import { StudyScope, SubjectDistribution } from "./SubjectDistribution";
import { noPaper } from "./analysis";
import { estimates, quantile } from "./pace.ts";
import { off, MIN, focus, daily, count } from "./model.ts";
import { Measure } from "./ui.tsx";
import { ratings } from "./Recap.tsx";
import { flushSync } from "react-dom";
import { useMemo, useState, useEffect } from "react";
import { useApp, Tabs, Field, WorkLinks, usePanels } from "./ui.tsx";
import {
  add,
  dates,
  day,
  time,
  format,
  inRange,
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
  order,
  sessions as joined,
  total,
  workTime,
  percent,
  share,
  duration,
} from "./analysis.ts";
import { DateIndex } from "./DateIndex";
import { download, csv } from "./export.ts";
import { Bars, Columns, Season, subjectColor } from "./Charts.tsx";
import { BestDays, Stat } from "./Progress.tsx";
import { dots, weeks } from "./progress.ts";
import { Decisions } from "./StudyDecisions";
import { Legend } from "./StudySummary.tsx";
/** One dot is ten minutes. A day is a row, a colour is a subject. */
function Week({ rows, endDate }: { rows: Entry[]; endDate: string }) {
  const { d, today, open } = useApp(),
    [when, pick] = useState("Last 7 days"),
    end = when === "Before" ? add(endDate, -7) : endDate,
    days = dates(add(end, -6), end).map((k) => {
      const r = inRange(rows, k);
      return { k, r, dots: dots(r) };
    }),
    r = days.flatMap((x) => x.r),
    widest = Math.max(24, ...days.map((x) => x.dots.length));
  return (
    <section className="week">
      <div className="row between wrap">
        <h2>Where the week went</h2>
        <Tabs options={["Last 7 days", "Before"]} value={when} pick={pick} />
      </div>
      <small>{spanLabel(days[0].k, end)} · ≈10 min per dot ·</small>
      <strong>{workTime(total(r))}</strong>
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
                  data-subject={x.dots[i]}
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
function Weekly({ rows, end }: { rows: Entry[]; end: string }) {
  const { d, today, open } = useApp(),
    goal = d.settings.weekly * HOUR,
    list = weeks(rows, end),
    now = list[list.length - 1],
    met = list.filter((x) => x.n >= goal).length;
  return (
    <section>
      <div className="row between">
        <h2>Weekly goal variance</h2>
        <button className="plain" onClick={() => open({ type: "targets" })}>
          Edit goals
        </button>
      </div>
      <small>
        {percent(now.n, goal)}% of {workTime(goal)} through {format(end)} ·{" "}
        {met}/{list.length} weeks met
      </small>
      <div className="goalVariance">
        {list.map((x) => {
          const tip =
            "Week of " +
            format(x.k) +
            " · " +
            workTime(x.n) +
            " · " +
            percent(x.n, goal) +
            "%";
          const difference = x.n - goal;
          return (
            <button
              key={x.k}
              aria-description={tip}
              data-tip={tip}
              onClick={() =>
                open({
                  type: "sessions",
                  text: "Week of " + format(x.k),
                  rows: x.r,
                })
              }
            >
              <small>{format(x.k)}</small>
              <span>
                <i
                  style={{
                    left:
                      50 +
                      (48 * difference) /
                        Math.max(goal, ...list.map((x) => x.n - goal), 1) +
                      "%",
                    background: difference >= 0 ? "var(--pine)" : "var(--ice)",
                  }}
                />
              </span>
              <b>
                {difference === 0
                  ? "Met"
                  : (difference > 0 ? "+" : "−") +
                    duration(Math.abs(difference))}
              </b>
            </button>
          );
        })}
      </div>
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
    <section>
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
            rest = off(d.settings, k),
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
              className={rest ? "rest" : goal && n >= goal ? "met" : ""}
              aria-label={tip}
              data-tip={tip}
              onClick={() =>
                open({ type: "sessions", date: k, rows: r, text: format(k) })
              }
            >
              <i
                style={{
                  height: 20,
                  transform: "scaleY(" + Math.min(1, n / (goal || 1)) + ")",
                }}
              />
              <span>{+k.slice(-2)}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
function Heat({ rows }: { rows: Entry[] }) {
  const { d, open } = useApp(),
    { matrix: m, points } = useMemo(() => hourly(rows), [rows]),
    max = Math.max(1, ...m.flat().map(total)),
    days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    byHour = points.map((p) => p.r),
    peak = Math.max(1, ...byHour.map(total)),
    [full, expand] = useState(false),
    start = full ? 0 : Math.max(0, points.findIndex((p) => p.n > 0) - 1),
    end =
      full || peak === 1
        ? 24
        : Math.min(24, points.findLastIndex((p) => p.n > 0) + 2);
  return (
    <section className="patterns">
      <div className="row between wrap">
        <h2>Weekday and hour</h2>
        <small>
          Local time · Largest circle {duration(max === 1 ? 0 : max)} · All
          hours peak {duration(peak === 1 ? 0 : peak)}
        </small>
        <button aria-pressed={full} onClick={() => expand(!full)}>
          {full ? "Active hours" : "Show 24 hours"}
        </button>
      </div>
      <div className="scroll">
        <div
          className="heat hours"
          style={{ "--hours": end - start } as React.CSSProperties}
        >
          {[...m, byHour].map((a, i) => (
            <div key={i}>
              <button
                className="plain"
                tabIndex={i === 0 ? 0 : -1}
                aria-label={
                  (days[i] || "All") + ", " + duration(total(a.flat()))
                }
                onClick={() => open({ type: "sessions", rows: a.flat() })}
              >
                {days[i] || "All"}
              </button>
              {a.map(
                (r, h) =>
                  h >= start &&
                  h < end && (
                    <button
                      key={h}
                      tabIndex={-1}
                      data-tip={
                        (days[i] || "All") +
                        " · " +
                        h +
                        ":00–" +
                        (h + 1) +
                        ":00 · " +
                        workTime(total(r)) +
                        groups(r, (x) => x.subject)
                          .map(
                            (s) =>
                              " · " +
                              subjectName(d, s.key) +
                              " " +
                              workTime(s.n),
                          )
                          .join("")
                      }
                      style={
                        {
                          "--diameter": Math.sqrt(
                            total(r) / (i === 7 ? peak : max),
                          ),
                        } as React.CSSProperties
                      }
                      aria-label={
                        (days[i] || "All") +
                        ", " +
                        h +
                        ":00, " +
                        duration(total(r))
                      }
                      onClick={() =>
                        open({ type: "sessions", rows: r, text: h + ":00" })
                      }
                    />
                  ),
              )}
            </div>
          ))}
          <div>
            <span />
            {byHour.map(
              (_, i) =>
                i >= start &&
                i < end && (
                  <small key={i}>{i !== start && i % 3 ? "" : i}</small>
                ),
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

import { Views, CompareControls, type ReportState } from "./ReportControls.tsx";
import {
  Comparison,
  DurationFigure,
  Breakdown,
  spanLabel,
} from "./ReportFigures.tsx";
import { comparisonText } from "./analysis.ts";
import { kinds } from "./model.ts";
import { PenLine, ScatterChart } from "lucide-react";
import { usePreference } from "./usePreference";
import { z } from "zod";
import Writing from "./AnswerWriting";
import PrelimsMocks from "./PrelimsMocks.tsx";

const analyticsView = z.union([
  z.enum(["study", "writing", "mocks"]),
  z.boolean().transform((v) => (v ? ("writing" as const) : ("study" as const))),
]);

export default function Reports({ state }: { state: ReportState }) {
  const [view, choose] = usePreference("writing", analyticsView, "study");
  const { modal } = useApp();
  useEffect(() => {
    if (modal?.type === "mock") choose("mocks");
  }, [modal, choose]);
  const back = () => choose("study"),
    writing = () => choose("writing"),
    mocks = () => choose("mocks");
  if (view === "mocks" || modal?.type === "mock")
    return <PrelimsMocks back={back} writing={writing} />;
  return view === "writing" ? (
    <Writing back={back} mocks={mocks} />
  ) : (
    <StudyReports state={state} writing={writing} mocks={mocks} />
  );
}

function StudyReports({
  state,
  writing,
  mocks,
}: {
  state: ReportState;
  writing: () => void;
  mocks: () => void;
}) {
  const { d, rows, today, open, now } = useApp(),
    { panel, trigger } = usePanels(),
    { view: v, patch } = state,
    {
      range,
      a,
      b,
      subject,
      project,
      paper,
      task,
      tag,
      style,
      unit,
      year,
      kind,
    } = v;
  const [seriesSubject, setSeriesSubject] = useState("");
  const [printing, setPrinting] = useState(false);
  useEffect(() => {
    const start = () => flushSync(() => setPrinting(true)),
      end = () => setPrinting(false);
    window.addEventListener("beforeprint", start);
    window.addEventListener("afterprint", end);
    return () => {
      window.removeEventListener("beforeprint", start);
      window.removeEventListener("afterprint", end);
    };
  }, []);
  const sample = useMemo(
    () => reportData(d, rows, today, { ...v, now }),
    [d, today, v, Math.floor(now / MIN)],
  );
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
    comparison,
  } = sample;
  const filters = [subject, project, paper, task, tag, kind].filter(
    Boolean,
  ).length;
  function clear() {
    patch({ subject: "", project: "", paper: "", task: "", tag: "", kind: "" });
  }
  const description = [
    paper === noPaper ? "No paper" : paper,
    subject ? subjectName(d, subject) : "",
    d.projects.find((p) => p.id === project)?.name,
    taskName(d, task),
    tag,
  ]
    .filter(Boolean)
    .join(" · ");
  const isFocus = !kind || kind === "Focus",
    study = isFocus ? f : r,
    amount = total(study),
    label = kind || "Focus",
    previous = useMemo(
      () =>
        comparison ? (isFocus ? focus(comparison.rows) : comparison.rows) : [],
      [comparison, isFocus],
    ),
    recorded = useMemo(() => focus(filtered), [filtered]),
    before = total(previous),
    span = days.length + (days.length === 1 ? " day" : " days"),
    list = useMemo(() => groups(study, (e) => e.group), [study]),
    figures: Record<string, [string | number, string, Entry[]]> = {
      "Days studied": [
        x.studied + " of " + days.length,
        "best run " + x.bestStreak + (x.bestStreak === 1 ? " day" : " days"),
        f,
      ],
      "Daily goals": [
        x.scheduled.length ? share(x.goals, x.scheduled.length) + "%" : "Rest",
        x.goals + " of " + x.scheduled.length + " reached",
        x.scheduled.flatMap((k) =>
          total(map[k] || []) >= d.settings.goal * HOUR ? map[k] || [] : [],
        ),
      ],
      Sessions: [list.length, "longest " + duration(list[0]?.n || 0), study],
      "Average session": [
        duration(amount / (list.length || 1)),
        "daily average " + duration(amount / (days.length || 1)),
        study,
      ],
      "Daily average": [duration(amount / (days.length || 1)), span, study],
      "Longest session": [
        duration(list[0]?.n || 0),
        "in range",
        list[0]?.items || [],
      ],
      "Total tracked": [duration(total(r)), "all selected activities", r],
      "Break time": [
        duration(x.breaks),
        "recorded breaks",
        r.filter((e) => e.kind === "Break"),
      ],
    };
  const visible = v.metrics.filter(
    (m) => isFocus || !["Days studied", "Daily goals"].includes(m),
  );

  const compareLabel = comparison
    ? spanLabel(comparison.from, comparison.to) +
      (comparison.until ? " through " + comparison.until : "")
    : "";
  const leadAllocation =
    v.order.find((m) => !v.hidden.includes(m)) === "Allocation";
  const groupsPanel = (chapter: string) => {
    if (chapter === "Study history") {
      const subjects = groups(study, (x) => x.subject);
      const single = subjects.find(
        (x) => x.key === seriesSubject && seriesSubject,
      );
      const history = single?.items ?? study;
      return (
        <section className="overview">
          <div className="row between wrap">
            <h2>
              {label} by {granularity.toLowerCase()}
            </h2>
            <div className="row wrap screen">
              <select
                aria-label="Subject trend"
                value={single?.key ?? ""}
                onChange={(e) => setSeriesSubject(e.target.value)}
              >
                <option value="">All selected subjects</option>
                {subjects.map(
                  (s) =>
                    s.key && (
                      <option key={s.key} value={s.key}>
                        {subjectName(d, s.key)}
                      </option>
                    ),
                )}
              </select>
              <Tabs
                options={["Bars", "Line", "Area", "Growth"]}
                value={style}
                pick={(style) => patch({ style: style as typeof v.style })}
              />
              <select
                aria-label="Group by"
                value={granularity}
                onChange={(e) => patch({ unit: e.target.value as typeof unit })}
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
            rows={history}
            height={{ Compact: 126, Standard: 200, Tall: 310 }[v.height]}
            activity={label}
            days={days}
            style={style}
            unit={granularity}
            color
            breaks={
              !single && isFocus && x.breaks && style === "Bars"
                ? r.filter((e) => e.kind === "Break")
                : undefined
            }
          />
          {style === "Bars" ? (
            <div className="row between wrap">
              <Legend rows={history} />
              {!single && isFocus && x.breaks > 0 && (
                <small>Below the line: {workTime(x.breaks)} of breaks</small>
              )}
            </div>
          ) : (
            style === "Growth" && (
              <small>Cumulative {label.toLowerCase()} time.</small>
            )
          )}
        </section>
      );
    }
    if (chapter === "Goals & calendar")
      return (
        <>
          {isFocus && (
            <>
              <div className="spread">
                <Consistency days={days} map={map} />
                <Weekly rows={recorded} end={to} />
              </div>
              {d.settings.game && <Season rows={recorded} end={to} />}
            </>
          )}
          <section>
            <div className="row between">
              <h2>Days by time</h2>
              <select
                aria-label="Analysis year"
                value={selectedYear}
                onChange={(e) => patch({ year: e.target.value })}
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
            <DateIndex
              year={selectedYear}
              rows={study}
              from={from}
              to={to}
              ranked
            />
          </section>
        </>
      );
    return (
      <MoreChapters
        chapter={chapter}
        leadAllocation={leadAllocation}
        state={state}
        previous={previous}
        previousDays={comparison?.days.length || 0}
        rows={study}
        recorded={recorded}
        days={days}
        breaks={x.breaks}
        breakRows={r.filter((x) => x.kind === "Break")}
      />
    );
  };
  return (
    <div className="stack report">
      <header className="pagehead">
        <div className="row wrap">
          <h1>Analytics</h1>
          <button onClick={writing}>
            <PenLine />
            Answer writing
          </button>
          <button onClick={mocks}>
            <ScatterChart />
            Prelims mocks
          </button>
        </div>
        <div className="row wrap screen">
          <select
            aria-label="Report period"
            value={range}
            onChange={(e) => {
              patch({ range: e.target.value as typeof range, year: "" });
            }}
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
          {trigger("Compare")}
          {trigger("Views")}
          {trigger("More")}
        </div>
      </header>
      <div className="scopeRow screen">
        <StudyScope state={state} />
        {!!filters && (
          <button className="plain" onClick={clear}>
            Clear filters
          </button>
        )}
      </div>
      {state.temporary && (
        <p>Display preferences are temporary in this window.</p>
      )}
      {panel === "Views" && <Views state={state} />}
      {panel === "Compare" && <CompareControls state={state} />}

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
                    filters: v,
                    comparison,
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
          <select
            aria-label="Report task"
            value={task}
            onChange={(e) => patch({ task: e.target.value })}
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
            onChange={(e) => patch({ tag: e.target.value })}
          >
            <option value="">All tags</option>
            {d.tags.map((t) => (
              <option key={t.id}>{t.name}</option>
            ))}
          </select>
          <select
            aria-label="Session type"
            value={kind}
            onChange={(e) => patch({ kind: e.target.value as typeof kind })}
          >
            <option value="">All activities</option>
            {kinds.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>

          {tag && (
            <small>Plans use task tags. Recorded time uses session tags.</small>
          )}
        </div>
      )}
      {range === "Custom" && (
        <div className="row wrap screen">
          <Field
            name="From"
            value={a}
            type="date"
            max={today}
            on={(a) => patch({ a })}
          />
          <Field
            name="Through"
            value={b}
            type="date"
            max={today}
            on={(b) => patch({ b })}
          />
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
      {!valid && (
        <p>
          {beforeCutoff
            ? "This period is before the analytics reset. Show complete analytics history in Data and storage."
            : "Choose a valid range under 100 years, ending no later than today."}
        </p>
      )}

      {valid && (
        <>
          <nav aria-label="Jump to analysis" className="reportJump screen">
            {v.order
              .filter((m) => !v.hidden.includes(m))
              .map((m) => (
                <button
                  key={m}
                  onClick={() => {
                    const node = document.getElementById(
                      m === "Allocation" && leadAllocation
                        ? "distribution"
                        : "chapter-" + v.order.indexOf(m),
                    );
                    node?.focus({ preventScroll: true });
                    node?.scrollIntoView({
                      block: "start",
                      behavior:
                        d.settings.motion &&
                        !matchMedia("(prefers-reduced-motion:reduce)").matches
                          ? "smooth"
                          : "instant",
                    });
                  }}
                >
                  {m}
                </button>
              ))}
          </nav>
          {leadAllocation && (
            <div id="distribution" tabIndex={-1}>
              <SubjectDistribution
                rows={study}
                activity={label}
                state={state}
              />
            </div>
          )}
          <div className="reportLead">
            <section className="total reportRange">
              <p>
                {label} · {spanLabel(from, to)}
                {description ? " · " + description : ""}
              </p>
              <strong className="heroic">
                <DurationFigure value={amount} />
              </strong>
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
                    "No sessions in this period."
                  )
                ) : !study.length ? (
                  "No focus in the selected activities."
                ) : comparison ? (
                  comparisonText(
                    amount,
                    before,
                    days.length,
                    comparison.days.length,
                  )
                ) : (
                  "Across " + span + "."
                )}
              </p>
              {comparison ? (
                <button
                  className="compareLink"
                  onClick={() =>
                    open({
                      type: "sessions",
                      text: compareLabel,
                      rows: previous,
                    })
                  }
                >
                  Compared with {compareLabel} · {duration(before)}
                </button>
              ) : (
                v.compare !== "Off" && (
                  <small>
                    {v.compare === "Custom"
                      ? "Choose valid comparison dates through today, after any analytics reset."
                      : "Comparison unavailable before the reporting cutoff."}
                  </small>
                )
              )}
            </section>
            {comparison && (
              <Comparison
                current={{ rows: study, days }}
                prior={{ rows: previous, days: comparison.days }}
              />
            )}
            {!!visible.length && (
              <div className="stats">
                {visible.map((m) => {
                  const [value, note, items] = figures[m];
                  return (
                    <Stat
                      key={m}
                      name={m}
                      value={value}
                      note={note}
                      act={() =>
                        open({ type: "sessions", text: m, rows: items })
                      }
                    />
                  );
                })}
              </div>
            )}
            <small className="trackedNote">
              {duration(total(r))} tracked · {duration(n)} active focus ·{" "}
              {duration(x.breaks)} breaks
              {d.timer && r.some((x) => x.group === d.timer!.id)
                ? " · Includes the current timer as of the latest minute. Lists show finished sessions."
                : ""}
            </small>
          </div>
          {v.order
            .filter((m) => !v.hidden.includes(m))
            .map((m) => (
              <div
                tabIndex={-1}
                id={"chapter-" + v.order.indexOf(m)}
                className="reportModule stack"
                key={m}
              >
                {groupsPanel(m)}
              </div>
            ))}
          {isFocus && (
            <Decisions
              report={sample}
              filters={{ subject, project, paper, tag, task }}
            />
          )}
          <div>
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
          {printing && (
            <div className="print">
              {order(joined(completed(r, d)), "Oldest").map((s) => (
                <p key={s.key}>
                  {day(s.start)}, {time(s.start)} – {time(s.end)},{" "}
                  {title(d, s.first)}, {s.first.kind}, {duration(s.n)}
                </p>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function MoreChapters({
  chapter,
  leadAllocation,
  previous,
  previousDays,
  state,
  breakRows,
  rows,
  recorded,
  days,
  breaks,
}: {
  rows: Entry[];
  recorded: Entry[];
  days: string[];
  breaks: number;
  chapter: string;
  leadAllocation: boolean;
  previous: Entry[];
  previousDays: number;
  state: ReportState;
  breakRows: Entry[];
}) {
  const { d, open } = useApp(),
    list = useMemo(
      () =>
        chapter === "Session length"
          ? groups(rows, (e) => e.group).map(({ items, n }) => {
              const first = items.reduce((a, b) => (a.start < b.start ? a : b));
              return { first, n, start: first.start, rows: items };
            })
          : [],
      [chapter, rows],
    ),
    rated = list.filter((s) => s.first.quality),
    isFocus = !state.view.kind || state.view.kind === "Focus";
  const labels = [
    "Under 15 min",
    "15–29 min",
    "30–59 min",
    "60–89 min",
    "90 min or more",
  ];
  const length = (n: number) =>
    [15, 30, 60, 90, Infinity].findIndex((v) => n < v * MIN);
  const bins = labels.map((k, i) => ({
    k,
    r: list.filter((x) => length(x.n) === i),
  }));
  const { items, ratio } = useMemo(
    () => estimates(d.tasks, chapter === "Allocation" ? rows : []),
    [d, rows, chapter],
  );
  return (
    <>
      {chapter === "Allocation" && (
        <>
          {!leadAllocation && (
            <SubjectDistribution
              rows={rows}
              activity={state.view.kind || "Focus"}
              state={state}
            />
          )}
          <details className="analysisFold" open>
            <summary>Compare subjects, projects &amp; tasks</summary>
            <Breakdown
              rows={rows}
              before={previous}
              days={days.length}
              previousDays={previousDays}
              state={state}
            />
          </details>
          {isFocus && (
            <>
              <Week rows={recorded} endDate={days.at(-1)!} />
              <section>
                <h2>Estimates</h2>
                <p>
                  {ratio
                    ? "Median time " + ratio.toFixed(1) + "× estimate"
                    : "Needs five completed tasks with estimates."}
                </p>
                {items.map(({ task, actual, planned }) => (
                  <button
                    className="estimate"
                    key={task.id}
                    data-subject={task.subject}
                    onClick={() => open({ type: "task", task })}
                  >
                    <span>{task.name}</span>
                    <small>{duration(planned)} planned</small>
                    <span className="bar">
                      <span
                        style={{
                          width:
                            (100 * actual) / Math.max(actual, planned) + "%",
                          background: subjectColor(d, task.subject),
                        }}
                      />
                    </span>
                    <b>{duration(actual)} recorded</b>
                  </button>
                ))}
              </section>
            </>
          )}
        </>
      )}
      {chapter === "Study patterns" && (
        <>
          {" "}
          <Heat rows={rows} />
          {isFocus && (
            <BestDays rows={rows} end={days.at(-1)} span={days.length} />
          )}
        </>
      )}
      {chapter === "Session length" && (
        <>
          <div className="spread">
            <section>
              <h2>Session length</h2>
              {list.length > 0 && (
                <small>Median {workTime(quantile(list.map((x) => x.n)))}</small>
              )}
              <Columns
                label="Session counts by length"
                points={bins.map(({ k, r }, i) => ({
                  k,
                  n: r.length,
                  tip:
                    k +
                    ", " +
                    r.length +
                    " sessions, " +
                    workTime(r.reduce((a, s) => a + s.n, 0)),
                  label: ["<15", "15–29", "30–59", "60–89", "90+"][i],
                  r: r.flatMap((x) => x.rows),
                  value: r.length ? String(r.length) : undefined,
                }))}
                pick={(p) => open({ type: "sessions", text: p.k, rows: p.r })}
              />
              <small>Minutes per session</small>
            </section>
            {isFocus && (
              <section>
                <h2>Breaks against focus</h2>
                <p className="figure">
                  <strong>
                    <Measure value={duration(breaks)} />
                  </strong>{" "}
                  on breaks
                </p>
                <div className="row wrap">
                  <button
                    onClick={() =>
                      open({ type: "sessions", text: "Focus", rows })
                    }
                  >
                    {duration(total(rows))} of focus
                  </button>
                  <button
                    onClick={() =>
                      open({
                        type: "sessions",
                        text: "Breaks",
                        rows: breakRows,
                      })
                    }
                  >
                    View breaks
                  </button>
                </div>
                <div className="bar">
                  <span
                    style={{
                      width:
                        (100 * total(rows)) / (breaks + total(rows) || 1) + "%",
                    }}
                  />
                </div>
                <small>Focus in ice, breaks in grey</small>
              </section>
            )}
          </div>
          {isFocus &&
            (rated.length < 10 ? (
              <p>
                Rate {10 - rated.length} more sessions in this period to compare
                focus by time and length.
              </p>
            ) : (
              <div className="pair">
                {[["Before 6", "Morning", "Afternoon", "Evening"], labels].map(
                  (names, j) => (
                    <section key={j}>
                      <h2>{j ? "Focus by length" : "Focus by time of day"}</h2>
                      {names.map((name, i) => {
                        const a = rated.filter(
                          (x) =>
                            (j
                              ? length(x.n)
                              : Math.floor(
                                  new Date(x.start).getHours() / 6,
                                )) === i,
                        );
                        return (
                          a.length > 0 && (
                            <div className="line" key={name}>
                              <b>
                                {name} ({a.length})
                              </b>
                              <div className="row wrap">
                                {ratings.map((q, k) => (
                                  <small key={q}>
                                    {q}{" "}
                                    {percent(
                                      a.filter((x) => x.first.quality === k + 1)
                                        .length,
                                      a.length,
                                    )}
                                    %
                                  </small>
                                ))}
                              </div>
                            </div>
                          )
                        );
                      })}
                    </section>
                  ),
                )}
              </div>
            ))}
        </>
      )}
    </>
  );
}
