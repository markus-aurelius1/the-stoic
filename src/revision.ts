import {
  add,
  day,
  MIN,
  HOUR,
  type Data,
  type Task,
  type Entry,
} from "./model.ts";

export type Visit = {
  group: string;
  ids: string[];
  start: number;
  end: number;
  ms: number;
  date: string;
  kind:
    | "Initial learning"
    | "Continuation"
    | "Additional study"
    | "Scheduled revision"
    | "Early revision"
    | "Overdue revision";
  source: "Inferred" | "Automatic" | "Explicit" | "Learning override";
  due: string;
  next: string;
  stage: number;
  gap: number;
  intended: number;
  revision: boolean;
};
export type Knowledge = {
  id: string;
  task: string;
  members: string[];
  name: string;
  subject: string;
  project: string;
  parent: string;
  tags: string;
  active: boolean;
  archived: boolean;
  first: number;
  last: number;
  revised: number;
  total: number;
  learning: number;
  revision: number;
  stage: number;
  count: number;
  initial: number;
  history: Visit[];
  events: Visit[];
  next: string;
  anchor: string;
  estimate: number;
  planned: string;
  suggested: string;
  dismissed: boolean;
};
export const gap = (a: string, b: string) =>
  Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
const interval = (days: number[], i: number) =>
  (days[i] ?? 0) - (days[i - 1] ?? 0);
function planAt(d: Data, time: number) {
  const changes = d.revision.changes;
  let lo = 0,
    hi = changes.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (changes[mid].at <= time) lo = mid + 1;
    else hi = mid;
  }
  return changes[lo]?.before ?? d.revision.days;
}
export function schedule(d: Data, days: number[], at = Date.now()) {
  if (days.join() === d.revision.days.join()) return;
  d.revision.changes.push({ at, before: d.revision.days });
  d.revision.changes.sort((a, b) => a.at - b.at);
  d.revision.days = days;
}
function classify(d: Data, entries: Entry[]) {
  const groups = new Map<string, Entry[]>();
  for (const e of entries) {
    const rows = groups.get(e.group) ?? [];
    rows.push(e);
    groups.set(e.group, rows);
  }
  const history: Visit[] = [],
    events: Visit[] = [];
  let last: Visit | undefined,
    total = 0,
    revision = 0,
    stage = 0,
    initial = 0;
  // One visit per timer, even across pauses and midnight. Credit the final occupied local day.
  const visits = Array.from(groups.values(), (xs) =>
    xs.sort((a, b) => a.start - b.start),
  ).sort((a, b) => a[0].start - b[0].start);
  // A false start before any real work cannot seed tomorrow's revision.
  const firstStudy = visits.findIndex(
    (rows) => rows.reduce((n, e) => n + e.end - e.start, 0) >= MIN,
  );
  if (firstStudy < 0) return null;
  for (const rows of visits.slice(firstStudy)) {
    const first = rows[0],
      end = rows.at(-1)!.end,
      ms = rows.reduce((n, e) => n + e.end - e.start, 0),
      date = day(end - 1);
    const intent = first.correction ?? first.study;
    const source =
      intent === "learning"
        ? "Learning override"
        : intent === "revision"
          ? "Explicit"
          : first.study
            ? "Automatic"
            : "Inferred";
    const days = planAt(d, first.start);
    const intended = last && stage < days.length ? interval(days, stage) : 0;
    const due = last && intended ? add(last.date, intended) : "";
    const elapsed = last ? gap(last.date, date) : 0;
    const explicit = source === "Explicit";
    const near = due && elapsed >= Math.ceil(intended * 0.8);
    const qualifies =
      !!last &&
      elapsed > 0 &&
      day(first.start) > last.date &&
      source !== "Learning override" &&
      ms >= (explicit ? 3 : source === "Inferred" ? 10 : 5) * MIN &&
      (explicit ||
        (first.start - last.end >= 6 * HOUR &&
          near &&
          (source !== "Inferred" || date >= due)));
    const kind: Visit["kind"] = !last
      ? "Initial learning"
      : qualifies
        ? !due || date === due
          ? "Scheduled revision"
          : date < due
            ? "Early revision"
            : "Overdue revision"
        : !elapsed
          ? "Continuation"
          : "Additional study";
    if (qualifies) {
      revision += ms;
      if (due) stage++;
    }
    if (!last || (!events.length && !elapsed)) initial += ms;
    const anchor = qualifies || !last ? date : last.date;
    const after = planAt(d, end);
    const visit: Visit = {
      group: first.group,
      ids: rows.map((e) => e.id),
      start: first.start,
      end,
      ms,
      date,
      source,
      kind,
      due,
      stage,
      gap: elapsed,
      intended,
      revision: !!qualifies,
      next: stage < after.length ? add(anchor, interval(after, stage)) : "",
    };
    if (!last || qualifies) last = visit;
    if (qualifies) events.push(visit);
    history.push(visit);
    total += ms;
  }
  const anchor = last!.group;
  const days = d.revision.days;
  const suggested =
    stage < days.length ? add(last!.date, interval(days, stage)) : "";
  const typical = events.map((x) => x.ms).sort((a, b) => a - b);
  const estimate =
    typical.length >= 2
      ? Math.round(
          (typical[Math.floor((typical.length - 1) / 2)] +
            typical[Math.floor(typical.length / 2)]) /
            (2 * MIN),
        ) * MIN
      : 0;
  return {
    history,
    events,
    total,
    learning: total - revision,
    revision,
    initial,
    stage,
    count: history.length,
    first: history[0].start,
    last: history.at(-1)!.end,
    revised: events.at(-1)?.end ?? 0,
    anchor,
    suggested,
    estimate,
  };
}

