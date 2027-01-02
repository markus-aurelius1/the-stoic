import { test } from "node:test";
import assert from "node:assert/strict";
import "fake-indexeddb/auto";
import {
  initial,
  MIN,
  HOUR,
  begin,
  toggle,
  finish,
  add,
  day,
  midnight,
  restoreData,
  complete,
  newTask,
  total,
  uid,
  blank,
} from "../src/model.ts";
import { dayPlan } from "../src/planning.ts";
import { activity, outlook, recency } from "../src/learning.ts";
import {
  indexFor,
  coverage,
  schedule,
  gap,
  syncKnowledge,
  setReview,
  correct,
} from "../src/revision.ts";
import {
  removeRows,
  restoreBins,
  discard,
  duplicate,
} from "../src/management.ts";
import {
  load,
  change,
  exportArchive,
  readBackup,
  exportBackup,
  decodeBackup,
} from "../src/store.ts";

const origin = "2024-03-09",
  date = (i) => add(origin, i),
  at = (i) => midnight(date(i)) + 10 * HOUR;
function visit(d, i, m = 20, task = d.tasks[0], review = false, start = at(i)) {
  begin(
    d,
    start,
    { task: task.id, subject: task.subject, mode: "Stopwatch" },
    review,
  );
  finish(d, start + m * MIN);
  task.done ||= start + m * MIN;
}
function read(d) {
  syncKnowledge(d);
  return d.knowledge[0];
}
test("calendar gaps, late anchor, missed stages and extension without rewritten history", () => {
  const d = initial();
  for (const i of [0, 1, 3, 10]) visit(d, i, 20, d.tasks[0], i !== 0);
  let k = read(d);
  assert.equal(k.next, date(18));
  assert.deepEqual(
    k.events.map((x) => x.gap),
    [1, 2, 7],
  );
  assert.equal(k.events[2].kind, "Overdue revision");
  assert.equal(indexFor(d, date(90)).ready.length, 1);
  visit(d, 90, 20, d.tasks[0], true);
  k = read(d);
  assert.equal(k.next, date(105));
  visit(d, 105, 20, d.tasks[0], true);
  assert.equal(read(d).next, "");
  schedule(d, [1, 3, 7, 15, 30, 60, 90, 180], at(106));
  assert.equal(read(d).next, date(135));
  assert.deepEqual(k.events, read(d).events.slice(0, 4));
  assert.equal(read(d).estimate, 20 * MIN);
  assert.equal(coverage(d.knowledge, date(106)).label, "100%");
  assert.equal(outlook(d.knowledge, date(106), 30)[28].known, 1);
  assert.deepEqual(
    restoreData(JSON.parse(JSON.stringify(d))).knowledge,
    d.knowledge,
  );
});
test("one qualifying timer, paused segments, duplicate finish, correction and historical changes", () => {
  const d = initial(),
    task = d.tasks[0];
  visit(d, 0);
  const before = structuredClone(d.tasks);
  begin(d, at(1), { task: task.id, subject: task.subject }, true);
  toggle(d, at(1) + 2 * MIN);
  assert.equal(read(d).stage, 0);
  const restarted = restoreData(d);
  toggle(restarted, at(1) + HOUR);
  finish(restarted, at(1) + HOUR + 2 * MIN);
  finish(restarted, at(1) + HOUR + 2 * MIN);
  visit(restarted, 1, 20, task, true, at(1) + 2 * HOUR);
  let k = read(restarted);
  assert.equal(k.stage, 1);
  assert.equal(k.revision, 4 * MIN);
  assert.equal(k.learning, 40 * MIN);
  assert.equal(k.events[0].ids.length, 2);
  assert.equal(k.total, total(restarted.entries));
  assert.equal(k.history[2].kind, "Continuation");
  assert.deepEqual(restarted.tasks, before);
  correct(restarted, k.events[0], "learning");
  assert.equal(read(restarted).revision, 20 * MIN);
  restarted.entries.pop();
  assert.equal(read(restarted).stage, 0);
  correct(restarted, k.events[0], "revision");
  restarted.entries[1].end -= MIN + 1;
  assert.equal(read(restarted).stage, 1);
  assert.equal(read(restarted).revision, 3 * MIN - 1);
  restarted.entries.splice(0);
  assert.equal(read(restarted), undefined);
});
test("late evening, DST transitions, pauses over midnight and daily analytics", () => {
  const tz = process.env.TZ;
  try {
    process.env.TZ = "America/New_York";
    for (const date of ["2024-03-10", "2024-11-03", "2024-12-31"]) {
      const d = initial(),
        start = midnight(date);
      visit(d, 0, 15, d.tasks[0], false, start - 15 * MIN);
      visit(d, 0, 10, d.tasks[0], false, start + MIN);
      assert.equal(read(d).stage, 0);
      assert.equal(read(d).next, date);
      assert.equal(gap(date, add(date, 1)), 1);
      const t = midnight(add(date, 1));
      visit(d, 0, 20, d.tasks[0], true, t - 10 * MIN);
      assert.equal(read(d).stage, 1);
      assert.equal(read(d).next, add(date, 3));
      const summary = activity(d, d.knowledge, date, date);
      assert.equal(summary.revised, 10 * MIN);
      assert.equal(summary.learned, 10 * MIN);
      assert.equal(
        activity(d, d.knowledge, add(date, -1), add(date, 80)).series.reduce(
          (n, x) => n + x.review + x.learn,
          0,
        ),
        45 * MIN,
      );
    }
  } finally {
    if (tz) process.env.TZ = tz;
    else delete process.env.TZ;
  }
});
test("abandoned, early, partial, explicit, non-focus and accidental activity", () => {
  const d = initial();
  visit(d, 0, 0.1);
  assert.equal(read(d), undefined);
  visit(d, 1);
  visit(d, 2, 2, d.tasks[0], false);
  begin(d, at(3), { task: d.tasks[0].id }, true);
  discard(d, at(3) + 30 * MIN);
  assert.equal(read(d).stage, 0);
  visit(d, 4, 20, d.tasks[0], true);
  visit(d, 5, 8);
  visit(d, 6, 3, d.tasks[0], true);
  visit(d, 7, 3, d.tasks[0], true);
  assert.deepEqual(
    read(d).history.map((x) => x.kind),
    [
      "Initial learning",
      "Additional study",
      "Overdue revision",
      "Additional study",
      "Scheduled revision",
      "Early revision",
    ],
  );
  d.entries.at(-1).kind = "Break";
  assert.equal(read(d).stage, 2);
});
test("distinct IDs, parent and recurring members, changing metadata, trash and reactivation", () => {
  const d = initial(),
    [a, b] = d.tasks;
  a.repeat = "Daily";
  b.name = a.name;
  b.parent = a.id;
  b.subject = a.subject;
  visit(d, 0, 60, a);
  visit(d, 1, 40, b);
  a.done = 0;
  complete(d, a.id, at(2));
  const next = d.tasks.at(-1);
  visit(d, 2, 20, next);
  const k = read(d);
  assert.equal(k.total, 80 * MIN);
  assert.equal(d.knowledge.length, 2);
  assert.equal(activity(d, d.knowledge, date(0), date(4)).learned, 120 * MIN);
  assert.equal(k.id, indexFor(d, date(8)).byTask.get(next.id).id);
  assert.equal(indexFor(d, date(8)).ready.length, 2);
  d.subjects[0].inactive = true;
  assert.equal(read(d).active, false);
  assert.equal(indexFor(d, date(8)).ready.length, 0);
  assert.equal(coverage(d.knowledge, date(8)).eligible, 0);
  d.subjects[0].inactive = false;
  d.projects.push({
    id: "exam",
    name: "Exam",
    exam: "",
    archived: false,
    target: 0,
  });
  Object.assign(next, {
    name: "Reassigned",
    project: "exam",
    subject: d.subjects[1].id,
    tags: "one",
    parent: d.tasks[2].id,
  });
  assert.equal(read(d).name, "Reassigned");
  assert.equal(read(d).project, "exam");
  assert.equal(read(d).parent, d.tasks[2].id);
  assert.equal(read(d).active, true);
  duplicate(d, "tasks", next.id);
  assert.equal(d.tasks.at(-1).series, undefined);
  removeRows(d, "tasks", [a.id]);
  assert.equal(read(d).count, 1);
  assert.equal(indexFor(d, date(7)).byTask.get(next.id).id, k.id);
  restoreBins(d, [d.trash[0].id]);
  assert.equal(read(d).total, 80 * MIN);
  assert.deepEqual(recency(d.knowledge, date(4)), [0, 2, 0, 0, 0]);
});
test("recommendations and voluntary dates never change planner fields or goals", () => {
  const d = initial();
  visit(d, 0);
  const before = structuredClone(d);
  for (const prefs of [
    { defer: date(5) },
    { planned: date(7) },
    { dismissed: read(d).anchor },
    { archived: true },
    {},
  ]) {
    setReview(d, read(d), prefs);
    read(d);
    assert.equal(
      indexFor(d, date(2)).ready.length,
      Object.keys(prefs).length ? 0 : 1,
    );
    assert.deepEqual(
      d.tasks.map(({ review, ...task }) => task),
      before.tasks,
    );
    assert.deepEqual(d.settings, before.settings);
    assert.deepEqual(d.entries, before.entries);
    assert.deepEqual(d.goals, before.goals);
  }
});
test("IndexedDB change, undo, reload, archive and JSON round trip", async () => {
  let d = await change(await load(), (v) => {
    visit(v, 0);
    visit(v, 1, 20, v.tasks[0], true);
  });
  d = await change(d, (v) => {
    v.revision.reminder = "08:30";
    schedule(v, [2, 4, 8]);
    setReview(v, d.knowledge[0], { planned: date(20) });
  });
  const k = d.knowledge[0];
  assert.equal(k.next, date(20));
  assert.deepEqual((await load()).knowledge, d.knowledge);
  assert.deepEqual(
    (await decodeBackup(JSON.parse(await exportBackup(d)))).data,
    d,
  );
  assert.deepEqual((await readBackup(await exportArchive(d))).data, d);
  d = await change(d, (v) => {
    v.entries.pop();
  });
  assert.equal(d.knowledge[0].stage, 0);
  d = await change(d, () => {}, { direction: "past" });
  assert.deepEqual(d.knowledge[0], k);
});
test("5000 topics and 30000 sessions reuse unchanged histories", () => {
  const d = initial();
  d.tasks = [];
  const start = midnight("2020-01-01");
  for (let i = 0; i < 5000; i++) {
    const t = { ...newTask(""), name: "Topic " + i, done: start };
    d.tasks.push(t);
    for (let j = 0; j < 6; j++) {
      const at = start + (i + j * 5000) * 15 * MIN;
      d.entries.push({
        ...blank,
        id: uid(),
        task: t.id,
        group: uid(),
        start: at,
        end: at + 10 * MIN,
      });
    }
  }
  const time = performance.now();
  const first = restoreData(d);
  const index = indexFor(first, "2027-01-01");
  assert.equal(index.active.length, 5000);
  assert.equal(index, indexFor(first, "2027-01-01"));
  const elapsed = performance.now() - time;
  const plan = dayPlan(first, midnight("2027-01-01") + 8 * HOUR);
  assert.equal(plan.ready.length, 5000);
  assert.equal(plan.picks.length, 5000);
  assert.ok(plan.planned <= plan.capacity);
  assert.ok(plan.shortfall > 0);
  const next = structuredClone(first);
  next.entries.pop();
  syncKnowledge(next, first);
  assert.equal(next.knowledge[0].history, first.knowledge[0].history);
  assert.equal(next.knowledge.at(-1).count, 5);
  console.log("Migration and index in ms", Math.round(elapsed));
});
test("only finished tasks enter the queue and reopening removes them", () => {
  const d = initial();
  const task = d.tasks[0];
  visit(d, 0);
  task.done = 0;
  syncKnowledge(d);
  assert.equal(indexFor(d, date(2)).queue.length, 0);
  const previous = structuredClone(d);
  complete(d, task.id, at(1));
  syncKnowledge(d, previous);
  assert.equal(indexFor(d, date(2)).queue.length, 1);
  complete(d, task.id, at(2));
  syncKnowledge(d);
  assert.equal(indexFor(d, date(2)).queue.length, 0);
});
