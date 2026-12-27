import { test } from "node:test";
import assert from "node:assert/strict";
import "fake-indexeddb/auto";
import {
  initial,
  uid,
  begin,
  finish,
  toggle,
  elapsed,
  day,
  add,
  week,
  midnight,
  parts,
  focus,
  live,
  total,
  display,
  daily,
  endAt,
  restoreData,
  verify,
  complete,
  inRange,
  streak,
  blank,
  MIN,
  HOUR,
  count,
} from "../src/model.ts";
import { period, groups, hours, insights } from "../src/analysis.ts";
import { load, change, backups, backupData } from "../src/store.ts";
const at = Date.parse("2025-10-05T10:00:00");
const entry = (start, end, patch = {}) => ({
  ...blank,
  start,
  end,
  id: uid(),
  group: uid(),
  ...patch,
});
test("saved scenes, custom backgrounds, history and running timers survive a workspace restore", () => {
  const d = initial();
  d.entries.push(entry(at - HOUR, at - MIN));
  begin(d, at);
  Object.assign(d.settings, { flip: true, theme: "Cozy", quotes: true });
  for (const [scene, expected] of Object.entries({
    cabin: "lamp",
    cafe: "lamp",
    library: "lamp",
    forum: "first",
    garden: "first",
    meadow: "first",
    kyoto: "rain",
    seneca: "snowfall",
    twilight: "snowfall",
    rome: "snowfall",
    desk: "plain",
    journal: "plain",
    stars: "stars",
    "wall:stars": "stars",
    custom: "custom",
    unknown: "snowfall",
    constructor: "snowfall",
  })) {
    d.settings.scene = scene;
    const restored = restoreData(JSON.parse(JSON.stringify(d)));
    verify(restored);
    assert.deepEqual(restored, {
      ...d,
      settings: { ...d.settings, scene: expected },
    });
    assert.deepEqual(
      restoreData(JSON.parse(JSON.stringify(restored))),
      restored,
    );
  }
  assert.equal(initial().settings.scene, "snowfall");
});
test("countdown recovers from sleep, caps late finishes and commits once", () => {
  const d = initial();
  begin(d, at);
  assert.equal(display(d, at + 4 * MIN + 4000), "20:56");
  const restored = restoreData(JSON.parse(JSON.stringify(d)));
  finish(restored, at + 5 * HOUR);
  finish(restored, at + 6 * HOUR);
  assert.equal(total(restored.entries), 25 * MIN);
  assert.equal(restored.entries.length, 1);
});
test("pause segments count as one session and gaps are not work", () => {
  const d = initial();
  begin(d, at);
  toggle(d, at + MIN);
  assert.equal(elapsed(d.timer, at + HOUR), MIN);
  toggle(d, at + HOUR);
  assert.equal(endAt(d.timer), at + HOUR + 24 * MIN);
  finish(d, at + 2 * HOUR);
  assert.equal(total(d.entries), 25 * MIN);
  assert.equal(count(d.entries), 1);
  assert.equal(groups(d.entries, (x) => x.group)[0].n, 25 * MIN);
  verify(d);
});
test("a focus run followed by a break run stores two groups with different kinds", () => {
  const d = initial();
  begin(d, at, { mode: "Pomodoro", kind: "Focus" });
  toggle(d, at + 5 * MIN);
  toggle(d, at + 10 * MIN);
  const focusId = d.timer.id;
  begin(d, at + 30 * MIN, { mode: "Stopwatch", kind: "Break" });
  const breakId = d.timer.id;
  finish(d, at + 35 * MIN);
  assert.notEqual(focusId, breakId);
  const g = groups(d.entries, (x) => x.group);
  assert.equal(g.length, 2);
  assert.equal(count(d.entries), 2);
  const kindOf = (id) => [
    ...new Set(d.entries.filter((x) => x.group === id).map((x) => x.kind)),
  ];
  assert.deepEqual(kindOf(focusId), ["Focus"]);
  assert.deepEqual(kindOf(breakId), ["Break"]);
  assert.equal(total(d.entries.filter((x) => x.group === focusId)), 25 * MIN);
  assert.equal(total(d.entries.filter((x) => x.group === breakId)), 5 * MIN);
  verify(d);
});
test("switching accounts for breaks, distractions and personal time without inflation", () => {
  const d = initial();
  ["Focus", "Break", "Distraction", "Personal"].forEach((kind, i) =>
    begin(d, at + i * MIN, { kind }),
  );
  finish(d, at + 4 * MIN);
  assert.equal(total(focus(d.entries)), MIN);
  assert.equal(total(d.entries), 4 * MIN);
  verify(d);
});
test("overlap rejection covers imports and active runs, adjacent entries are allowed", () => {
  const d = initial();
  d.entries = [entry(at, at + MIN), entry(at + MIN, at + 2 * MIN)];
  verify(d);
  d.entries[1].start -= 1;
  assert.throws(() => restoreData(d), /overlap/);
  d.entries.pop();
  begin(d, at + MIN - 1);
  assert.throws(() => verify(d), /overlap/);
});
test("stopwatch uses timestamps and cannot produce negative elapsed time", () => {
  const d = initial();
  begin(d, at, { mode: "Stopwatch" });
  assert.equal(elapsed(d.timer, at - 3000), 0);
  assert.equal(elapsed(d.timer, at + 8 * HOUR + 937), 8 * HOUR + 937);
});
test("midnight: daily clips preserve elapsed time and dates across year boundary", () => {
  const t = midnight("2026-01-01"),
    r = [entry(t - 10 * MIN, t + 5 * MIN)];
  assert.equal(total(inRange(r, "2025-12-31")), 10 * MIN);
  assert.equal(total(inRange(r, "2026-01-01")), 5 * MIN);
  assert.equal(total(Object.values(daily(r)).flat()), 15 * MIN);
  assert.deepEqual(period("Quarter", "2026-07-07", ""), [
    "2026-07-01",
    "2026-07-07",
  ]);
  assert.equal(week("2026-01-01"), "2025-12-29");
});
test("spring and fall DST days preserve all time in hourly buckets", () => {
  const tz = process.env.TZ;
  process.env.TZ = "America/New_York";
  try {
    for (const [date, length] of [
      ["2025-03-09", 23],
      ["2025-11-02", 25],
    ]) {
      const r = [entry(midnight(date), midnight(add(date, 1)))];
      assert.equal(total(r), length * HOUR);
      assert.equal(total(hours(r).flat(2)), length * HOUR);
      assert.equal(total(daily(r)[date]), length * HOUR);
    }
  } finally {
    if (tz) process.env.TZ = tz;
    else delete process.env.TZ;
  }
});
test("streaks preserve rest days and ignore seconds", () => {
  const days = ["2025-10-03", "2025-10-06"],
    map = daily(days.map((d) => entry(midnight(d), midnight(d) + MIN)));
  assert.equal(streak(map, days[1], [5, 6]).current, 2);
  assert.equal(streak(map, days[1], []).current, 1);
});
test("recurring completion is idempotent after reopen", () => {
  const d = initial(),
    t = d.tasks[0];
  t.repeat = "Weekly";
  complete(d, t.id, at);
  complete(d, t.id, at);
  complete(d, t.id, at);
  assert.equal(d.tasks.length, 5);
  assert.equal(d.tasks.at(-1).due, add(t.due, 7));
});
test("IndexedDB restart, stale revisions, snapshots, schema upgrade and rollback", async () => {
  const base = await load();
  const a = await change(base, (v) => begin(v, at));
  assert.deepEqual(await load(), a);
  await assert.rejects(
    change(base, (v) => (v.tasks = [])),
    /Another tab/,
  );
  const b = await change(a, (v) => finish(v, at + MIN), true);
  assert.equal(total((await load()).entries), MIN);
  const ids = await backups();
  assert.equal((await backupData(ids[0])).timer.id, a.timer.id);
  await assert.rejects(
    change(b, (v) => v.entries.push(entry(at, at + MIN))),
    /overlap/,
  );
  assert.deepEqual(await load(), b);
  assert.equal(restoreData({ ...base, version: 1 }).version, 2);
  assert.throws(() => restoreData({}));
});
test("10 years of synthetic history conserve time across daily and hourly aggregations", () => {
  const rows = Array.from({ length: 36520 }, (_, i) =>
    entry(
      at - 3652 * 24 * HOUR + i * 2 * HOUR,
      at - 3652 * 24 * HOUR + i * 2 * HOUR + MIN * 25,
    ),
  );
  assert.equal(total(Object.values(daily(rows)).flat()), total(rows));
  assert.equal(total(hours(rows).flat(2)), total(rows));
});
test("cyclic task relationships cannot enter the workspace", () => {
  const d = initial();
  d.tasks[0].parent = d.tasks[1].id;
  d.tasks[1].parent = d.tasks[0].id;
  assert.throws(() => restoreData(d), /ancestor/);
});
test("damaged snapshots cannot replace a valid store during recovery", async () => {
  const { recover } = await import("../src/store.ts");
  const a = await load();
  await assert.rejects(recover({ version: 2 }));
  assert.deepEqual(await load(), a);
  const b = initial();
  b.settings.name = "Recovered";
  await recover(b);
  assert.equal((await load()).settings.name, "Recovered");
});
test("activity reports clip partial hours, distinguish breaks and avoid unearned insights", () => {
  const d = initial(),
    start = midnight("2026-05-27") + 7 * HOUR + 55 * MIN;
  const r = [
    entry(start, start + 45 * MIN),
    entry(start + 45 * MIN, start + 65 * MIN, { kind: "Break" }),
  ];
  const arr = hours(focus(r));
  assert.equal(total(arr[2][7]), 5 * MIN);
  assert.equal(total(arr[2][8]), 40 * MIN);
  assert.match(insights(d, r, "2026-05-27", "2026-05-27")[0], /8:00 and 9:00/);
  assert.equal(insights(d, [], "2026-05-27", "2026-05-27").length, 1);
});

test("Second-precision typed durations survive restore and cap on expiry", () => {
  const d = initial();
  begin(d, at, { minutes: 62 / 60 });
  const copy = restoreData(d);
  verify(copy, at);
  assert.equal(display(copy, at), "01:02");
  finish(copy, at + 2 * MIN);
  assert.equal(total(copy.entries), 62000);
});