// Save alongside the workspace. The source of truth remains tasks, completed segments
// and schedule changes, so replay, trash restoration and imports need no second transaction.
function sameSession(a: Entry | undefined, b: Entry) {
  return (
    !!a &&
    a.id === b.id &&
    a.task === b.task &&
    a.kind === b.kind &&
    a.start === b.start &&
    a.end === b.end &&
    a.group === b.group &&
    a.study === b.study &&
    a.correction === b.correction
  );
}
export function syncKnowledge(d: Data, previous?: Data) {
  const reusable =
    previous &&
    JSON.stringify(previous.revision.changes) ===
      JSON.stringify(d.revision.changes) &&
    previous.revision.days.join() === d.revision.days.join();
  // Saves from other tools (timer ticks never write) can reuse the entire projection.
  if (
    reusable &&
    d.entries.length === previous.entries.length &&
    d.entries.every((e, i) => sameSession(previous.entries[i], e)) &&
    d.tasks.length === previous.tasks.length &&
    d.tasks.every((t, i) => {
      const p = previous.tasks[i];
      return (
        t.id === p.id &&
        t.name === p.name &&
        t.parent === p.parent &&
        t.tags === p.tags &&
        t.subject === p.subject &&
        t.project === p.project &&
        t.event === p.event &&
        t.series === p.series &&
        t.next === p.next &&
        t.archived === p.archived &&
        JSON.stringify(t.review) === JSON.stringify(p.review)
      );
    }) &&
    JSON.stringify(d.subjects) === JSON.stringify(previous.subjects) &&
    JSON.stringify(d.projects) === JSON.stringify(previous.projects)
  ) {
    d.knowledge = previous.knowledge;
    return;
  }
  const tasks = new Map(d.tasks.map((t) => [t.id, t]));
  const subjects = new Map(d.subjects.map((s) => [s.id, s]));
  const hidden = new Set(d.projects.filter((p) => p.archived).map((p) => p.id));
  const series = new Map<string, Task[]>();
  const successors = new Set(d.tasks.map((t) => t.next));
  for (const root of d.tasks) {
    if (successors.has(root.id)) continue;
    let t: Task | undefined = root;
    const key = root.series || root.id;
    while (t) {
      if (t !== root) t.series = key;
      const items = series.get(key) ?? [];
      items.push(t);
      series.set(key, items);
      t = tasks.get(t.next);
    }
  }
  const grouped = new Map<string, Entry[]>();
  const old = new Map(
    (reusable ? previous.knowledge : []).map((k) => [k.id, k]),
  );
  const prior = new Map(
    (reusable ? previous.entries : []).map((e) => [e.id, e]),
  );
  const changed = new Set<string>();
  for (const e of d.entries) {
    if (e.kind !== "Focus" || !e.task) continue;
    const t = tasks.get(e.task);
    if (!t || t.event) continue;
    const key = t.series || t.id;
    const list = grouped.get(key) ?? [];
    list.push(e);
    grouped.set(key, list);
    const p = prior.get(e.id);
    if (!sameSession(p, e)) changed.add(key);
  }
  const result: Knowledge[] = [];
  for (const [key, entries] of grouped) {
    const members = series.get(key)!;
    const t =
      members.findLast((t) => !t.archived && !t.event) ?? members.at(-1)!;
    const subject = subjects.get(t.subject),
      project = t.project ?? subject?.project ?? "";
    const id = "knowledge:" + key,
      prior = old.get(id);
    const info =
      prior &&
      !changed.has(key) &&
      prior.history.reduce((n, v) => n + v.ids.length, 0) === entries.length
        ? prior
        : classify(d, entries);
    if (!info) continue;
    const prefs = t.review;
    const current = prefs?.anchor === info.anchor ? prefs : undefined;
    const planned = current?.planned || "";
    const dismissed = prefs?.dismissed === info.anchor;
    const archived = !!(prefs?.archived || t.archived);
    const active =
      !archived &&
      !subject?.inactive &&
      !subject?.archived &&
      !hidden.has(project) &&
      !hidden.has(subject?.project || "");
    const next = dismissed
      ? ""
      : planned ||
        (current?.defer && current.defer > info.suggested
          ? current.defer
          : info.suggested);
    result.push({
      ...info,
      id,
      task: t.id,
      members: members.map((x) => x.id),
      name: t.name,
      parent: t.parent,
      subject: t.subject,
      project,
      tags: t.tags,
      active,
      archived,
      next,
      planned,
      dismissed,
    });
  }
  d.knowledge = result;
}

