import { quantile } from "./pace.ts";
import { calendarTasks, planInterval } from "./calendar.ts";
import { indexFor, queueDate, type Knowledge } from "./revision.ts";
import { clip, midnight, off } from "./model.ts";
import { since, available } from "./management.ts";
import {
  day,
  format as formatDate,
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
  if (range === "Last week")
    return [add(week(today), -7), add(week(today), -1)];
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
export function sessions(rows: Entry[], logical = false): Session[] {
  const map = new Map<string, Entry[]>();
  for (const x of rows) {
    const k = logical ? x.group : x.group + "\u0000" + x.subject;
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
export function insights(
  d: Data,
  rows: Entry[],
  from: string,
  to: string,
  stamp?: number,
) {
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
    focus(
      comparePeriod(
        rows,
        days,
        stamp ? day(stamp) : to,
        "Rolling",
        "Previous",
        "",
        "",
        0,
        stamp,
      )?.rows ?? [],
    ),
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

// Trace coverage is checked against original, unfiltered rows, never against date cuts.
export function timerSessions(entries: Entry[]) {
  const index = new Map<string, Session>();
  for (const s of sessions(
    entries.filter((e) => e.trace),
    true,
  )) {
    if (
      s.rows.every(
        (e, i) =>
          e.kind === "Focus" &&
          e.id === e.group + "-" + i &&
          e.trace?.parts === s.rows.length &&
          e.trace.start === e.start &&
          e.trace.end === e.end,
      )
    )
      index.set(s.group, s);
  }
  return index;
}
// Paper names are trimmed. A space represents an explicit "No paper" filter.
export const noPaper = " ";
const matchesPaper = (name: string | undefined, selection: string) =>
  !selection || (name || noPaper) === selection;
const paperSubjects = (d: Data, paper?: string) =>
  paper
    ? new Set([
        ...d.subjects
          .filter((x) => matchesPaper(x.paper, paper))
          .map((x) => x.id),
        ...(paper === noPaper ? [""] : []),
      ])
    : undefined;
// Use recorded exam assignments too, even after a subject moves.
export function studyHierarchy(
  d: Data,
  rows: Entry[],
  project: string,
  paper: string,
) {
  const projects = new Map(d.subjects.map((x) => [x.id, x.project]));
  const tasks = new Map(d.tasks.map((x) => [x.id, x.project]));
  const ids = new Set<string>();
  if (project)
    for (const e of rows) {
      if (
        (e.project ?? tasks.get(e.task) ?? projects.get(e.subject)) === project
      )
        ids.add(e.subject);
    }
  const available = d.subjects.filter(
    (x) => !project || x.project === project || ids.has(x.id),
  );
  return {
    papers: [
      ...new Set([
        ...available.map((x) => x.paper || ""),
        ...((project ? ids.has("") : rows.some((e) => !e.subject)) ? [""] : []),
      ]),
    ].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })),
    subjects: available.filter((x) => matchesPaper(x.paper, paper)),
  };
}
export type StudyFilter = {
  paper?: string;
  subject?: string;
  project?: string;
  tag?: string;
  task?: string;
};
function studyDetails(
  d: Data,
  today: string,
  days: string[],
  f: Entry[],
  r: Entry[],
  filtered: Entry[],
  map: Record<string, Entry[]>,
  filters: StudyFilter,
  plan: number,
) {
  const { subject, project, tag, task } = filters;
  const from = days[0],
    to = days.at(-1)!;
  const lo = Math.max(midnight(from), d.analyticsSince),
    hi = midnight(add(to, 1));
  const known = timerSessions(d.entries);
  const matched = new Set(filtered.map((e) => e.id));
  const measured = f.filter((e) => known.has(e.group));
  const active = total(measured);
  const observed = sessions(measured, true);
  const blocks: number[] = [];
  let pauses = 0,
    paused = 0,
    targets = 0,
    met = 0;
  for (const s of observed) {
    const original = known.get(s.group)!;
    const target = original.first.trace!.limit;
    if (
      target &&
      original.start >= lo &&
      original.end <= hi &&
      original.n === s.n
    ) {
      targets++;
      if (s.n >= target) met++;
    }
    let start = s.start,
      end = s.first.end;
    for (const e of s.rows.slice(1)) {
      if (e.start > end) {
        blocks.push(end - start);
        start = e.start;
      }
      end = e.end;
    }
    blocks.push(end - start);
  }
  for (const original of known.values()) {
    for (const [i, e] of original.rows.entries()) {
      const next = original.rows[i + 1];
      if (!matched.has(e.id) && (!next || !matched.has(next.id))) continue;
      const until = next?.start ?? e.trace!.stopped;
      if (until <= e.end) continue;
      if (e.end >= lo && e.end < hi) pauses++;
      paused += Math.max(0, Math.min(hi, until) - Math.max(lo, e.end));
    }
  }
  const matchingSubjects = paperSubjects(d, filters.paper);
  const matches = (k: Knowledge) =>
    (!matchingSubjects || matchingSubjects.has(k.subject)) &&
    (!task || k.members.includes(task)) &&
    (!subject || subject === k.subject) &&
    (!project || project === k.project) &&
    (!tag || tagsOf(k.tags).includes(tag));
  const ready = indexFor(d, today).ready.filter(matches);
  const overdue = ready.filter((k) => queueDate(k, today) < today);
  const reviews = d.knowledge
    .filter(matches)
    .flatMap((k) =>
      k.events
        .filter(
          (e) => e.date >= from && e.date <= to && e.end >= d.analyticsSince,
        )
        .map((e) => ({ k, e })),
    );
  const weekly = new Map<string, number>();
  let mostReviews = 0,
    reviewWeek = "";
  for (const { e } of reviews) {
    const key = week(e.date),
      n = (weekly.get(key) ?? 0) + 1;
    weekly.set(key, n);
    if (n > mostReviews) {
      mostReviews = n;
      reviewWeek = key;
    }
  }
  // Only complete Monday–Sunday weeks qualify. Entire weeks off are neutral.
  let consecutive = 0,
    consistent = 0,
    through = "";
  const eligible = days.filter((k) => !off(d.settings, k));
  const done = (k: string) => total(map[k] ?? []) >= MIN;
  const start = week(from);
  for (
    let k = start < from ? add(start, 7) : start;
    k && add(k, 6) <= to && k.length === 10;
    k = add(k, 7)
  ) {
    if (midnight(k) < d.streakSince) continue;
    const scheduled = dates(k, add(k, 6)).filter(
      (date) => !off(d.settings, date),
    );
    if (!scheduled.length) continue;
    consecutive = scheduled.every(done) ? consecutive + 1 : 0;
    if (consecutive > consistent) {
      consistent = consecutive;
      through = add(k, 6);
    }
  }
  const interruptions = count(r.filter((e) => e.kind === "Distraction"));
  return {
    plan,
    measured: observed.length,
    active,
    pauses,
    paused,
    rate: active ? (pauses * HOUR) / active : null,
    median: blocks.length ? quantile(blocks) : null,
    longest: blocks.length ? blocks.reduce((n, x) => Math.max(n, x), 0) : null,
    targets,
    met,
    interruptions,
    breakTime: total(r.filter((e) => e.kind === "Break")),
    ready,
    overdue,
    reviews,
    mostReviews,
    reviewWeek,
    consistent,
    through,
    scheduled: eligible.length,
    attended: eligible.filter(done).length,
    subjects: groups(f, (e) => e.subject),
    patterns: patterns(f, d.entries, lo),
  };
}

function patterns(rows: Entry[], entries: Entry[], lo: number) {
  const matrix = hours(rows);
  // A midnight cut must not turn yesterday's late session into a 00:00 rating.
  const earlier = new Set(
    entries.filter((e) => e.start < lo && e.quality).map((e) => e.group),
  );
  const rated = sessions(
    rows.filter((e) => e.quality),
    true,
  ).filter((s) => !earlier.has(s.group));
  function rank(bins: Entry[][], key: (s: Session) => number) {
    const ratings = bins.map(() => [] as Session[]);
    for (const s of rated) ratings[key(s)].push(s);
    const stats = bins.map((items, i) => {
      const sample = ratings[i];
      return {
        i,
        n: total(items),
        sessions: count(items),
        days: new Set(items.map((x) => day(x.start))).size,
        rated: sample.length,
        ratingDays: new Set(sample.map((s) => day(s.start))).size,
        score:
          sample.reduce((n, s) => n + s.first.quality!, 0) /
          (sample.length || 1),
      };
    });
    const [peak, second] = stats.slice().sort((a, b) => b.n - a.n);
    const [best, other] = stats
      .filter((x) => x.rated >= 5 && x.ratingDays >= 3)
      .sort((a, b) => b.score - a.score);
    return {
      peak: peak.days >= 3 && peak.n >= 1.1 * second.n ? peak : null,
      quality:
        other && best.score - other.score >= 0.4 ? { best, other } : null,
    };
  }
  return {
    rated: rated.length,
    hour: rank(
      Array.from({ length: 24 }, (_, h) => matrix.flatMap((a) => a[h])),
      (s) => new Date(s.start).getHours(),
    ),
    weekday: rank(
      matrix.map((a) => a.flat()),
      (s) => weekday(day(s.start)),
    ),
  };
}

export type StudyReport = ReturnType<typeof reportData>;
export function focusWindow(rows: Entry[], from: string, to = from) {
  const r = inRange(rows, from, to),
    f = focus(r);
  return { r, f, n: total(f), sessions: count(f) };
}
export function studyRange(
  d: Data,
  rows: Entry[],
  today: string,
  from: string,
  to: string,
  filters: StudyFilter = {},
  now?: number,
  calendarWeek = false,
) {
  return reportData(d, rows, today, {
    subject: "",
    task: "",
    tag: "",
    project: "",
    ...filters,
    range:
      calendarWeek && from === week(today) && to === today ? "Week" : "Custom",
    a: from,
    b: to,
    unit: "Day",
    year: to.slice(0, 4),
    now,
  });
}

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
    paper?: string;
    kind?: string;
    compare?: string;
    priorFrom?: string;
    priorTo?: string;
    now?: number;
  },
) {
  const { subject, project, task, tag, range, a, b, unit, year } = filters;
  const {
    kind = "",
    compare = "Previous",
    priorFrom = "",
    priorTo = "",
    now,
  } = filters;
  const projectMap = new Map(d.subjects.map((s) => [s.id, s.project]));
  const assignments = new Map(d.tasks.map((t) => [t.id, t.project]));
  const paperIds = paperSubjects(d, filters.paper);
  const activity = since(rows, d.analyticsSince).filter(
      (x) =>
        (!paperIds || paperIds.has(x.subject)) &&
        (!subject || x.subject === subject) &&
        (!project ||
          project ===
            (x.project ??
              assignments.get(x.task) ??
              projectMap.get(x.subject))) &&
        (!task || x.task === task) &&
        (!tag || tagsOf(x.tags).includes(tag)),
    ),
    filtered = kind ? activity.filter((e) => e.kind === kind) : activity,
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
  const valid = validDates(from, to) && to <= today;
  const days = valid ? dates(from, to) : [],
    { r, f, n } = valid
      ? focusWindow(filtered, from, to)
      : { r: [], f: [], n: 0 },
    sessions = groups(f, (e) => e.group),
    breaks = total(r.filter((e) => e.kind === "Break")),
    comparison =
      valid && compare !== "Off"
        ? comparePeriod(
            filtered,
            days,
            today,
            range,
            compare,
            priorFrom,
            priorTo,
            d.analyticsSince,
            now,
          )
        : undefined,
    previous = comparison ? total(focus(comparison.rows)) : 0;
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
  const archivedProjects = new Set(
    d.projects.filter((p) => p.archived).map((p) => p.id),
  );
  const plan = valid
    ? calendarTasks(d, today).reduce((sum, t) => {
        if (
          t.event ||
          !available(d, t) ||
          (project && (t.project ?? projectMap.get(t.subject)) !== project) ||
          (task && task !== t.id) ||
          (paperIds && !paperIds.has(t.subject)) ||
          (subject && subject !== t.subject) ||
          (tag && !tagsOf(t.tags).includes(tag))
        )
          return sum;
        const block = planInterval(t);
        if (!block || (t.project && archivedProjects.has(t.project)))
          return sum;
        return (
          sum +
          Math.max(
            0,
            Math.min(block.end, midnight(add(to, 1))) -
              Math.max(block.start, midnight(from), d.analyticsSince),
          )
        );
      }, 0)
    : 0;
  const other = kind && kind !== "Focus";
  const detail =
    valid && !other
      ? studyDetails(
          d,
          today,
          days,
          f,
          kind ? inRange(activity, from, to) : r,
          activity,
          map,
          filters,
          plan,
        )
      : undefined;
  const byType = other ? groups(r, (x) => x.group) : sessions;
  const metrics = other
    ? [
        ["Total tracked", duration(total(r))],
        ["Sessions", byType.length],
        ["Daily average", duration(total(r) / (days.length || 1))],
        ["Average session", duration(total(r) / (byType.length || 1))],
        ["Longest session", duration(byType[0]?.n || 0)],
      ]
    : [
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
          scheduled.length ? share(goals.length, scheduled.length) + "%" : "—",
        ],
        ["Best streak", bestStreak + (bestStreak === 1 ? " day" : " days")],
        ["Planned", plan ? duration(plan) : "—"],
        ["Actual vs plan", plan ? percent(n, plan) + "%" : "—"],
      ];
  if (detail && !other)
    metrics.push(
      [
        "Typical uninterrupted block",
        detail.median === null ? "—" : duration(detail.median),
      ],
      [
        "Longest uninterrupted block",
        detail.longest === null ? "—" : duration(detail.longest),
      ],
      ["Pauses per active hour", detail.rate?.toFixed(2) ?? "—"],
      [
        "Time paused",
        detail.measured || detail.paused ? duration(detail.paused) : "—",
      ],
      ["Sessions with timer detail", String(detail.measured)],
      [
        "Timed targets reached",
        detail.targets
          ? detail.met +
            " / " +
            detail.targets +
            " · " +
            percent(detail.met, detail.targets) +
            "%"
          : "—",
      ],
      ["Interruptions logged", String(detail.interruptions)],
      ["Scheduled days studied", detail.attended + " / " + detail.scheduled],
      ["Completed reviews", String(detail.reviews.length)],
      ["Due now", String(detail.ready.length)],
    );
  if (comparison)
    metrics.push([
      (kind || "Focus") +
        " · " +
        comparison.from +
        " – " +
        comparison.to +
        (comparison.until ? " through " + comparison.until : ""),
      duration(other ? total(comparison.rows) : previous),
    ]);
  for (const part of groups(r, (x) => x.kind))
    metrics.push([part.key + " time", duration(part.n)]);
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
    detail,
    granularity,
    map,
    filtered,
    comparison,
    figures: {
      previous,
      breaks,
      plan,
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
  const balance = s.monthly * HOUR - total(mr);
  const outlook =
    balance <= 0
      ? "Monthly target reached."
      : workTime(balance) +
        " left this month. That’s " +
        workTime(Math.ceil(balance / (remainingDays + 1) / 1000) * 1000) +
        " per calendar day, including today.";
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
    prior = total(inRange(r, add(start, -7), add(today, -7)));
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

export function validDates(a: string, b: string) {
  return (
    [a, b].every(
      (k) => /^\d{4}-\d{2}-\d{2}$/.test(k) && day(midnight(k)) === k,
    ) &&
    a <= b &&
    +b.slice(0, 4) - +a.slice(0, 4) < 100
  );
}

// Automatic comparisons end at the same local clock time on an unfinished day.
// Week-to-date uses the same weekdays. Rolling ranges use adjacent calendar days.
export function comparePeriod(
  rows: Entry[],
  days: string[],
  today: string,
  range: string,
  mode: string,
  a: string,
  b: string,
  cutoff: number,
  now?: number,
) {
  const custom = mode === "Custom",
    shift = range === "Week" ? 7 : days.length,
    from = custom ? a : add(days[0], -shift),
    to = custom ? b : add(days.at(-1)!, -shift);
  if (
    !validDates(from, to) ||
    to > today ||
    (cutoff > 0 && midnight(from) < cutoff)
  )
    return;
  let end = midnight(add(to, 1)),
    until = "";
  if (!custom && days.at(-1) === today && now !== undefined) {
    const clock = new Date(now);
    end = new Date(to + "T00:00").setHours(
      clock.getHours(),
      clock.getMinutes(),
      clock.getSeconds(),
      clock.getMilliseconds(),
    );
    until = new Date(end).toTimeString().slice(0, 5);
  }
  return {
    from,
    to,
    until,
    days: dates(from, to),
    rows: clip(rows, midnight(from), end),
  };
}

export function comparisonText(
  n: number,
  prior: number,
  days: number,
  other: number,
) {
  const average = days !== other,
    a = average ? n / days : n,
    b = average ? prior / other : prior;
  const subject = average ? "Daily average" : "Recorded time";
  if (!b)
    return a
      ? "No time recorded in the comparison period."
      : "Neither period has recorded time.";
  if (a === b) return subject + " was unchanged.";
  const percent = (Math.abs(a - b) * 100) / b;
  return (
    subject +
    (a > b ? " rose " : " fell ") +
    (percent < 1 ? "less than 1" : percent.toFixed(percent < 10 ? 1 : 0)) +
    "% (" +
    workTime(Math.abs(a - b)) +
    (average ? " per day" : "") +
    ")."
  );
}

// Compare the same local weekdays even when the two date ranges start on
// different days. Each traced interval belongs to exactly one column.
export function weekdayTotals(rows: Entry[], days: string[]) {
  const map = daily(rows);
  const bins = Array.from({ length: 7 }, () => ({
    rows: [] as Entry[],
    days: 0,
  }));
  for (const k of days) {
    const bin = bins[weekday(k)];
    bin.days++;
    for (const r of map[k] || []) bin.rows.push(r);
  }
  return bins.map((b) => ({ ...b, n: total(b.rows) }));
}

export function distribution(
  d: Data,
  rows: Entry[],
  before: Entry[],
  by: string,
) {
  const assignments = new Map(d.tasks.map((t) => [t.id, t.project]));
  const projects = new Map(d.subjects.map((x) => [x.id, x.project]));
  const key = (x: Entry) =>
    by === "Project"
      ? (x.project ?? assignments.get(x.task) ?? projects.get(x.subject) ?? "")
      : by === "Task"
        ? x.task
        : x.subject;
  const previous = new Map(groups(before, key).map((x) => [x.key, x]));
  const current = groups(rows, key);
  const ids = new Set(current.map((x) => x.key));
  for (const x of previous.values())
    if (!ids.has(x.key)) current.push({ key: x.key, items: [], n: 0 });
  return current.map((x) => ({
    ...x,
    active: Object.values(daily(x.items)).filter((a) => total(a) >= MIN).length,
    previous: previous.get(x.key),
  }));
}

export type Branch = {
  id: string;
  key: string;
  label: string;
  rows: Entry[];
  children: Branch[];
  count: number;
  n: number;
  tracked: number;
  latest: number;
  earliest: number;
  date?: string;
};
export function historyTree(d: Data, rows: Entry[], by: string, sort: string) {
  const projectMap = new Map(d.subjects.map((s) => [s.id, s.project]));
  const assignments = new Map(d.tasks.map((t) => [t.id, t.project]));
  const labels = new Map(
    (by === "Project" ? d.projects : d.tasks).map((x) => [x.id, x.name]),
  );
  const branch = (
    key: string,
    label: string,
    items: Entry[],
    children: Branch[] = [],
    date?: string,
  ): Branch => ({
    id: JSON.stringify([by, key]),
    key,
    label,
    rows: items,
    children,
    date,
    count: count(items),
    n: total(focus(items)),
    tracked: total(items),
    latest: items.reduce((n, x) => Math.max(n, x.start), 0),
    earliest: items.reduce((n, x) => Math.min(n, x.start), Infinity),
  });
  const sorted = (a: Branch[]) =>
    a.sort((a, b) =>
      sort === "Longest"
        ? b.tracked - a.tracked
        : sort === "Newest"
          ? b.latest - a.latest
          : a.earliest - b.earliest,
    );
  if (["Subject", "Project", "Task"].includes(by)) {
    const parts = groups(rows, (e) =>
      by === "Subject"
        ? e.subject
        : by === "Task"
          ? e.task
          : (e.project ??
            assignments.get(e.task) ??
            projectMap.get(e.subject) ??
            ""),
    );
    return sorted(
      parts.map(({ key, items }) =>
        branch(
          key,
          by === "Subject"
            ? subjectName(d, key)
            : labels.get(key) || "Unassigned",
          items,
        ),
      ),
    );
  }
  const days = Object.entries(daily(rows)).map(([k, r]) =>
    branch(
      k,
      formatDate(k, {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: by === "Day" ? "numeric" : undefined,
      }),
      r,
      [],
      k,
    ),
  );
  function combine(
    list: Branch[],
    key: (k: string) => string,
    label: (k: string) => string,
  ) {
    const map = new Map<string, Branch[]>();
    for (const item of list) {
      const k = key(item.key);
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(item);
    }
    return sorted(
      [...map].map(([k, v]) =>
        branch(
          k,
          label(k),
          v.flatMap((x) => x.rows),
          sorted(v),
        ),
      ),
    );
  }
  if (by === "Day") return sorted(days);
  if (by === "Week")
    return combine(
      days,
      week,
      (k) =>
        "Week of " +
        formatDate(k, { day: "numeric", month: "short", year: "numeric" }),
    );
  const months = combine(
    days,
    (k) => k.slice(0, 7),
    (k) => formatDate(k + "-01", { month: "long" }),
  );
  return combine(
    months,
    (k) => k.slice(0, 4),
    (k) => k,
  );
}
