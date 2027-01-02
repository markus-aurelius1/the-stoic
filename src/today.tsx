import { applyPlan, dayPlan, type DayPlan } from "./planning";
import { calendarTasks } from "./calendar";
import { DayRibbon } from "./DayRibbon.tsx";
import { off, format, day, type Entry } from "./model.ts";
import { runway } from "./pace.ts";
import { useState, useEffect, useMemo } from "react";
import {
  Plus,
  ChevronLeft,
  ChevronRight,
  Play,
  Pause,
  Ellipsis,
  ArrowUpRight,
  CheckCheck,
  CalendarClock,
  Target,
  CalendarRange,
} from "lucide-react";
import { useApp, Bar, Dialog, Field, Footer, Check, Tabs } from "./ui";
import {
  blank,
  title,
  time,
  week,
  weekday,
  add,
  dates,
  inRange,
  live,
  focus,
  uid,
  MIN,
  HOUR,
  newTask,
} from "./model";
import { More } from "./Manager";

import { projectOf, activeSubjects } from "./model";
import { workTime, goalData, total, count, daily, duration } from "./analysis";
import { TaskRow, Starter, dueToday, available } from "./planner";
import { Allocation, Insights } from "./StudySummary.tsx";
import { subjectColor } from "./Charts.tsx";
import { GoalTrack } from "./Progress.tsx";
import { Ring } from "./Marks.tsx";

