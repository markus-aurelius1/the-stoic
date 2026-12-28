import { useState, useEffect } from "react";
import {
  Target,
  Flame,
  CheckCircle2,
  Plus,
  Trophy,
  Flower2,
  NotebookPen,
} from "lucide-react";
import { useApp, Bar, Dialog, Field, Footer, Check, Tabs } from "./ui";
import {
  title,
  time,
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
import { workTime, groups } from "./analysis";
import { TaskRow, Starter, dueToday, available } from "./planner";
import { Allocation, Bars, Insights } from "./reports";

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
        <button onClick={() => go("Goals")}>Study streak</button>
        <button onClick={() => go("Analytics")}>Open progress</button>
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
          <Bars
            rows={focus(inRange(rows, days[0], days[6]))}
            days={days}
            simple
          />
        </section>
      )}
      {show(4) && <Allocation rows={focus(inRange(rows, today))} />}
      {show(5) && <Insights from={days[0]} to={today} rows={rows} />}
      <h2>Customize today</h2>
    </div>
  );
}
export function Today() {
  const { d, rows, today, now, save, open, go, start, toggle, stop } = useApp(),
    s = d.settings,
    goal = s.rest.includes(weekday(today)) ? 0 : s.goal * HOUR,
    tasks = dueToday(
      d.tasks.filter((t) => available(d, t)),
      today,
    ).sort((a, b) => Number(!!a.done) - Number(!!b.done)),
    r = inRange(rows, today),
    f = focus(r),
    show = (i: number) => !s.hidden.includes(widgets[i]),
    [stamp, tick] = useState(Date.now);
  useEffect(() => {
    if (!d.timer?.from) return;
    const id = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(id);
  }, [d.timer?.from]);
  const n =
      total(focus(inRange(d.entries, today))) +
      total(focus(inRange(live(d, Math.max(now, stamp)), today))),
    events = [
      ...r.map((x) => ({
        id: x.id,
        at: x.start,
        name: title(d, x),
        length: x.end - x.start,
        act: () => {
          const entry = d.entries.find((e) => e.id === x.id);
          open(entry ? { type: "entry", entry } : { type: "notes" });
        },
      })),
      ...tasks
        .filter((t) => t.at && t.due === today)
        .map((task) => ({
          id: task.id,
          at: Date.parse(today + "T" + task.at),
          name: task.name,
          length: task.estimate * MIN,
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
          className="primary"
          onClick={() => (d.timer ? toggle() : start({ kind: "Focus" }))}
        >
          {d.timer ? (d.timer.from ? "Pause" : "Resume") : "Start focus"}
        </button>
        <button onClick={() => open({ type: "widgets" })}>More</button>
      </div>
      {show(0) && (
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
            title="Edit goals"
            onClick={() => open({ type: "targets" })}
          >
            {goal ? "of " + workTime(goal) : "Rest day"}
          </button>
          {!!goal && <Bar n={n} max={goal} />}
        </div>
      )}
      <div className="pair">
        {show(1) && (
          <section>
            <h2>To do</h2>
            {!tasks.length && <p>Add a task to plan your day.</p>}
            {tasks.map((t) => (
              <TaskRow key={t.id} t={t} compact />
            ))}
            <button className="plain" onClick={() => open({ type: "task" })}>
              Add a task…
            </button>
            <div className="row between wrap taskfoot">
              <button className="plain" onClick={() => go("Tasks")}>
                View all tasks
              </button>
              <Starter />
            </div>
          </section>
        )}
        <section>
          {show(3) && (
            <>
              <h2>Your day</h2>
              {events.length === 1 && (
                <p>Start focus or add time to see your day here.</p>
              )}
              {events.map((x) =>
                "name" in x ? (
                  <button
                    key={x.id}
                    className={"agenda" + ("planned" in x ? " planned" : "")}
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
                  Add time
                </button>
                <button className="plain" onClick={() => go("Time log")}>
                  Time log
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
