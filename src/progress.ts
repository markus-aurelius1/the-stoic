import { indexFor } from "./revision.ts";
import { awayOn, off } from "./model.ts";
// Everything the Progress pages and the Focus screen show is worked out here
// from saved sessions. Nothing on those screens is stored separately.
import {
  add,
  count,
  daily,
  dates,
  day,
  focus,
  HOUR,
  inRange,
  MIN,
  streak,
  total,
  week,
  weekday,
  type Data,
  type Entry,
} from "./model.ts";
import { focusWindow, studyRange, groups } from "./analysis.ts";
import { since } from "./management.ts";

const amount = (map: Record<string, Entry[]>, k: string) => total(map[k] || []);

/** Today against the daily goal. A rest day has no goal. */
export function todayData(d: Data, rows: Entry[], today: string) {
  const { f: r, n, sessions } = focusWindow(rows, today),
    rest = off(d.settings, today),
    goal = rest ? 0 : d.settings.goal * HOUR;
  return {
    r,
    n,
    rest,
    goal,
    left: Math.max(0, goal - n),
    part: goal ? Math.min(1, n / goal) : 0,
    sessions,
    subjects: groups(r, (x) => x.subject),
  };
}

/** Run 3 may pair this projection with miniState. No titles, private text or instructions. */
export function widgetSummary(d: Data, rows: Entry[], today: string) {
  const { n, goal, sessions, rest } = todayData(d, rows, today);
  return {
    date: today,
    activeMs: n,
    sessions,
    goalMs: rest ? null : goal,
    dueReviews: indexFor(d, today).ready.length,
  } as const;
}
export const streakSteps = [
  3, 7, 14, 30, 60, 100, 180, 365, 500, 730, 1000, 1500, 2000, 3000, 5000,
];
/** Five steps around the current streak, and how far along them it sits. */
export function streakPath(current: number) {
  const next = streakSteps.findIndex((n) => n > current),
    at = next < 0 ? streakSteps.length : next,
    from = Math.min(Math.max(0, at - 2), streakSteps.length - 5),
    // The first step sits a little way in, so a new streak has room to move.
    spot = (i: number) => (i < 0 ? 0 : 0.06 + (0.94 * i) / 4),
    steps = streakSteps
      .slice(from, from + 5)
      .map((n, i) => ({ n, at: spot(i) }));
  const i = steps.findIndex((s) => s.n > current);
  let place = 1;
  if (i >= 0) {
    const low = i ? steps[i - 1].n : 0;
    place =
      spot(i - 1) +
      ((spot(i) - spot(i - 1)) * (current - low)) / (steps[i].n - low);
  }
  const goal = next < 0 ? 0 : streakSteps[next];
  return { steps, place, next: goal, left: goal ? goal - current : 0 };
}
export function streakData(d: Data, rows: Entry[], today: string) {
  const map = daily(since(focus(rows), d.streakSince)),
    record = streak(map, today, d.settings.rest, d.settings.away),
    done = !awayOn(d.settings.away, today) && amount(map, today) >= MIN,
    // The last seven days, so the run always ends on today.
    days = dates(add(today, -6), today).map((k) => ({
      k,
      on: !awayOn(d.settings.away, k) && amount(map, k) >= MIN,
      rest: off(d.settings, k),
      r: map[k] || [],
    }));
  return { ...record, done, days, map, ...streakPath(record.current) };
}

/** Totals for each of the last `n` calendar months, oldest first. */
export function monthly(rows: Entry[], today: string, n = 6) {
  const [y, m] = today.split("-").map(Number);
  return Array.from({ length: n }, (_, i) => {
    const at = y * 12 + m - 1 - (n - 1 - i),
      from =
        Math.floor(at / 12) +
        "-" +
        String((at % 12) + 1).padStart(2, "0") +
        "-01",
      end = add(add(from, 32).slice(0, 8) + "01", -1),
      r = focus(inRange(rows, from, end > today ? today : end));
    return { k: from, r, n: total(r) };
  });
}

