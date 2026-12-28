import { useState, useRef } from "react";
import { DayRibbon } from "./DayRibbon.tsx";
import { useApp, Dialog, Measure } from "./ui.tsx";
import {
  add,
  week,
  weekday,
  dates,
  daily,
  focus,
  inRange,
  total,
  subjectName,
  format,
  duration,
  midnight,
  HOUR,
  off,
} from "./model.ts";
import { groups, workTime } from "./analysis.ts";
import { medals, earned } from "./progress.ts";
import { quantile } from "./pace.ts";
import { tone } from "./tones.ts";
import { download } from "./export.ts";
export function WeekReview() {
  const { d, today, rows, open, save } = useApp(),
    [hide, set] = useState(false),
    root = useRef<HTMLDivElement>(null),
    note = useRef<HTMLTextAreaElement>(null);
  const a = week(weekday(today) === 6 ? today : add(today, -7)),
    b = add(a, 6),
    days = dates(a, b),
    f = focus(rows),
    r = inRange(f, a, b),
    map = daily(r),
    top = groups(r, (x) => x.subject)[0],
    best = days.reduce((p, k) =>
      total(map[k] || []) > total(map[p] || []) ? k : p,
    );
  const previous = [1, 2, 3, 4]
    .flatMap((n) => {
      const start = add(a, -7 * n),
        end = add(start, 6);
      return dates(start, end).every((k) => off(d.settings, k))
        ? []
        : [total(inRange(f, start, end))];
    })
    .filter(Boolean);
  const medal = d.settings.game
    ? medals(d, f, today).find(
        (x) => earned(x) && x.on && x.on >= a && x.on <= b,
      )
    : undefined;
  const key = "Week" + a,
    heading = format(a) + " – " + format(b),
    comparison = previous.length
      ? "Usual week " + workTime(quantile(previous))
      : "Your first active week",
    goal = workTime(d.settings.weekly * HOUR) + " next week",
    summary = [
      top && !hide ? subjectName(d, top.key) : "",
      top ? "Best day " + format(best) : "",
      medal?.name,
    ]
      .filter(Boolean)
      .join("   ");
  function image() {
    const canvas = document.createElement("canvas");
    canvas.width = 1600;
    canvas.height = 1200;
    const c = canvas.getContext("2d")!,
      css = getComputedStyle(root.current!),
      token = (k: string) => css.getPropertyValue("--" + k).trim();
    c.fillStyle = token("bg");
    c.fillRect(0, 0, 1600, 1200);
    function print(
      text: string,
      x: number,
      y: number,
      size = 30,
      width = 1400,
    ) {
      c.fillStyle = token("ink");
      c.font = "550 " + size + "px Inter";
      c.fillText(text, x, y, width);
    }
    print("The Stoic    " + heading, 100, 94);
    print(workTime(total(r)), 100, 215, 88, 700);
    print(comparison, 870, 205);
    days.forEach((k, i) => {
      const y = 305 + 82 * i,
        list = map[k] || [],
        start = Math.min(midnight(k) + 6 * HOUR, ...list.map((x) => x.start)),
        end = Math.max(midnight(k) + 22 * HOUR, ...list.map((x) => x.end));
      print(format(k, { weekday: "short" }), 100, y);
      c.fillStyle = token("soft");
      c.fillRect(230, y - 29, 1050, 30);
      list.forEach((x) => {
        c.fillStyle = x.subject ? tone(d, x.subject) : token("fill");
        c.beginPath();
        c.roundRect(
          230 + (1050 * (x.start - start)) / (end - start),
          y - 29,
          (1050 * (x.end - x.start)) / (end - start),
          30,
          7,
        );
        c.fill();
      });
      print(duration(total(list)), 1320, y, 29, 185);
    });
    print(summary, 100, 907, 38);
    if (!hide) print(note.current?.value || "", 100, 997);
    print(goal, 100, 1100, 42);
    canvas.toBlob((blob) => {
      if (blob) download("week-" + a + ".png", blob, "image/png");
    });
  }
  return (
    <Dialog name="Week in review" wide>
      <div className="review" ref={root}>
        <p>{heading}</p>
        <strong className="heroic">
          <Measure value={duration(total(r))} />
        </strong>
        <p>{comparison}</p>
        {days.map((k) => (
          <div key={k} className="row">
            <small>{format(k, { weekday: "short" })}</small>
            <DayRibbon date={k} rows={map[k] || []} />
            <b>{duration(total(map[k] || []))}</b>
          </div>
        ))}
        <p>{summary}</p>
        <label>
          Weekly reflection
          <textarea
            ref={note}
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
        </label>
        <div className="row between wrap">
          <strong>{goal}</strong>
          <button onClick={() => open({ type: "targets" })}>Edit goals</button>
        </div>
        <div className="row between wrap">
          <label>
            <input
              type="checkbox"
              checked={hide}
              onChange={(e) => set(e.target.checked)}
            />{" "}
            Hide subject names and reflection
          </label>
          <button className="primary" onClick={image}>
            Save as image
          </button>
        </div>
      </div>
    </Dialog>
  );
}
