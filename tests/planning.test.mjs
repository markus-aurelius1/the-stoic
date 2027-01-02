import { test } from "node:test";
import assert from "node:assert/strict";
import "fake-indexeddb/auto";
import {
  initial,
  MIN,
  day,
  midnight,
  newTask,
  restoreData,
  begin,
  finish,
  complete,
  add,
} from "../src/model.ts";
import {
  indexFor,
  queueDate,
  recordReview,
  syncKnowledge,
  setReview,
  correct,
} from "../src/revision.ts";
import {
  topicsFor,
  examSummary,
  outlineTasks,
  dayPlan,
  applyPlan,
} from "../src/planning.ts";
import { calendarTasks, planInterval } from "../src/calendar.ts";
import { change, load, readBackup, exportArchive } from "../src/store.ts";

const date = (n) => add("2025-01-01", n - 1);
const at = (n) => midnight(date(n)) + 600 * MIN;
const setup = () => {
  const d = initial();
  d.tasks = [{ ...newTask("", d.subjects[0].id), name: "Proofs" }];
  return d;
};
function study(d, n, review = false, t = d.tasks[0]) {
  begin(
    d,
    at(n),
    { task: t.id, subject: t.subject, mode: "Stopwatch" },
    review,
  );
  finish(d, at(n) + 15 * MIN);
  finish(d, at(n) + 15 * MIN);
  t.done ||= at(n) + 15 * MIN;
  return read(d);
}
function read(d) {
  syncKnowledge(d);
  return d.knowledge[0];
}
test("January milestones, same-day guards, continuation, retry, late shift and restart", () => {
  const d = setup();
  assert.equal(study(d, 1).next, date(2));

  for (const [n, next] of [
    [2, 4],
    [4, 8],
    [8, 16],
    [16, 31],
    [31, 0],
  ]) {
    const k = study(d, n, true);
    assert.equal(k.next, next ? date(next) : "");
    recordReview(d, k, "Reviewed", at(n) + 20 * MIN);
    assert.equal(read(d).stage, k.stage);
  }
  assert.equal(indexFor(d, date(40)).ready.length, 0);
  assert.equal(topicsFor(d, date(40))[0].state, "Cycle complete");
  recordReview(d, read(d), "Restart", at(40));
  assert.equal(read(d).next, date(41));
  assert.equal(topicsFor(d, date(40))[0].state, "Studied");
  assert.equal(read(d).stage, 0);
  assert.equal(read(d).count, 6);
  assert.equal(read(d).total, 90 * MIN);
  const late = setup();
  study(late, 1);
  assert.equal(study(late, 4).stage, 0);
  const k = read(late);
  assert.equal(k.next, date(2));
  assert.equal(day(k.last), date(4));
  assert.equal(indexFor(late, date(90)).ready.length, 1);
  setReview(late, k, { defer: date(6) });
  assert.equal(read(late).suggested, date(2));
  assert.equal(queueDate(read(late), date(6)), date(2));
  recordReview(late, read(late), "Reviewed", at(6));
  assert.equal(read(late).next, date(8));
  assert.equal(read(late).total, 30 * MIN);
  assert.equal(late.entries.length, 2);
  recordReview(late, read(late), "Again", at(8));
  assert.equal(read(late).next, date(9));
  assert.equal(read(late).stage, 1);
  assert.equal(study(late, 9, true).next, date(13));
  late.entries.at(-1).again = true;
  assert.equal(read(late).stage, 1);
  assert.equal(read(late).next, date(10));
  assert.deepEqual(restoreData(late).knowledge, late.knowledge);
});
test("legacy correction, changed entry dates and archives update the queue", () => {
  const d = setup();
  study(d, 1);
  study(d, 3);
  for (const e of d.entries) e.study = "auto";
  const k = read(d);
  assert.ok(k.estimated);
  assert.equal(k.stage, 0);
  correct(d, k.history[1], "revision");
  assert.equal(read(d).next, date(5));
  const before = structuredClone(d);
  const e = d.entries[1];
  e.start = at(6);
  e.end = at(6) + MIN;
  syncKnowledge(d, before);
  assert.equal(d.knowledge[0].next, date(8));
  assert.equal(read(d).next, date(8));
  d.subjects[0].inactive = true;
  read(d);
  assert.equal(dayPlan(d, at(9)).ready.length, 0);
  d.subjects[0].inactive = false;
  d.tasks[0].archived = true;
  read(d);
  assert.equal(dayPlan(d, at(9)).picks.length, 0);
  assert.equal(read(d).stage, 1);
});
test("leaf denominator, equal names, subject inheritance, review coverage and workload", () => {
  const d = setup(),
    exam = {
      name: "Final",
      id: "e",
      exam: date(14),
      target: 0,
      archived: false,
    };
  d.projects.push(exam);
  d.subjects[0].project = exam.id;
  d.tasks.push(
    ...outlineTasks("Unit\n  Proofs\n  Matrices", d.subjects[0].id, exam.id),
  );
  let topics = topicsFor(d, date(1));
  assert.equal(examSummary(exam, topics, date(1)).count, 3);
  assert.equal(topics.filter((x) => x.state === "Unseen").length, 4);
  study(d, 1);
  assert.equal(topicsFor(d, date(2))[0].state, "Due");
  assert.equal(topicsFor(d, date(3))[0].state, "Overdue");
  study(d, 3, true);
  topics = topicsFor(d, date(4));
  const s = examSummary(exam, topics, date(4));
  assert.equal(s.revised, 1);
  assert.equal(s.studied, 1);
  assert.equal(s.days, 10);
  assert.equal(s.minutes, 75);
  assert.ok(s.fallback);
  d.tasks.at(-1).project = "";
  assert.equal(
    examSummary(exam, topicsFor(d, date(4)), date(4)).incomplete,
    true,
  );
});
test("busy intervals, honest shortfall, stable previews, missed blocks, locks, excluded weekends", () => {
  const d = setup();
  const t = d.tasks[0];
  t.due = date(1);
  t.estimate = 30;
  t.priority = "High";
  const meeting = {
    ...newTask(date(1)),
    name: "Class",
    at: "10:15",
    estimate: 45,
    event: true,
    repeat: "Daily",
  };
  const second = { ...newTask(date(1)), name: "Vocab", estimate: 40 };
  d.tasks.push(meeting, second);
  const conflict = { ...meeting, id: "overlap", at: "10:45" };
  assert.equal(
    dayPlan({ ...d, tasks: [meeting, conflict] }, at(1)).conflict,
    15,
  );
  const fixed = structuredClone(meeting);
  d.settings.goal = 1;
  let plan = dayPlan(d, at(1));
  assert.equal(plan.shortfall, 10);
  assert.equal(plan.slots.get(t.id).start, at(1) + 60 * MIN);
  assert.equal(t.flex, undefined);
  applyPlan(d, plan);
  const original = structuredClone(d.tasks);
  applyPlan(d, dayPlan(d, at(1)));
  assert.deepEqual(d.tasks, original);
  assert.equal(calendarTasks(d, date(1)).filter(planInterval).length, 2);
  applyPlan(d, dayPlan(d, at(1) + 120 * MIN));
  assert.equal(t.flex.start, at(1) + 120 * MIN);
  assert.equal(t.due, date(1));
  assert.equal(t.at, "");
  t.flex.locked = true;
  const locked = structuredClone(t.flex);
  d.settings.rest = [5, 6];
  for (const n of [4, 5]) {
    plan = dayPlan(d, at(n));
    assert.equal(plan.capacity, 0);
    assert.ok(plan.shortfall > 0);
    assert.equal(plan.next, undefined);
    applyPlan(d, plan);
    assert.deepEqual(t.flex, locked);
    assert.deepEqual(meeting, fixed);
  }
  d.settings.away = [{ from: date(6), to: date(6) }];
  assert.equal(dayPlan(d, at(6)).capacity, 0);
});
test("opted-in replanning moves missed work and clears saved focus, preserving manual locks", async (ctx) => {
  let now = at(1);
  ctx.mock.method(Date, "now", () => now);
  const sample = setup(),
    t = sample.tasks[0];
  const locked = {
    ...newTask(date(3)),
    name: "Fixed",
    flex: {
      locked: true,
      review: false,
      start: at(1) + 120 * MIN,
      minutes: 20,
    },
  };
  const event = {
    ...newTask(date(1)),
    name: "Class",
    event: true,
    at: "10:00",
    estimate: 30,
    repeat: "Weekly",
  };
  let d = await change(await load(), (v) => {
    v.subjects = sample.subjects;
    v.tasks = [t, locked, event];
    v.entries = [];
    v.revision.autoPlan = false;
  });
  assert.equal(d.tasks[0].flex, undefined);
  d = await change(d, (v) => {
    v.revision.autoPlan = true;
  });
  assert.equal(d.tasks[0].flex.start, now + 30 * MIN);
  now += 60 * MIN;
  d = await change(d, () => {});
  assert.equal(d.tasks[0].flex.start, now);
  const next = await change(d, (v) =>
    begin(v, now, { task: t.id, subject: t.subject, mode: "Stopwatch" }),
  );
  now += 10 * MIN;
  d = await change(next, (v) => finish(v, now));
  assert.equal(d.tasks[0].flex, undefined);
  assert.equal(d.knowledge[0].next, "");
  assert.deepEqual(d.tasks[1], locked);
  assert.deepEqual(d.tasks[2], event);
  d = await change(d, (v) => complete(v, t.id, now));
  now = at(2);
  d = await change(d, () => {});
  assert.equal(d.tasks[0].flex.review, true);
  d = await change(d, (v) => {
    v.subjects[0].inactive = true;
    v.tasks[0].done = now;
  });
  assert.equal(d.tasks[0].flex, undefined);
  assert.equal(indexFor(d, date(2)).ready.length, 0);
  assert.deepEqual(d.tasks[1], locked);
  assert.deepEqual(d.tasks[2], event);
});
test("review and flexible block survive backup, one-step undo and redo", async () => {
  let d = await change(await load(), (v) => {
    Object.assign(v, setup());
    study(v, 1);
  });
  const plan = dayPlan(d, at(4));
  assert.equal(plan.next.review, true);
  d = await change(d, (v) => applyPlan(v, plan));
  assert.ok(d.tasks[0].flex.review);
  d = await change(d, () => {}, { direction: "past" });
  assert.equal(d.tasks[0].flex, undefined);
  d = await change(d, () => {}, { direction: "future" });
  assert.equal(d.tasks[0].flex.start, at(4));
  d = await change(d, (v) =>
    recordReview(v, d.knowledge[0], "Reviewed", at(4)),
  );
  assert.equal(d.knowledge[0].next, date(6));
  assert.equal(dayPlan(d, at(4) + MIN).next, undefined);
  assert.deepEqual((await readBackup(await exportArchive(d))).data, d);
  d = await change(d, () => {}, { direction: "past" });
  assert.equal(d.knowledge[0].stage, 0);
});
