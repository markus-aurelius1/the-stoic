import { test } from "node:test";
import assert from "node:assert/strict";
import { initial, add, midnight, HOUR, blank, uid } from "../src/model.ts";
import {
  writingDays,
  writingProgress,
  writingStats,
  logAnswers,
  volumes,
  studyOverlap,
  conventional,
  gap,
} from "../src/writing.ts";

const today = "2024-03-01";
const at = midnight(today) + 10 * HOUR;
test("local midnight, inclusive custom ranges, leap days and double taps", () => {
  const d = initial();
  logAnswers(d, "GS-3", midnight(today) - 1);
  logAnswers(d, "GS-2", midnight(today));
  assert.throws(() => logAnswers(d, "GS-2", midnight(today) + 320), /Already/);
  assert.throws(() => logAnswers(d, "GS-2", at, "2024-03-02", 1, true));
  logAnswers(d, "Essay", at, "2024-02-28", 1, true);
  logAnswers(d, "GS-4", at, "2024-02-25", 3, true);
  const days = writingDays(d.answers, today);
  const s = writingStats(days, "2024-02-28", today);
  assert.equal(s.previous, 3);
  assert.equal(s.current, 3);
  assert.equal(s.longest, 3);
  assert.equal(s.answers, 2);
  assert.equal(s.active, 3);
  assert.equal(s.essays.length, 1);
  assert.equal(s.momentum.at(-1).seven, 5 / 6);
  assert.equal(s.coverage[4].elapsed, 1);
  assert.equal(s.records[1].best, 2);
  assert.equal(gap("2024-03-09", "2024-03-11"), 2);
  for (const unit of ["Day", "Week", "Month", "Year"]) {
    const bars = volumes(days, s.from, s.to, unit);
    assert.equal(
      bars.reduce((sum, b) => sum + conventional(b.counts), 0),
      2,
    );
    assert.equal(bars[0].date, s.from);
    assert.equal(bars.at(-1).end, today);
  }
});
test("projection, milestones, essays and inactive days", () => {
  const d = initial();
  const goal = { ...d.writingGoal, target: 10, deadline: add(today, 2) };
  const calc = () =>
    writingProgress(writingDays(d.answers, today), goal, today);
  assert.equal(calc().projected, "");
  logAnswers(d, "Essay", at);
  assert.equal(calc().total, 0);
  logAnswers(d, "GS-1", at, today, 1, true);
  assert.equal(calc().projected, "");
  logAnswers(d, "GS-4", at, add(today, -1), 3, true);
  assert.equal(calc().pace, 2);
  assert.equal(calc().required, 2);
  assert.equal(calc().projected, add(today, 3));
  assert.equal(calc().ahead, -1);
  goal.essays = true;
  assert.equal(calc().total, 5);
  assert.equal(calc().milestones.find((m) => m.n === 5).date, today);
  logAnswers(d, "GS-2", at, today, 7, true);
  assert.equal(calc().remaining, 0);
  assert.equal(calc().projected, today);
  assert.equal(calc().milestones.at(-1).date, today);
  goal.target = 500;
  const future = add(today, 35);
  const p = writingProgress(writingDays(d.answers, future), goal, future);
  assert.equal(p.pace, 0);
  assert.equal(p.required, null);
  assert.equal(p.projected, "");
});
test("rolling windows include prior data across a year boundary, ignore inactive gaps in records", () => {
  const d = initial();
  for (let i = 0; i < 63; i++)
    logAnswers(d, "GS-3", at, add(today, -i), i + 1, true);
  const days = writingDays(d.answers, today);
  const s = writingStats(days, today, today);
  assert.equal(s.momentum[0].seven, 4);
  assert.equal(s.momentum[0].thirty, 15.5);
  assert.equal(writingProgress(days, d.writingGoal, today).pace, 15.5);
  assert.equal(volumes(days, days[0].date, today, "Year").length, 2);
  assert.equal(writingStats(days, days[0].date, today).longest, 63);
});
test("only live increments in saved matching focus time count toward overlap", () => {
  const d = initial();
  d.subjects[0].name = "GS 3";
  const row = {
    ...blank,
    subject: d.subjects[0].id,
    kind: "Focus",
    start: at,
    end: at + HOUR,
    id: uid(),
    group: uid(),
  };
  d.entries.push(
    row,
    { ...row, id: uid() },
    { ...row, kind: "Break", start: at + HOUR, end: at + 2 * HOUR },
  );
  logAnswers(d, "GS-3", at);
  logAnswers(d, "GS-3", at, today, 3, true);
  logAnswers(d, "GS-3", at + HOUR);
  logAnswers(d, "GS-2", at);
  assert.deepEqual(studyOverlap(d, today, today), [
    { paper: "GS-3", n: 1, hours: 1 },
  ]);
  d.analyticsSince = at + 1;
  assert.deepEqual(studyOverlap(d, today, today), []);
});
