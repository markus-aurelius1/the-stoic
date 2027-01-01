import { test } from "node:test";
import assert from "node:assert/strict";
import {
  initial,
  add,
  midnight,
  MIN,
  HOUR,
  streak,
  daily,
  newTask,
} from "../src/model.ts";
import { quantile, usual, runway, estimates, quickAdd } from "../src/pace.ts";
import { availableColors, palette, subjectTone } from "../src/tones.ts";
const today = "2026-02-23",
  d = initial();
const rows = Array.from({ length: 8 }, (_, i) => {
  const start = midnight(add(today, -i)) + 9 * HOUR;
  return { kind: "Focus", start, end: start + HOUR, task: String(i) };
});
test("display colours map both ways without changing old values", () => {
  assert.deepEqual(
    d.subjects.map((x) => x.color),
    palette.slice(0, 4),
  );
  assert.equal(availableColors(d)[0], palette[4]);
  assert.equal(subjectTone("#9071C8", false), "#aa6be2");
  assert.equal(subjectTone("#005b9e", true), palette[0]);
  const grey = subjectTone("#ffffff", false).split(" ");
  assert.equal(grey[0], "oklch(0.66");
  assert.ok(+grey[1] < 0.03);
  assert.match(subjectTone("#451525", true), /^oklch\(0.55 0.1 /);
});
test("quarter-hour band requires seven eligible days, time off never counts or breaks a streak", () => {
  assert.equal(quantile([1, 3, 2, 4], 0.25), 1.75);
  assert.deepEqual(usual(rows, today, d.settings)[38].band, [
    30 * MIN,
    30 * MIN,
    30 * MIN,
  ]);
  const away = [{ from: add(today, -3), to: add(today, -2) }];
  assert.equal(usual(rows, today, { ...d.settings, away })[38].band, null);
  assert.equal(
    streak(daily(rows.filter((_, i) => i !== 2)), today, [], away).current,
    6,
  );
});
test("estimate median and target pace use only recorded focus", () => {
  const tasks = rows.map((x) => ({
    ...newTask(),
    id: x.task,
    done: 1,
    estimate: 30,
  }));
  assert.equal(estimates(tasks, rows.slice(0, 4)).ratio, 0);
  assert.equal(estimates(tasks, rows).ratio, 2);
  const result = runway(rows, "", add(today, 6), today, 15 * HOUR);
  assert.equal(result.weekly, 7 * HOUR);
  assert.equal(result.projected, 12 * HOUR);
});
test("quick add identifies parts and leaves ambiguous numbers in names", () => {
  const x = quickAdd(
    "Past paper maths tomorrow 5pm 45m !high #exam",
    d.subjects,
    today,
  );
  assert.equal(x.name, "Past paper");
  assert.deepEqual(x.patch, {
    at: "17:00",
    due: add(today, 1),
    priority: "High",
    tags: "exam",
    estimate: 45,
    subject: d.subjects[0].id,
  });
  assert.equal(x.tokens.length, 6);
  assert.equal(quickAdd("Paper 2 25:00", [], today).name, "Paper 2 25:00");
});