export function setReview(d: Data, k: Knowledge, prefs: Task["review"]) {
  for (const t of d.tasks)
    if ((t.series || t.id) === k.id.slice("knowledge:".length)) {
      const action = prefs?.planned
        ? "Scheduled"
        : prefs?.defer
          ? "Deferred"
          : prefs?.dismissed
            ? "Dismissed"
            : prefs?.archived
              ? "Archived"
              : t.review?.archived
                ? "Restored"
                : "Reset";
      const log = [
        ...(t.review?.log ?? []),
        {
          at: Date.now(),
          anchor: k.anchor,
          action,
          date: prefs?.planned || prefs?.defer || "",
        } as const,
      ];
      t.review = { ...prefs, anchor: k.anchor, log };
    }
}
export function correct(d: Data, v: Visit, study: Entry["correction"]) {
  const ids = new Set(v.ids);
  for (const e of d.entries) if (ids.has(e.id)) e.correction = study;
}
export const age = (k: Knowledge, today: string) => gap(day(k.last - 1), today);
export const neglected = (k: Knowledge, today: string) =>
  k.total >= HOUR && age(k, today) >= 30;
export const opportunities = (ks: Knowledge[]) =>
  ks.filter((k) => k.active && k.next);
export function rank(a: Knowledge, b: Knowledge, today: string) {
  return (
    Number(!!b.planned) - Number(!!a.planned) ||
    Number(neglected(b, today)) - Number(neglected(a, today)) ||
    a.next.localeCompare(b.next) ||
    a.last - b.last ||
    a.events.length - b.events.length ||
    b.total - a.total ||
    a.id.localeCompare(b.id)
  );
}
export function coverage(list: Knowledge[], today: string) {
  let eligible = 0,
    covered = 0;
  for (const k of list) {
    if (!k.active) continue;
    const last = k.events.findLast((v) => v.due);
    if (k.suggested && k.suggested <= today) eligible++;
    else if (last) {
      eligible++;
      if (last.date <= last.due) covered++;
    }
  }
  return {
    eligible,
    covered,
    label: eligible ? Math.round((100 * covered) / eligible) + "%" : "—",
  };
}
const cache = new WeakMap<Knowledge[], ReturnType<typeof buildIndex>>();
function buildIndex(knowledge: Knowledge[], today: string) {
  const byTask = new Map<string, Knowledge>();
  for (const k of knowledge) for (const id of k.members) byTask.set(id, k);
  const active = knowledge.filter((k) => k.active);
  const queue = opportunities(active);
  const ready = queue
    .filter((k) => k.next <= today)
    .sort((a, b) => rank(a, b, today));
  return {
    today,
    byTask,
    active,
    queue,
    ready,
    coverage: coverage(active, today),
    revised: active.filter((k) => k.events.length).length,
  };
}
export function indexFor(d: Data, today: string) {
  let index = cache.get(d.knowledge);
  if (index?.today !== today) {
    index = buildIndex(d.knowledge, today);
    cache.set(d.knowledge, index);
  }
  return index;
}