/** Average focus on each weekday, counted from the first recorded day. */
export function weekdays(rows: Entry[], today: string, span = 84) {
  const r = focus(rows);
  if (!r.length) return [];
  const first = day(r.reduce((n, e) => Math.min(n, e.start), Infinity)),
    from = add(today, -span + 1) > first ? add(today, -span + 1) : first,
    map = daily(inRange(r, from, today)),
    out = Array.from({ length: 7 }, (_, i) => ({
      i,
      days: 0,
      sum: 0,
      r: [] as Entry[],
    }));
  for (const k of dates(from, today)) {
    const x = out[weekday(k)];
    // Today is still running, so it only counts once it has something in it.
    if (k === today && !map[k]) continue;
    x.days++;
    x.sum += amount(map, k);
    x.r.push(...(map[k] || []));
  }
  return out.map((x) => ({ ...x, n: x.days ? x.sum / x.days : 0 }));
}

/** Weekly totals against the weekly target, oldest first. */
export function weeks(rows: Entry[], today: string, n = 8) {
  const start = week(today);
  return Array.from({ length: n }, (_, i) => {
    const k = add(start, (i - n + 1) * 7),
      end = add(k, 6),
      r = focus(inRange(rows, k, end > today ? today : end));
    return { k, r, n: total(r) };
  });
}

export const DOT = 10 * MIN;
/**
 * One dot for each ten minutes, coloured by subject. The dots of a day always
 * add up to the day, so rounding one subject up never invents time.
 */
export function dots(rows: Entry[]) {
  const list = groups(rows, (x) => x.subject),
    n = total(rows);
  let left = n ? Math.max(1, Math.round(n / DOT)) : 0,
    rest = n;
  return list.flatMap(({ key, n }) => {
    const share = rest ? Math.round((left * n) / rest) : 0;
    left -= share;
    rest -= n;
    return Array.from({ length: share }, () => key);
  });
}

export const LEVEL = 10;
export const ranks = [
  { name: "Beginner", hours: 0 },
  { name: "Apprentice", hours: 10 },
  { name: "Scholar", hours: 50 },
  { name: "Expert", hours: 150 },
  { name: "Master", hours: 400 },
  { name: "Grandmaster", hours: 1000 },
  { name: "Legend", hours: 2500 },
];
/** A level is ten hours of focus. */
export function levelData(ms: number) {
  const hours = ms / HOUR,
    level = Math.floor(hours / LEVEL) + 1;
  let rank = 0;
  while (rank + 1 < ranks.length && ranks[rank + 1].hours <= hours) rank++;
  const next = ranks[rank + 1],
    from = ranks[rank].hours;
  return {
    hours,
    level,
    rank,
    name: ranks[rank].name,
    next,
    toLevel: level * LEVEL * HOUR - ms,
    toRank: next ? next.hours * HOUR - ms : 0,
    part: next ? (hours - from) / (next.hours - from) : 1,
  };
}

export type Medal = {
  id: string;
  group: string;
  name: string;
  text: string;
  have: number;
  need: number;
  unit: "time" | "days" | "sessions" | "subjects" | "tasks";
  /** The day it was earned, when the sessions can tell. */
  on?: string;
};
const plural = (n: number, word: string) =>
  n.toLocaleString("en") + " " + word + (n === 1 ? "" : "s");

