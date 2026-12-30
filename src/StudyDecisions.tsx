import { useMemo } from "react";
import { useApp } from "./ui";
import {
  add,
  weekday,
  pad,
  off,
  newTask,
  duration,
  percent,
  type Entry,
} from "./model";
import { studyRange, type StudyReport, type StudyFilter } from "./analysis";

export function Observations({
  report,
  one = false,
}: {
  report: StudyReport;
  one?: boolean;
}) {
  const { d, open, go, today, now } = useApp(),
    x = report.detail!;
  const lines: { text: string; action: string; run: () => void }[] = [];
  if (x.ready.length) {
    const due = x.overdue.length ? x.overdue : x.ready;
    lines.push({
      text:
        due.length +
        (due.length === 1 ? " topic is " : " topics are ") +
        (x.overdue.length ? "overdue." : "due today."),
      action: "Open first review",
      run: () => open({ type: "knowledge", id: due[0].id }),
    });
  }
  for (const unit of ["hour", "weekday"] as const) {
    const { peak, quality } = x.patterns[unit];
    const label = (i: number) =>
      unit === "hour"
        ? pad(i) + ":00"
        : [
            "Monday",
            "Tuesday",
            "Wednesday",
            "Thursday",
            "Friday",
            "Saturday",
            "Sunday",
          ][i];
    const best = quality?.best ?? peak;
    if (!best) continue;
    const describe = (s: typeof best) =>
      label(s.i) + " · " + s.score.toFixed(1) + "/3 (" + s.rated + " ratings)";
    const activity = peak
      ? label(peak.i) +
        " · " +
        duration(peak.n) +
        " over " +
        peak.days +
        " days"
      : "";
    const text = quality
      ? (activity ? "Most time at " + activity + ". " : "") +
        "Reported focus by start " +
        unit +
        " — " +
        describe(best) +
        " vs " +
        describe(quality.other) +
        "."
      : "Most time · " + activity + ".";
    const at = unit === "hour" ? label(best.i) : "";
    const date = Array.from({ length: 35 }, (_, i) => add(today, i)).find(
      (k) =>
        !off(d.settings, k) &&
        (unit === "hour"
          ? Date.parse(k + "T" + at) > now
          : weekday(k) === best.i && k > today),
    );
    if (date)
      lines.push({
        text,
        action: "Plan " + label(best.i),
        run: () => open({ type: "task", task: { ...newTask(date), at } }),
      });
  }
  if (!lines.length) {
    const rated = x.patterns.rated;
    if (!report.n)
      lines.push({
        text: "No focus recorded in this period.",
        action: "Open Focus",
        run: () => go("Focus Studio"),
      });
    else if (!rated)
      lines.push({
        text: "No ratings yet. Rate a session to compare study times.",
        action: "Review sessions",
        run: () =>
          open({ type: "sessions", rows: report.f, text: "Study sessions" }),
      });
    else
      lines.push({
        text:
          rated +
          " rated " +
          (rated === 1 ? "session" : "sessions") +
          " · No clear timing pattern yet.",
        action: "See study history",
        run: () => go("Time log"),
      });
  }
  return (
    <div className="decisions">
      {lines.slice(0, one ? 1 : 3).map((l) => (
        <div key={l.action} className="row between wrap line">
          <span>{l.text}</span>
          <button onClick={l.run}>{l.action}</button>
        </div>
      ))}
    </div>
  );
}

export function Decisions({
  report,
  filters,
}: {
  report: StudyReport;
  filters?: StudyFilter;
}) {
  const { open } = useApp(),
    x = report.detail;
  if (!x) return null;
  return (
    <section className="insights">
      <div className="row between wrap">
        <h2>Study insights</h2>
        <button
          className="screen"
          onClick={() =>
            open({
              type: "weekReview",
              date: report.to,
              from: report.from,
              filters,
            })
          }
        >
          Replay period
        </button>
      </div>
      <Observations report={report} />
      <details>
        <summary>Focus &amp; consistency</summary>
        <dl className="study-ledger">
          {[
            [
              "Actual / planned",
              duration(report.n) +
                " / " +
                (x.plan ? duration(x.plan) : "No timed plan"),
            ],
            [
              "Scheduled days studied",
              x.scheduled ? x.attended + " / " + x.scheduled : "Rest",
            ],
            [
              "Typical block · median",
              x.median === null ? "—" : duration(x.median),
            ],
            [
              "Longest uninterrupted",
              x.longest === null ? "—" : duration(x.longest),
            ],
            ["Pauses / active hour", x.rate?.toFixed(2) ?? "—"],
            ["Paused", x.measured || x.paused ? duration(x.paused) : "—"],
            ["Interruptions logged", x.interruptions],
            ["Break time", duration(x.breakTime)],
            [
              "Timed targets reached",
              x.targets
                ? percent(x.met, x.targets) + "% · " + x.met + " / " + x.targets
                : "—",
            ],
            ["Reviews completed", x.reviews.length],
            [
              "Review queue now",
              x.ready.length + " due · " + x.overdue.length + " overdue",
            ],
          ].map(([name, value]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <p>
          {x.measured} of {report.figures.sessions} sessions with timer detail.
          Manual and older entries add study time without pause or target
          estimates. A dash means unavailable. Targets use complete,
          fixed-length timers. Interruptions are logged distractions.
        </p>
        <p>
          Plans use current timed calendar blocks. Consistency excludes rest and
          away days. Quality compares start times with at least five ratings
          across three days each.
        </p>
      </details>
    </section>
  );
}

export function Insights({
  from,
  to,
  rows,
}: {
  from: string;
  to: string;
  rows: Entry[];
}) {
  const { d, today, now } = useApp();
  const report = useMemo(
    () => studyRange(d, rows, today, from, to, {}, now),
    [d, today, from, to, Math.floor(now / 60000)],
  );
  return <Decisions report={report} />;
}
