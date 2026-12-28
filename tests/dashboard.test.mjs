import { test } from "node:test";
import assert from "node:assert/strict";
import {
  dots,
  earned,
  levelData,
  medals,
  monthly,
  ranks,
  streakData,
  streakPath,
  todayData,
  weekdays,
  weeks,
} from "../src/progress.ts";
import { add, HOUR, initial, midnight, total } from "../src/model.ts";

const today = "2026-12-28"; // A Monday.
let id = 0;
const row = (date, hours, more = {}) => {
  const start = midnight(date) + (more.at ?? 9) * HOUR;
  return {
    id: String(++id),
    group: String(id),
    start,
    end: start + hours * HOUR,
    subject: "",
    task: "",
    description: "",
    notes: "",
    tags: "",
    kind: "Focus",
    ...more,
  };
};
const setup = (settings = {}) => {
  const d = initial();
  Object.assign(d.settings, { goal: 3, rest: [] }, settings);
  return d;
};

test("today counts focus only and measures it against the goal", () => {
  const rows = [
    row(today, 1),
    row(today, 1, { kind: "Break", at: 11 }),
    row(add(today, -1), 5),
  ];
  const t = todayData(setup(), rows, today);
  assert.equal(t.n, HOUR);
  assert.equal(t.left, 2 * HOUR);
  assert.equal(t.part, 1 / 3);
  assert.equal(t.sessions, 1);
  assert.equal(todayData(setup(), [row(today, 4)], today).part, 1);
});
test("a rest day has no goal to miss", () => {
  const t = todayData(setup({ rest: [0] }), [], today);
  assert.deepEqual([t.rest, t.goal, t.left, t.part], [true, 0, 0, 0]);
});
test("streak path moves forward every day and always shows what is next", () => {
  for (let n = 0; n <= 5200; n++) {
    const { steps, place, next, left } = streakPath(n);
    assert.equal(steps.length, 5);
    assert.ok(place >= 0 && place <= 1, n + " sits at " + place);
    if (next) assert.equal(left, next - n);
    else assert.equal(left, 0);
    for (const s of steps)
      assert.ok(s.n <= n ? s.at <= place + 1e-9 : s.at > place, n + ":" + s.n);
  }
  assert.equal(streakPath(0).place, 0);
  assert.deepEqual(
    streakPath(18).steps.map((s) => s.n),
    [7, 14, 30, 60, 100],
  );
});
test("streak week ends today and keeps a streak alive until the day is over", () => {
  const rows = [1, 2, 3].map((n) => row(add(today, -n), 1));
  const s = streakData(setup(), rows, today);
  assert.equal(s.current, 3);
  assert.equal(s.done, false);
  assert.equal(s.days.at(-1).k, today);
  assert.deepEqual(
    s.days.map((x) => x.on),
    [false, false, false, true, true, true, false],
  );
  assert.equal(
    streakData(setup(), [...rows, row(today, 0.5)], today).current,
    4,
  );
});
test("months and weeks run oldest first and never lose time", () => {
  const rows = [
    row("2026-07-01", 1),
    row("2026-07-31", 2),
    row("2026-12-01", 4),
    row(today, 1),
  ];
  const m = monthly(rows, today);
  assert.deepEqual(
    m.map((x) => x.k),
    ["07", "08", "09", "10", "11", "12"].map((x) => "2026-" + x + "-01"),
  );
  assert.deepEqual(
    m.map((x) => x.n / HOUR),
    [3, 0, 0, 0, 0, 5],
  );
  assert.equal(monthly(rows, "2026-02-10", 3)[0].k, "2025-12-01");
  const w = weeks(rows, today);
  assert.equal(w.length, 8);
  assert.equal(w.at(-1).k, today);
  assert.equal(w.at(-1).n, HOUR);
});
test("weekday averages start at the first session", () => {
  const list = weekdays(
    [row(add(today, -7), 2), row(add(today, -14), 4)],
    today,
  );
  // Two Mondays recorded. The Monday still running does not count as zero.
  assert.equal(list[0].n, 3 * HOUR);
  assert.equal(list[1].n, 0);
  assert.deepEqual(weekdays([], today), []);
});
test("dots add up to the day however it is divided", () => {
  const list = dots([
    row(today, 15 / 60, { subject: "a" }),
    row(today, 15 / 60, { subject: "b", at: 11 }),
    row(today, 15 / 60, { subject: "c", at: 12 }),
  ]);
  assert.equal(list.length, Math.round(45 / 10));
  assert.equal(dots([row(today, 1 / 60)]).length, 1);
  assert.deepEqual(dots([]), []);
});
test("levels are ten hours and ranks change exactly on their hour", () => {
  assert.equal(levelData(0).level, 1);
  assert.equal(levelData(10 * HOUR - 1).level, 1);
  assert.equal(levelData(10 * HOUR).level, 2);
  for (const [i, r] of ranks.entries()) {
    assert.equal(levelData(r.hours * HOUR).name, r.name);
    if (i) assert.equal(levelData(r.hours * HOUR - 1).name, ranks[i - 1].name);
  }
  assert.equal(levelData(9000 * HOUR).part, 1);
});
test("medals are earned from sessions and dated to the day they were reached", () => {
  const d = setup();
  assert.equal(medals(d, [], today).filter(earned).length, 0);
  const rows = Array.from({ length: 10 }, (_, i) => row(add(today, i - 9), 1)),
    list = medals(d, rows, today),
    get = (id) => list.find((m) => m.id === id);
  assert.equal(new Set(list.map((m) => m.id)).size, list.length);
  assert.ok(earned(get("hours-10")));
  assert.equal(get("hours-10").on, today);
  assert.equal(get("hours-1").on, add(today, -9));
  assert.equal(get("long-1").on, add(today, -9));
  assert.ok(list.filter(earned).every((m) => m.on));
  assert.equal(get("streak-7").on, add(today, -3));
  assert.ok(!earned(get("streak-14")));
  assert.equal(get("hours-10").have, total(rows));
  assert.ok(!list.some((m) => m.id === "challenge"));
  assert.ok(
    medals(setup({ challenge: 5 }), rows, today).some(
      (m) => m.id === "challenge",
    ),
  );
});