export const widgets = [
  "Overview",
  "Today’s tasks",
  "Weekly focus",
  "Timeline",
  "Subject allocation",
  "Study insights",
  "Upcoming",
];
export function TodayMore() {
  const { d, today, go, open, rows } = useApp(),
    tasks = d.tasks
      .filter((t) => available(d, t) && !t.done && t.due > today)
      .sort((a, b) => a.due.localeCompare(b.due)),
    days = dates(week(today), add(week(today), 6)),
    show = (i: number) => !d.settings.hidden.includes(widgets[i]);
  return (
    <div className="stack">
      <div className="row wrap">
        <button onClick={() => go("Analytics")}>Study streak</button>
        <button onClick={() => go("Reports")}>Open analytics</button>
        <button onClick={() => open({ type: "reset" })}>Reset timer</button>
        <button onClick={() => open({ type: d.timer ? "notes" : "timer" })}>
          {d.timer ? "Session notes" : "Timer settings"}
        </button>
        {d.timer && (
          <button onClick={() => open({ type: "quick" })}>Open timer</button>
        )}
      </div>
      {show(6) && (
        <section>
          <h2>Upcoming</h2>
          {d.projects
            .filter((p) => !p.archived && p.exam >= today)
            .sort((a, b) => a.exam.localeCompare(b.exam))
            .map((p) => (
              <button
                key={p.id}
                onClick={() => open({ type: "project", project: p })}
              >
                {p.name} {p.exam}
              </button>
            ))}
          {tasks.slice(0, 4).map((t) => (
            <TaskRow key={t.id} t={t} compact />
          ))}
          <button
            onClick={() => open({ type: "task", task: newTask(add(today, 1)) })}
          >
            Plan ahead
          </button>
        </section>
      )}
      {show(2) && (
        <section>
          <h2>Weekly focus</h2>
          <div className="dayValues">
            {days.map((day) => {
              const r = focus(inRange(rows, day));
              return (
                <button
                  key={day}
                  onClick={() =>
                    open({
                      type: "sessions",
                      date: day,
                      rows: r,
                      text: format(day),
                    })
                  }
                >
                  <small>{format(day, { weekday: "short" })}</small>
                  <b>{duration(total(r))}</b>
                </button>
              );
            })}
          </div>
        </section>
      )}
      {show(4) && <Allocation rows={focus(inRange(rows, today))} />}
      {show(5) && <Insights from={days[0]} to={today} rows={rows} />}
      <h2>Customize today</h2>
    </div>
  );
}
function WeekDial() {
  const { d, rows, today, open } = useApp(),
    start = week(today),
    end = add(start, 6),
    byDay = useMemo(
      () => daily(focus(inRange(rows, start, end))),
      [rows, start, end],
    );
  return (
    <div className="week-dial" role="group" aria-label="Daily focus this week">
      {dates(start, end).map((date) => {
        const list = byDay[date] ?? [],
          n = total(list),
          goal = off(d.settings, date) ? 0 : d.settings.goal * HOUR;
        const label =
          format(date, { weekday: "long", day: "numeric", month: "short" }) +
          ", " +
          workTime(n) +
          (goal ? " of " + workTime(goal) : ", rest day");
        return (
          <button
            key={date}
            aria-current={date === today ? "date" : undefined}
            disabled={date > today}
            data-tip={label}
            aria-label={label}
            onClick={() =>
              open({
                type: "sessions",
                text: format(date, {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                }),
                date,
                rows: list,
              })
            }
          >
            <i
              className="weekMark"
              data-met={goal && n >= goal ? true : undefined}
              data-rest={!goal || undefined}
              data-on={n > 0 || undefined}
            />
            <span aria-hidden>
              {format(date, { weekday: "short" }).slice(0, 1)}
            </span>
          </button>
        );
      })}
    </div>
  );
}
export function Today() {
  const { d, today, now, save, open, go, start, toggle, stop } = useApp(),
    s = d.settings,
    goal = off(s, today) ? 0 : s.goal * HOUR,
    tasks = useMemo(
      () =>
        dueToday(
          d.tasks.filter((t) => available(d, t)),
          today,
        ).sort((a, b) => Number(!!a.done) - Number(!!b.done)),
      [d, today],
    ),
    plan = useMemo(() => dayPlan(d, now), [d, Math.floor(now / MIN)]),
    next = plan.next,
    savedToday = useMemo(() => inRange(d.entries, today), [d.entries, today]),
    savedFocus = useMemo(() => total(focus(savedToday)), [savedToday]),
    r = d.timer ? [...savedToday, ...inRange(live(d, now), today)] : savedToday,
    f = focus(r),
    show = (i: number) => !s.hidden.includes(widgets[i]),
    [stamp, tick] = useState(Date.now);
  useEffect(() => {
    if (!d.timer?.from) return;
    const id = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(id);
  }, [d.timer?.from]);
  const n =
      savedFocus + total(focus(inRange(live(d, Math.max(now, stamp)), today))),
    events = [
      ...r.map((x) => ({
        id: x.id,
        at: x.start,
        name: title(d, x),
        length: x.end - x.start,
        color: x.kind === "Focus" ? subjectColor(d, x.subject) : "var(--muted)",
        act: () => {
          const entry = d.entries.find((e) => e.id === x.id);
          open(entry ? { type: "entry", entry } : { type: "notes" });
        },
      })),
      ...calendarTasks(d, today)
        .filter((t) => available(d, t) && t.at && t.due === today)
        .map((task) => ({
          id: task.id,
          at: Date.parse(today + "T" + task.at),
          name: task.name,
          length: task.estimate * MIN,
          color: subjectColor(d, task.subject),
          act: () => open({ type: "task", task }),
          planned: true,
        })),
      { at: now, id: "now" },
    ].sort((a, b) => a.at - b.at);
  return (
    <div className="home">
      <div className="workbar">
        <h1>
          {new Date(today + "T12:00").toLocaleDateString("en-GB", {
            weekday: "long",
            day: "numeric",
            month: "long",
          })}
        </h1>
        {d.timer && <button onClick={stop}>Stop and save</button>}
        <button
          className={next && !d.timer ? "" : "primary"}
          onClick={() => (d.timer ? toggle() : start({ kind: "Focus" }))}
        >
          {d.timer?.from ? <Pause /> : <Play />}
          {d.timer ? (d.timer.from ? "Pause" : "Resume") : "Start focus"}
        </button>
        <button onClick={() => open({ type: "widgets" })}>
          <Ellipsis />
          More
        </button>
      </div>
      {show(3) && (
        <DayRibbon
          date={today}
          rows={r}
          size="stage"
          invite={() =>
            open({ type: "task", task: { ...newTask(today), at: time(now) } })
          }
        />
      )}
      {show(0) && (
        <div className="day-overview">
          <div className="row daytotal">
            <button
              className="plain"
              title="Focus today"
              onClick={() =>
                open({
                  type: "sessions",
                  text: "Focus today",
                  rows: f,
                  date: today,
                })
              }
            >
              <strong>{workTime(n)}</strong>
            </button>
            <button
              className="plain"
              data-tip="Edit goals"
              title="Edit goals"
              onClick={() => open({ type: "targets" })}
            >
              {goal ? "of " + workTime(goal) : "Rest day"}
            </button>
          </div>{" "}
          <WeekDial />
          <GoalTrack rows={f} goal={goal} />
        </div>
      )}
      <div className="spread">
        {show(1) && (
          <section>
            <h2>
              <CheckCheck />
              To do{" "}
              {tasks.length > 0 && (
                <small>
                  {tasks.filter((t) => !!t.done).length} / {tasks.length}
                </small>
              )}
            </h2>
            {!tasks.length && <p>No tasks for today.</p>}
            {tasks.map((t) => (
              <TaskRow key={t.id} t={t} compact />
            ))}
            <button className="plain" onClick={() => open({ type: "task" })}>
              <Plus /> Add a task…
            </button>
            <div className="row between wrap taskfoot">
              <button className="plain" onClick={() => go("Tasks")}>
                View all tasks <ArrowUpRight />
              </button>
              <Starter />
            </div>
          </section>
        )}
        <section>
          <DailyPlan plan={plan} />
          {show(3) && (
            <>
              <h2>
                <CalendarClock />
                Your day
              </h2>
              {events.length === 1 && <p>No sessions yet.</p>}
              {events.map((x) =>
                "name" in x ? (
                  <button
                    key={x.id}
                    className={"agenda" + ("planned" in x ? " planned" : "")}
                    style={{ "--color": x.color } as React.CSSProperties}
                    onClick={x.act}
                  >
                    <small>{time(x.at)}</small>
                    <span className="truncate" title={x.name}>
                      {x.name}
                    </span>
                    <small>{workTime(x.length)}</small>
                  </button>
                ) : (
                  <div key="now" className="agenda current">
                    <small>{time(now)}</small>Now
                  </div>
                ),
              )}
              <div className="row between">
                <button
                  className="plain"
                  onClick={() => open({ type: "entry" })}
                >
                  <Plus />
                  Add time
                </button>
                <button className="plain" onClick={() => go("Time log")}>
                  All sessions <ArrowUpRight />
                </button>
              </div>
            </>
          )}
          {(new Date(now).getHours() >= 17 || d.journal[today]) && (
            <label>
              Reflection
              <textarea
                key={today + d.journal[today]}
                rows={3}
                placeholder="What helped you focus today?"
                defaultValue={d.journal[today]}
                onBlur={(e) => {
                  const value = e.target.value;
                  if (value !== (d.journal[today] || "")) void saveNote(value);
                }}
              />
            </label>
          )}
        </section>
      </div>
    </div>
  );
  function saveNote(value: string) {
    return save(
      (v) => {
        if (value.trim()) v.journal[today] = value;
        else delete v.journal[today];
      },
      value.trim() ? "Reflection saved" : "Reflection cleared",
    );
  }
}
function DailyPlan({ plan }: { plan: DayPlan }) {
  const { d, go, open, save, start } = useApp();
  const {
    next,
    picks,
    ready,
    capacity,
    planned,
    reserved,
    shortfall,
    unplaced,
  } = plan;
  const [limit, more] = useState(12);
  const apply = (auto: boolean) =>
    save(
      (v) => {
        if (v.rev !== d.rev || v.timer)
          throw Error("Plan changed. Check the preview again.");
        v.revision.autoPlan = auto;
        applyPlan(v, plan);
      },
      auto ? "Daily plan enabled" : "Plan applied",
    );
  return (
    <div className="daily-plan">
      <div className="row between wrap">
        <h2>Up next</h2>
        <button className="plain" onClick={() => go("Revision")}>
          {ready.length} {ready.length === 1 ? "review" : "reviews"} due
        </button>
      </div>
      {next && !d.timer ? (
        <div className="row between wrap">
          <div className="plan-title">
            <b>{next.task.name}</b>
            <small>{next.reason}</small>
            <small>
              {time(next.start!)} · {next.minutes} min · {next.basis}
            </small>
          </div>
          <button
            className="primary"
            onClick={() =>
              start(
                {
                  ...blank,
                  subject: next.task.subject,
                  project: next.exam?.id,
                  task: next.task.id,
                  tags: next.task.tags,
                  round: 1,
                },
                next.review,
              )
            }
          >
            <Play />
            {next.review ? "Revise" : "Start"}
          </button>
        </div>
      ) : (
        <p>
          {d.timer
            ? "Session in progress"
            : plan.rest
              ? "Rest day"
              : picks.length
                ? "No work fits the remaining time."
                : "Nothing pending today."}
        </p>
      )}
      <div>
        <small>
          {planned} min planned / {capacity} min available
          {reserved > 0 && " · " + reserved + " min reserved"}
        </small>
        <Bar n={planned} max={capacity || 1} />
      </div>
      {plan.conflict > 0 && (
        <strong className="plan-alert">
          Calendar blocks overlap by {plan.conflict} min.
        </strong>
      )}
      {shortfall > 0 && (
        <strong className="plan-alert">Short by {shortfall} min today</strong>
      )}
      {unplaced > shortfall && (
        <small>
          {unplaced} min of due work cannot fit in the available gaps.
        </small>
      )}
      <details>
        <summary>Preview daily plan</summary>
        <p>
          Time left to your goal, limited by free time until midnight. Only
          flexible blocks can move. Drag a block or edit its time to lock it.
        </p>
        {picks.slice(0, limit).map((p) => (
          <button
            key={p.task.id}
            className="plan-item"
            onClick={() =>
              open(
                p.review
                  ? { type: "knowledge", id: p.k!.id }
                  : { type: "task", task: p.task },
              )
            }
          >
            <span>{p.start ? time(p.start) : "No fit"}</span>
            <span>
              <b>
                {p.review ? "Review · " : ""}
                {p.task.name}
              </b>
              <small>{p.reason}</small>
              <small>
                {p.minutes} min · {p.basis} ·{" "}
                {p.fixed
                  ? "Fixed"
                  : plan.slots.has(p.task.id)
                    ? "Flexible"
                    : "Suggestion only"}
              </small>
            </span>
          </button>
        ))}
        {picks.length > limit && (
          <button onClick={() => more(limit + 20)}>More tasks</button>
        )}
        <div className="row wrap">
          <button
            disabled={!!d.timer}
            onClick={() => apply(d.revision.autoPlan)}
          >
            Apply to calendar
          </button>
          <button
            role="switch"
            aria-checked={d.revision.autoPlan}
            disabled={!!d.timer}
            onClick={() =>
              d.revision.autoPlan
                ? save((v) => {
                    v.revision.autoPlan = false;
                  }, "Automatic planning off")
                : apply(true)
            }
          >
            Auto replan · {d.revision.autoPlan ? "On" : "Off"}
          </button>
        </div>
        <small>
          Auto replan applies this plan and updates flexible blocks after missed
          work or new activity. Undo with Ctrl Z.
        </small>
      </details>
    </div>
  );
}
export function Targets() {
  const { d, save, open } = useApp(),
    [s, set] = useState(d.settings);
  return (
    <Dialog name="Study goals">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (await save((v) => (v.settings = s), "Goals updated")) open(null);
        }}
      >
        <div className="two">
          {(["goal", "weekly", "monthly", "yearly"] as const).map((k, i) => (
            <Field
              key={k}
              type="number"
              required
              min={0.25}
              max={[24, 168, 744, 8784][i]}
              step={0.25}
              name={["Daily", "Weekly", "Monthly", "Yearly"][i] + " hours"}
              value={s[k] || ""}
              on={(v) => set({ ...s, [k]: +v })}
            />
          ))}
        </div>
        <div className="row between">
          <h3>Time off</h3>
          <button
            type="button"
            onClick={() =>
              set({ ...s, away: [...s.away, { from: day(), to: day() }] })
            }
          >
            Add time off
          </button>
        </div>
        {s.away.map((range, i) => (
          <div key={i} className="row wrap">
            {(["from", "to"] as const).map((k) => (
              <label key={k}>
                {k === "from" ? "From" : "Through"}
                <input
                  required
                  type="date"
                  value={range[k]}
                  min={k === "to" ? range.from : undefined}
                  onChange={(e) =>
                    set({
                      ...s,
                      away: s.away.map((x, j) =>
                        i === j ? { ...x, [k]: e.target.value } : x,
                      ),
                    })
                  }
                />
              </label>
            ))}
            <button
              type="button"
              onClick={() =>
                set({ ...s, away: s.away.filter((_, j) => j !== i) })
              }
            >
              Remove
            </button>
          </div>
        ))}
        <label>Rest days</label>
        <div className="row wrap">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((k, i) => (
            <button
              type="button"
              key={k}
              aria-pressed={s.rest.includes(i)}
              className={s.rest.includes(i) ? "selected" : ""}
              onClick={() =>
                set({
                  ...s,
                  rest: s.rest.includes(i)
                    ? s.rest.filter((a) => a !== i)
                    : [...s.rest, i],
                })
              }
            >
              {k}
            </button>
          ))}
        </div>
        <Check
          name="This season and achievements"
          value={s.game}
          on={(game) => set({ ...s, game })}
        />
        {s.game && (
          <Field
            name="Monthly session challenge (0 disables)"
            type="number"
            min={0}
            value={s.challenge}
            on={(v) => set({ ...s, challenge: +v })}
          />
        )}
        <Footer />
      </form>
    </Dialog>
  );
}
import { streakData } from "./progress";
function GoalStreak() {
  const { rows, d, today, go } = useApp();
  const s = useMemo(() => streakData(d, rows, today), [d, rows, today]);
  return (
    <button className="streakLink" onClick={() => go("Analytics")}>
      <b>{s.current} day streak</b>
      <small>Best {s.best}</small>Milestones <ArrowUpRight />
    </button>
  );
}
export function Goals() {
  const { d, save, open, today, rows } = useApp(),
    s = d.settings,
    { r, mr, days, outlook } = goalData(d, rows, today),
    [habitDate, pickWeek] = useState(""),
    habitStart = week(habitDate || today),
    habitDays = dates(habitStart, add(habitStart, 6)),
    [habit, edit] = useState(""),
    [period, change] = useState("Week"),
    [reflectionDate, pickDate] = useState(""),
    refDay = reflectionDate || today,
    a = period === "Week" ? week(refDay) : refDay.slice(0, 7) + "-01",
    b = period === "Week" ? add(a, 6) : add(add(a, 32).slice(0, 8) + "01", -1),
    reflection = period + a,
    rr = inRange(r, a, b > today ? today : b);
  const gauge = (name: string, target: number, list: typeof r) => {
    const n = total(list),
      goal = target * HOUR;
    return (
      <button
        type="button"
        className="gauge"
        key={name}
        onClick={() => open({ type: "sessions", text: name, rows: list })}
      >
        <span className="dial">
          <Ring part={goal ? n / goal : 0} size={112} width={9} />
          <b>{goal ? Math.floor((n / goal) * 100) + "%" : "Rest"}</b>
        </span>
        <strong>{name}</strong>
        <small>
          {duration(n)}
          {goal ? " of " + duration(goal) : " recorded"}
        </small>
        <span
          className="balance"
          data-met={goal && n >= goal ? true : undefined}
        >
          {!goal
            ? "Rest day"
            : n >= goal
              ? "Reached"
              : workTime(goal - n) + " left"}
        </span>
      </button>
    );
  };
  const progress = (
    name: string,
    target: number,
    list: typeof r,
    subject?: string,
  ) => (
    <button
      className="progress"
      data-subject={subject}
      style={
        subject
          ? ({ "--ice": subjectColor(d, subject) } as React.CSSProperties)
          : undefined
      }
      key={name}
      onClick={() => open({ type: "sessions", text: name, rows: list })}
    >
      <div className="row between">
        <b className="truncate" title={name}>
          {name}
        </b>
        <span>
          {duration(total(list))} /{" "}
          {target ? duration(target * HOUR) : "Rest day"}
        </span>
      </div>
      <Bar n={total(list)} max={target * HOUR} />
    </button>
  );
  return (
    <div className="stack goals">
      <header className="pagehead">
        <div>
          <h1>Goals</h1>
        </div>
        <button onClick={() => open({ type: "weekReview" })}>
          <CalendarRange />
          Week in review
        </button>
        <button className="primary" onClick={() => open({ type: "targets" })}>
          <Target />
          Edit goals
        </button>
      </header>
      <div className="goalSection">
        <h2>Study targets</h2>
        <div className="gauges">
          {gauge("Today", off(s, today) ? 0 : s.goal, inRange(r, today))}
          {gauge("This week", s.weekly, inRange(r, days[0], today))}
          {gauge("This month", s.monthly, mr)}
          {gauge(
            "This year",
            s.yearly,
            inRange(r, today.slice(0, 4) + "-01-01", today),
          )}
        </div>
        {(outlook || (s.game && !!s.challenge)) && (
          <p>
            {outlook}
            {s.game && !!s.challenge && (
              <>
                {" "}
                {count(mr)} of {s.challenge} sessions in this month’s challenge.
              </>
            )}
          </p>
        )}
      </div>
      <GoalStreak />
      <div className="goalSection">
        <div className="row wrap">
          <h2 className="spacer">Goals &amp; milestones</h2>
          <button onClick={() => open({ type: "manage", collection: "goals" })}>
            Manage
          </button>
          <button onClick={() => open({ type: "record", collection: "goals" })}>
            <Plus />
            New goal
          </button>
        </div>
        {!d.goals.some((g) => !g.archived) && (
          <p>Set a focus target for a subject or a date range.</p>
        )}
        {d.goals
          .filter((g) => !g.archived)
          .map((g) => {
            const list = inRange(
              r.filter((e) => !g.subject || e.subject === g.subject),
              g.from || "1970-01-01",
              g.due || today,
            );
            return (
              <div className="row line" key={g.id}>
                <div className="spacer">
                  {progress(
                    (g.milestone ? "Milestone, " : "") + g.name,
                    g.target,
                    list,
                  )}
                  <small>
                    {total(list) >= g.target * HOUR
                      ? "Reached"
                      : g.due
                        ? "Due " + g.due
                        : "Ongoing"}
                  </small>
                </div>
                <More k="goals" id={g.id} />
              </div>
            );
          })}
      </div>
      <section className="goalSection">
        <h2>Runway</h2>
        {d.projects
          .filter((x) => !x.archived)
          .map((x) =>
            x.exam && x.target ? (
              <Runway
                key={x.id}
                name={x.name}
                rows={r.filter((e) => projectOf(d, e) === x.id)}
                due={x.exam}
                target={x.target}
              />
            ) : (
              <button
                key={x.id}
                onClick={() => open({ type: "project", project: x })}
              >
                {x.name}, add {x.exam ? "a target" : "an exam date"}
              </button>
            ),
          )}
        {d.goals
          .filter((x) => !x.archived)
          .map((x) =>
            x.due ? (
              <Runway
                key={x.id}
                name={x.name}
                rows={r.filter((e) => !x.subject || e.subject === x.subject)}
                from={x.from}
                due={x.due}
                target={x.target}
              />
            ) : (
              <button
                key={x.id}
                onClick={() =>
                  open({ type: "record", collection: "goals", id: x.id })
                }
              >
                {x.name}, add a date
              </button>
            ),
          )}
        {!d.projects.length && !d.goals.length && (
          <button onClick={() => open({ type: "library" })}>
            Add an exam and study target
          </button>
        )}
      </section>
      <div className="goalSection habits">
        <div className="row between">
          <h2>Habit tracker</h2>
          <button className="plain" onClick={() => pickWeek("")}>
            This week
          </button>
        </div>
        <div className="row wrap">
          <button
            aria-label="Previous habit week"
            onClick={() => pickWeek(add(habitStart, -7))}
          >
            <ChevronLeft />
          </button>
          <input
            type="date"
            aria-label="Habit week"
            value={habitDate || today}
            max={today}
            onChange={(e) =>
              pickWeek(e.target.value <= today ? e.target.value : "")
            }
          />
          <button
            aria-label="Next habit week"
            disabled={habitStart >= week(today)}
            onClick={() => pickWeek(add(habitStart, 7))}
          >
            <ChevronRight />
          </button>
          <button
            onClick={() => open({ type: "manage", collection: "habits" })}
          >
            Manage habits
          </button>
        </div>
        {!d.habits.some((h) => !h.archived) && (
          <p>Add a habit to track it by day.</p>
        )}
        {d.habits
          .filter((x) => !x.archived)
          .map((h) => (
            <div key={h.id} className="row wrap line habitdays">
              <b className="spacer truncate" title={h.name}>
                {h.name}
              </b>
              <div className="habitHistory" aria-label="Last twelve weeks">
                {dates(add(habitStart, -77), add(habitStart, 6)).map((k) => (
                  <i
                    key={k}
                    data-tip={k + (h.days.includes(k) ? ", done" : "")}
                    className={h.days.includes(k) ? "met" : ""}
                  />
                ))}
              </div>
              {habitDays.map((k, i) => (
                <button
                  key={k}
                  aria-label={h.name + ", " + k}
                  title={k}
                  aria-pressed={h.days.includes(k)}
                  disabled={k > today}
                  className={h.days.includes(k) ? "selected" : ""}
                  onClick={() =>
                    save((v) => {
                      let x = v.habits.find((x) => x.id === h.id)!;
                      x.days = x.days.includes(k)
                        ? x.days.filter((z) => z !== k)
                        : [...x.days, k];
                    })
                  }
                >
                  {"MTWTFSS"[i]}
                  {h.days.includes(k) ? " ✓" : ""}
                </button>
              ))}
              <More k="habits" id={h.id} />
            </div>
          ))}
        <form
          className="row line"
          onSubmit={(e) => {
            e.preventDefault();
            if (habit.trim()) {
              save((v) =>
                v.habits.push({ id: uid(), name: habit.trim(), days: [] }),
              );
              edit("");
            }
          }}
        >
          <input
            placeholder="New habit"
            value={habit}
            onChange={(e) => edit(e.target.value)}
            required
          />
          <button>
            <Plus />
            Add habit
          </button>
        </form>
      </div>
      <div className="pair">
        <div className="goalSection">
          <h2>Reflection</h2>
          <Tabs options={["Week", "Month"]} value={period} pick={change} />
          <div className="row wrap">
            <input
              type="date"
              aria-label="Reflection date"
              value={refDay}
              max={today}
              onChange={(e) =>
                pickDate(e.target.value <= today ? e.target.value : "")
              }
            />
            <button className="plain" onClick={() => pickDate("")}>
              Today
            </button>
          </div>
          <small>
            {a} – {b}
          </small>
          <p>
            {duration(total(rr))} in {count(rr)}{" "}
            {count(rr) === 1 ? "session" : "sessions"},{" "}
            {Object.keys(daily(rr)).length} active{" "}
            {Object.keys(daily(rr)).length === 1 ? "day" : "days"}
          </p>
          <textarea
            rows={5}
            key={reflection + "-" + (d.journal[reflection] || "")}
            defaultValue={d.journal[reflection]}
            placeholder="What helped you study? What will you change?"
            onBlur={(e) => {
              let text = e.target.value;
              if (text !== (d.journal[reflection] || ""))
                save(
                  (v) => {
                    if (text.trim()) v.journal[reflection] = text;
                    else delete v.journal[reflection];
                  },
                  text.trim() ? "Reflection saved" : "Reflection cleared",
                );
            }}
          />
          <small>Saved when you leave the field.</small>
        </div>
        <div className="goalSection">
          <div className="row between">
            <h2>Subject and project targets</h2>
            <button onClick={() => open({ type: "library" })}>Manage</button>
          </div>
          {activeSubjects(d)
            .filter((x) => x.target)
            .map((x) =>
              progress(
                x.name,
                x.target,
                r.filter((e) => e.subject === x.id),
                x.id,
              ),
            )}
          {d.projects
            .filter((x) => x.target && !x.archived)
            .map((x) =>
              progress(
                x.name,
                x.target,
                r.filter((e) => projectOf(d, e) === x.id),
              ),
            )}
          <p>Set a target in any subject or project to track its total here.</p>
        </div>
      </div>
    </div>
  );
}

