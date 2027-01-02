import { DurationFigure, dateLabel } from "./ReportFigures.tsx";
import { studyRecords, personalBests } from "./progress.ts";
import { HOUR, clip, midnight, daily } from "./model.ts";
import { useId } from "react";
import { usual } from "./pace.ts";
import { Tabs, Measure, Dialog } from "./ui.tsx";
import { pad } from "./model.ts";
import { Dial, navigate } from "./Charts.tsx";
import { Legend } from "./StudySummary.tsx";
import { DayRibbon } from "./DayRibbon.tsx";
import { useMemo, useState, type CSSProperties } from "react";
import {
  Award,
  Check,
  ChartNoAxesColumn,
  LayoutGrid,
  ListChecks,
  Play,
  Target,
} from "lucide-react";
import { useApp, type Page } from "./ui.tsx";
import {
  add,
  count,
  dates,
  day,
  duration,
  focus,
  format,
  inRange,
  subjectName,
  total,
  week,
  type Entry,
} from "./model.ts";
import { workTime } from "./analysis.ts";
import {
  earned,
  levelData,
  medals,
  monthly,
  ranks,
  streakData,
  todayData,
  weekdays,
  type Medal,
} from "./progress.ts";
import { segments, Bars } from "./Charts.tsx";
import { Flame, Medallion } from "./Marks.tsx";
import { DateIndex } from "./DateIndex";
import "./progress.css";

const sections = [
  ["Analytics", "Dashboard", LayoutGrid],
  ["Time log", "Sessions", ListChecks],
  ["Reports", "Analytics", ChartNoAxesColumn],
  ["Goals", "Goals", Target],
  ["Achievements", "Achievements", Award],
] as const satisfies readonly (readonly [Page, string, unknown])[];
/** Progress has five sections. Each is a page, so links can open any of them. */
import { useSelection } from "./motion";
export function Sections() {
  const { page, go, d } = useApp();
  const selection = useSelection<HTMLDivElement>(page);
  return (
    <div
      ref={selection}
      className="tabs sections screen"
      role="group"
      aria-label="Progress"
    >
      {sections
        .filter(([k]) => k !== "Achievements" || d.settings.game)
        .map(([k, name, I]) => (
          <button
            key={k}
            type="button"
            aria-pressed={page === k}
            className={page === k ? "selected" : ""}
            onClick={() => go(k)}
          >
            <I />
            {name}
          </button>
        ))}
    </div>
  );
}

export function Stat({
  name,
  value,
  note,
  act,
  lit = false,
}: {
  name: string;
  value: string | number;
  note?: string;
  act?: () => void;
  lit?: boolean;
}) {
  const body = (
    <>
      <small>{name}</small>
      <strong>
        {lit && <Flame />}
        <Measure value={value} />
      </strong>
      {note && <small>{note}</small>}
    </>
  );
  return act ? (
    <button type="button" className="stat" onClick={act}>
      {body}
    </button>
  ) : (
    <div className="stat">{body}</div>
  );
}

