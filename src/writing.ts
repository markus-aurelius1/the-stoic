import {
  add,
  day,
  week,
  midnight,
  uid,
  HOUR,
  papers,
  type Paper,
  type Data,
  clip,
  focus,
} from "./model.ts";

export const regular = papers.slice(0, 6);
export type Answer = Data["answers"][number];
export const gap = (from: string, to: string) =>
  (Date.parse(to) - Date.parse(from)) / 86400000;
export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const zeros = () => papers.map(() => 0);
export const conventional = (xs: number[]) => sum(xs.slice(0, 6));

export function logAnswers(
  d: Data,
  paper: Paper,
  at: number,
  date = day(at),
  quantity = 1,
  retrospective = false,
) {
  if (
    !Number.isInteger(quantity) ||
    quantity < 1 ||
    quantity > 1000 ||
    !date ||
    date > day(at)
  )
    throw Error("Check the writing date and quantity.");
  if (
    !retrospective &&
    d.answers.some(
      (x) => !x.retrospective && x.paper === paper && Math.abs(x.at - at) < 600,
    )
  )
    throw Error("Already recorded.");
  for (let i = 0; i < quantity; i++)
    d.answers.push({ id: uid(), paper, date, at, retrospective });
}
export function correct(
  d: Data,
  item: Answer,
  replacement?: { date: string; paper: Paper },
) {
  const index = d.answers.findIndex((x) => x.id === item.id);
  const current = d.answers[index];
  if (!current || current.date !== item.date || current.paper !== item.paper)
    throw Error("This entry has changed. Reopen history.");
  if (!replacement) d.answers.splice(index, 1);
  else {
    if (!replacement.date || replacement.date > day())
      throw Error("Choose today or earlier.");
    if (replacement.date !== current.date) current.retrospective = true;
    Object.assign(current, replacement);
  }
}

export type WritingDay = {
  date: string;
  counts: number[];
  answers: number;
  essays: number;
};
export function writingDays(events: Answer[], today: string) {
  const index = new Map<string, number[]>();
  for (const x of events) {
    if (x.date > today) continue;
    let counts = index.get(x.date);
    if (!counts) index.set(x.date, (counts = zeros()));
    counts[papers.indexOf(x.paper)]++;
  }
  return [...index.keys()].sort().map((date) => {
    const counts = index.get(date)!;
    return { date, counts, answers: conventional(counts), essays: counts[6] };
  });
}
export function totals(days: WritingDay[]) {
  const counts = zeros();
  for (const d of days) d.counts.forEach((x, i) => (counts[i] += x));
  return counts;
}

export function writingProgress(
  days: WritingDay[],
  goal: Data["writingGoal"],
  today: string,
) {
  const { essays, deadline, target } = goal;
  const count = (d: WritingDay) => d.answers + (essays ? d.essays : 0);
  const first = days.find((d) => count(d))?.date;
  const start =
    goal.started && goal.started < (first || today)
      ? goal.started
      : first || today;
  const span = deadline ? Math.max(1, gap(start, deadline) + 1) : 0;
  const expected = (date: string) =>
    span
      ? Math.min(target, Math.max(0, (target * (gap(start, date) + 1)) / span))
      : 0;
  const milestones = [
    ...new Set([
      1,
      ...[0.1, 0.25, 0.5, 0.75, 1].map((p) => Math.ceil(target * p)),
    ]),
  ].map((n) => ({ n, date: "" }));
  let total = 0,
    recent = 0;
  const cutoff = add(today, -29);
  const points = days.map((d) => {
    total += count(d);
    if (d.date >= cutoff) recent += count(d);
    for (const m of milestones) if (!m.date && total >= m.n) m.date = d.date;
    return { date: d.date, value: total };
  });
  const remaining = Math.max(0, target - total);
  const observed = first ? Math.min(30, gap(first, today) + 1) : 0;
  const pace = observed ? recent / observed : 0;
  const left = deadline ? gap(today, deadline) + 1 : 0;
  const required = left > 0 ? remaining / left : null;
  const ahead = deadline ? Math.round(total - expected(today)) : null;
  const eta =
    remaining && pace && observed >= 2 ? Math.ceil(remaining / pace) : 0;
  const projected =
    remaining === 0
      ? milestones.at(-1)!.date
      : eta && eta <= gap(today, "9999-12-31")
        ? add(today, eta)
        : "";
  return {
    today,
    start,
    goal,
    expected,
    points,
    total,
    remaining,
    observed,
    pace,
    required,
    ahead,
    projected,
    milestones,
  };
}
export type Progress = ReturnType<typeof writingProgress>;

