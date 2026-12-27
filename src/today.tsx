import { useState, useEffect } from "react";
import {
  Target,
  Flame,
  CheckCircle2,
  Plus,
  ArrowUpRight,
  ChevronRight,
  Clock3,
  ArrowRight,
  Play,
  Trophy,
  Flower2,
  NotebookPen,
  ListChecks,
  CalendarDays,
} from "lucide-react";
import {
  useApp,
  Bar,
  Icon,
  Dialog,
  Field,
  Footer,
  Check,
  Tabs,
  Empty,
} from "./ui";
import {
  week,
  weekday,
  add,
  dates,
  inRange,
  live,
  daily,
  total,
  focus,
  count,
  percent,
  streak,
  duration,
  uid,
  MIN,
  HOUR,
  newTask,
} from "./model";
import { More } from "./Manager";
import { since } from "./management";
import { projectOf, activeSubjects } from "./model";
import { groups } from "./analysis";
import { TaskRow, Starter, dueToday, available } from "./planner";
import { Allocation, Bars, Insights } from "./reports";
import { Timeline } from "./history";
import { Clock, Controls } from "./focus";
export const widgets = [
  "Overview",
  "Today’s tasks",
  "Weekly focus",
  "Timeline",
  "Subject allocation",
  "Study insights",
  "Upcoming",
];
const sinceMap = (rows: import("./model").Entry[], sinceTime: number) =>
  daily(focus(since(rows, sinceTime)));
