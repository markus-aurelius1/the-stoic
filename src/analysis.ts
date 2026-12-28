import { awayOn, off } from "./model.ts";
import { since, available } from "./management.ts";
import {
  day,
  weekday,
  tagsOf,
  streak,
  count,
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
    "Last 7 days": add(today, -6),
    "Last 30 days": add(today, -29),
    "Last 90 days": add(today, -89),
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
export type Session = {
  key: string;
  group: string;
  subject: string;
  first: Entry;
  rows: Entry[];
  ids: string[];
  start: number;
  end: number;
  n: number;
  pauses: number;
};
export function sessions(rows: Entry[]): Session[] {
  const map = new Map<string, Entry[]>();
  for (const x of rows) {
    const k = x.group + "\u0000" + x.subject;
    if (!map.has(k)) map.set(k, []);
    map.get(k)!.push(x);
  }
  return Array.from(map, ([key, list]) => {
    const r = list.sort((a, b) => a.start - b.start);
    let end = r[0].end,
      pauses = 0;
    for (const x of r.slice(1)) {
      // Compare with the running maximum end so midnight, hour and range cuts that touch are not pauses.
      if (x.start > end) pauses++;
      end = Math.max(end, x.end);
    }
    return {
      key,
      group: r[0].group,
      subject: r[0].subject,
      first: r[0],
      rows: r,
      ids: r.length === 1 ? [r[0].id] : [...new Set(r.map((x) => x.id))],
      start: r[0].start,
      end,
      n: total(r),
      pauses,
    };
  });
}
export const order = (list: Session[], sort: string) =>
  [...list].sort((a, b) =>
    sort === "Longest"
      ? b.n - a.n
      : sort === "Oldest"
        ? a.start - b.start
        : b.start - a.start,
  );
export function bySubject(list: Session[], sort = "Longest") {
  const map = new Map<string, Session[]>();
  for (const s of list) {
    if (!map.has(s.subject)) map.set(s.subject, []);
    map.get(s.subject)!.push(s);
  }
  const at = (items: Session[], f: (...n: number[]) => number) =>
    f(...items.map((s) => s.start));
  return Array.from(map, ([key, items]) => ({
    key,
    items,
    n: items.reduce((n, s) => n + s.n, 0),
  })).sort((a, b) =>
    sort === "Newest"
      ? at(b.items, Math.max) - at(a.items, Math.max)
      : sort === "Oldest"
        ? at(a.items, Math.min) - at(b.items, Math.min)
        : b.n - a.n,
  );
}
export const completed = (rows: Entry[], d: Data) => {
  const ids = new Set(d.entries.map((x) => x.id));
  return rows.filter((x) => ids.has(x.id));
};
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

export const workTime = (ms: number) =>
  duration(ms).replace("h", " h").replace("m", " min").replace("s", " s");

export { total, count, daily, share, percent, duration };
export function reportData(
  d: Data,
  rows: Entry[],
  today: string,
  filters: {
    subject: string;
    project: string;
    tag: string;
    task: string;
    range: string;
    a: string;
    b: string;
    unit: string;
    year: string;
  },
) {
  const { subject, project, task, tag, range, a, b, unit, year } = filters;
  const projectMap = new Map(d.subjects.map((s) => [s.id, s.project]));
  const filtered = since(rows, d.analyticsSince).filter(
      (x) =>
        (!subject || x.subject === subject) &&
        (!project || project === (x.project ?? projectMap.get(x.subject))) &&
        (!task || x.task === task) &&
        (!tag || tagsOf(x.tags).includes(tag)),
    ),
    first = day(
      filtered.reduce(
        (n, e) => Math.min(n, e.start),
        new Date(today + "T12:00").getTime(),
      ),
    );
  const [requested, end] =
    range === "Custom" ? [a, b] : period(range, today, first);
  const { from, to, beforeCutoff } = reportingPeriod(
    requested,
    end,
    d.analyticsSince,
  );
  const valid =
    from && to && from <= to && +to.slice(0, 4) - +from.slice(0, 4) < 100;
  const days = valid ? dates(from, to) : [],
    r = valid ? inRange(filtered, from, to) : [],
    f = focus(r),
    n = total(f),
    sessions = groups(f, (e) => e.group),
    breaks = total(r.filter((e) => e.kind === "Break")),
    previous = valid
      ? total(focus(inRange(filtered, add(from, -days.length), add(from, -1))))
      : 0;
  const map = daily(f),
    scheduled = days.filter(
      (k) =>
        (!d.analyticsSince || k >= day(d.analyticsSince)) &&
        !off(d.settings, k),
    ),
    goals = scheduled.filter(
      (k) => total(map[k] || []) >= d.settings.goal * HOUR,
    ),
    studied = days.filter((k) => total(map[k] || []) >= MIN);
  const bestStreak = streak(
    d.streakSince ? daily(since(f, d.streakSince)) : map,
    to,
    d.settings.rest,
    d.settings.away,
  ).best;
  const plan = d.tasks
    .filter(
      (t) =>
        available(d, t) &&
        (!d.analyticsSince || t.due >= day(d.analyticsSince)) &&
        t.due >= from &&
        t.due <= to &&
        (!project || projectMap.get(t.subject) === project) &&
        (!task || task === t.id) &&
        (!subject || subject === t.subject),
    )
    .reduce((sum, t) => sum + t.estimate * MIN, 0);
  const metrics = [
    ["Total tracked", duration(total(r))],
    ["Net focus", duration(n)],
    ["Daily average", duration(n / (days.length || 1))],
    ["Sessions", sessions.length],
    ["Average session", duration(n / (sessions.length || 1))],
    ["Longest session", duration(sessions[0]?.n || 0)],
    ["Break / focus", n ? percent(breaks, n) + "%" : "—"],
    ["Days studied", studied.length + " / " + days.length],
    [
      "Daily goals",
      scheduled.length ? percent(goals.length, scheduled.length) + "%" : "—",
    ],
    ["Best streak", bestStreak + (bestStreak === 1 ? " day" : " days")],
    ["Planned", tag ? "—" : duration(plan)],
    ["Actual vs plan", !tag && plan ? percent(n, plan) + "%" : "—"],
  ];
  if (previous > 0)
    metrics.push([
      "Previous " + days.length + (days.length === 1 ? " day" : " days"),
      duration(previous) + " (" + percent(n - previous, previous) + "% change)",
    ]);
  const selectedYear =
    year >= from.slice(0, 4) && year <= to.slice(0, 4) ? year : to.slice(0, 4);
  const granularity =
    days.length > 1500 && ["Day", "Week"].includes(unit)
      ? "Month"
      : days.length > 150 && unit === "Day"
        ? "Week"
        : unit;

  return {
    from,
    to,
    valid,
    beforeCutoff,
    days,
    r,
    f,
    n,
    metrics,
    selectedYear,
    granularity,
    map,
    filtered,
    figures: {
      previous,
      breaks,
      plan: tag ? 0 : plan,
      sessions: sessions.length,
      longest: sessions[0]?.n || 0,
      scheduled,
      goals: goals.length,
      studied: studied.length,
      bestStreak,
    },
  };
}
export function goalData(d: Data, rows: Entry[], today: string) {
  const s = d.settings,
    r = focus(rows),
    month = today.slice(0, 7) + "-01",
    mr = inRange(r, month, today),
    pace = total(mr) / +today.slice(-2),
    map = daily(since(r, d.streakSince)),
    record = streak(map, today, s.rest, s.away),
    best = groups(r, (x) => x.group)[0]?.n || 0,
    days = dates(week(today), add(week(today), 6));
  const remainingDays =
    new Date(
      new Date(today + "T12:00").getFullYear(),
      new Date(today + "T12:00").getMonth() + 1,
      0,
    ).getDate() - Number(today.slice(-2));
  const forecast = Math.ceil((s.monthly * HOUR - total(mr)) / pace);

  const outlook = !pace
    ? ""
    : total(mr) >= s.monthly * HOUR
      ? "Monthly target reached."
      : forecast <= remainingDays
        ? "At this month’s pace, about " +
          forecast +
          " more days to your target."
        : "To reach this month’s target, plan " +
          duration((s.monthly * HOUR - total(mr)) / (remainingDays + 1)) +
          " per day, including today.";
  const milestones = [1, 10, 50, 100].map((n) => ({
    n,
    remaining: n * HOUR - total(r),
  }));
  return { r, mr, map, record, best, days, outlook, milestones };
}
export function series(
  rows: Entry[],
  days: string[],
  unit: string,
  style: string,
) {
  const map = daily(rows),
    bins = new Map<string, Entry[]>();
  for (const k of days) {
    const b =
      unit === "Day"
        ? k
        : unit === "Week"
          ? week(k)
          : unit === "Month"
            ? k.slice(0, 7) + "-01"
            : k.slice(0, 4) + "-01-01";
    if (!bins.has(b)) bins.set(b, []);
    bins.get(b)!.push(...(map[k] || []));
  }
  let sum = 0;
  const points = Array.from(bins, ([k, r]) => {
    let n = total(r);
    sum += n;
    return { k, r, n: style === "Growth" ? sum : n };
  });

  return points;
}
export function openingSentence(rows: Entry[], today: string) {
  const start = week(today),
    r = focus(rows),
    current = total(inRange(r, start, today)),
    prior = total(inRange(r, add(start, -7), add(start, -1)));
  if (!current && !prior)
    return "You haven’t recorded any focus time this week.";
  const intro = "You focused for " + workTime(current) + " this week";
  if (!prior && !r.some((x) => day(x.start) < start)) return intro + ".";
  const delta = current - prior;
  return (
    intro +
    (delta === 0
      ? ", the same as last week."
      : ", " +
        workTime(Math.abs(delta)) +
        (delta > 0 ? " more" : " less") +
        " than last week.")
  );
}
export function seasonHeights(totals: readonly number[]) {
  const peak = Math.max(0, ...totals);
  return totals.map((n) => (n > 0 ? 1 + (99 * n) / peak : 1));
}
export function season(rows: Entry[], today: string) {
  const days = dates(add(today, -89), today),
    map = daily(focus(inRange(rows, days[0], today)));
  return days.map((k) => ({ k, r: map[k] || [], n: total(map[k] || []) }));
}
export function ridgePath(heights: readonly number[]) {
  return heights
    .map((h, i) =>
      i
        ? "C" +
          (i - 0.5) +
          " " +
          (100 - heights[i - 1]) +
          " " +
          (i - 0.5) +
          " " +
          (100 - h) +
          " " +
          i +
          " " +
          (100 - h)
        : "M0 " + (100 - h),
    )
    .join(" ");
}

export function hourly(rows: Entry[]) {
  const matrix = hours(rows),
    points = Array.from({ length: 24 }, (_, i) => {
      const r = matrix.flatMap((day) => day[i]);
      return { k: i + ":00", r, n: total(r) };
    });
  return { matrix, points };
}
export function intensity(rows: Entry[], year: string) {
  const map = daily(rows),
    start = year + "-01-01",
    days = dates(start, year + "-12-31"),
    max = Math.max(HOUR, ...days.map((k) => total(map[k] || [])));
  return { map, start, days, max };
}
