import {
  add,
  day,
  MIN,
  uid,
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
    | "Restart"
    | "Again"
    | "Initial learning"
    | "Continuation"
    | "Additional study"
    | "Scheduled revision"
    | "Early revision"
    | "Overdue revision";
  source:
    "Manual" | "Inferred" | "Automatic" | "Explicit" | "Learning override";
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
  lastDate: string;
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
  anchorDate: string;
  estimated: boolean;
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
type Action = NonNullable<NonNullable<Task["review"]>["actions"]>[number];

function classify(d: Data, entries: Entry[], actions: Action[]) {
  const groups = new Map<string, Entry[]>();
  for (const e of entries) {
    const rows = groups.get(e.group) ?? [];
    rows.push(e);
    groups.set(e.group, rows);
  }
  // Replay by completion. A pause spanning another day still belongs to a single visit.
  const visits = Array.from(groups.values(), (rows) => {
    rows.sort((a, b) => a.start - b.start);
    const first = rows[0],
      end = rows.at(-1)!.end;
    const intent = first.correction ?? first.study;
    const source: Visit["source"] =
      intent === "revision"
        ? "Explicit"
        : intent === "learning"
          ? "Learning override"
          : first.study === "study"
            ? "Automatic"
            : "Inferred";
    return {
      group: first.group,
      ids: rows.map((e) => e.id),
      start: first.start,
      end,
      date: day(end - 1),
      ms: rows.reduce((n, e) => n + e.end - e.start, 0),
      source,
      again: first.again,
      restart: false,
    };
  }).sort((a, b) => a.end - b.end);
  const initialIndex = visits.findIndex((v) => v.ms >= MIN);
  if (initialIndex < 0) return null;
  const firstStudy = visits[initialIndex];
  const stream = [
    ...visits.slice(initialIndex),
    ...actions
      .filter((a) => a.at >= firstStudy.end && a.date >= firstStudy.date)
      .map((a) => ({
        group: a.id,
        ids: [] as string[],
        start: a.at,
        end: a.at,
        date: a.date,
        ms: 0,
        source: "Manual" as const,
        again: a.kind === "Again",
        restart: a.kind === "Restart",
      })),
  ].sort((a, b) => a.end - b.end);
  const history: Visit[] = [],
    events: Visit[] = [];
  let last: Visit | undefined,
    total = 0,
    revision = 0,
    stage = 0,
    initial = 0;
  // The nominal anchor preserves the original calendar for early reviews.
  let nominal = "",
    retry = "",
    estimated = firstStudy.source === "Inferred";
  const pending = (days: number[]) =>
    stage < days.length ? retry || add(nominal, interval(days, stage)) : "";
  for (const item of stream) {
    const { source, date, ms, start, end, restart } = item;
    const days = planAt(d, end);
    const due = last ? pending(days) : "";
    const elapsed = last ? gap(last.date, date) : 0;
    const intended = due && last ? gap(last.date, due) : 0;
    const deliberate = source === "Explicit" || source === "Manual";
    const attempt = !!(
      !restart &&
      last &&
      due &&
      deliberate &&
      elapsed > 0 &&
      (source === "Manual" || day(start) > last.date)
    );
    if (source === "Manual" && !restart && !attempt) continue;
    const again = attempt && !!item.again;
    const qualifies = attempt && !again;
    const kind: Visit["kind"] = !last
      ? "Initial learning"
      : restart
        ? "Restart"
        : again
          ? "Again"
          : qualifies
            ? date === due
              ? "Scheduled revision"
              : date < due
                ? "Early revision"
                : "Overdue revision"
            : !elapsed
              ? "Continuation"
              : "Additional study";
    if (!last || restart) {
      nominal = date;
      stage = 0;
      retry = "";
      if (restart) estimated = false;
    } else if (again) {
      retry = add(date, 1);
    } else if (qualifies) {
      nominal = date > due ? date : due;
      retry = "";
      stage++;
      estimated = false;
    }
    if (attempt) revision += ms;
    if (date === firstStudy.date) initial += ms;
    const visit: Visit = {
      group: item.group,
      ids: item.ids,
      start,
      end,
      date,
      ms,
      source,
      kind,
      due,
      stage,
      gap: elapsed,
      intended,
      revision: attempt,
      next: pending(days),
    };
    if (!last || attempt || restart) last = visit;
    if (qualifies) events.push(visit);
    history.push(visit);
    total += ms;
  }
  const anchor = last!.group,
    anchorDate = last!.date;
  const suggested = pending(d.revision.days);
  const typical = events
    .filter((x) => x.ms)
    .map((x) => x.ms)
    .sort((a, b) => a - b);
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
    count: visits.length - initialIndex,
    anchorDate,
    estimated,
    first: history[0].start,
    last: history.findLast((v) => v.kind !== "Restart")!.end,
    lastDate: history.findLast((v) => v.kind !== "Restart")!.date,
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
    a.again === b.again &&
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
        t.done === p.done &&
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
  const previousTasks = new Map(
    (reusable ? previous.tasks : []).map((t) => [t.id, t]),
  );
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
      JSON.stringify(previousTasks.get(prior.task)?.review?.actions) ===
        JSON.stringify(t.review?.actions) &&
      prior.history.reduce((n, v) => n + v.ids.length, 0) === entries.length
        ? prior
        : classify(d, entries, t.review?.actions ?? []);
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
    const next =
      !t.done || dismissed || !info.suggested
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
      t.review = {
        ...(t.review?.actions ? { actions: t.review.actions } : {}),
        ...prefs,
        anchor: k.anchor,
        log,
      };
    }
}
export function recordReview(
  d: Data,
  k: Knowledge,
  kind: Action["kind"],
  at = Date.now(),
) {
  const date = day(at);
  if (
    !k.active ||
    (kind !== "Restart" && (!k.suggested || date <= k.anchorDate))
  )
    return;
  const action = { id: uid(), at, date, kind };
  for (const t of d.tasks)
    if ((t.series || t.id) === k.id.slice("knowledge:".length)) {
      const actions = t.review?.actions ?? [];
      if (actions.some((x) => x.date === date && x.kind === kind)) continue;
      t.review = { ...t.review, actions: [...actions, action] };
    }
}
export function correct(d: Data, v: Visit, study: Entry["correction"]) {
  const ids = new Set(v.ids);
  for (const e of d.entries) if (ids.has(e.id)) e.correction = study;
}
// A deferral gates visibility only. Once visible, retain the actual deadline.
export const queueDate = (k: Knowledge, today: string) =>
  k.next && k.next <= today && !k.planned ? k.suggested : k.next;
export const age = (k: Knowledge, today: string) => gap(k.lastDate, today);
export const neglected = (k: Knowledge, today: string) =>
  k.total >= HOUR && age(k, today) >= 30;
export const opportunities = (ks: Knowledge[]) =>
  ks.filter((k) => k.active && k.next);
export function rank(a: Knowledge, b: Knowledge, today: string) {
  return (
    Number(!!b.planned) - Number(!!a.planned) ||
    Number(neglected(b, today)) - Number(neglected(a, today)) ||
    queueDate(a, today).localeCompare(queueDate(b, today)) ||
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
    const last = k.stage && k.events.findLast((v) => v.due);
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
