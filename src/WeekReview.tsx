import { useEffect, useMemo, useRef, useState } from "react";

import { useApp, Dialog, Tabs } from "./ui";
import {
  add,
  week,
  weekday,
  total,
  format,
  duration,
  day,
  midnight,
  clock,
  time,
  subjectName,
  share,
} from "./model";
import { navigate } from "./Charts";
import { groups, studyRange, series, validDates } from "./analysis";
import { tone } from "./tones";
import { download } from "./export";
import { useMedia } from "./Landscape";
import { Observations } from "./StudyDecisions";

const chapters = [
  "Study blocks",
  "Subject balance",
  "Milestones",
  "Review progress",
  "Next step",
];
export function WeekReview() {
  const { d, rows, today, now, modal, open, save, go } = useApp();
  const [scale, setScale] = useState(
      modal?.from ? "Range" : modal?.text || "Week",
    ),
    [date, pick] = useState(
      modal?.date ?? (weekday(today) === 6 ? today : add(today, -7)),
    ),
    [step, seek] = useState(0),
    [playing, play] = useState(false),
    [hide, setHide] = useState(true),
    root = useRef<HTMLDivElement>(null);
  const reduced =
    useMedia("(prefers-reduced-motion: reduce)") || !d.settings.motion;
  const report = useMemo(() => {
    const k = validDates(date, date) && date <= today ? date : today;
    let a = k,
      b = k;
    if (scale === "Range") {
      a = modal!.from!;
      b = modal!.date!;
    }
    if (scale === "Week") {
      a = week(k);
      b = add(a, 6);
    }
    if (scale === "Month") {
      a = k.slice(0, 7) + "-01";
      b = add(add(a, 32).slice(0, 7) + "-01", -1);
    }
    if (scale === "Year") {
      a = k.slice(0, 4) + "-01-01";
      b = k.slice(0, 4) + "-12-31";
      const first = day(
        rows.reduce(
          (n, e) => (e.kind === "Focus" ? Math.min(n, e.start) : n),
          midnight(today),
        ),
      );
      if (first > a && first <= b) a = first;
    }
    return studyRange(
      d,
      rows,
      today,
      a,
      b > today ? today : b,
      modal?.filters,
      now,
      scale === "Week",
    );
  }, [d, today, date, scale, modal, Math.floor(now / 60000)]);
  const { from: a, to: b, days, f, n, map, figures, detail: x } = report;
  const short = days.length <= 7,
    unit = days.length > 730 ? "Year" : days.length > 45 ? "Month" : "Day";
  const heading = a === b ? a : a + " – " + b;
  const key = "Week" + week(date || today);
  function skip(i: number) {
    play(false);
    seek(i);
  }
  useEffect(() => {
    if (!playing || reduced || !x || step === chapters.length - 1) {
      play(false);
      return;
    }
    const id = setTimeout(
      () => seek((i) => Math.min(i + 1, chapters.length - 1)),
      5500,
    );
    return () => clearTimeout(id);
  }, [step, playing, reduced, !!x]);
  function image() {
    if (!x) return;
    const canvas = document.createElement("canvas");
    canvas.width = 1600;
    canvas.height = 1080;
    const c = canvas.getContext("2d")!,
      css = getComputedStyle(root.current!),
      token = (k: string) => css.getPropertyValue("--" + k).trim();
    c.fillStyle = token("bg");
    c.fillRect(0, 0, 1600, 1080);
    function print(
      text: string,
      y: number,
      size = 36,
      left = 100,
      width = 1400,
    ) {
      c.fillStyle = token("ink");
      c.font = "550 " + size + "px Inter, sans-serif";
      c.fillText(text, left, y, width);
    }
    print("The Stoic    " + heading, 94);
    print(duration(n), 215, 88);
    print(
      figures.studied + " active days   ·   " + figures.sessions + " sessions",
      205,
      38,
      755,
      740,
    );
    if (short) {
      print("Local time     00:00 – 24:00", 292, 28);
      days.forEach((k, i) => {
        const start = midnight(k),
          span = midnight(add(k, 1)) - start,
          y = 343 + 57 * i;
        print(format(k), y, 28);
        c.fillStyle = token("soft");
        c.fillRect(250, y - 25, 1030, 25);
        const items = map[k] ?? [];
        for (const e of items) {
          c.fillStyle = e.subject ? tone(d, e.subject) : token("ice");
          c.fillRect(
            250 + (1030 * (e.start - start)) / span,
            y - 25,
            (1030 * (e.end - e.start)) / span,
            25,
          );
        }
        print(duration(total(items)), y, 28, 1320, 180);
      });
    } else {
      const points = series(f, days, unit, "Bars"),
        max = Math.max(1, ...points.map((p) => p.n)),
        w = 1400 / points.length;
      print(
        "Focus by " + unit.toLowerCase() + "    ·    0 – " + duration(max),
        320,
      );
      points.forEach((p, i) => {
        const h = (330 * p.n) / max;
        c.fillStyle = token("ice");
        c.fillRect(100 + i * w, 705 - h, 0.85 * w, h);
        if (i % Math.ceil(points.length / 10) === 0)
          print(
            unit === "Year" ? p.k.slice(0, 4) : format(p.k),
            750,
            24,
            100 + i * w,
            120,
          );
      });
    }
    print(
      x.reviews.length +
        " reviews completed    ·    " +
        figures.bestStreak +
        " day streak",
      860,
      42,
    );
    if (!hide && x.subjects[0])
      print(
        subjectName(d, x.subjects[0].key) + "    " + duration(x.subjects[0].n),
        967,
      );
    canvas.toBlob((blob) => {
      if (blob) download("study-" + a + ".png", blob, "image/png");
    });
  }
  return (
    <Dialog name="Study replay" wide>
      <div className="review" ref={root}>
        <div className="row wrap between">
          <Tabs
            label="Replay period"
            value={scale}
            options={[
              "Day",
              "Week",
              "Month",
              "Year",
              ...(modal?.from ? ["Range"] : []),
            ]}
            pick={(v) => {
              setScale(v);
              skip(0);
            }}
          />
          {scale !== "Range" && (
            <input
              type="date"
              aria-label="Date in replay"
              max={today}
              value={date}
              onChange={(e) => {
                if (e.target.value && e.target.value <= today) {
                  pick(e.target.value);
                  skip(0);
                }
              }}
            />
          )}
        </div>
        <small>
          {heading}
          {modal?.filters && Object.values(modal.filters).some(Boolean)
            ? " · Filtered"
            : ""}
        </small>
        {!x ? (
          <p>Choose dates after your reporting reset.</p>
        ) : (
          <>
            <div className="row wrap transport">
              {!reduced && (
                <button
                  className="primary"
                  onClick={() => {
                    if (step === 4) seek(0);
                    play(!playing);
                  }}
                >
                  {playing ? "Pause" : "Play"}
                </button>
              )}
              <button disabled={!step} onClick={() => skip(step - 1)}>
                Back
              </button>
              <input
                aria-label="Replay chapter"
                aria-valuetext={chapters[step]}
                type="range"
                min={0}
                max={4}
                value={step}
                onChange={(e) => skip(+e.target.value)}
              />
              <button onClick={() => skip(step === 4 ? 0 : step + 1)}>
                {step === 4 ? "Restart" : "Next"}
              </button>
            </div>
            <div
              key={step}
              className="replay-stage"
              onFocus={() => play(false)}
            >
              <h2 aria-live="polite">
                {step + 1} / 5 · {chapters[step]}
              </h2>
              {step === 0 && (
                <>
                  <strong className="heroic">{duration(n)}</strong>
                  {!n ? (
                    <p>
                      No focus in this period. Choose a different date to see
                      your study blocks.
                    </p>
                  ) : short ? (
                    <div className="replayBook" onKeyDown={navigate}>
                      {days.flatMap((k) =>
                        (map[k] || []).map((e) => (
                          <button
                            className="hit"
                            key={k + e.id}
                            onClick={() =>
                              open({
                                type: "sessions",
                                rows: [e],
                                date: k,
                                text: format(k),
                              })
                            }
                          >
                            <span>{format(k)}</span>
                            <small>
                              {time(e.start)} – {time(e.end)} ·{" "}
                              {subjectName(d, e.subject)}
                            </small>
                            <b>{duration(e.end - e.start)}</b>
                          </button>
                        )),
                      )}
                    </div>
                  ) : (
                    <div className="replayBook">
                      {series(f, days, short ? "Day" : unit, "Bars").map(
                        ({ k, n, r }) => (
                          <button
                            key={k}
                            onClick={() =>
                              open({ type: "sessions", rows: r, text: k })
                            }
                          >
                            <span>
                              {unit === "Year"
                                ? k.slice(0, 4)
                                : unit === "Month"
                                  ? format(k, {
                                      month: "short",
                                      year: "numeric",
                                    })
                                  : format(k)}
                            </span>
                            <small>
                              {groups(r, (e) => e.subject)
                                .map(
                                  (x) =>
                                    subjectName(d, x.key) + " " + duration(x.n),
                                )
                                .join(" · ")}
                            </small>
                            <b>{duration(n)}</b>
                          </button>
                        ),
                      )}
                    </div>
                  )}
                  {!!n && (
                    <button
                      onClick={() =>
                        open({ type: "sessions", rows: f, text: heading })
                      }
                    >
                      View sessions
                    </button>
                  )}
                </>
              )}
              {step === 1 && (
                <>
                  {!n && <p>No subjects recorded in this period.</p>}
                  {x.subjects.slice(0, 7).map((s) => (
                    <button
                      key={s.key}
                      className="balance-row"
                      onClick={() =>
                        open({
                          type: "sessions",
                          rows: s.items,
                          text: subjectName(d, s.key),
                        })
                      }
                    >
                      <span>{subjectName(d, s.key)}</span>
                      <small>
                        {new Set(s.items.map((e) => e.group)).size} sessions
                      </small>
                      <b>
                        {clock(s.n)} · {share(s.n, n)}%
                      </b>
                    </button>
                  ))}
                  {x.subjects.length > 7 && (
                    <button
                      onClick={() =>
                        open({ type: "sessions", rows: f, text: heading })
                      }
                    >
                      All {x.subjects.length} subjects
                    </button>
                  )}
                </>
              )}
              {step === 2 && (
                <>
                  <strong className="heroic">
                    {figures.studied} active{" "}
                    {figures.studied === 1 ? "day" : "days"}
                  </strong>
                  <p>
                    {figures.bestStreak} day best streak in this period ·{" "}
                    {x.attended} of {x.scheduled} scheduled days studied
                  </p>
                  <p>
                    {x.longest
                      ? "Longest uninterrupted block · " + duration(x.longest)
                      : "Uninterrupted time unavailable"}
                  </p>
                  <p>
                    {x.plan
                      ? duration(x.plan) +
                        " planned · " +
                        duration(n) +
                        " recorded"
                      : "No timed plan in this period."}
                  </p>
                  {!!x.scheduled && (
                    <span
                      className="bar"
                      role="img"
                      aria-label={
                        x.attended +
                        " of " +
                        x.scheduled +
                        " scheduled days studied"
                      }
                    >
                      <span
                        style={{
                          width: (100 * x.attended) / x.scheduled + "%",
                          background: "var(--pine)",
                        }}
                      />
                    </span>
                  )}
                  {report.comparison && !!figures.previous && (
                    <small>
                      Previous{" "}
                      {days.length === 1 ? "day" : days.length + " days"} ·{" "}
                      {report.comparison.from} – {report.comparison.to}
                      {report.comparison.until
                        ? " through " + report.comparison.until
                        : ""}{" "}
                      · {duration(figures.previous)}
                    </small>
                  )}
                  <button onClick={() => open({ type: "targets" })}>
                    Edit goals
                  </button>
                </>
              )}
              {step === 3 && (
                <>
                  <strong className="heroic">
                    {x.reviews.length} completed
                  </strong>
                  <p>
                    {x.ready.length} due now · {x.overdue.length} overdue
                  </p>
                  {x.reviews
                    .slice()
                    .sort((a, b) => b.e.end - a.e.end)
                    .slice(0, 4)
                    .map(({ k, e }) => (
                      <button
                        key={k.id + e.group}
                        onClick={() => open({ type: "knowledge", id: k.id })}
                      >
                        {format(e.date)} · {k.name}
                      </button>
                    ))}
                  <button onClick={() => go("Revision")}>
                    Open review queue
                  </button>
                </>
              )}
              {step === 4 && <Observations report={report} one />}
            </div>
            <div className="row wrap between">
              <label>
                <input
                  type="checkbox"
                  checked={hide}
                  onChange={(e) => setHide(e.target.checked)}
                />{" "}
                Hide subject names
              </label>
              <button onClick={image}>Save as image</button>
            </div>
            <small>Images stay local and omit notes and task names.</small>
            {scale === "Week" && (
              <details
                key={key}
                onToggle={(e) => {
                  if (e.currentTarget.open) play(false);
                }}
              >
                <summary>Weekly reflection</summary>
                <textarea
                  aria-label="Weekly reflection"
                  defaultValue={d.journal[key]}
                  onBlur={(e) => {
                    const text = e.target.value;
                    if (text !== (d.journal[key] || ""))
                      void save((v) => {
                        if (text) v.journal[key] = text;
                        else delete v.journal[key];
                      }, "Reflection saved");
                  }}
                />
              </details>
            )}
          </>
        )}
      </div>
    </Dialog>
  );
}
