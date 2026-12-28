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
import { Columns, segments, Bars } from "./Charts.tsx";
import { Flame, Medallion } from "./Marks.tsx";
import { YearGrid } from "./history.tsx";
import "./progress.css";

const sections = [
  ["Analytics", "Dashboard", LayoutGrid],
  ["Time log", "Sessions", ListChecks],
  ["Reports", "Analytics", ChartNoAxesColumn],
  ["Goals", "Goals", Target],
  ["Achievements", "Achievements", Award],
] as const satisfies readonly (readonly [Page, string, unknown])[];
/** Progress has five sections. Each is a page, so links can open any of them. */
export function Sections() {
  const { page, go, d } = useApp();
  return (
    <div className="tabs sections screen" role="group" aria-label="Progress">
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
        {value}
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
export function GoalTrack({ rows, goal }: { rows: Entry[]; goal: number }) {
  const { d } = useApp(),
    n = total(rows),
    max = Math.max(goal, n);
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
          data-tip={subjectName(d, s.key) + ", " + workTime(s.n)}
          style={{
            width: max ? (s.n / max) * 100 + "%" : 0,
            background: s.color,
          }}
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
    ? "Today is banked. Your streak is safe."
    : !s.current
      ? "One minute of focus starts a new streak."
      : rest
        ? "Rest day. Your streak is safe."
        : "Study today to make it " + (s.current + 1) + ".";
  // Neighbouring days join into one band, so a run reads as a single shape.
  const joined = (i: number) => {
    const x = s.days[i];
    return !!x && i < 6 && (x.on || (x.rest && i > 0 && s.current > 6 - i));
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
        <p className="streakline">
          {s.done && <Check />}
          {line}
        </p>
        <div className="streakdays">
          {s.days.map((x, i) => (
            <div key={x.k}>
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
  const { today } = useApp(),
    [n, set] = useState<(typeof spans)[number]>(14),
    days = dates(add(today, 1 - n), today),
    r = inRange(rows, days[0], today);
  return (
    <section className="card">
      <div className="row between wrap">
        <h2>Study activity</h2>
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
      <Bars rows={r} days={days} />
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
export function BestDays({ rows }: { rows: Entry[] }) {
  const { today, open } = useApp(),
    list = weekdays(rows, today),
    best = list.reduce((a, x) => (x.n > a.n ? x : a), list[0]);
  return (
    <section className="card">
      <h2>Best days</h2>
      <p className="lead">
        {best?.n
          ? workTime(best.n) + " on an average " + names[best.i]
          : "Your strongest weekday shows here."}
      </p>
      <Columns
        label="Average focus by weekday"
        height={150}
        points={names.map((name, i) => ({
          k: name,
          n: list[i]?.n || 0,
          r: list[i]?.r || [],
          label: name.slice(0, 3),
          tone: best?.n && i === best.i ? "best" : undefined,
          tip: name + ", " + workTime(list[i]?.n || 0) + " on average",
        }))}
        pick={(p) => open({ type: "sessions", text: p.k, rows: p.r })}
      />
    </section>
  );
}
function Months({ rows }: { rows: Entry[] }) {
  const { today, open } = useApp(),
    list = monthly(rows, today),
    last = list[list.length - 1];
  return (
    <section className="card">
      <h2>Month by month</h2>
      <p className="lead">
        {last.n
          ? workTime(last.n) + " so far in " + format(last.k, { month: "long" })
          : "Your last six months."}
      </p>
      <Columns
        label="Focus by month"
        height={150}
        points={list.map((x) => ({
          ...x,
          label: format(x.k, { month: "short" }),
          tone: x === last ? "now" : undefined,
          tip:
            format(x.k, { month: "long", year: "numeric" }) +
            ", " +
            workTime(x.n),
        }))}
        pick={(p) =>
          open({
            type: "sessions",
            text: format(p.k, { month: "long", year: "numeric" }),
            rows: p.r,
          })
        }
      />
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

export function Dashboard() {
  const { d, rows, today, start, go, open } = useApp(),
    [picked, setYear] = useState(""),
    all = useMemo(() => focus(rows), [rows]),
    t = todayData(d, rows, today),
    yesterday = inRange(all, add(today, -1)),
    wk = inRange(all, week(today), today),
    mo = inRange(all, today.slice(0, 7) + "-01", today),
    sum = total(all),
    sessions = count(all),
    years = useMemo(() => {
      const set = new Set(all.map((e) => day(e.start).slice(0, 4)));
      set.add(today.slice(0, 4));
      return [...set].sort();
    }, [all, today]),
    year = picked || today.slice(0, 4),
    inYear = inRange(all, year + "-01-01", year + "-12-31");
  const shown = (r: Entry[], text: string) => () =>
    open({ type: "sessions", rows: r, text });
  const plural = (n: number) => n + (n === 1 ? " session" : " sessions");
  return (
    <>
      <header className="pagehead">
        <div>
          <h1>Dashboard</h1>
          <p>Today, your streak and your whole year in one place.</p>
        </div>
        <button
          className="primary"
          onClick={() =>
            d.timer ? go("Focus Studio") : start({ kind: "Focus" })
          }
        >
          {!d.timer && <Play fill="currentColor" />}
          {d.timer ? "Open timer" : "Start focus"}
        </button>
      </header>
      <section className="total">
        <p>Focus today</p>
        <strong className="heroic">{duration(t.n)}</strong>
        <p>
          {delta(t.n, total(yesterday), "yesterday") ??
            "Start focus and your day fills in here."}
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
                ? Math.floor((t.n / t.goal) * 100) + "% of " + workTime(t.goal)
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
      <StreakCard />
      <Activity rows={all} />
      <div className="pair">
        <Months rows={all} />
        <BestDays rows={all} />
      </div>
      <section className="card">
        <div className="row between">
          <h2>Your year</h2>
          {years.length > 1 && (
            <select
              aria-label="Heatmap year"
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
        <YearGrid year={year} rows={inYear} />
      </section>
    </>
  );
}

const amount = (m: Medal, n: number) =>
  m.unit === "time" ? duration(n) : Math.floor(n).toLocaleString("en");
const progressText = (m: Medal) =>
  amount(m, Math.min(m.have, m.need)) + " of " + amount(m, m.need);
export function Achievements() {
  const { d, rows, today } = useApp(),
    all = useMemo(() => focus(rows), [rows]),
    level = levelData(total(all)),
    list = useMemo(() => medals(d, rows, today), [d, rows, today]),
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
          <p>Levels and medals for the hours you study.</p>
        </div>
      </header>
      <section className="rank">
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
      {closest.length > 0 && (
        <section className="card">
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
                  <li key={m.id} className={earned(m) ? "card won" : "card"}>
                    <Medallion
                      group={m.group}
                      on={earned(m)}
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
                  </li>
                ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}
