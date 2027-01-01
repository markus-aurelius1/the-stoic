import { useState, useRef, useMemo, type CSSProperties } from "react";
import {
  ChartNoAxesColumn,
  ScatterChart,
  History,
  PenTool,
  Feather,
  Target,
  Plus,
  Pencil,
  Trash2,
  Trophy,
} from "lucide-react";
import { Dialog, useApp } from "./ui";
import { day, format, time, papers, type Paper } from "./model";
import { palette, subjectTone, darkTheme } from "./tones";
import {
  logAnswers,
  correct,
  writingDays,
  writingProgress,
  totals,
  type Answer,
  type Progress,
} from "./writing";
import { WritingCharts, fullDate, rate } from "./WritingCharts";
import "./writing.css";

function GoalDialog({ close }: { close: () => void }) {
  const { d, save, today } = useApp();
  const [target, setTarget] = useState(String(d.writingGoal.target));
  const [deadline, setDeadline] = useState(d.writingGoal.deadline);
  const [essays, setEssays] = useState(d.writingGoal.essays);
  const [busy, setBusy] = useState(false);
  return (
    <Dialog name="Writing target" dismiss={close}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          setBusy(true);
          if (
            await save((v) => {
              v.writingGoal = {
                target: +target,
                deadline,
                essays,
                started: deadline ? v.writingGoal.started || today : "",
              };
            }, "Writing target updated")
          )
            close();
          setBusy(false);
        }}
      >
        <label>
          Total answers
          <input
            data-autofocus
            type="number"
            min="1"
            max="999999"
            required
            value={target}
            onChange={(e) => setTarget(e.target.value)}
          />
        </label>
        <label>
          Finish by (optional)
          <input
            type="date"
            min="1900-01-01"
            max="9999-12-31"
            value={deadline}
            onChange={(e) => setDeadline(e.target.value)}
          />
        </label>
        <label className="row">
          <input
            type="checkbox"
            checked={essays}
            onChange={(e) => setEssays(e.target.checked)}
          />
          Include essays in the target
        </label>
        <small>
          Each essay counts once when included. Paper charts always show
          conventional answers only.
        </small>
        <button className="primary" disabled={busy}>
          Save target
        </button>
      </form>
    </Dialog>
  );
}

