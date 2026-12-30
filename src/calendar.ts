import { indexFor } from "./revision.ts";
import {
  day,
  time,
  type Data,
  add,
  midnight,
  MIN,
  HOUR,
  type Entry,
  type Task,
} from "./model.ts";

/** All calendar cuts are projections. Saved IDs, groups and timestamps stay intact. */
export function dayScale(date: string) {
  const start = midnight(date),
    end = midnight(add(date, 1));
  return { start, end, minutes: (end - start) / MIN };
}
export function planInterval(task: Task) {
  if (!task.due || !task.at || !(task.estimate > 0)) return;
  const start =
    task.flex &&
    day(task.flex.start) === task.due &&
    time(task.flex.start) === task.at
      ? task.flex.start
      : Date.parse(task.due + "T" + task.at);
  if (!Number.isFinite(start)) return;
  return { start, end: start + task.estimate * MIN };
}
// Calendar projections may carry a different date than their source task.
// Editors always resolve the original by ID before saving.
export function calendarTasks(d: Data, today: string) {
  const index = indexFor(d, today);
  return d.tasks.map((t) => {
    const f = t.flex;
    if (!f || t.at || t.event || t.repeat !== "Never" || t.series || t.next)
      return t;
    const k = index.byTask.get(t.id);
    if (
      !f.locked &&
      (f.review
        ? !k?.active || !k.next || k.next > day(f.start)
        : t.done || (k && k.lastDate === day(f.start)))
    )
      return t;
    return {
      ...t,
      due: day(f.start),
      at: time(f.start),
      estimate: f.minutes,
      name: (f.review ? "Review · " : "") + t.name,
    };
  });
}
export type CalendarBlock = {
  start: number;
  end: number;
  task?: Task;
  entry?: Entry;
  continuesBefore: boolean;
  continuesAfter: boolean;
  slot: number;
  columns: number;
};
export function calendarBlocks(
  date: string,
  plans: Task[],
  rows: Entry[],
  minMinutes = 0,
) {
  const scale = dayScale(date),
    blocks: CalendarBlock[] = [];
  const push = (
    start: number,
    end: number,
    item: { task?: Task; entry?: Entry },
  ) => {
    if (!(start < scale.end && end > scale.start && end > start)) return;
    blocks.push({
      ...item,
      start: Math.max(start, scale.start),
      end: Math.min(end, scale.end),
      continuesBefore: start < scale.start,
      continuesAfter: end > scale.end,
      slot: 0,
      columns: 1,
    });
  };
  for (const task of plans) {
    const interval = planInterval(task);
    if (interval) push(interval.start, interval.end, { task });
  }
  // Defensively clip even when the caller has already grouped by date.
  for (const entry of rows) push(entry.start, entry.end, { entry });
  blocks.sort(
    (a, b) =>
      a.start - b.start ||
      b.end - a.end ||
      (a.task?.id || a.entry!.id).localeCompare(b.task?.id || b.entry!.id),
  );
  const slots: number[] = [];
  let group: CalendarBlock[] = [];
  const finishGroup = () => {
    for (const block of group) block.columns = slots.length;
  };
  for (const block of blocks) {
    if (slots.every((end) => end <= block.start)) {
      finishGroup();
      slots.length = 0;
      group = [];
    }
    const free = slots.findIndex((end) => end <= block.start);
    block.slot = free < 0 ? slots.length : free;
    slots[block.slot] = Math.max(block.end, block.start + minMinutes * MIN);
    group.push(block);
  }
  finishGroup();
  return blocks;
}
/** Elapsed-time positions keep repeated DST hours distinct and durations proportional. */
export const dayPosition = (date: string, timestamp: number) => {
  const { start, end } = dayScale(date);
  return Math.max(0, Math.min(1, (timestamp - start) / (end - start)));
};
export function dayTicks(date: string) {
  const { start, end } = dayScale(date);
  const ticks = [];
  for (let at = start; at < end; at += HOUR)
    ticks.push({ at, position: dayPosition(date, at) });
  return ticks;
}