function Runway({
  rows,
  target,
  from = "",
  due,
  name,
}: {
  rows: Entry[];
  target: number;
  from?: string;
  due: string;
  name: string;
}) {
  const { today, open } = useApp(),
    goal = target * HOUR,
    { points, sum, weekly, remaining, projected } = runway(
      inRange(rows, from || "1970-01-01", due),
      from,
      due,
      today < due ? today : due,
      goal,
    );
  const max = Math.max(sum, goal, projected),
    scale = (n: number) => 98 - (94 * n) / max,
    step = 100 / (points.length + remaining || 1),
    now = points.length * step;
  return (
    <button
      className="runway"
      onClick={() =>
        open({
          type: "sessions",
          text: name,
          rows: inRange(rows, from || "1970-01-01", due),
        })
      }
    >
      <span className="goalInfo">
        <span
          className="goalDial"
          style={{
            background:
              "conic-gradient(currentColor " +
              Math.min(100, (100 * sum) / goal) +
              "%, var(--raise) 0)",
            color: sum >= goal ? "var(--pine)" : "var(--ice)",
          }}
        >
          <strong>{Math.min(100, Math.floor((100 * sum) / goal))}%</strong>
        </span>
        <span>
          <b>{name}</b>
          <div className="hours">
            {workTime(sum)} <small>of {target} h</small>
          </div>
          <p>
            {sum >= goal
              ? "Target reached"
              : due < today
                ? "Ended"
                : workTime(weekly) + " per week"}{" "}
            by {format(due, { day: "numeric", month: "long" })}
          </p>
          <small>
            {due >= today
              ? workTime(projected) + " projected at your last 14 days’ pace"
              : ""}
          </small>
        </span>
      </span>
      <span className="goalChart">
        <span className="goalFlag" style={{ top: scale(goal) + "%" }}>
          ⚑ {target} h
        </span>
        <span className="goalNow" style={{ left: now + "%" }} />
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-label="Solid line recorded, dotted line target, dashed line projection"
        >
          <path
            d={"M0 98L100 " + scale(goal)}
            stroke="var(--muted)"
            strokeDasharray="2 4"
          />
          <polyline
            points={
              "0,98 " +
              points.map((p, i) => (i + 1) * step + "," + scale(p.n)).join(" ")
            }
            stroke={sum >= goal ? "var(--pine)" : "var(--ice)"}
          />
          {due >= today && (
            <path
              d={"M" + now + " " + scale(sum) + "L100 " + scale(projected)}
              stroke="var(--ice)"
              strokeDasharray="6 4"
            />
          )}
        </svg>
        <span className="goalKey">━ Recorded　┄ Projected　··· Target</span>
      </span>
    </button>
  );
}
