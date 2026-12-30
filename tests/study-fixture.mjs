import {
  initial,
  begin,
  toggle,
  finish,
  midnight,
  MIN,
  HOUR,
  blank,
  restoreData,
} from "../src/model.ts";
import { discard, removeRows } from "../src/management.ts";
export const today = "2026-01-02",
  mid = midnight(today);
export function fixture() {
  const d = initial(),
    task = d.tasks[0],
    subject = task.subject;
  d.settings.follow = false;
  d.settings.scene = "blossom";
  d.projects.push({
    name: "Finals",
    id: "exam",
    exam: "2026-02-22",
    target: 0,
    archived: false,
  });
  Object.assign(task, {
    name: "Integral test",
    project: "exam",
    due: today,
    at: "07:00",
    estimate: 60,
    tags: "algebra",
    starter: false,
  });
  // One logical session across midnight and one older, uninstrumented interval.
  begin(d, mid - 20 * MIN, { mode: "Stopwatch", subject, task: task.id });
  finish(d, mid + 10 * MIN);
  d.entries.push({
    ...blank,
    group: "old",
    id: "old",
    start: mid + HOUR,
    end: mid + HOUR + 15 * MIN,
  });
  const start = mid + 7 * HOUR;
  begin(d, start, { mode: "Countdown", minutes: 60, tags: "algebra" });
  toggle(d, start + 20 * MIN);
  toggle(d, start + 30 * MIN);
  finish(d, start + 70 * MIN);
  begin(d, start + 71 * MIN, { ...blank, kind: "Break" });
  finish(d, start + 76 * MIN);
  begin(d, start + 77 * MIN, { kind: "Distraction" });
  finish(d, start + 80 * MIN);
  begin(d, start + 81 * MIN, { kind: "Personal" });
  finish(d, start + 84 * MIN);
  begin(d, start + 85 * MIN, { ...blank });
  discard(d, start + 86 * MIN);
  begin(d, start + 87 * MIN);
  finish(d, start + 88 * MIN);
  removeRows(d, "entries", [d.entries.at(-1).id]);
  d.draft.subject = subject;
  return restoreData(JSON.parse(JSON.stringify(d)));
}