type Editor = "history" | "add" | Answer;
function feedback(p: Progress, paper: Paper, n: number, firstEssay: boolean) {
  const reached =
    (paper !== "Essay" || p.goal.essays) &&
    p.milestones.findLast((m) => m.n > p.total && m.n <= p.total + n);
  if (reached) {
    if (reached.n === p.goal.target)
      return "Target reached! " + reached.n + " written";
    if (reached.n === 1 && n === 1) return "First answer recorded!";
    return reached.n + " milestone reached · " + paper + " +" + n;
  }
  return paper === "Essay" && firstEssay && n === 1
    ? "First essay recorded!"
    : paper + " · +" + n;
}
function LogDialog({
  close,
  initial,
  progress,
}: {
  close: () => void;
  initial: Editor;
  progress: Progress;
}) {
  const { d, today, save } = useApp();
  const [mode, setMode] = useState(initial);
  const [date, setDate] = useState(today);
  const [paper, setPaper] = useState<Paper>(papers[0]);
  const [qty, setQty] = useState("1");
  const [filter, setFilter] = useState("");
  const [on, setOn] = useState("");
  const [limit, show] = useState(30);
  const [busy, setBusy] = useState(false);
  const entries = useMemo(
    () =>
      d.answers
        .filter(
          (x) => (!filter || filter === x.paper) && (!on || on === x.date),
        )
        .reverse()
        .sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at),
    [d.answers, filter, on],
  );
  const editing = typeof mode !== "string";
  function enter(item?: Answer) {
    setDate(item?.date || on || today);
    setPaper(item?.paper || (filter as Paper) || papers[0]);
    setMode(item || "add");
  }
  async function submit(remove = false) {
    if (busy || mode === "history") return;
    setBusy(true);
    const at = Date.now();
    const ok = editing
      ? await save(
          (v) => correct(v, mode, remove ? undefined : { date, paper }),
          remove ? "Writing entry deleted" : "Writing entry corrected",
        )
      : await save(
          (v) => logAnswers(v, paper, at, date, +qty, true),
          feedback(
            progress,
            paper,
            +qty,
            !d.answers.some((a) => a.paper === "Essay"),
          ),
        );
    if (ok) close();
    setBusy(false);
  }
  return (
    <Dialog
      name={
        mode === "history"
          ? "Writing history"
          : editing
            ? "Correct entry"
            : "Add entries"
      }
      dismiss={close}
    >
      {mode === "history" ? (
        <div className="stack">
          <div className="row wrap">
            <select
              aria-label="Filter paper"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="">All papers</option>
              {papers.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
            <input
              aria-label="Filter writing date"
              type="date"
              max={today}
              value={on}
              onChange={(e) => setOn(e.target.value)}
            />
            <button onClick={() => enter()}>
              <Plus />
              Add entries
            </button>
          </div>
          <div className="aw-history">
            {entries.slice(0, limit).map((item) => (
              <button key={item.id} onClick={() => enter(item)}>
                <span>
                  {item.paper}
                  <small>
                    {fullDate(item.date)} ·{" "}
                    {item.retrospective ? "Added manually" : time(item.at)}
                  </small>
                </span>
                <Pencil />
              </button>
            ))}
            {!entries.length && <small>No entries here yet.</small>}
            {entries.length > limit && (
              <button onClick={() => show(limit + 30)}>Show more</button>
            )}
          </div>
        </div>
      ) : (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <label>
            Paper
            <select
              value={paper}
              onChange={(e) => setPaper(e.target.value as Paper)}
            >
              {papers.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
          <label>
            Writing date
            <input
              type="date"
              min="1900-01-01"
              max={today}
              value={date}
              required
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          {!editing && (
            <label>
              Quantity
              <input
                type="number"
                min="1"
                max="1000"
                required
                value={qty}
                onChange={(e) => setQty(e.target.value)}
              />
            </label>
          )}
          <div className="row between wrap">
            {editing ? (
              <button
                type="button"
                className="danger"
                disabled={busy}
                onClick={() => submit(true)}
              >
                <Trash2 />
                Delete entry
              </button>
            ) : (
              <button type="button" onClick={() => setMode("history")}>
                History
              </button>
            )}
            <button className="primary" disabled={busy}>
              {editing ? "Save correction" : "Add entries"}
            </button>
          </div>
        </form>
      )}
    </Dialog>
  );
}

function Dial({ progress: p }: { progress: Progress }) {
  const fraction = Math.min(1, p.total / p.goal.target);
  const percent =
    p.total > 0 && fraction < 0.001
      ? "<0.1"
      : Math.min(100, Math.floor((p.total * 1000) / p.goal.target) / 10);
  const color = p.remaining ? "var(--ice)" : "var(--pine)";
  const arc = "M 41.12 198.88 A 101 101 0 1 1 183.96 198.88";
  const tip =
    p.total +
    " of " +
    p.goal.target +
    " · " +
    p.remaining +
    " remaining\nEssays " +
    (p.goal.essays ? "included" : "excluded");
  return (
    <div
      className="aw-dial"
      tabIndex={0}
      data-tip={tip}
      role="img"
      aria-label={tip}
      style={{ color }}
    >
      <svg viewBox="0 0 225 215" aria-hidden="true">
        <defs>
          <linearGradient id="aw-ink" x1="0" x2="1" y1="1" y2="0">
            <stop stopColor="var(--accent)" />
            <stop offset=".64" stopColor={color} />
            <stop offset="1" stopColor="var(--pine)" />
          </linearGradient>
        </defs>
        <g fill="none" strokeWidth="11" strokeLinecap="round">
          <path d={arc} stroke="var(--line)" />
          <path
            className="aw-arc"
            d={arc}
            pathLength="1"
            stroke="url(#aw-ink)"
            strokeDasharray="1"
            strokeDashoffset={1 - fraction}
            opacity={fraction ? 1 : 0}
          />
        </g>
        {Array.from({ length: 61 }, (_, i) => (
          <path
            key={i}
            transform={"rotate(" + (-135 + 4.5 * i) + " 112.54 127.46)"}
            d={i % 5 ? "M112.54 39v4" : "M112.54 39v8"}
            stroke={i / 60 <= fraction ? color : "var(--fill)"}
            strokeWidth={i % 5 ? 1 : 1.8}
          />
        ))}
      </svg>
      <div>
        {p.remaining ? <PenTool size={22} /> : <Trophy size={24} />}
        <strong>{percent}%</strong>
        <span>
          {p.total.toLocaleString()} / {p.goal.target.toLocaleString()}
        </span>
      </div>
    </div>
  );
}

function TargetPanel({
  progress: p,
  edit,
}: {
  progress: Progress;
  edit: () => void;
}) {
  const { deadline } = p.goal;
  return (
    <div className="aw-target">
      <div className="row between">
        <h2>Overall target</h2>
        <button className="plain" onClick={edit}>
          <Target />
          Edit target
        </button>
      </div>
      <div className="aw-goal">
        <Dial progress={p} />
        <div className="aw-plan">
          <b>
            {p.remaining
              ? p.remaining.toLocaleString() + " to go"
              : "Target reached"}
          </b>
          <small>{p.goal.essays ? "Includes essays" : "Excludes essays"}</small>
          <span
            tabIndex={0}
            data-tip="Average per calendar day since your first eligible answer, up to 30 days. Projection starts tomorrow."
          >
            {" "}
            {p.remaining ? "Projected finish" : "Completed"}
            <strong>
              {p.projected
                ? fullDate(p.projected)
                : p.observed < 2
                  ? "Needs two days"
                  : "No recent pace"}
            </strong>
          </span>
          {deadline ? (
            <span>
              Due {fullDate(deadline)}
              <strong>
                {p.remaining && deadline < p.today
                  ? "Overdue"
                  : p.ahead === 0
                    ? "On track"
                    : Math.abs(p.ahead!) +
                      (p.ahead! > 0 ? " ahead" : " behind")}
              </strong>
            </span>
          ) : (
            <button className="plain" onClick={edit}>
              Set a finish date
            </button>
          )}
        </div>
      </div>
      <div className="aw-rates">
        <div>
          <small>Current / day</small>
          <b>{p.observed ? rate(p.pace) : "—"}</b>
          <small>
            {p.observed
              ? "Last " + p.observed + (p.observed === 1 ? " day" : " days")
              : "No entries"}
          </small>
        </div>
        <div>
          <small>Needed / day</small>
          <b>{p.required === null ? "—" : rate(p.required)}</b>
        </div>
        <div>
          <small>Needed / week</small>
          <b>{p.required === null ? "—" : rate(7 * p.required)}</b>
        </div>
      </div>
    </div>
  );
}

export default function Writing({
  back,
  mocks,
}: {
  back: () => void;
  mocks: () => void;
}) {
  const { d, today, save } = useApp();
  const [modal, open] = useState<Editor | "target" | null>(null);
  const last = useRef(new Map<Paper, number>());
  const days = useMemo(() => writingDays(d.answers, today), [d.answers, today]);
  const progress = useMemo(
    () => writingProgress(days, d.writingGoal, today),
    [days, d.writingGoal, today],
  );
  const all = useMemo(() => totals(days), [days]);
  const now = days.at(-1)?.date === today ? days.at(-1)!.counts : null;
  function increment(paper: Paper) {
    const at = Date.now();
    if (at - (last.current.get(paper) ?? 0) < 600) return;
    last.current.set(paper, at);
    const message = feedback(progress, paper, 1, !all[6]);
    void save((v) => logAnswers(v, paper, at, day(at)), message);
  }
  const colors = Object.fromEntries(
    [0, 2, 3, 1, 7, 6, 5].map((index, i) => [
      "--aw" + i,
      subjectTone(palette[index], darkTheme(d.settings.theme)),
    ]),
  );
  const close = () => open(null);
  return (
    <div className="aw" style={colors as CSSProperties}>
      <header className="pagehead">
        <div className="row wrap">
          <h1>Answer writing</h1>
          <button onClick={back}>
            <ChartNoAxesColumn />
            Study time
          </button>
          <button onClick={mocks}>
            <ScatterChart />
            Prelims mocks
          </button>
        </div>
        <div className="row wrap">
          <button onClick={() => open("history")}>
            <History />
            History
          </button>
          <button onClick={() => open("add")}>
            <Plus />
            Add entries
          </button>
        </div>
      </header>
      <div className="aw-main">
        <div className="aw-log">
          <div className="aw-row">
            <h2>
              {format(today, {
                weekday: "short",
                month: "short",
                day: "numeric",
              })}
            </h2>
            <small>Today</small>
            <small>All time</small>
          </div>
          {papers.map((paper, i) => (
            <div
              key={paper}
              className="aw-row"
              style={{ "--tone": "var(--aw" + i + ")" } as CSSProperties}
            >
              <span>
                {i === 6 ? <Feather size={17} /> : <i />}
                {paper}
              </span>
              <b key={now?.[i] ?? 0}>{now?.[i] ?? 0}</b>
              <span>{all[i]}</span>
              <button
                className="aw-plus"
                aria-label={"Add one " + paper}
                onKeyDown={(e) => {
                  if (e.repeat) e.preventDefault();
                }}
                onClick={() => increment(paper)}
              >
                +1
              </button>
            </div>
          ))}
        </div>
        <TargetPanel progress={progress} edit={() => open("target")} />
      </div>
      <WritingCharts days={days} progress={progress} />
      {modal === "target" ? (
        <GoalDialog close={close} />
      ) : (
        modal && <LogDialog initial={modal} close={close} progress={progress} />
      )}
    </div>
  );
}