export function medals(d: Data, rows: Entry[], today: string): Medal[] {
  const r = focus(rows).sort((a, b) => a.start - b.start),
    all = daily(r),
    keys = Object.keys(all).sort(),
    list = groups(r, (x) => x.group),
    streaks = daily(since(r, d.streakSince)),
    record = streak(streaks, today, d.settings.rest, d.settings.away);
  // The day a running total first reached each amount.
  let sum = 0;
  const reached: [number, string][] = keys.map((k) => [
    (sum += amount(all, k)),
    k,
  ]);
  const when = (n: number) => reached.find(([total]) => total >= n)?.[1];
  let run = 0;
  const runs = new Map<number, string>();
  const studied = Object.keys(streaks)
    .filter((k) => k <= today)
    .sort();
  if (studied.length)
    for (const k of dates(studied[0], today)) {
      if (awayOn(d.settings.away, k)) continue;
      if (amount(streaks, k) >= MIN) {
        if (!runs.has(++run)) runs.set(run, k);
      } else if (k !== today && !off(d.settings, k)) run = 0;
    }
  const ends = list
    .map((g) => day(g.items.reduce((n, e) => Math.max(n, e.end), 0) - 1))
    .sort();
  const longest = list[0],
    best = keys.reduce(
      (a, k) => (amount(all, k) > a.n ? { k, n: amount(all, k) } : a),
      { k: "", n: 0 },
    );
  const goal = d.settings.goal * HOUR,
    met = goal
      ? keys.filter((k) => !off(d.settings, k) && amount(all, k) >= goal)
      : [];
  const between = (test: (hour: number) => boolean) =>
    Array.from(
      new Set(
        r
          .filter(
            (e) => e.end - e.start >= MIN && test(new Date(e.start).getHours()),
          )
          .map((e) => day(e.start)),
      ),
    );
  const early = between((h) => h >= 4 && h < 7),
    late = between((h) => h >= 22 || h < 4);
  let wide = 0,
    fourth: string | undefined;
  const weeksByStart = new Map<string, Entry[]>();
  for (const k of keys) {
    const id = week(k);
    if (!weeksByStart.has(id)) weeksByStart.set(id, []);
    for (const x of all[k]) weeksByStart.get(id)!.push(x);
  }
  for (const entries of weeksByStart.values()) {
    const seen = new Set<string>();
    for (const entry of entries) {
      seen.add(entry.subject || "-");
      if (seen.size === 4 && !fourth) fourth = day(entry.start);
    }
    wide = Math.max(wide, seen.size);
  }
  const done = d.tasks
    .filter((t) => t.done)
    .map((t) => t.done)
    .sort((a, b) => a - b);
  const out: Medal[] = [];
  const hours: [number, string][] = [
    [1, "First hour"],
    [10, "Ten hours"],
    [50, "Fifty hours"],
    [100, "Hundred hours"],
    [250, "Deep reserves"],
    [500, "Halfway to a thousand"],
    [1000, "One thousand"],
    [2500, "Life’s work"],
  ];
  for (const [n, name] of hours)
    out.push({
      id: "hours-" + n,
      group: "Hours",
      name,
      text: plural(n, "hour") + " of focus in total",
      have: sum,
      need: n * HOUR,
      unit: "time",
      on: when(n * HOUR),
    });
  const chains: [number, string][] = [
    [3, "Three in a row"],
    [7, "Full week"],
    [14, "Fortnight"],
    [30, "Thirty days"],
    [60, "Two months"],
    [100, "Hundred days"],
    [180, "Half a year"],
    [365, "Every season"],
  ];
  for (const [n, name] of chains)
    out.push({
      id: "streak-" + n,
      group: "Streaks",
      name,
      text: "Study " + n + " days without a break",
      have: record.best,
      need: n,
      unit: "days",
      on: runs.get(n),
    });
  const tallies: [number, string][] = [
    [1, "First session"],
    [25, "Settling in"],
    [100, "Hundred sessions"],
    [500, "Five hundred"],
  ];
  for (const [n, name] of tallies)
    out.push({
      id: "sessions-" + n,
      group: "Sessions",
      name,
      text: "Finish " + plural(n, "focus session"),
      have: list.length,
      need: n,
      unit: "sessions",
      on: ends[n - 1],
    });
  for (const [n, name] of [
    [1, "Unbroken hour"],
    [2, "Long haul"],
  ] as const)
    out.push({
      id: "long-" + n,
      group: "Sessions",
      name,
      text: plural(n, "hour") + " of focus in one session",
      have: longest?.n || 0,
      on: list
        .filter((g) => g.n >= n * HOUR)
        .map((g) => day(g.items.reduce((n, e) => Math.max(n, e.end), 0) - 1))
        .sort()[0],
      need: n * HOUR,
      unit: "time",
    });
  for (const [n, name] of [
    [4, "Big day"],
    [8, "Marathon"],
  ] as const)
    out.push({
      id: "day-" + n,
      group: "Sessions",
      name,
      text: n + " hours of focus in one day",
      have: best.n,
      need: n * HOUR,
      unit: "time",
      on: keys.find((k) => amount(all, k) >= n * HOUR),
    });
  for (const [n, name] of [
    [1, "On target"],
    [10, "Ten good days"],
    [50, "Reliable"],
    [100, "Unshakeable"],
  ] as const)
    out.push({
      id: "goal-" + n,
      group: "Consistency",
      name,
      text:
        "Reach today’s goal of " +
        d.settings.goal +
        " h on " +
        plural(n, "day"),
      have: met.length,
      need: n,
      unit: "days",
      on: met[n - 1],
    });
  out.push(
    {
      id: "early",
      group: "Consistency",
      name: "First light",
      text: "Start before 07:00 on 10 days",
      have: early.length,
      on: early[9],
      need: 10,
      unit: "days",
    },
    {
      id: "late",
      group: "Consistency",
      name: "Night watch",
      text: "Start after 22:00 on 10 days",
      have: late.length,
      on: late[9],
      need: 10,
      unit: "days",
    },
    {
      id: "wide",
      group: "Consistency",
      name: "Broad mind",
      text: "Study four subjects in one week",
      have: wide,
      on: fourth,
      need: 4,
      unit: "subjects",
    },
    {
      id: "tasks",
      group: "Consistency",
      name: "Finisher",
      text: "Complete 50 tasks",
      have: done.length,
      on: done[49] ? day(done[49]) : undefined,
      need: 50,
      unit: "tasks",
    },
  );
  if (d.settings.challenge) {
    const month = focus(inRange(rows, today.slice(0, 7) + "-01", today));
    out.push({
      id: "challenge",
      group: "This month",
      name: "Monthly challenge",
      text: plural(d.settings.challenge, "session") + " this month",
      have: count(month),
      on: groups(month, (e) => e.group)
        .map((g) => day(g.items.reduce((n, e) => Math.max(n, e.end), 0) - 1))
        .sort()[d.settings.challenge - 1],
      need: d.settings.challenge,
      unit: "sessions",
    });
  }
  return out;
}
export const earned = (m: Medal) => m.have >= m.need;

