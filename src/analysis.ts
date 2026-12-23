import {
  day,
  daily,
  dates,
  add,
  week,
  MIN,
  HOUR,
  total,
  focus,
  duration,
  percent,
  share,
  inRange,
  subjectName,
  type Data,
  type Entry,
} from "./model.ts";
export function period(range: string, today: string, first: string) {
  const year = today.slice(0, 4);
  const from: Record<string, string> = {
    Today: today,
    Yesterday: add(today, -1),
    Week: week(today),
    Month: today.slice(0, 7) + "-01",
    Quarter:
      year +
      "-" +
      String(Math.floor((+today.slice(5, 7) - 1) / 3) * 3 + 1).padStart(
        2,
        "0",
      ) +
      "-01",
    Year: year + "-01-01",
    "All time": first,
  };
  return [from[range], range === "Yesterday" ? add(today, -1) : today];
}
// Only include days on or after the reporting cutoff in averages and comparisons.
export function reportingPeriod(from: string, to: string, since: number) {
  const cutoff = since ? day(since) : "";
  return {
    from: from && from < cutoff ? cutoff : from,
    to,
    beforeCutoff: !!to && !!cutoff && to < cutoff,
  };
}
export function hours(rows: Entry[]) {
  const matrix = Array.from({ length: 7 }, () =>
    Array.from({ length: 24 }, () => [] as Entry[]),
  );
  for (const x of rows)
    for (let start = x.start; start < x.end;) {
      const t = new Date(start),
        h = t.getHours(),
        end = Math.min(
          x.end,
          start +
            HOUR -
            t.getMinutes() * MIN -
            t.getSeconds() * 1000 -
            t.getMilliseconds(),
        );
      matrix[(t.getDay() + 6) % 7][h].push({ ...x, start, end });
      start = end;
    }
  return matrix;
}
export function groups(rows: Entry[], by: (x: Entry) => string) {
  const result = new Map<string, Entry[]>();
  for (const x of rows) {
    const k = by(x);
    if (!result.has(k)) result.set(k, []);
    result.get(k)!.push(x);
  }
  return Array.from(result, ([key, items]) => ({
    key,
    items,
    n: total(items),
  })).sort((a, b) => b.n - a.n);
}
export function insights(d: Data, rows: Entry[], from: string, to: string) {
  const r = focus(inRange(rows, from, to)),
    n = total(r),
    out: string[] = [];
  if (n < MIN)
    return ["Record a minute of focus to see your study patterns here."];
  const m = hours(r),
    slots = Array.from({ length: 24 }, (_, i) => total(m.flatMap((a) => a[i]))),
    h = slots.indexOf(Math.max(...slots));
  const days = dates(from, to),
    studied = Object.values(daily(r)).filter((x) => total(x) >= MIN).length;
  out.push(
    "Most recorded focus was between " +
      h +
      ":00 and " +
      (h + 1) +
      ":00 (" +
      duration(slots[h]) +
      ").",
  );
  if (days.length >= 7) {
    const totals = m.map((a) => total(a.flat())),
      best = totals.indexOf(Math.max(...totals));
    out.push(
      [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
        "Sunday",
      ][best] +
        " had the most focus time (" +
        duration(totals[best]) +
        ").",
    );
  }
  if (days.length > 1)
    out.push(
      "You studied for at least a minute on " +
        studied +
        " of " +
        days.length +
        " days.",
    );
  const subjects = groups(r, (x) => x.subject);
  if (subjects.length >= 2) {
    const last = subjects.at(-1)!;
    out.push(
      subjectName(d, last.key) +
        " accounted for " +
        share(last.n, n) +
        "% of focus time." +
        (last.n / n < 0.1
          ? " Consider a review block if this subject is a priority."
          : ""),
    );
  }
  const prior = total(
    focus(inRange(rows, add(from, -days.length), add(from, -1))),
  );
  if (prior)
    out.push(
      "Focus time changed by " +
        (n >= prior ? "+" : "") +
        percent(n - prior, prior) +
        "% compared with the previous " +
        days.length +
        " days.",
    );
  return out;
}
