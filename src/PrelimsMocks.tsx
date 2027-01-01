import { useEffect, useMemo, useState } from "react";
import {
  ChartNoAxesColumn,
  PenLine,
  Plus,
  Target,
  Trash2,
  Check,
} from "lucide-react";
import { Dialog, Tabs, useApp, Choice } from "./ui.tsx";
import { day, format, uid, uniqueSubjects } from "./model.ts";
import { darkTheme, palette, subjectTone } from "./tones.ts";
import {
  analysis,
  calculate,
  experiment,
  fixed,
  insights,
  papers,
  pct,
  revise,
  signed,
  suggestions,
  types,
  type Analysis,
  type Mock,
  type Paper,
  type Point,
} from "./mocks.ts";
import { GhostMap, MockChart } from "./MockCharts.tsx";
import "./mocks.css";

function MockDialog({
  item,
  saved,
}: {
  item?: Mock;
  saved: (m: Mock) => void;
}) {
  const { d, today, open, save } = useApp();
  const [original] = useState(item),
    last = original ?? d.mocks.at(-1);
  const [paper, setPaper] = useState<Paper>(last?.paper ?? "GS"),
    [type, setType] = useState<Mock["type"]>(last?.type ?? "FLT/PYQ");
  const [name, setName] = useState(original?.name),
    [date, setDate] = useState(original?.date ?? today);
  const [subjects, setSubjects] = useState(original?.subjects ?? []),
    [other, setOther] = useState<string | null>(null);
  const sectional = type === "Sectional";
  const chosen = sectional ? uniqueSubjects([...subjects, other ?? ""]) : [];
  const defaults = suggestions(d.mocks, paper, type, subjects);
  const suggestedTotal = other?.trim()
    ? suggestions(d.mocks, paper, type, chosen).total
    : defaults.total;
  const [total, setTotal] = useState(original?.total.toString()),
    [attempted, setAttempted] = useState(original?.attempted.toString() ?? "");
  const [source, setSource] = useState<"correct" | "incorrect">("correct"),
    [entered, setEntered] = useState(original?.correct.toString() ?? "");
  const [busy, setBusy] = useState(false),
    [submitted, submit] = useState(false);
  const title = name ?? defaults.name,
    count = total ?? suggestedTotal;
  const numbers = calculate(paper, count, attempted, source, entered);
  const { live, counts, errors } = numbers;
  const invalidDate = !date || date > today || date < "1900-01-01";
  const valid =
    title.trim() && !invalidDate && (!sectional || chosen.length) && counts;
  async function write(remove = false) {
    if (busy) return;
    submit(true);
    if (!remove && !valid) return;
    setBusy(true);
    const next = remove
      ? undefined
      : {
          id: original?.id ?? uid(),
          at: original?.at ?? Date.now(),
          name: title.trim(),
          date,
          paper,
          type,
          subjects: chosen,
          ...counts!,
        };
    if (
      await save(
        (v) => {
          v.mocks = revise(v.mocks, day(), original, next);
        },
        remove ? "Mock deleted" : original ? "Mock updated" : "Mock added",
      )
    ) {
      if (next) saved(next);
      open(null);
    }
    setBusy(false);
  }
  function field(
    id: "total" | "attempted" | "correct" | "incorrect",
    text: string,
    value: string,
  ) {
    const calculated =
      (id === "incorrect" || id === "correct") && id !== source && value !== "";
    const error =
      errors[id] ||
      (submitted &&
      value === "" &&
      (id === source || id === "total" || id === "attempted")
        ? "Enter a count."
        : "");
    return (
      <label>
        <span>{text}</span>
        <input
          aria-label={text}
          inputMode="numeric"
          value={value}
          aria-invalid={!!error}
          aria-describedby={error || calculated ? "pm-" + id : undefined}
          onFocus={(e) => e.target.select()}
          onChange={(e) => {
            const v = e.target.value;
            if (id === "total") setTotal(v);
            else if (id === "attempted") setAttempted(v);
            else {
              setSource(id);
              setEntered(v);
            }
          }}
        />
        {error ? (
          <small role="alert" id={"pm-" + id}>
            {error}
          </small>
        ) : calculated ? (
          <small id={"pm-" + id}>Calculated</small>
        ) : null}
      </label>
    );
  }
  function commitSubject() {
    if (!other?.trim()) return;
    setSubjects(chosen);
    setOther(null);
  }
  return (
    <Dialog name={original ? "Edit mock" : "Add mock"} wide>
      <form
        className="pm-form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void write();
        }}
      >
        <div className="pm-pair">
          <label>
            Mock name
            <input
              data-autofocus
              list="pm-names"
              value={title}
              onFocus={(e) => e.target.select()}
              onChange={(e) => setName(e.target.value)}
            />
            {submitted && !title.trim() && (
              <small role="alert">Enter a name.</small>
            )}
          </label>
          <datalist id="pm-names">
            {defaults.names.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
          <label>
            Date
            <input
              type="date"
              value={date}
              min="1900-01-01"
              max={today}
              onChange={(e) => setDate(e.target.value)}
            />
            {invalidDate && (
              <small role="alert">Choose today or earlier.</small>
            )}
          </label>
        </div>
        <div className="pm-pair">
          <Choice
            name="Paper"
            value={paper}
            items={papers}
            on={(p) => {
              setPaper(p as Paper);
              setSubjects([]);
              setOther(null);
            }}
          />
          <Choice
            name="Type"
            value={type}
            items={types}
            on={(v) => setType(v as Mock["type"])}
          />
        </div>
        {sectional && (
          <div className="pm-subjects" role="group" aria-label="Subjects">
            <b>Subjects</b>
            <div className="row wrap">
              {defaults.chips.map((s) => {
                const match = (v: string) =>
                  v.toLowerCase() === s.toLowerCase();
                const selected = subjects.some(match);
                return (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={selected}
                    data-tip={
                      s === "AMAC"
                        ? "Ancient, Medieval, Art & Culture"
                        : undefined
                    }
                    onClick={() =>
                      setSubjects(
                        selected
                          ? subjects.filter((n) => !match(n))
                          : [...subjects, s],
                      )
                    }
                  >
                    {selected && <Check />}
                    {s}
                  </button>
                );
              })}
              <button
                type="button"
                aria-expanded={other !== null}
                onClick={() => setOther(other === null ? "" : null)}
              >
                Other
              </button>
            </div>
            {other !== null && (
              <div className="row">
                <input
                  autoFocus
                  aria-label="Other subject"
                  value={other}
                  onChange={(e) => setOther(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      commitSubject();
                    }
                  }}
                />
                <button
                  type="button"
                  disabled={!other.trim()}
                  onClick={commitSubject}
                >
                  Add subject
                </button>
              </div>
            )}
            {submitted && !chosen.length && (
              <small role="alert">Choose at least one subject.</small>
            )}
          </div>
        )}
        <div className="pm-counts">
          {field("total", "Total questions", count)}
          {field("attempted", "Attempted", attempted)}
          {field("correct", "Correct", numbers.correct)}
          {field("incorrect", "Incorrect", numbers.incorrect)}
        </div>
        <div className="pm-preview" role="status">
          {live && (
            <>
              <b>{fixed(live.marks)} marks</b>
              <span>{pct(live.accuracy)} accuracy</span>
              <span>{live.blank} unattempted</span>
            </>
          )}
        </div>
        <div className="row">
          {original && (
            <button
              type="button"
              className="danger"
              disabled={busy}
              onClick={() => void write(true)}
            >
              <Trash2 />
              Delete
            </button>
          )}
          <span className="spacer" />
          <button className="primary" disabled={busy}>
            Save mock
          </button>
        </div>
      </form>
    </Dialog>
  );
}