export function studyRecords(d: Data, today: string) {
  const first = day(
    d.entries.reduce(
      (n, x) => Math.min(n, x.start),
      new Date(today + "T00:00").getTime(),
    ),
  );
  return studyRange(
    { ...d, analyticsSince: 0 },
    d.entries,
    today,
    first,
    today,
  );
}
export function personalBests(rows: Entry[]) {
  const map = daily(focus(rows)),
    days = Object.keys(map).sort();
  const best = (unit: string, key: (k: string) => string) => {
    const bins = new Map<string, Entry[]>();
    for (const k of days) {
      const id = key(k);
      if (!bins.has(id)) bins.set(id, []);
      for (const e of map[k]) bins.get(id)!.push(e);
    }
    let winner = { unit, key: "", rows: [] as Entry[], n: 0 };
    for (const [key, rows] of bins) {
      const n = total(rows);
      if (n > winner.n) winner = { unit, key, rows, n };
    }
    return winner;
  };
  const longest = groups(focus(rows), (e) => e.group)[0];
  return [
    best("Day", (k) => k),
    best("Week", week),
    best("Month", (k) => k.slice(0, 7) + "-01"),
    {
      unit: "Session",
      key: longest
        ? day(
            longest.items.reduce((min, x) => Math.min(min, x.start), Infinity),
          )
        : "",
      rows: longest?.items || [],
      n: longest?.n || 0,
    },
  ];
}