export const units = ["Day", "Week", "Month", "Year"] as const;
export type Unit = (typeof units)[number];
export function bucket(date: string, unit: Unit) {
  switch (unit) {
    case "Week":
      return week(date);
    case "Month":
      return date.slice(0, 7) + "-01";
    case "Year":
      return date.slice(0, 4) + "-01-01";
    default:
      return date;
  }
}
export function volumes(
  days: WritingDay[],
  from: string,
  to: string,
  unit: Unit,
) {
  const bins = new Map<string, number[]>();
  for (let k = bucket(from, unit); k <= to;) {
    bins.set(k, zeros());
    if (unit === "Day" || unit === "Week") k = add(k, unit === "Day" ? 1 : 7);
    else if (unit === "Year") k = +k.slice(0, 4) + 1 + "-01-01";
    else k = bucket(add(k, 32), unit);
  }
  for (const d of days) {
    if (d.date < from || d.date > to) continue;
    const row = bins.get(bucket(d.date, unit))!;
    d.counts.forEach((x, i) => (row[i] += x));
  }
  const keys = [...bins.keys()];
  return keys.map((key, i) => ({
    date: i === 0 ? from : key,
    end: keys[i + 1] ? add(keys[i + 1], -1) : to,
    counts: bins.get(key)!,
  }));
}

export function writingStats(
  days: WritingDay[],
  from: string,
  to: string,
  today = to,
) {
  const length = gap(from, to) + 1;
  const prior = add(from, -length);
  const selected = days.filter((d) => d.date >= from && d.date <= to);
  const previous = sum(
    days.filter((d) => d.date >= prior && d.date < from).map((d) => d.answers),
  );
  const counts = totals(selected);
  const answers = conventional(counts);
  const essays = selected.filter((d) => d.essays);
  const active = selected.length;
  const first = days.find((d) => d.answers)?.date;
  // Seed with exactly 29 prior days. Never subtract rows that weren't added.
  const seed = add(from, -29);
  const byDate = new Map(
    days.filter((d) => d.date >= seed && d.date <= to).map((d) => [d.date, d]),
  );
  const rolling = (date: string, n: number, value: number) =>
    !first || date < first ? null : value / Math.min(n, gap(first, date) + 1);
  let seven = 0,
    thirty = 0;
  const momentum = [];
  let run = 0,
    longest = 0,
    current = 0;
  for (let date = seed; date <= to; date = add(date, 1)) {
    const row = byDate.get(date);
    const value = row?.answers ?? 0;
    seven += value - (byDate.get(add(date, -7))?.answers ?? 0);
    thirty += value - (byDate.get(add(date, -30))?.answers ?? 0);
    if (date < from) continue;
    run = row ? run + 1 : 0;
    longest = Math.max(longest, run);
    if (row && (date === to || (to === today && gap(date, to) === 1)))
      current = run;
    momentum.push({
      date,
      seven: rolling(date, 7, seven),
      thirty: rolling(date, 30, thirty),
    });
  }
  const records = units.slice(0, 3).map((unit) => {
    const bins = new Map<string, number>();
    for (const d of selected) {
      const k = bucket(d.date, unit);
      bins.set(k, (bins.get(k) ?? 0) + d.answers);
    }
    let best = 0,
      date = "";
    for (const [k, n] of bins)
      if (n > best) {
        best = n;
        date = k;
      }
    return { unit, date, best };
  });
  const coverage = papers.map((paper, i) => {
    const last = days.findLast((d) => d.date <= to && d.counts[i])?.date;
    const frequency = selected.filter((d) => d.counts[i]).length;
    return {
      paper,
      last,
      frequency,
      total: counts[i],
      elapsed: last ? gap(last, to) : null,
    };
  });
  const typical = coverage
    .slice(0, 6)
    .map((c) => c.frequency)
    .sort((a, b) => a - b);
  const median = (typical[2] + typical[3]) / 2;
  const quiet = coverage
    .slice(0, 6)
    .filter((c) => median > 0 && c.frequency < median / 2);
  return {
    from,
    to,
    length,
    selected,
    counts,
    answers,
    essays,
    previous,
    active,
    current,
    longest,
    coverage,
    quiet,
    records,
    momentum,
  };
}
export type Stats = ReturnType<typeof writingStats>;

// Match only explicit paper names and live taps inside saved Focus intervals.
// Merge overlaps so concurrent rows cannot inflate either side of the ratio.
export function studyOverlap(d: Data, from: string, to: string) {
  const normalize = (s: string) => s.toLowerCase().replace(/[\s._–-]/g, "");
  const names = regular.map(normalize);
  const subjects = new Map(
    d.subjects.map((s) => [s.id, names.indexOf(normalize(s.name))]),
  );
  const start = Math.max(midnight(from), d.analyticsSince);
  const rows = clip(
    focus(d.entries.filter((e) => !e.archived)),
    start,
    midnight(add(to, 1)),
  ).sort((a, b) => a.start - b.start);
  return regular.flatMap((paper, i) => {
    const times: { start: number; end: number }[] = [];
    for (const row of rows) {
      if (subjects.get(row.subject) !== i) continue;
      const last = times.at(-1);
      if (last && last.end >= row.start) last.end = Math.max(last.end, row.end);
      else times.push({ start: row.start, end: row.end });
    }
    if (!times.length) return [];
    const hours = sum(times.map((t) => t.end - t.start)) / HOUR;
    let n = 0;
    for (const e of d.answers) {
      if (e.retrospective || e.paper !== paper || e.date < from || e.date > to)
        continue;
      let lo = 0,
        hi = times.length;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (times[mid].end <= e.at) lo = mid + 1;
        else hi = mid;
      }
      if (times[lo]?.start <= e.at) n++;
    }
    return n ? [{ paper, n, hours }] : [];
  });
}
