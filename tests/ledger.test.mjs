import test from "node:test";
import assert from "node:assert/strict";
import {
  initial,
  HOUR,
  MIN,
  midnight,
  total,
  blank,
  dates,
  day,
  add,
  restoreData,
  uid,
} from "../src/model.ts";
import {
  historyTree,
  period,
  reportData,
  distribution,
  weekdayTotals,
  comparePeriod,
  comparisonText,
  hours,
} from "../src/analysis.ts";
import { personalBests, medals } from "../src/progress.ts";

function piece(start, minutes, group = uid(), kind = "Focus") {
  return {
    ...blank,
    id: uid(),
    group,
    start,
    end: start + minutes * MIN,
    kind,
  };
}
const base = {
  range: "Today",
  subject: "",
  project: "",
  tag: "",
  task: "",
  a: "",
  b: "",
  year: "",
  unit: "Day",
};
test("Year and week boundaries retain pause groups without counting gaps", () => {
  const d = initial(),
    t = midnight("2024-01-01");
  d.entries = [
    piece(t - 35 * MIN, 10, "night"),
    piece(t - 15 * MIN, 60, "night"),
    piece(t + HOUR, 5, "other", "Break"),
  ];
  const years = historyTree(d, d.entries, "Calendar", "Newest");
  assert.deepEqual(
    years.map((x) => [x.key, x.count, x.n / MIN]),
    [
      ["2024", 2, 45],
      ["2023", 1, 25],
    ],
  );
  for (const mode of [
    "Week",
    "Day",
    "Calendar",
    "Subject",
    "Project",
    "Task",
  ]) {
    const roots = historyTree(d, d.entries, mode, "Longest");
    assert.equal(
      roots.reduce((a, x) => a + x.n, 0),
      70 * MIN,
    );
    assert.equal(
      roots.reduce((a, x) => a + x.tracked, 0),
      75 * MIN,
    );
  }
  const r = reportData(d, d.entries, "2024-01-01", {
    ...base,
    range: "All time",
  });
  assert.equal(r.figures.sessions, 1);
  assert.equal(r.figures.longest, 70 * MIN);
  assert.equal(r.figures.breaks, 5 * MIN);
  assert.equal(personalBests(d.entries)[0].n, 45 * MIN);
  assert.equal(personalBests(d.entries)[3].n, 70 * MIN);
  assert.equal(
    reportData(d, d.entries, "2024-01-01", { ...base, kind: "Break" }).n,
    0,
  );
  assert.equal(total(restoreData(d).entries), 75 * MIN);
});
test("Monday to Wednesday uses the same prior weekdays through local clock time", () => {
  const today = "2026-05-27",
    t = midnight(today),
    before = midnight(add(today, -7));
  assert.deepEqual(period("Last week", today, ""), [
    "2026-05-18",
    "2026-05-24",
  ]);
  const rows = [
    piece(before + 9 * HOUR, 120),
    piece(before + 16 * HOUR, 90),
    piece(t + 8 * HOUR, 90),
  ];
  const result = reportData(initial(), rows, today, {
    ...base,
    range: "Week",
    now: t + 10 * HOUR,
  });
  assert.equal(result.figures.previous, HOUR);
  assert.equal(result.comparison.until, "10:00");
  assert.equal(result.comparison.days.length, 3);
  assert.match(comparisonText(90 * MIN, HOUR, 3, 3), /rose 50%/);
  assert.match(comparisonText(90 * MIN, HOUR, 3, 2), /unchanged/);
  assert.equal(
    comparePeriod(rows, [today], today, "Today", "Custom", today, today, t + 1),
    undefined,
  );
});
test("Milestone at exclusive midnight belongs to the preceding day", () => {
  const d = initial(),
    t = midnight("2024-03-01");
  d.entries = [piece(t - HOUR, 60)];
  assert.equal(
    medals(d, d.entries, "2024-03-01").find((x) => x.id === "sessions-1").on,
    "2024-02-29",
  );
});
test("Local daylight transitions conserve elapsed time across hour, weekday and history views", () => {
  const old = process.env.TZ;
  try {
    process.env.TZ = "America/New_York";
    for (const [k, length] of [
      ["2026-03-08", 23],
      ["2026-11-01", 25],
    ]) {
      const a = midnight(k),
        b = midnight(add(k, 1));
      const rows = [piece(a, (b - a) / MIN)];
      assert.equal(total(hours(rows).flat(2)), length * HOUR);
      assert.equal(weekdayTotals(rows, [k])[6].n, length * HOUR);
      assert.equal(
        historyTree(initial(), rows, "Day", "Newest")[0].n,
        length * HOUR,
      );
    }
  } finally {
    if (old) process.env.TZ = old;
    else delete process.env.TZ;
  }
});
test("Ten years preserve all totals and previous-only subjects", () => {
  const d = initial(),
    keys = dates("2015-01-01", "2024-12-31");
  const entries = keys.flatMap((k) =>
    Array.from({ length: 6 }, (_, i) =>
      piece(midnight(k) + (8 + i) * HOUR, 25),
    ),
  );
  const started = performance.now(),
    tree = historyTree(d, entries, "Calendar", "Newest");
  assert.equal(tree.length, 10);
  assert.equal(
    tree.reduce((n, v) => n + v.n, 0),
    total(entries),
  );
  console.log(
    entries.length +
      " records indexed in " +
      Math.round(performance.now() - started) +
      " ms",
  );
  const parts = distribution(
    d,
    entries,
    [{ ...entries[0], subject: "prior" }],
    "Subject",
  );
  assert.equal(parts[1].n, 0);
  assert.equal(parts[1].previous.n, 25 * MIN);
});