function GoalDialog() {
  const { open, d, save } = useApp();
  const [goal, edit] = useState(String(d.mockGoal.gs || ""));
  return (
    <Dialog name="GS goal">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            await save((v) => {
              v.mockGoal.gs = +goal;
            }, "GS goal updated")
          )
            open(null);
        }}
      >
        <label>
          Goal out of 200
          <input
            data-autofocus
            type="number"
            step="0.01"
            min="0"
            max="200"
            value={goal}
            onChange={(e) => edit(e.target.value)}
          />
        </label>
        <small>Clear the field to return to the historical cut-offs.</small>
        <button className="primary">Save goal</button>
      </form>
    </Dialog>
  );
}
function Marks({ marks, animate }: { marks: number; animate: boolean }) {
  const [value, set] = useState(marks);
  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    if (!animate || media.matches) {
      set(marks);
      return;
    }
    const start = performance.now();
    let id = 0;
    function frame(t: number) {
      const progress = media.matches
        ? 1
        : Math.min(1, Math.max(0, (t - start) / 520));
      set(marks * (1 - (1 - progress) ** 3));
      if (progress < 1) id = requestAnimationFrame(frame);
    }
    id = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(id);
  }, [marks, animate]);
  return <strong aria-label={fixed(marks) + " marks"}>{fixed(value)}</strong>;
}
function Hero({ s, animate }: { s: Analysis; animate: string }) {
  const { latest: m, change: c, previous } = s;
  const { open } = useApp();
  return (
    <div className="pm-hero">
      <div className="pm-latest">
        <div className="row between wrap">
          <h2>{m.name}</h2>
          <small>
            {format(m.date, {
              month: "short",
              day: "numeric",
              year: "numeric",
            })}
          </small>
        </div>
        <small>
          {m.type}
          {m.subjects.length ? ", " + m.subjects.join(", ") : ""}
        </small>
        <div className="pm-score">
          <div>
            <Marks key={animate} marks={m.marks} animate={animate === m.id} />
            <span> / {m.max}</span>
          </div>
          <div>
            <b>{pct(m.accuracy)}</b>
            <small>Accuracy</small>
          </div>
        </div>
        {m.max !== 200 && <small>{fixed(m.scaled)} scaled to 200</small>}
        <div
          className={"pm-bar" + (animate === m.id ? " pm-fill" : "")}
          key={animate}
          aria-hidden="true"
        >
          {[m.correct, m.incorrect, m.blank].map((v, i) =>
            v ? <i key={i} className={"pm-c" + i} style={{ flex: v }} /> : null,
          )}
        </div>
        <div className="pm-key">
          {["Correct", "Incorrect", "Unattempted"].map((name, i) => (
            <small key={name}>
              <i className={"pm-c" + i} />
              <b>{[m.correct, m.incorrect, m.blank][i]}</b> {name}
            </small>
          ))}
        </div>
        <div className="pm-change">
          {c && previous ? (
            <>
              <b>
                {signed(c.change)}{" "}
                {m.max !== 200 || previous.max !== 200 ? "scaled " : ""}marks
              </b>{" "}
              since {previous.name}
              {c.split && (
                <small>
                  {signed(c.split.attempts)} from attempts,{" "}
                  {signed(c.split.accuracy)} from accuracy
                </small>
              )}
            </>
          ) : (
            <small>
              Add another {m.type} mock to see why your marks moved.
            </small>
          )}
        </div>
        <div className="row between wrap pm-basis">
          {s.paper === "GS" ? (
            <button
              className="plain"
              onClick={() => open({ type: "mockGoal" })}
            >
              <Target />
              {s.goal ? "Goal " + s.goal : "Set GS goal"}
            </button>
          ) : (
            <b>{signed(s.margin)} against 66</b>
          )}
          <small>
            {m.attempted} of {m.total} attempted
          </small>
        </div>
      </div>
      <MockChart key={m.id} s={s} kind="map" animate={animate} />
    </div>
  );
}
function Insights({ s }: { s: Analysis }) {
  const list = insights(s),
    [all, show] = useState(false);
  return (
    <div>
      <div className="pm-insights">
        {list.slice(0, all ? list.length : 3).map((x) => (
          <div key={x.id}>
            <small className="pm-strength">{x.strength}</small>
            <h2>{x.title}</h2>
            <p>{x.detail}</p>
            <small>{x.evidence}</small>
          </div>
        ))}
      </div>
      {list.length > 3 && (
        <button
          className="plain"
          aria-expanded={all}
          onClick={() => show(!all)}
        >
          {all ? "Show fewer insights" : "Show " + (list.length - 3) + " more"}
        </button>
      )}
    </div>
  );
}
function GoalButton() {
  const { open, d } = useApp();
  return (
    <button onClick={() => open({ type: "mockGoal" })}>
      {d.mockGoal.gs ? "Edit goal" : "Set GS goal"}
    </button>
  );
}
function Trend({ s }: { s: Analysis }) {
  const [choice, set] = useState("");
  const sectional =
    !s.full.length || (!!s.sectional.length && choice === "Sectional");
  const f = sectional ? s.sectionForm : s.fullForm;
  return (
    <div className="pm-spread">
      <div>
        {!!s.sectional.length && !!s.full.length && (
          <Tabs
            label="Trend type"
            options={types}
            value={sectional ? "Sectional" : "FLT/PYQ"}
            pick={set}
          />
        )}
        <MockChart
          key={String(sectional)}
          s={s}
          kind="trend"
          sectional={sectional}
        />
        {f.recent.length === 1 && (
          <small> Add 2 more of this type for a rolling average.</small>
        )}
        {f.recent.length === 2 && (
          <small> Add 1 more of this type for a rolling average.</small>
        )}
      </div>
      <div className="pm-ledger">
        <h2>{sectional ? "Sectional" : "Full paper"} form</h2>
        {s.paper === "CSAT" && (
          <p>
            {f.cleared} of the last {f.recent.length} cleared 66.
          </p>
        )}
        {f.recent.length > 1 && (
          <p>
            Last {f.recent.length}
            <b>
              {fixed(f.median!)} median, {fixed(f.low)} low
            </b>
          </p>
        )}
        {f.best && (
          <p>
            Best in period
            <b>
              {fixed(f.best.scaled)}
              {f.best.max !== 200 ? " scaled" : ""}, {f.best.name}
            </b>
          </p>
        )}
        <h2>Accuracy</h2>
        {(
          [
            [s.paper, s.accuracy, s.rows],
            ["Sectional", s.sections.accuracy, s.sectional],
            ["FLT/PYQ", s.flt.accuracy, s.full],
          ] as const
        ).map(([name, value, rows]) =>
          rows.length ? (
            <p key={name}>
              {name}
              <b>{pct(value)}</b>
            </p>
          ) : null,
        )}
      </div>
    </div>
  );
}
function TestRow({ m }: { m: Point }) {
  const { open } = useApp();
  return (
    <button
      className="pm-test"
      onClick={() => open({ type: "mock", id: m.id })}
    >
      <span>
        {m.name}
        <small>
          {format(m.date, { day: "numeric", month: "short", year: "numeric" })},{" "}
          {m.subjects.join(", ") || m.type}
        </small>
      </span>
      <span>
        {fixed(m.marks)}
        <small>{m.max === 200 ? "marks" : fixed(m.scaled) + " scaled"}</small>
      </span>
      <span>
        {pct(m.accuracy)}
        <small>accuracy</small>
      </span>
    </button>
  );
}
function History({ s }: { s: Analysis }) {
  const [q, search] = useState(""),
    [type, choose] = useState("All types");
  const list = s.rows
    .filter(
      (m) =>
        (type === "All types" || m.type === type) &&
        [m.name, m.date, ...m.subjects]
          .join(" ")
          .toLowerCase()
          .includes(q.trim().toLowerCase()),
    )
    .reverse();
  return (
    <div>
      <div className="row between wrap">
        <input
          type="search"
          aria-label="Search mocks"
          placeholder="Name, date or subject"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
        <select
          aria-label="Filter type"
          value={type}
          onChange={(e) => choose(e.target.value)}
        >
          {["All types", ...types].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </div>
      {list.length ? (
        list.map((m) => <TestRow key={m.id} m={m} />)
      ) : (
        <p>Change your filters to find a mock.</p>
      )}
    </div>
  );
}
function Subjects({ s }: { s: Analysis }) {
  const { d } = useApp(),
    { list, combined, strongest, weakest, enough } = s.bySubject;
  return (
    <div>
      <h2>Single-subject accuracy</h2>
      <p>
        {strongest && weakest
          ? strongest.name + " is strongest. Revisit " + weakest.name + " next."
          : enough
            ? "Ranked subjects are level."
            : "Attempt 30 questions each in at least two single-subject sets to compare subjects."}
      </p>
      {list.map((a, i) => (
        <div className="pm-subject" key={a.name}>
          <div>
            <b>{a.name}</b>
            <small>
              {a.attempted} attempted{!a.ranked ? ", unranked" : ""}
            </small>
          </div>
          <div className="pm-meter">
            <i
              style={{
                width: pct(a.accuracy ?? 0),
                background: subjectTone(
                  palette[i % palette.length],
                  darkTheme(d.settings.theme),
                ),
              }}
            />
          </div>
          <b>{pct(a.accuracy)}</b>
          <div>
            {a.direction === null
              ? "No comparison"
              : signed(a.direction * 100) + " points"}
            <small>
              {a.days ? a.days + "d ago" : "Today"}
              {a.hours !== undefined ? ", " + fixed(a.hours) + "h Focus" : ""}
            </small>
          </div>
        </div>
      ))}
      {!!list.length && (
        <small>
          Latest accuracy against earlier attempts. Focus covers the last 30
          days.
        </small>
      )}
      {!!combined.length && (
        <>
          <h2>Combined</h2>
          <p>These results cannot be split by subject.</p>
          {combined.map((m) => (
            <TestRow key={m.id} m={m} />
          ))}
        </>
      )}
    </div>
  );
}
function Attempts({ s }: { s: Analysis }) {
  const exp = experiment(s),
    { latest: m, routes: r, bands } = s;
  return (
    <div className="pm-spread">
      <div>
        {s.full.length > 0 && <MockChart kind="attempts" s={s} />}
        <h2>Attempt sweet spot</h2>
        <p>
          <b>{exp.title}. </b>
          {exp.detail}
        </p>
        <small>{exp.evidence}</small>
        <h2>Attempts per 100 questions</h2>
        {bands.best ? (
          <p>
            Best band, {bands.best.lo}–{bands.best.hi} attempts.
          </p>
        ) : (
          <p>Log at least 3 full papers in each of 2 bands to compare them.</p>
        )}
        {!!bands.list.length && (
          <table>
            <thead>
              <tr>
                <th>Band</th>
                <th>Mocks</th>
                <th>Accuracy</th>
                <th>Mean / 200</th>
              </tr>
            </thead>
            <tbody>
              {bands.list.map((b) => (
                <tr key={b.lo}>
                  <th>
                    {b.lo}–{b.hi}
                  </th>
                  <td>{b.n}</td>
                  <td>{pct(b.accuracy)}</td>
                  <td>{fixed(b.score)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <div>
        <h2>Cost of errors</h2>
        <p>
          {fixed(m.penalty)} marks lost on {m.name}. Leaving one wrong answer
          blank gains {fixed(m.skip)}. Correcting it gains {fixed(m.fix)}.
        </p>
        <h2>Extra attempts</h2>
        {s.scenarios.length ? (
          <>
            <table>
              <caption>Scenarios for {m.name}</caption>
              <thead>
                <tr>
                  <th>Extra</th>
                  <th>1 in 3</th>
                  <th>50:50</th>
                  <th>Usual {pct(s.usual)}</th>
                </tr>
              </thead>
              <tbody>
                {s.scenarios.map((a) => (
                  <tr key={a.n}>
                    <th>{a.n}</th>
                    {a.gains.map((v, i) => (
                      <td key={i}>{v === null ? "—" : signed(v)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <small>
              Average gains in marks. A blind 1 in 4 guess averages zero.
            </small>
          </>
        ) : (
          <p>You attempted every question on {m.name}.</p>
        )}
        {s.paper === "GS" ? (
          <>
            <div className="row between wrap pm-routes">
              <h2>Routes to {s.goal || "a goal"}</h2>
              <GoalButton />
            </div>
            {r ? (
              <>
                <p>
                  {r.attempts
                    ? r.attempts +
                      " attempts at " +
                      pct(r.accuracy) +
                      " accuracy."
                    : "Attempts alone will not reach it."}
                </p>
                <p>
                  {r.correct
                    ? r.correct + " correct in " + r.same + " attempts."
                    : "You also need more attempts to reach this goal."}
                </p>
                <small>
                  Per 100 questions, based on {s.recent.length} recent{" "}
                  {s.recent[0].type} {s.recent.length === 1 ? "mock" : "mocks"}.
                </small>
              </>
            ) : (
              <p>Choose a GS score out of 200 to compare two routes.</p>
            )}
          </>
        ) : (
          <>
            <h2>Clearing CSAT</h2>
            <p>
              {s.fullForm.recent.length
                ? s.fullForm.cleared +
                  " of " +
                  s.fullForm.recent.length +
                  " recent full mocks cleared 66."
                : "Log a full CSAT mock to check your margin over 66."}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
const tabs = ["Trend", "Subjects", "Attempts", "Mocks"] as const;
export default function PrelimsMocks({
  back,
  writing,
}: {
  back: () => void;
  writing: () => void;
}) {
  const { d, modal, open, today } = useApp();
  const [paper, pick] = useState<Paper>(d.mocks.at(-1)?.paper ?? "GS"),
    [days, period] = useState(0);
  const [tab, choose] = useState<(typeof tabs)[number]>("Trend");
  const s = useMemo(
    () => analysis(d, paper, today, days),
    [d, paper, today, days],
  );
  const [arrival, arrive] = useState(s?.latest.id ?? "");
  const reset = () => arrive("");
  const add = (
    <button className="primary" onClick={() => open({ type: "mock" })}>
      <Plus />
      Add mock
    </button>
  );
  return (
    <div className="pm">
      <header className="pagehead">
        <div className="row wrap">
          <h1>Prelims mocks</h1>
          <button onClick={back}>
            <ChartNoAxesColumn />
            Study time
          </button>
          <button onClick={writing}>
            <PenLine />
            Answer writing
          </button>
        </div>
        <div className="row wrap">
          <Tabs
            label="Mock paper"
            options={papers}
            value={paper}
            pick={(p) => {
              reset();
              pick(p);
            }}
          />
          <select
            aria-label="Mock period"
            value={days}
            onChange={(e) => {
              reset();
              period(+e.target.value);
            }}
          >
            {[0, 30, 90, 365].map((n) => (
              <option key={n} value={n}>
                {n ? "Last " + n + " days" : "All time"}
              </option>
            ))}
          </select>
          {s && add}
        </div>
      </header>
      {s ? (
        <>
          <Hero s={s} animate={d.settings.motion ? arrival : ""} />
          <Insights key={paper + days} s={s} />
          <div className="pm-details">
            <div className="row between wrap">
              <Tabs
                label="Mock details"
                options={tabs}
                value={tab}
                pick={choose}
              />
              <small>
                {s.rows.length} {paper} {s.rows.length === 1 ? "mock" : "mocks"}
                {s.scaled ? ", comparisons scaled to 200" : ""}
              </small>
            </div>
            <div key={paper + days + tab}>
              {tab === "Trend" ? (
                <Trend s={s} />
              ) : tab === "Subjects" ? (
                <Subjects s={s} />
              ) : tab === "Attempts" ? (
                <Attempts s={s} />
              ) : (
                <History s={s} />
              )}
            </div>
          </div>
        </>
      ) : (
        <div className="pm-hero pm-empty">
          <div>
            <h2>
              {days
                ? "Choose a wider period or add a " + paper + " mock."
                : "Add your first " +
                  paper +
                  " mock to see how attempts and accuracy shape your score."}
            </h2>
            {add}
          </div>
          <GhostMap />
        </div>
      )}
      {modal?.type === "mock" && (
        <MockDialog
          item={d.mocks.find((m) => m.id === modal.id)}
          saved={(m) => {
            pick(m.paper);
            if (days) period(0);
            arrive(m.id);
          }}
        />
      )}
      {modal?.type === "mockGoal" && <GoalDialog />}
    </div>
  );
}
