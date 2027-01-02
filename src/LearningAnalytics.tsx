import { useMemo, useState } from "react";
import { add, day, format, duration, percent, subjectName } from "./model";
import { period } from "./analysis";
import { coverage, neglected, type Knowledge } from "./revision";
import { activity, breakdown, outlook, recency } from "./learning";
import { useApp, Check } from "./ui";
import { tone } from "./tones";

export default function Insights({ list }: { list: Knowledge[] }) {
  const { d, today, open } = useApp();
  const [range, pick] = useState("Last 30 days"),
    [a, start] = useState(add(today, -29)),
    [b, end] = useState(today),
    [history, all] = useState(false);
  const [kind, group] = useState<"project" | "subject">("subject"),
    [limit, more] = useState(12);
  const active = useMemo(() => list.filter((k) => k.active), [list]);
  const items = history ? list : active;
  const [from, to] =
    range === "Custom"
      ? [a, b]
      : period(
          range,
          today,
          day(items.reduce((n, k) => Math.min(n, k.first), Date.now())),
        );
  const data = useMemo(
    () =>
      from && to && from <= to && to <= today
        ? activity(d, items, from, to)
        : null,
    [from, to, d, items, today],
  );
  const overall = coverage(active, today);
  const bySubject = useMemo(() => breakdown(items, "subject"), [items]);
  const rows = useMemo(() => breakdown(active, kind), [active, kind]);
  const quiet = useMemo(
    () =>
      active.filter((k) => neglected(k, today)).sort((a, b) => a.last - b.last),
    [active, today],
  );
  const top = Math.max(
    1,
    ...(data?.bands.map((x) => Math.max(x.actual, x.expected)) ?? []),
  );
  return (
    <div className="rev-insights">
      <section>
        <div className="row between wrap">
          <h2>Learning and revision</h2>
          <select
            aria-label="Activity period"
            value={range}
            onChange={(e) => pick(e.target.value)}
          >
            {[
              "Today",
              "Week",
              "Month",
              "Year",
              "Last 7 days",
              "Last 30 days",
              "All time",
              "Custom",
            ].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </div>
        <div className="row wrap between">
          <Check
            name="Include inactive and archived history"
            value={history}
            on={all}
          />
          {range === "Custom" && (
            <div className="row wrap">
              <input
                aria-label="Start date"
                type="date"
                max={today}
                value={a}
                onChange={(e) => start(e.target.value)}
              />
              <input
                aria-label="End date"
                type="date"
                value={b}
                max={today}
                onChange={(e) => end(e.target.value)}
              />
            </div>
          )}
        </div>
        {!data ? (
          <p>Choose a valid date range through today.</p>
        ) : !data.studied ? (
          <p>No study in this period.</p>
        ) : (
          <>
            <div className="rev-ledger">
              <div>
                <b>{duration(data.learned)}</b>
                <small>Learning</small>
              </div>
              <div>
                <b>{duration(data.revised)}</b>
                <small>Revision</small>
              </div>
              <div>
                <b>{percent(data.revised, data.revised + data.learned)}%</b>
                <small>Revision share</small>
              </div>
            </div>
            <ActivityChart key={from + to} data={data} />
            <div className="rev-growth">
              <h3>Knowledge growth</h3>
              <span>{data.created} new topics</span>
              <span>{data.studied} studied</span>
              <span>{data.revisited} revisited</span>
              <span>{data.subjects} subjects</span>
            </div>
            <details>
              <summary>
                Revision intervals · {data.early} early, {data.onTime} on date,{" "}
                {data.late} later
              </summary>
              <div className="rev-distribution">
                <small>Gap</small>
                <small>Actual / suggested</small>
                <small>Count</small>
                {data.bands.map((v, i) => (
                  <div key={v.max}>
                    <span>
                      {
                        [
                          "1",
                          "2–3",
                          "4–7",
                          "8–15",
                          "16–30",
                          "31–60",
                          "61–90",
                          "91+",
                        ][i]
                      }
                      d
                    </span>
                    <div>
                      <i style={{ width: (v.actual / top) * 100 + "%" }} />
                      <i style={{ width: (v.expected / top) * 100 + "%" }} />
                    </div>
                    <small>
                      {v.actual} / {v.expected}
                    </small>
                  </div>
                ))}
              </div>
              <small>
                Days since initial learning or the previous qualifying revision.
              </small>
            </details>
          </>
        )}
      </section>
      <div className="rev-pair">
        <section>
          <div className="row between wrap">
            <h2>Coverage · {overall.label}</h2>
            <select
              aria-label="Coverage by"
              value={kind}
              onChange={(e) => group(e.target.value as typeof kind)}
            >
              <option value="subject">Subject</option>
              <option value="project">Exam</option>
            </select>
          </div>
          <small>
            {overall.covered} of {overall.eligible} eligible topics reviewed on
            time
          </small>
          {rows.slice(0, limit).map(({ id, items }) => {
            const c = coverage(items, today);
            return (
              <div className="rev-coverage" key={id}>
                <span>
                  {kind === "subject"
                    ? subjectName(d, id)
                    : d.projects.find((p) => p.id === id)?.name || "No exam"}
                </span>
                <small>
                  {c.covered} / {c.eligible}
                </small>
                <b>{c.label}</b>
                <div>
                  <i
                    style={{
                      width: c.eligible ? c.label : "0%",
                      background:
                        kind === "subject" ? tone(d, id) : "var(--pine)",
                    }}
                  />
                </div>
              </div>
            );
          })}
          {rows.length > limit && (
            <button onClick={() => more(limit + 20)}>More results</button>
          )}
        </section>
        <section>
          <h2>Last study</h2>
          <small>Topics by age in days</small>
          <div className="rev-map">
            <span />
            {["Today", "1–7", "8–30", "31–90", "91+"].map((x) => (
              <small key={x}>{x}</small>
            ))}
            {bySubject.slice(0, limit).map(({ id, items }) => (
              <div key={id}>
                <span>{subjectName(d, id)}</span>
                {recency(items, today).map((n, i) => (
                  <b
                    key={i}
                    style={{
                      background: n
                        ? "color-mix(in srgb, var(" +
                          (i > 2 ? "--ember" : "--ice") +
                          ") " +
                          (12 + Math.round(26 * Math.sqrt(n / items.length))) +
                          "%,var(--card))"
                        : undefined,
                    }}
                  >
                    {n || "–"}
                  </b>
                ))}
              </div>
            ))}
          </div>
          {bySubject.length > limit && (
            <button onClick={() => more(limit + 20)}>More subjects</button>
          )}
        </section>
      </div>
      <Forecast list={active} />
      <section>
        <h2>Worth another look</h2>
        <small>At least one hour studied and 30 days since last focus</small>
        {quiet.length ? (
          quiet.slice(0, limit).map((k) => (
            <button
              key={k.id}
              className="plain rev-quiet"
              onClick={() => open({ type: "knowledge", id: k.id })}
            >
              {k.name}
              <small>
                {duration(k.total)} · {format(day(k.last - 1))}
              </small>
            </button>
          ))
        ) : (
          <p>No active topics in this range.</p>
        )}
        {quiet.length > limit && (
          <button onClick={() => more(limit + 20)}>More topics</button>
        )}
      </section>
    </div>
  );
}
function ActivityChart({ data }: { data: ReturnType<typeof activity> }) {
  const [index, show] = useState(data.series.length - 1);
  const [growth, mode] = useState(false);
  const series = data.series.map((x) => ({
    ...x,
    a: growth ? x.newTopics : x.learn,
    b: growth ? x.returning.size : x.review,
  }));
  const max = Math.max(1, ...series.map((x) => Math.max(x.a, x.b)));
  const x = series[index];
  const label = (item: typeof x) =>
    format(item.from) +
    (item.to !== item.from ? " – " + format(item.to) : "") +
    " · " +
    (growth
      ? item.a +
        " new, " +
        item.b +
        " revisited, " +
        item.subjects.size +
        " subjects"
      : duration(item.a) +
        " learning, " +
        duration(item.b) +
        " revision (" +
        percent(item.b, item.a + item.b) +
        "%)");
  return (
    <>
      <div className="row between wrap">
        <small aria-live="polite">{label(x)}</small>
        <button onClick={() => mode(!growth)}>
          {growth ? "Show time" : "Show growth"}
        </button>
      </div>
      <div className="rev-bars mirror">
        {series.map((item, i) => (
          <button
            key={item.from}
            data-tip={label(item)}
            aria-label={label(item)}
            onFocus={() => show(i)}
            onMouseEnter={() => show(i)}
            onClick={() => show(i)}
            aria-pressed={i === index}
          >
            <i style={{ height: (100 * item.a) / max + "%" }} />
            <i style={{ height: (100 * item.b) / max + "%" }} />
          </button>
        ))}
      </div>
      <div className="row between wrap">
        <small>{format(series[0].from)}</small>
        <small className="rev-key">
          {growth ? "New" : "Learning"}
          <span />
          {growth ? "Revisited" : "Revision"}
        </small>
        <small>{format(series.at(-1)!.to)}</small>
      </div>
    </>
  );
}
function Forecast({ list }: { list: Knowledge[] }) {
  const { today, open } = useApp();
  const [span, change] = useState(7),
    [index, pick] = useState(0);
  const days = useMemo(() => outlook(list, today, span), [list, today, span]);
  const max = Math.max(1, ...days.map((x) => x.items.length)),
    known = days.reduce((n, x) => n + x.known, 0);
  const selected = days[index];
  return (
    <section>
      <div className="row between wrap">
        <h2>Revision outlook</h2>
        <select
          aria-label="Forecast horizon"
          value={span}
          onChange={(e) => {
            pick(0);
            change(+e.target.value);
          }}
        >
          {[7, 15, 30].map((n) => (
            <option key={n} value={n}>
              Next {n} days
            </option>
          ))}
        </select>
      </div>
      <small>
        {days.reduce((n, x) => n + x.items.length, 0)} suggestions ·{" "}
        {known
          ? "~" +
            duration(days.reduce((n, x) => n + x.ms, 0)) +
            " across " +
            known +
            " with estimates"
          : "No estimates yet"}{" "}
        · Scheduled dates excluded
      </small>
      <div className="rev-bars forecast">
        {days.map((x, i) => (
          <button
            key={x.date}
            aria-pressed={i === index}
            aria-label={
              format(x.date) + " · " + x.items.length + " suggestions"
            }
            onClick={() => pick(i)}
            onFocus={() => pick(i)}
          >
            <b
              data-tip={
                format(x.date) + " · " + x.items.length + " suggestions"
              }
              style={{ "--load": x.items.length / max } as React.CSSProperties}
            >
              {x.items.length}
            </b>
          </button>
        ))}
      </div>
      <div className="row between">
        <small>{format(days[0].date)}</small>
        <b>
          {format(selected.date)} · {selected.items.length} topics
        </b>
        <small>{format(days.at(-1)!.date)}</small>
      </div>
      <div className="row wrap">
        {selected.items.slice(0, 8).map((k) => (
          <button
            key={k.id}
            onClick={() => open({ type: "knowledge", id: k.id })}
          >
            {k.name}
            {k.estimate ? " ~" + duration(k.estimate) : ""}
          </button>
        ))}
      </div>
    </section>
  );
}