/** The day's sessions laid end to end along the daily goal. */
export function GoalTrack({
  rows,
  goal,
  previous,
}: {
  rows: Entry[];
  goal: number;
  previous?: Entry[];
}) {
  const { d } = useApp(),
    n = total(rows),
    max = Math.max(goal, n);
  // Keep the same subject colours when a session changes the top seven.
  const from =
    previous && new Map(segments(d, previous, rows).map((s) => [s.key, s.n]));
  const previousMax = previous ? Math.max(goal, total(previous), 1) : 1;
  return (
    <div
      className="goaltrack"
      role="progressbar"
      aria-label="Daily goal"
      aria-valuenow={
        goal ? Math.min(100, Math.floor((n / goal) * 100)) : n ? 100 : 0
      }
      aria-valuetext={
        workTime(n) + (goal ? " of " + workTime(goal) : ", rest day")
      }
    >
      {segments(d, rows).map((s) => (
        <span
          key={s.key || "none"}
          data-subject={s.key}
          data-tip={
            (s.key === "Other" ? "Other" : subjectName(d, s.key)) +
            ", " +
            workTime(s.n)
          }
          style={
            {
              width: max ? (s.n / max) * 100 + "%" : 0,
              background: s.color,
              "--prior-width": from
                ? ((from.get(s.key) ?? 0) / previousMax) * 100 + "%"
                : undefined,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

export function StreakCard() {
  const { d, rows, today, open } = useApp(),
    s = useMemo(() => streakData(d, rows, today), [d, rows, today]),
    rest = s.days[6].rest;
  const line = s.done
    ? null
    : !s.current
      ? "One minute of focus starts a new streak."
      : rest
        ? "Rest day. Your streak is safe."
        : "Study today to make it " + (s.current + 1) + ".";
  // Neighbouring days join into one band, so a run reads as a single shape.
  const joined = (i: number) => {
    const x = s.days[i];
    return !!x && i < 6 && (x.on || x.rest);
  };
  return (
    <section className="card streakcard" aria-label="Study streak">
      <div className="streaknumber">
        <Flame lit={s.current > 0} sparks={s.done} />
        <strong>{s.current}</strong>
        <span>day streak</span>
        <small>Best {s.best}</small>
      </div>
      <div className="streakbody">
        {line && <p className="streakline">{line}</p>}
        <div className="streakdays">
          {s.days.map((x, i) => (
            <div key={x.k} style={{ "--day": i } as CSSProperties}>
              <small aria-hidden>{format(x.k, { weekday: "short" })}</small>
              <button
                type="button"
                className={[
                  x.on ? "on" : x.rest ? "rest" : "",
                  i === 6 ? "today" : "",
                  joined(i) ? "band" : "",
                  joined(i) && !joined(i - 1) ? "first" : "",
                  joined(i) && !joined(i + 1) ? "last" : "",
                ].join(" ")}
                aria-label={
                  format(x.k, {
                    weekday: "long",
                    day: "numeric",
                    month: "short",
                  }) +
                  ", " +
                  (x.on
                    ? workTime(total(x.r))
                    : x.rest
                      ? "rest day"
                      : "no focus")
                }
                onClick={() =>
                  open({
                    type: "sessions",
                    date: x.k,
                    text: format(x.k),
                    rows: x.r,
                  })
                }
              >
                {i === 6 && x.on ? <Flame /> : x.on && <Check />}
              </button>
            </div>
          ))}
        </div>
        <div className="milestones">
          <div className="row between">
            <small>Next milestone</small>
            <strong>
              {s.left
                ? s.left + (s.left === 1 ? " day to go" : " days to go")
                : "Every milestone reached"}
            </strong>
          </div>
          <div className="path" style={{ "--at": s.place } as CSSProperties}>
            <span className="trail" />
            {s.steps.map(({ n, at }) => (
              <span
                key={n}
                className={
                  "node" +
                  (s.current >= n ? " reached" : n === s.next ? " next" : "")
                }
                style={{ left: at * 100 + "%" }}
              >
                {s.current >= n ? (
                  <Check aria-label={n + " days reached"} />
                ) : (
                  n
                )}
              </span>
            ))}
            {!!s.left && <i className="here" />}
          </div>
        </div>
      </div>
    </section>
  );
}

const spans = [7, 14, 30, 90] as const;
function Activity({ rows }: { rows: Entry[] }) {
  const { today, go } = useApp(),
    [mode, switchTo] = useState("Subjects"),
    [n, set] = useState<(typeof spans)[number]>(14),
    days = dates(add(today, 1 - n), today),
    r = inRange(rows, days[0], today);
  return (
    <section className="activity">
      <div className="row between wrap">
        <h2>Study windows</h2>
        <Tabs options={["Subjects", "Total"]} value={mode} pick={switchTo} />
        <div className="tabs small" role="group" aria-label="Study activity">
          {spans.map((x) => (
            <button
              key={x}
              type="button"
              aria-label={x + "D, last " + x + " days"}
              aria-pressed={x === n}
              className={x === n ? "selected" : ""}
              onClick={() => set(x)}
            >
              {x}D
            </button>
          ))}
        </div>
      </div>
      <p className="figure">
        <strong>{duration(total(r))}</strong> in the last {n} days
      </p>
      <Bars
        rows={r}
        days={days}
        color={mode === "Subjects"}
        windows
        average={n >= 30}
      />
      <div className="row wrap between">
        {mode === "Subjects" && <Legend rows={r} />}
        <small>
          Session windows · Local day
          {n >= 30 ? " · Hover for 7-day average" : ""}
        </small>
        <button className="plain" onClick={() => go("Reports")}>
          Explore analytics
        </button>
      </div>
    </section>
  );
}

const names = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];
export function BestDays({
  rows,
  end,
  span,
}: {
  rows: Entry[];
  end?: string;
  span?: number;
}) {
  const { today, open } = useApp(),
    list = weekdays(rows, end || today, span),
    best = list.reduce((a, x) => (x.n > a.n ? x : a), list[0]);
  return (
    <section>
      <h2>Weekday averages</h2>
      <p className="lead">
        {best?.n && best.days >= 3 && count(rows) >= 5
          ? workTime(best.n) +
            " on an average " +
            names[best.i] +
            " · " +
            best.days +
            " dates"
          : "Averages include days without study."}
      </p>
      <div className="dayValues">
        {names.map((name, i) => (
          <button
            key={name}
            data-tip={name + " · " + (list[i]?.days ?? 0) + " dates"}
            onClick={() =>
              open({ type: "sessions", text: name, rows: list[i]?.r || [] })
            }
          >
            <small>{name.slice(0, 3)}</small>
            <b>{duration(list[i]?.n || 0)}</b>
          </button>
        ))}
      </div>
    </section>
  );
}
function Months({ rows }: { rows: Entry[] }) {
  const { today, open } = useApp(),
    list = monthly(rows, today),
    last = list[list.length - 1];
  return (
    <section>
      <h2>Month by month</h2>
      <p className="figure">
        <strong>
          <Measure value={duration(last.n / +today.slice(-2))} />
        </strong>{" "}
        daily average
      </p>
      <p className="lead">
        {last.n
          ? workTime(last.n) + " so far in " + format(last.k, { month: "long" })
          : "Your last six months."}
      </p>
      <small>Change from previous month</small>
      <div className="monthBook">
        {list.map((x, i) => {
          const diff = x.n - (list[i - 1]?.n ?? x.n),
            text = format(x.k, { month: "long", year: "numeric" });
          return (
            <button
              key={x.k}
              data-tip={text + " · " + count(x.r) + " sessions"}
              onClick={() => open({ type: "sessions", text, rows: x.r })}
            >
              <span>{format(x.k, { month: "short", year: "numeric" })}</span>
              <b>{duration(x.n)}</b>
              <small>
                {i
                  ? (diff > 0 ? "+" : diff < 0 ? "−" : "") +
                    duration(Math.abs(diff))
                  : "—"}
              </small>
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function delta(n: number, before: number, than: string) {
  const change = n - before;
  if (!before && !n) return null;
  return change === 0 ? (
    <>Level with {than}</>
  ) : (
    <>
      {change > 0 ? "Up" : "Down"} <b>{duration(Math.abs(change))}</b> on {than}
    </>
  );
}

function DayCurve({
  curve,
  goal,
  index,
  current,
  amount,
}: {
  curve: ReturnType<typeof usual>;
  goal: number;
  index: number;
  current: number;
  amount: number;
}) {
  const [hot, set] = useState(-1),
    gradient = useId();
  const max = Math.max(
    goal,
    1,
    ...curve.map((p) => Math.max(p.n, p.band?.[2] || 0)),
  );
  const y = (n: number) => 98 - (94 * n) / max,
    x = (i: number) => (i * 100) / 96,
    line = (values: number[]) =>
      values.map((n, i) => x(i) + "," + y(n)).join(" ");
  const time = (i: number) => pad(Math.floor(i / 4)) + ":" + pad((i % 4) * 15);
  const band = curve[0].band;
  const { open, today, rows } = useApp();
  const trace =
    line(curve.slice(0, index + 1).map((p) => p.n)) +
    " " +
    x(current) +
    "," +
    y(amount);
  return (
    <section className="curve">
      <div className="row between">
        <h2>Your day</h2>
        <small>
          {hot < 0
            ? band
              ? "Usual range and median"
              : "Today"
            : time(hot) + (hot <= index ? " · " + workTime(curve[hot].n) : "")}
        </small>
      </div>
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        aria-label="Cumulative focus by time"
        role="group"
        onKeyDown={navigate}
        onPointerLeave={() => set(-1)}
        onBlur={() => set(-1)}
      >
        <defs>
          <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
            <stop stopColor="var(--ice)" stopOpacity=".48" />
            <stop offset="1" stopColor="var(--ice)" stopOpacity=".02" />
          </linearGradient>
        </defs>
        {Array.from({ length: 23 }, (_, i) => (
          <path
            key={i}
            d={"M" + x((i + 1) * 4) + " 3V98"}
            stroke="var(--hair)"
            opacity={(i + 1) % 6 ? 0.35 : 1}
          />
        ))}
        <path d="M0 98H100" stroke="var(--fill)" />
        <polygon
          className="todayFill"
          points={"0,98 " + trace + " " + x(current) + ",98"}
          fill={"url(#" + gradient + ")"}
        />
        {band && (
          <>
            <polygon
              points={
                line(curve.map((p) => p.band![0])) +
                " " +
                curve
                  .map((p, i) => x(i) + "," + y(p.band![2]))
                  .reverse()
                  .join(" ")
              }
              fill="var(--well)"
            />
            <polyline
              points={line(curve.map((p) => p.band![1]))}
              stroke="var(--ice)"
            />
          </>
        )}
        {!!goal && (
          <path
            d={"M0 " + y(goal) + "h100"}
            stroke="var(--muted)"
            strokeDasharray="3 5"
          />
        )}
        <polyline points={trace} stroke="var(--ink)" strokeWidth="2.2" />
        <path
          d={"M" + x(current) + " 3V98"}
          stroke="var(--ember)"
          strokeWidth="1.3"
        />
        <path
          d={"M" + x(current) + " " + y(amount) + "h0.001"}
          stroke="var(--ember)"
          strokeLinecap="round"
          strokeWidth="8"
        />
        {hot >= 0 && (
          <g className="curve-marker" pointerEvents="none">
            <path
              d={"M" + x(hot) + " 3V98"}
              stroke="var(--muted)"
              strokeDasharray="2 3"
            />
            {hot <= index && (
              <path
                d={"M" + x(hot) + " " + y(curve[hot].n) + "h.001"}
                stroke="var(--ink)"
                strokeLinecap="round"
              />
            )}
          </g>
        )}
        {curve.map((p, i) => {
          const label =
            time(i) +
            (i <= index ? ", " + workTime(p.n) : "") +
            (p.band
              ? ", usual " +
                workTime(p.band[1]) +
                ", range " +
                workTime(p.band[0]) +
                " to " +
                workTime(p.band[2])
              : "");
          return (
            <rect
              className="hit"
              role="button"
              aria-label={label}
              data-tip={label}
              key={i}
              tabIndex={i === (hot < 0 ? index : hot) ? 0 : -1}
              x={x(i) - 0.52}
              width="1.05"
              height="100"
              fill={i === hot ? "var(--raise)" : "transparent"}
              onPointerEnter={() => set(i)}
              onFocus={() => set(i)}
              onClick={() =>
                open({
                  type: "sessions",
                  date: today,
                  rows: focus(
                    clip(
                      rows,
                      midnight(today),
                      new Date(midnight(today)).setMinutes(i * 15),
                    ),
                  ),
                  text: "Today through " + time(i),
                })
              }
            />
          );
        })}
      </svg>
      <div className="row between">
        {["00", "06", "12", "18", "24"].map((x) => (
          <small key={x}>{x}</small>
        ))}
      </div>
      <div className="curve-key">
        <small>0–{workTime(max)}</small>
        {goal > 0 && <small className="goal-key">Goal {workTime(goal)}</small>}
        {band ? (
          <small
            className="band-key"
            tabIndex={0}
            data-tip="Middle half of active days, with the median in blue"
          >
            Usual range
          </small>
        ) : (
          <small
            tabIndex={0}
            data-tip="Study on seven days within four weeks to see your usual range"
          >
            No baseline yet
          </small>
        )}
      </div>
    </section>
  );
}
export function Dashboard() {
  const { d, rows, today, start, go, open } = useApp(),
    [picked, setYear] = useState(""),
    all = useMemo(() => focus(rows), [rows]),
    t = todayData(d, rows, today),
    curve = useMemo(
      () => usual(all, today, d.settings),
      [all, today, d.settings],
    ),
    stamp = new Date(useApp().now),
    current =
      stamp.getHours() * 4 +
      (stamp.getMinutes() + stamp.getSeconds() / 60) / 15,
    index = Math.floor(current),
    band = curve[index].band?.map(
      (v, i) => v + (curve[index + 1].band![i] - v) * (current - index),
    ),
    wk = inRange(all, week(today), today),
    mo = inRange(all, today.slice(0, 7) + "-01", today),
    sum = total(all),
    sessions = count(all),
    years = useMemo(() => {
      const set = new Set(Object.keys(daily(all)).map((k) => k.slice(0, 4)));
      set.add(today.slice(0, 4));
      return [...set].sort();
    }, [all, today]),
    year = picked || today.slice(0, 4),
    inYear = useMemo(
      () => inRange(all, year + "-01-01", year + "-12-31"),
      [all, year],
    );
  const shown = (r: Entry[], text: string) => () =>
    open({ type: "sessions", rows: r, text });
  const plural = (n: number) => n + (n === 1 ? " session" : " sessions");
  return (
    <>
      <header className="pagehead">
        <div>
          <h1>Dashboard</h1>
          <p>
            {format(today, { weekday: "long", month: "long", day: "numeric" })}
          </p>
        </div>
        <div className="row wrap">
          <button onClick={() => open({ type: "weekReview", date: today })}>
            Study replay
          </button>
          <button
            className="primary"
            onClick={() =>
              d.timer ? go("Focus Studio") : start({ kind: "Focus" })
            }
          >
            {!d.timer && <Play fill="currentColor" />}
            {d.timer ? "Open timer" : "Start focus"}
          </button>
        </div>
      </header>
      <div className="spread heroGrid">
        <div>
          <section className="total">
            <p>Focus today</p>
            <strong className="heroic">
              <DurationFigure value={t.n} />
            </strong>
            <p>
              {t.rest
                ? "Today is a rest day."
                : !band
                  ? t.n
                    ? plural(t.sessions) +
                      " · " +
                      workTime(t.n / t.sessions) +
                      " on average"
                    : "No sessions yet"
                  : t.n > band[2]
                    ? workTime(t.n - band[1]) + " ahead of your usual by now"
                    : t.n >= band[0]
                      ? "About your usual for this time"
                      : "Your usual by now is " + workTime(band[1])}
            </p>
            <button
              type="button"
              className="daygoal"
              onClick={() => open({ type: "targets" })}
            >
              <GoalTrack rows={t.r} goal={t.goal} />
              <span className="row between">
                <span>
                  {t.goal
                    ? Math.floor((t.n / t.goal) * 100) +
                      "% of " +
                      workTime(t.goal)
                    : "Rest day"}
                </span>
                <span>
                  {!t.goal
                    ? "Edit goals"
                    : t.left
                      ? workTime(t.left) + " to go"
                      : "Goal reached"}
                </span>
              </span>
            </button>
          </section>
          <div className="stats">
            <Stat
              name="This week"
              value={duration(total(wk))}
              note={plural(count(wk))}
              act={shown(wk, "This week")}
            />
            <Stat
              name="This month"
              value={duration(total(mo))}
              note={plural(count(mo))}
              act={shown(mo, "This month")}
            />
            <Stat
              name="All time"
              value={duration(sum)}
              note={plural(sessions)}
              act={() => go("Time log")}
            />
            <Stat
              name="Average session"
              value={duration(sessions ? sum / sessions : 0)}
              note="focus time"
            />
          </div>
        </div>
        <DayCurve
          curve={curve}
          index={index}
          goal={t.goal}
          current={current}
          amount={t.n}
        />
      </div>
      <div className="weekLine">
        <strong>
          {total(wk) >= d.settings.weekly * HOUR
            ? "Weekly target reached"
            : workTime(d.settings.weekly * HOUR - total(wk)) +
              " left this week"}
        </strong>
        <span className="bar">
          <span
            style={{
              width:
                Math.min(
                  100,
                  (100 * total(wk)) / (d.settings.weekly * HOUR || 1),
                ) + "%",
            }}
          />
        </span>
        <button className="plain" onClick={() => go("Goals")}>
          {duration(total(wk))} / {duration(d.settings.weekly * HOUR)}
        </button>
      </div>
      <StreakCard />
      <Activity rows={all} />
      {d.settings.game ? (
        <button
          className="plain recordsLink"
          onClick={() => go("Achievements")}
        >
          Personal bests &amp; achievements <Award />
        </button>
      ) : (
        <Records />
      )}
      <div className="spread">
        <Months rows={all} />
        <Dial rows={inRange(all, add(today, -27), today)} />
      </div>
      <section>
        <div className="row between">
          <h2>Your year</h2>
          {years.length > 1 && (
            <select
              aria-label="Summary year"
              value={year}
              onChange={(e) => setYear(e.target.value)}
            >
              {years.map((y) => (
                <option key={y}>{y}</option>
              ))}
            </select>
          )}
        </div>
        <p className="figure">
          <strong>{duration(total(inYear))}</strong> of focus in {year}
        </p>
        <DateIndex year={year} rows={inYear} />
      </section>
    </>
  );
}

const amount = (m: Medal, n: number) =>
  m.unit === "time" ? duration(n) : Math.floor(n).toLocaleString("en");
const progressText = (m: Medal) =>
  amount(m, Math.min(m.have, m.need)) + " of " + amount(m, m.need);
export function Records() {
  const { d, open, today } = useApp(),
    list = useMemo(() => personalBests(d.entries), [d.entries]),
    history = useMemo(() => studyRecords(d, today), [d, today]),
    x = history.detail;
  if (!list[0].n) return null;
  return (
    <section className="bests">
      <h2>Personal bests</h2>
      <small>All finished sessions</small>
      {x && (
        <dl className="study-ledger">
          <div>
            <dt>Active day streak</dt>
            <dd>{history.figures.bestStreak} days</dd>
          </div>
          <div>
            <dt>Longest uninterrupted</dt>
            <dd>{x.longest === null ? "—" : duration(x.longest)}</dd>
          </div>
          <div>
            <dt>All scheduled days studied</dt>
            <dd>
              {x.consistent} weeks {x.through && "to " + dateLabel(x.through)}
            </dd>
          </div>
          <div>
            <dt>Most reviews in a week</dt>
            <dd>
              {x.mostReviews}{" "}
              {x.reviewWeek && "from " + dateLabel(x.reviewWeek)}
            </dd>
          </div>
        </dl>
      )}
      <details>
        <summary>Time records</summary>
        <div className="stats">
          {list.map((x) => (
            <Stat
              key={x.unit}
              name={"Best " + x.unit.toLowerCase()}
              value={duration(x.n)}
              note={
                x.unit === "Month"
                  ? format(x.key, { month: "long", year: "numeric" })
                  : (x.unit === "Week" ? "From " : "") + dateLabel(x.key)
              }
              act={() =>
                open({
                  type: "sessions",
                  text: x.unit + " · " + dateLabel(x.key),
                  rows: x.rows,
                })
              }
            />
          ))}
        </div>
      </details>
    </section>
  );
}
export function Achievements() {
  const { d, rows, today } = useApp(),
    [chosen, choose] = useState<Medal>(),
    all = useMemo(() => focus(rows), [rows]),
    level = levelData(total(all)),
    list = useMemo(() => medals(d, d.entries, today), [d, today]),
    [show, pick] = useState("All"),
    won = list.filter(earned),
    closest = list
      .filter((m) => !earned(m) && m.have > 0)
      .sort((a, b) => b.have / b.need - a.have / a.need)
      .slice(0, 4),
    visible = list.filter(
      (m) => show === "All" || earned(m) === (show === "Earned"),
    ),
    groups = [...new Set(visible.map((m) => m.group))];
  return (
    <>
      <header className="pagehead">
        <div>
          <h1>Achievements</h1>
          {chosen && (
            <Dialog name={chosen.name} dismiss={() => choose(undefined)}>
              <div className="award-detail">
                <Medallion
                  group={chosen.group}
                  on={earned(chosen)}
                  part={chosen.have / chosen.need}
                />
              </div>
              <p>{chosen.text}</p>
              <p>{progressText(chosen)}</p>
              {chosen.on && (
                <>
                  <h3>Earned {format(chosen.on, { dateStyle: "long" })}</h3>
                  <DayRibbon date={chosen.on} rows={all} />
                  {inRange(all, chosen.on).map((x) => (
                    <p key={x.id}>
                      {subjectName(d, x.subject)} {workTime(x.end - x.start)}
                    </p>
                  ))}
                </>
              )}
            </Dialog>
          )}
        </div>
      </header>
      <section className="rank">
        <svg
          aria-hidden="true"
          viewBox="0 0 620 170"
          className="summit"
          preserveAspectRatio="xMaxYMax meet"
        >
          <circle cx="414" cy="67" r="40" fill="var(--ember)" opacity=".55" />
          <path
            fill="var(--ice)"
            opacity=".19"
            d="M0 170L84 133 135 144 194 102 244 127 316 80 336 85 378 67 396 82 424 90 470 50 498 80 530 64 601 92 620 78V170Z"
          />
          <path
            fill="var(--soft)"
            d="M0 170L144 126 180 134 228 109 264 119 320 77 335 82 367 33 383 58 404 80 412 77 437 98 454 88 481 107 526 93 547 99 582 82 620 78V170Z"
          />
          <path
            fill="var(--ice)"
            opacity=".24"
            d="M170 170L259 135 320 77 335 82 367 33 344 98 321 108 296 137 355 109 407 125 466 103 547 127 620 83V170Z"
          />
          <path
            fill="var(--ink)"
            opacity=".58"
            d="M296 95L320 77 335 82 367 33 383 58 404 80 378 63 367 52 358 77 352 70 344 89 327 94 321 84Z"
          />
          <path
            fill="var(--card)"
            d="M0 170L190 149 246 155 356 121 412 140 481 116 524 120 620 95V170Z"
          />
          {Array.from({ length: 23 }, (_, i) => (
            <path
              key={i}
              d={
                "M0 " +
                (160 + i * 2) +
                " Q90 " +
                (129 + i * 3) +
                " 173 " +
                (154 + i * 2) +
                " T364 " +
                (152 + i * 1.4) +
                " T620 " +
                (104 + i * 3)
              }
              fill="none"
              stroke="var(--ice)"
              strokeWidth=".9"
              opacity=".27"
            />
          ))}
        </svg>
        <Medallion group="Rank" />
        <div>
          <p>Level</p>
          <strong className="heroic">{level.level}</strong>
          <b>{level.name}</b>
        </div>
      </section>
      <section className="ranktrack">
        <p>
          <b>{duration(total(all))}</b> studied. {duration(level.toLevel)} to
          level {level.level + 1}
          {level.next
            ? ", " + duration(level.toRank) + " to " + level.next.name
            : ""}
          .
        </p>
        <div className="bar hot">
          <span style={{ width: level.part * 100 + "%" }} />
        </div>
        <ol className="ranks">
          {ranks.map((r, i) => (
            <li
              key={r.name}
              className={
                i === level.rank ? "current" : i < level.rank ? "reached" : ""
              }
              aria-current={i === level.rank ? "step" : undefined}
            >
              <i>{i < level.rank && <Check />}</i>
              <b>{r.name}</b>
              <small>
                {r.hours
                  ? r.hours.toLocaleString("en") + " h"
                  : "First session"}
              </small>
            </li>
          ))}
        </ol>
      </section>
      <Records />
      {won.some((m) => m.on) && (
        <section className="milestoneLog">
          <h2>Milestones</h2>
          <div className="scroll">
            {won
              .filter((m) => m.on)
              .sort((a, b) => b.on!.localeCompare(a.on!))
              .map((m) => (
                <button key={m.id} onClick={() => choose(m)} data-tip={m.text}>
                  <small>{dateLabel(m.on!)}</small>
                  <i />
                  <b>{m.name}</b>
                </button>
              ))}
          </div>
        </section>
      )}
      {closest.length > 0 && (
        <section>
          <h2>Closest</h2>
          <ul className="closest">
            {closest.map((m) => (
              <li key={m.id}>
                <Medallion group={m.group} on={false} part={m.have / m.need} />
                <span>
                  <b>{m.name}</b>
                  <small>{m.text}</small>
                </span>
                <span>
                  <small>{progressText(m)}</small>
                  <span className="bar hot">
                    <span style={{ width: (m.have / m.need) * 100 + "%" }} />
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="row between wrap allmedals">
        <h2>
          All achievements{" "}
          <small>
            {won.length} of {list.length}
          </small>
        </h2>
        <div
          className="tabs small"
          role="group"
          aria-label="Achievements shown"
        >
          {["All", "Earned", "To earn"].map((x) => (
            <button
              key={x}
              type="button"
              aria-pressed={x === show}
              className={x === show ? "selected" : ""}
              onClick={() => pick(x)}
            >
              {x}
            </button>
          ))}
        </div>
      </div>
      {!visible.length && (
        <p>
          {show === "Earned"
            ? "Your first medal comes with your first finished session."
            : "You have earned every medal."}
        </p>
      )}
      {groups.map((g) => {
        const items = list.filter((m) => m.group === g);
        return (
          <section key={g} className="medalgroup">
            <h3>
              {g}{" "}
              <small>
                {items.filter(earned).length} of {items.length}
              </small>
            </h3>
            <ul className="medals">
              {visible
                .filter((m) => m.group === g)
                .map((m) => (
                  <li key={m.id}>
                    <button
                      onClick={() => choose(m)}
                      className={earned(m) ? "won" : ""}
                    >
                      <Medallion
                        group={m.group}
                        on={earned(m)}
                        tier={Math.floor((items.indexOf(m) * 4) / items.length)}
                        part={m.have / m.need}
                      />
                      <b>{m.name}</b>
                      <small>{m.text}</small>
                      <small className="when">
                        {earned(m)
                          ? m.on
                            ? "Earned " +
                              format(m.on, {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              })
                            : "Earned"
                          : progressText(m)}
                      </small>
                    </button>
                  </li>
                ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}
