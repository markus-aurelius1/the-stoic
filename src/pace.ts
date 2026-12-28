import {
  add,
  dates,
  day,
  daily,
  focus,
  inRange,
  midnight,
  MIN,
  pad,
  off,
  total,
  type Settings,
  type Task,
  type Subject,
  type Entry,
} from "./model.ts";
export function quantile(values: number[], q = 0.5) {
  if (!values.length) return 0;
  const sorted = values.slice().sort((a, b) => a - b),
    i = q * (values.length - 1),
    lo = Math.floor(i);
  return sorted[lo] + (sorted[Math.ceil(i)] - sorted[lo]) * (i - lo);
}
export function usual(rows: Entry[], today: string, s: Settings) {
  const map = daily(inRange(focus(rows), add(today, -28), today));
  const days = Object.keys(map).filter((k) => k !== today && !off(s, k));
  const at = (k: string, i: number) => {
    const end = new Date(midnight(k)).setMinutes(i * 15);
    return (map[k] || []).reduce(
      (n, x) => n + Math.max(0, Math.min(end, x.end) - x.start),
      0,
    );
  };
  return Array.from({ length: 97 }, (_, i) => {
    const values = days.length >= 7 ? days.map((k) => at(k, i)) : [];
    return {
      n: at(today, i),
      band: values.length
        ? [0.25, 0.5, 0.75].map((q) => quantile(values, q))
        : null,
    };
  });
}
export function estimates(tasks: Task[], rows: Entry[]) {
  const times = new Map<string, number>();
  for (const x of focus(rows))
    if (x.task) times.set(x.task, (times.get(x.task) || 0) + x.end - x.start);
  const items = tasks
    .filter((t) => t.done && t.estimate && times.has(t.id))
    .map((t) => ({
      task: t,
      actual: times.get(t.id)!,
      planned: t.estimate * MIN,
    }));
  return {
    items,
    ratio:
      items.length >= 5 ? quantile(items.map((x) => x.actual / x.planned)) : 0,
  };
}
export function runway(
  rows: Entry[],
  from: string,
  due: string,
  today: string,
  target: number,
) {
  const r = focus(rows),
    first =
      from ||
      day(r.reduce((a, x) => Math.min(a, x.start), midnight(add(today, -13))));
  const map = daily(inRange(r, first, today)),
    days = first <= today ? dates(first, today) : [];
  const pace = total(inRange(r, add(today, -13), today)) / 14;
  let sum = 0;
  const points = days.map((k) => ({ k, n: (sum += total(map[k] || [])) }));
  const remaining = due >= today ? dates(today, due).length : 0;
  return {
    points,
    sum,
    remaining,
    weekly: remaining ? (Math.max(0, target - sum) * 7) / remaining : 0,
    projected: sum + remaining * pace,
  };
}
export function quickAdd(input: string, subjects: Subject[], today: string) {
  const tokens: { raw: string; index: number; label: string }[] = [],
    patch: Partial<Task> = {},
    tags: string[] = [],
    name: string[] = [];
  for (const match of input.matchAll(/\S+/g)) {
    const raw = match[0],
      word = raw.toLowerCase(),
      clock = /^(\d{1,2})(?::([0-5]\d))?(am|pm)?$/.exec(word);
    const sub = subjects.find(
      (x) =>
        x.name.toLowerCase() === word ||
        (word === "maths" && x.name.toLowerCase() === "mathematics"),
    );
    let label = raw;
    if (sub && !patch.subject) {
      patch.subject = sub.id;
      label = sub.name;
    } else if (["today", "tomorrow"].includes(word) && !patch.due)
      patch.due = add(today, Number(word === "tomorrow"));
    else if (
      clock &&
      (clock[2] || clock[3]) &&
      !patch.at &&
      (clock[3] ? +clock[1] >= 1 && +clock[1] <= 12 : +clock[1] < 24)
    )
      label = patch.at =
        pad(
          clock[3]
            ? (+clock[1] % 12) + (clock[3] === "pm" ? 12 : 0)
            : +clock[1],
        ) +
        ":" +
        (clock[2] || "00");
    else if (/^[1-9]\d{0,3}m$/.test(word) && !patch.estimate)
      patch.estimate = parseInt(word);
    else if (/^!(high|normal|low)$/.test(word) && !patch.priority)
      patch.priority = (word[1].toUpperCase() +
        word.slice(2)) as Task["priority"];
    else if (/^#[^,]+$/.test(word)) tags.push(raw.slice(1));
    else {
      name.push(raw);
      continue;
    }
    tokens.push({ raw, label, index: match.index });
  }
  if (tags.length) patch.tags = tags.join(", ");
  if (patch.at && !patch.due) patch.due = today;
  return { tokens, patch, name: name.join(" ") };
}
