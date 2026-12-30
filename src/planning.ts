import {
  add,
  newTask,
  day,
  focus,
  inRange,
  live,
  MIN,
  midnight,
  off,
  total,
  type Data,
  type Task,
  type Project,
} from "./model.ts";
import { planInterval } from "./calendar.ts";
import { gap, indexFor, type Knowledge } from "./revision.ts";
import { quantile } from "./pace.ts";

export function outlineTasks(text: string, subject: string, project: string) {
  const tasks: Task[] = [],
    stack: { id: string; level: number }[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const name = raw
      .trim()
      .replace(/^[-*•]\s+/, "")
      .trim();
    if (!name) continue;
    const level = raw.replaceAll("\t", "  ").search(/\S/);
    while (stack.length && stack.at(-1)!.level >= level) stack.pop();
    const t = {
      ...newTask("", subject),
      name,
      project,
      parent: stack.at(-1)?.id || "",
      estimate: 0,
    };
    tasks.push(t);
    stack.push({ id: t.id, level });
  }
  return tasks;
}
export type Topic = {
  task: Task;
  k?: Knowledge;
  exam?: Project;
  state: string;
  leaf: boolean;
};
export function topicsFor(d: Data, today: string) {
  const { byTask } = indexFor(d, today);
  const projects = new Map(d.projects.map((p) => [p.id, p]));
  const subjects = new Map(d.subjects.map((s) => [s.id, s]));
  const topics = new Map<string, Topic>();
  const parents = new Set<string>();
  for (const task of d.tasks) {
    const subject = subjects.get(task.subject);
    const exam = projects.get(task.project ?? subject?.project ?? "");
    if (
      task.archived ||
      task.event ||
      subject?.archived ||
      exam?.archived ||
      projects.get(subject?.project || "")?.archived
    )
      continue;
    const k = byTask.get(task.id);
    if (k?.archived) continue;
    const due = k?.suggested;
    const state = !k
      ? "Unseen"
      : !due
        ? "Cycle complete"
        : !k.active
          ? "Studied"
          : due < today
            ? "Overdue"
            : due === today
              ? "Due"
              : "Studied";
    topics.set(task.id, { task, k, exam, state, leaf: true });
    if (task.parent) parents.add(task.parent);
  }
  const seen = new Set<string>();
  const result: Topic[] = [];
  for (const topic of [...topics.values()].reverse()) {
    const { task, k } = topic;
    const id = task.series || task.id;
    if (
      seen.has(id) ||
      (k && k.task !== task.id) ||
      (!k && topics.has(task.next))
    )
      continue;
    seen.add(id);
    topic.leaf = !(k?.members ?? [task.id]).some((x) => parents.has(x));
    result.push(topic);
  }
  return result.reverse();
}
export function effort({ task, k }: Topic, review: boolean) {
  const history = review
    ? k?.estimate
    : k && !task.estimate
      ? quantile(k.history.filter((v) => v.ms && !v.revision).map((v) => v.ms))
      : 0;
  if (history)
    return { minutes: Math.max(1, Math.ceil(history / MIN)), basis: "history" };
  if (task.estimate)
    return {
      minutes: Math.ceil(task.estimate),
      basis: task.estimate === 25 ? "default estimate" : "task estimate",
    };
  return { minutes: review ? 10 : 25, basis: "fallback" };
}
export function examSummary(exam: Project, topics: Topic[], today: string) {
  const parents = new Set(
    topics
      .filter((t) => t.exam?.id === exam.id && !t.leaf)
      .map((t) => t.task.id),
  );
  const leaves = topics.filter((t) => t.leaf && t.exam?.id === exam.id);
  const unseen = leaves.filter((t) => !t.k);
  const pending = leaves.filter(
    (t) =>
      t.k?.active &&
      t.k.suggested &&
      (!exam.exam || t.k.suggested <= exam.exam),
  );
  const work = [
    ...unseen.map((t) => effort(t, false)),
    ...pending.map((t) => effort(t, true)),
  ];
  return {
    days: exam.exam ? gap(today, exam.exam) : null,
    count: leaves.length,
    studied: leaves.length - unseen.length,
    revised: leaves.filter((t) => t.k?.stage).length,
    overdue: leaves.filter((t) => t.state === "Overdue").length,
    reviews: pending.length,
    minutes: work.reduce((n, x) => n + x.minutes, 0),
    fallback: work.some((x) => x.basis === "fallback"),
    incomplete:
      !leaves.length ||
      topics.some((t) => t.leaf && !t.exam) ||
      topics.some((t) => parents.has(t.task.parent) && t.exam?.id !== exam.id),
  };
}