function FocusTotal({ saved }: { saved: number }) {
  const { d, today } = useApp(),
    [time, tick] = useState(Date.now);
  useEffect(() => {
    if (!d.timer?.from || d.timer.kind !== "Focus") return;
    tick(Date.now());
    const id = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(id);
  }, [d.timer?.from, d.timer?.kind]);
  const n = saved + total(focus(inRange(live(d, time), today)));
  return (
    <strong>
      {n > 0 && n < MIN
        ? duration(n)
        : Math.floor(n / HOUR) + "h " + (Math.floor(n / MIN) % 60) + "m"}
    </strong>
  );
}
export function Today() {
  const { d, today, rows, go, open, start } = useApp(),
    s = d.settings,
    r = inRange(rows, today),
    f = focus(r),
    n = total(f),
    days = dates(week(today), add(week(today), 6)),
    wr = focus(inRange(rows, days[0], days[6])),
    record = streak(sinceMap(rows, d.streakSince), today, s.rest);
  const goal = s.rest.includes(weekday(today)) ? 0 : s.goal * HOUR,
    tasks = d.tasks.filter((t) => available(d, t)),
    due = dueToday(tasks, today).sort(
      (a, b) => Number(!!a.done) - Number(!!b.done),
    ),
    done = due.filter((t) => t.done).length,
    upcoming = tasks
      .filter((t) => t.due > today && !t.done)
      .sort((a, b) => a.due.localeCompare(b.due));
  const show = (i: number) => !s.hidden.includes(widgets[i]);
  const exams = d.projects
    .filter((p) => !p.archived && p.exam >= today)
    .sort((a, b) => a.exam.localeCompare(b.exam));
  const priority = due
    .filter((t) => !t.done)
    .sort(
      (a, b) =>
        a.due.localeCompare(b.due) ||
        ["High", "Normal", "Low"].indexOf(a.priority) -
          ["High", "Normal", "Low"].indexOf(b.priority),
    )[0];
  const addTask = () => open({ type: "task" });
  return (
    <div className="stack home">
      <div className="front">
        <section className="panel">
          <Clock />
          <Controls />
        </section>
        {show(0) && (
          <div className="panel stats">
            <button
              onClick={() =>
                open({
                  type: "sessions",
                  text: "Focus today",
                  rows: f,
                  date: today,
                })
              }
            >
              <span className="statIcon">
                <Clock3 />
              </span>
              <div>
                <small>Focus time</small>
                <FocusTotal saved={total(focus(inRange(d.entries, today)))} />
              </div>
            </button>
            <button onClick={() => open({ type: "targets" })}>
              <span className="statIcon">
                <Target />
              </span>
              <div>
                <small>Daily goal</small>
                <strong>
                  {goal ? percent(n, goal) + "%" : "Rest"}{" "}
                  {!!goal && <small>of {duration(goal)}</small>}
                </strong>
                {!!goal && <Bar n={n} max={goal} />}
              </div>
            </button>
            <button onClick={() => go("Tasks")}>
              <span className="statIcon">
                <CheckCircle2 />
              </span>
              <div>
                <small>Tasks done</small>
                <strong>
                  {done} <em>/ {due.length}</em>
                </strong>
              </div>
            </button>
            <button
              onClick={() => go("Goals")}
              title={"Best · " + record.best + " days"}
            >
              <span className="statIcon">
                <Flame />
              </span>
              <div>
                <small>Study streak</small>
                <strong>
                  {record.current} {record.current === 1 ? "day" : "days"}
                </strong>
              </div>
            </button>
          </div>
        )}
      </div>
      <div className="dashboard">
        {show(1) && (
          <div className="panel taskpanel">
            <div className="row between heading">
              <h2>
                <ListChecks />
                Today’s tasks
              </h2>
              <button className="add plain" onClick={addTask}>
                <Plus />
                Add task
              </button>
            </div>
            {due.length ? (
              due.slice(0, 5).map((t) => <TaskRow key={t.id} t={t} compact />)
            ) : (
              <Empty label="Add task" act={addTask}>
                A clear day. What would you like to study?
              </Empty>
            )}
            <div className="row between wrap taskfoot">
              <button className="plain" onClick={() => go("Tasks")}>
                View all tasks <ArrowRight size={15} />
              </button>
              <Starter />
            </div>
          </div>
        )}
        {show(2) && (
          <div className="panel weekly">
            <div className="row between heading">
              <h2>
                <CalendarDays />
                Weekly focus
              </h2>
              <Icon
                i={ArrowUpRight}
                label="Open analytics"
                act={() => go("Analytics")}
              />
            </div>
            <div className="weeknum">
              <b>
                {total(wr) > 0 && total(wr) < MIN
                  ? duration(total(wr))
                  : Math.floor(total(wr) / HOUR) +
                    "h " +
                    (Math.floor(total(wr) / MIN) % 60) +
                    "m"}
              </b>{" "}
              <small>of {duration(s.weekly * HOUR)} goal</small>
            </div>
            <Bars rows={wr} days={days} simple />
          </div>
        )}
        {show(3) && (
          <div className="panel">
            <div className="row between heading">
              <h2>
                <Clock3 />
                Today’s timeline
              </h2>
              <button className="plain" onClick={() => open({ type: "entry" })}>
                <Plus />
                Add time
              </button>
            </div>
            <Timeline date={today} rows={r} />
            <button className="plain" onClick={() => go("Time log")}>
              {count(f)} focus {count(f) === 1 ? "session" : "sessions"}{" "}
              <ChevronRight size={15} />
            </button>
          </div>
        )}
        {show(4) && <Allocation rows={f} />}
        {show(5) && (
          <Insights from={days[0]} to={today} rows={rows}>
            {priority && (
              <button
                className="priority"
                onClick={() =>
                  start({
                    subject: priority.subject,
                    task: priority.id,
                    kind: "Focus",
                    notes: "",
                    tags: "",
                    description: "",
                  })
                }
              >
                <Play />
                Up next · {priority.name}
              </button>
            )}
          </Insights>
        )}
        {show(6) && (
          <div className="panel">
            <h2>Upcoming</h2>
            {exams.map((p) => (
              <button
                className="progress"
                key={p.id}
                onClick={() => open({ type: "project", project: p })}
              >
                <span className="row between">
                  {p.name}{" "}
                  <small>
                    {p.exam === today
                      ? "Today"
                      : Math.round(
                          (Date.parse(p.exam) - Date.parse(today)) / 86400000,
                        ) + " days left"}
                  </small>
                </span>
              </button>
            ))}
            {upcoming.length
              ? upcoming
                  .slice(0, 4)
                  .map((t) => <TaskRow key={t.id} t={t} compact />)
              : !exams.length && (
                  <Empty
                    label="Plan ahead"
                    act={() =>
                      open({ type: "task", task: newTask(add(today, 1)) })
                    }
                  >
                    No upcoming deadlines.
                  </Empty>
                )}
          </div>
        )}
      </div>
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
        <label>Rest days</label>
        <div className="row wrap">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((k, i) => (
            <button
              type="button"
              key={k}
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
          name="Garden and achievements"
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
export function Goals() {
  const { d, save, open, today, rows } = useApp(),
    s = d.settings,
    r = focus(rows),
    month = today.slice(0, 7) + "-01",
    mr = inRange(r, month, today),
    pace = total(mr) / +today.slice(-2),
    map = sinceMap(r, d.streakSince),
    record = streak(map, today, s.rest),
    best = groups(r, (x) => x.group)[0]?.n || 0,
    days = dates(week(today), add(week(today), 6)),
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
  const progress = (name: string, target: number, list: typeof r) => (
    <button
      className="progress"
      key={name}
      onClick={() => open({ type: "sessions", text: name, rows: list })}
    >
      <div className="row between">
        <b>{name}</b>
        <span>
          {duration(total(list))} /{" "}
          {target ? duration(target * HOUR) : "Rest day"}
        </span>
      </div>
      <Bar n={total(list)} max={target * HOUR} />
    </button>
  );
  const remainingDays =
    new Date(
      new Date(today + "T12:00").getFullYear(),
      new Date(today + "T12:00").getMonth() + 1,
      0,
    ).getDate() - Number(today.slice(-2));
  const forecast = Math.ceil((s.monthly * HOUR - total(mr)) / pace);
  const level = Math.floor(total(r) / (5 * HOUR));
  return (
    <div className="stack goals">
      <div className="row wrap between records">
        <div className="row">
          <div>
            <small>Current streak</small>
            <strong>
              {record.current} {record.current === 1 ? "day" : "days"}
            </strong>
          </div>
        </div>
        <div>
          <small>Best streak</small>
          <strong>
            {record.best} {record.best === 1 ? "day" : "days"}
          </strong>
        </div>
        <div>
          <small>Longest focus</small>
          <strong>{duration(best)}</strong>
        </div>
        <button className="primary" onClick={() => open({ type: "targets" })}>
          Edit goals
        </button>
      </div>
      <div className="pair">
        <div className="panel">
          <h2>
            <Target />
            Study targets
          </h2>
          {progress(
            "Today",
            s.rest.includes(weekday(today)) ? 0 : s.goal,
            inRange(r, today),
          )}
          {progress("This week", s.weekly, inRange(r, days[0], today))}
          {progress("This month", s.monthly, mr)}
          {progress(
            "This year",
            s.yearly,
            inRange(r, today.slice(0, 4) + "-01-01", today),
          )}
          {pace > 0 && (
            <p>
              {total(mr) >= s.monthly * HOUR
                ? "Monthly target reached."
                : forecast <= remainingDays
                  ? "At this month’s pace, about " +
                    forecast +
                    " more days to your target."
                  : "To reach this month’s target, plan " +
                    duration(
                      (s.monthly * HOUR - total(mr)) / (remainingDays + 1),
                    ) +
                    " per day, including today."}
            </p>
          )}
        </div>
        {s.game && (
          <div className="garden">
            <h2>Focus garden</h2>
            <p>
              {level} {level === 1 ? "bloom" : "blooms"}. One for every 5 hours
              of focus
            </p>
            <div className="flowers">
              {Array.from({ length: Math.min(level, 40) }, (_, i) => (
                <span
                  key={i}
                  style={{
                    left: ((i * 47) % 98) + "%",
                    bottom: ((i * 7) % 19) + "%",
                  }}
                >
                  <Flower2 size={22} />
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
      <div className="panel">
        <div className="row wrap between">
          <h2>
            <Trophy />
            Goals &amp; milestones
          </h2>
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
                    (g.milestone ? "Milestone · " : "") + g.name,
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
      <div className="panel habits">
        <div className="row between">
          <h2>
            <CheckCircle2 />
            Habit tracker
          </h2>
          <button className="plain" onClick={() => pickWeek("")}>
            This week
          </button>
        </div>
        <div className="row wrap">
          <button
            aria-label="Previous habit week"
            onClick={() => pickWeek(add(habitStart, -7))}
          >
            ‹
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
            ›
          </button>
          <button
            onClick={() => open({ type: "manage", collection: "habits" })}
          >
            Manage habits
          </button>
        </div>
        {d.habits
          .filter((x) => !x.archived)
          .map((h) => (
            <div key={h.id} className="row wrap line habitdays">
              <b className="spacer">{h.name}</b>
              {habitDays.map((k, i) => (
                <button
                  key={k}
                  aria-label={h.name + " · " + k}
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
        <div className="panel">
          <h2>
            <Flame />
            Study streak
          </h2>
          <div className="row streakdays">
            {days.map((k, i) => (
              <button
                key={k}
                aria-label={k + " · " + duration(total(map[k] || []))}
                onClick={() =>
                  open({
                    type: "sessions",
                    date: k,
                    text: k,
                    rows: map[k] || [],
                  })
                }
                className={total(map[k] || []) >= MIN ? "selected" : ""}
              >
                <Flame />
                {"MTWTFSS"[i]}
              </button>
            ))}
          </div>
          <small>A minute of focus counts. Rest days preserve a streak.</small>
          {s.game && (
            <>
              <h3>Milestones</h3>
              {[1, 10, 50, 100].map((n) => (
                <p
                  className={
                    "row milestone " + (total(r) >= n * HOUR ? "reached" : "")
                  }
                  key={n}
                >
                  <Trophy size={17} />
                  {n}h ·{" "}
                  {total(r) >= n * HOUR
                    ? "Reached"
                    : duration(n * HOUR - total(r)) + " to go"}
                </p>
              ))}
              {!!s.challenge && (
                <p>
                  {count(mr)} / {s.challenge} sessions this month
                </p>
              )}
            </>
          )}
        </div>
        <div className="panel">
          <h2>
            <NotebookPen />
            Reflection
          </h2>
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
            {count(rr) === 1 ? "session" : "sessions"} ·{" "}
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
      </div>
      <div className="panel">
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
  );
}