type Flex = NonNullable<Task["flex"]>;
export const flexible = (t: Task) =>
  !t.event && !t.at && t.repeat === "Never" && !t.series && !t.next;
const priority = { High: 0, Normal: 1, Low: 2 };
type Pick = Topic & {
  review: boolean;
  minutes: number;
  basis: string;
  reason: string;
  deadline: string;
  late: number;
  required: boolean;
  start?: number;
  fixed: boolean;
};
export function dayPlan(d: Data, now: number) {
  const today = day(now),
    end = midnight(add(today, 1));
  const { ready, byTask } = indexFor(d, today);
  const rest = off(d.settings, today);
  const used =
    total(focus(inRange(d.entries, today))) +
    total(focus(inRange(live(d, now), today)));
  const remaining = rest
    ? 0
    : Math.max(0, Math.floor(d.settings.goal * 60 - used / MIN));
  const busy: { start: number; end: number }[] = [];
  let reserved = 0;
  const slots = new Map<string, Flex>();
  const fixed = new Map<string, number>();
  const subjects = new Map(d.subjects.map((s) => [s.id, s]));
  const hidden = new Set(d.projects.filter((p) => p.archived).map((p) => p.id));
  for (const t of d.tasks) {
    const s = subjects.get(t.subject);
    if (
      t.archived ||
      s?.archived ||
      hidden.has(s?.project || "") ||
      hidden.has(t.project || "")
    )
      continue;
    const f = t.flex;
    // Retain user edits and blocks already in progress. Expired suggestions can move.
    const running = f && f.start <= now && f.start + f.minutes * MIN > now;
    const topic = byTask.get(t.id);
    const pending = f?.review
      ? topic?.active && topic.next && topic.next <= today
      : !t.done && (!topic || topic.lastDate !== today);
    const keep =
      f && flexible(t) && (f.locked || (running && pending && !rest));
    const block =
      planInterval(t) ??
      (keep ? { start: f.start, end: f.start + f.minutes * MIN } : undefined);
    if (!block) continue;
    if (block.end <= now || block.start >= end) continue;
    busy.push(block);
    if (!t.event && (!t.done || f?.review)) {
      reserved += Math.ceil(
        (Math.min(end, block.end) - Math.max(now, block.start)) / MIN,
      );
      fixed.set(t.id, block.start);
      if (keep) slots.set(t.id, f);
    }
  }
  busy.sort((a, b) => a.start - b.start);
  const gaps: { start: number; end: number }[] = [];
  let cursor = Math.ceil(now / MIN) * MIN;
  let conflict = 0;
  for (const b of [...busy, { start: end, end }]) {
    if (b.start > cursor) gaps.push({ start: cursor, end: b.start });
    if (b.start < cursor)
      conflict += Math.max(
        0,
        Math.min(cursor, b.end) - Math.max(b.start, Math.ceil(now / MIN) * MIN),
      );
    cursor = Math.max(cursor, b.end);
  }
  const free = gaps.reduce(
    (n, x) => n + Math.floor((x.end - x.start) / MIN),
    0,
  );
  const capacity = Math.min(Math.max(0, remaining - reserved), free);
  const picks: Pick[] = [];
  for (const topic of topicsFor(d, today)) {
    const { task: t, k, exam } = topic;
    const review = !!(k?.active && k.next && k.next <= today);
    const deadline = (!t.done && t.due) || "";
    const planned = fixed.get(t.id);
    if (
      !review &&
      (t.done ||
        !topic.leaf ||
        (k && k.lastDate === today) ||
        (deadline > today && (t.at || t.repeat !== "Never")))
    )
      continue;
    if (t.id === d.timer?.task) continue;
    const late = review ? Math.max(0, gap(k!.suggested, today)) : -1;
    const required =
      review ||
      !!(deadline && deadline <= today) ||
      !!(exam?.exam && exam.exam === today);
    const reason =
      [
        deadline &&
          (deadline === today
            ? "Due today"
            : deadline < today
              ? "Due " + deadline
              : "Deadline " + deadline),
        review &&
          (late
            ? late + "d overdue"
            : k?.planned
              ? "Scheduled review"
              : "Review due"),
        exam?.exam &&
          exam.exam >= today &&
          "Exam in " + gap(today, exam.exam) + "d",
        t.priority !== "Normal" && t.priority + " priority",
        planned && "On calendar",
      ]
        .filter(Boolean)
        .join(" · ") || "Open task";
    const estimate =
      planned !== undefined
        ? { minutes: t.flex?.minutes ?? t.estimate, basis: "calendar" }
        : effort(topic, review);
    picks.push({
      ...topic,
      ...estimate,
      review,
      deadline,
      late,
      required,
      reason,
      start: planned,
      fixed: planned !== undefined,
    });
  }
  const hard = (p: Pick) =>
    p.deadline && p.deadline <= today ? p.deadline : "z";
  const examDate = (p: Pick) =>
    p.exam?.exam && p.exam.exam >= today ? p.exam.exam : "z";
  picks.sort(
    (a, b) =>
      hard(a).localeCompare(hard(b)) ||
      b.late - a.late ||
      examDate(a).localeCompare(examDate(b)) ||
      priority[a.task.priority] - priority[b.task.priority] ||
      (a.deadline || "z").localeCompare(b.deadline || "z") ||
      a.task.id.localeCompare(b.task.id),
  );
  let budget = capacity,
    unplaced = 0,
    needed = 0;
  for (const p of picks) {
    const t = p.task;
    if (p.fixed) continue;
    if (p.required) needed += p.minutes;
    const hole =
      p.minutes <= budget
        ? gaps.find((x) => x.start + p.minutes * MIN <= x.end)
        : undefined;
    if (!hole || t.flex?.locked || p.minutes > 1440) {
      if (p.required) unplaced += p.minutes;
      continue;
    }
    p.start = hole.start;
    hole.start += p.minutes * MIN;
    budget -= p.minutes;
    if (flexible(t) && t.skipPlan !== today)
      slots.set(t.id, {
        start: p.start,
        minutes: p.minutes,
        review: p.review,
        locked: false,
      });
  }
  const assigned = picks
    .filter((p) => p.start !== undefined)
    .sort((a, b) => a.start! - b.start!);
  const next = rest ? undefined : assigned[0];
  return {
    today,
    ready,
    rest,
    remaining,
    reserved,
    capacity,
    planned: capacity - budget,
    picks,
    slots,
    next,
    unplaced,
    conflict: Math.ceil(conflict / MIN),
    shortfall:
      Math.max(0, reserved - remaining) + Math.max(0, needed - capacity),
  };
}
export type DayPlan = ReturnType<typeof dayPlan>;
export function applyPlan(d: Data, plan: DayPlan) {
  if (d.revision.autoPlan) d.revision.planDate = plan.today;
  for (const t of d.tasks) {
    if (t.flex?.locked || !flexible(t)) continue;
    const slot = plan.slots.get(t.id);
    if (slot) t.flex = slot;
    else delete t.flex;
  }
}
