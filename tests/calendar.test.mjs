import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  blank,
  initial,
  begin,
  toggle,
  finish,
  daily,
  inRange,
  total,
  count,
  MIN,
  HOUR,
  midnight,
  add,
  newTask,
} from "../src/model.ts";
import {
  calendarBlocks,
  dayScale,
  dayPosition,
  planInterval,
} from "../src/calendar.ts";
import { sessions } from "../src/analysis.ts";
import { todayData, streakData } from "../src/progress.ts";
const row = (start, end, id = "night") => ({
  ...blank,
  id,
  group: "single-session",
  start: Date.parse(start),
  end: Date.parse(end),
});
test("23:30 to 01:30 splits 30/90 minutes without changing a stored record", () => {
  const e = row("2026-12-27T23:30", "2026-12-28T01:30"),
    before = structuredClone(e),
    map = daily([e]);
  assert.equal(total(map["2026-12-27"]), 30 * MIN);
  assert.equal(total(map["2026-12-28"]), 90 * MIN);
  assert.deepEqual(e, before);
  assert.equal(count(Object.values(map).flat()), 1);
  assert.equal(sessions(Object.values(map).flat()).length, 1);
  for (const k of Object.keys(map)) {
    const [b] = calendarBlocks(k, [], map[k]);
    assert.equal(b.end - b.start, total(map[k]));
    assert(dayPosition(k, b.end) > dayPosition(k, b.start));
  }
});
test("midnight and sub-minute endings never become all-day blocks", () => {
  for (const seconds of [0, 1, 25, 59]) {
    const e = row(
        "2026-12-27T23:30",
        `2026-12-28T00:00:${String(seconds).padStart(2, "0")}`,
      ),
      map = daily([e]);
    assert.equal(total(map["2026-12-27"]), 30 * MIN);
    const next = calendarBlocks("2026-12-28", [], map["2026-12-28"] || []);
    assert.equal(next.length, seconds ? 1 : 0);
    if (seconds) assert.equal(next[0].end - next[0].start, seconds * 1000);
  }
});
test("multi-day records preserve total duration across week, month and year boundaries", () => {
  const e = row("2026-12-27T23:30", "2027-01-02T01:30"),
    map = daily([e]);
  assert.equal(total(Object.values(map).flat()), e.end - e.start);
  assert.equal(Object.keys(map).length, 7);
  assert.equal(
    total(inRange([e], "2026-12-28", "2027-01-03")),
    e.end - midnight("2026-12-28"),
  );
  for (const k of Object.keys(map))
    assert.equal(total(calendarBlocks(k, [], map[k])), total(map[k]));
});
test("pause gaps remain empty and goals, logs and streaks agree", () => {
  const d = initial();
  d.settings.goal = 0.5;
  begin(d, Date.parse("2026-12-27T23:30"), { mode: "Stopwatch" });
  toggle(d, Date.parse("2026-12-27T23:50"));
  toggle(d, Date.parse("2026-12-28T00:20"));
  finish(d, Date.parse("2026-12-28T01:30"));
  const map = daily(d.entries);
  assert.equal(total(map["2026-12-27"]), 20 * MIN);
  assert.equal(total(map["2026-12-28"]), 70 * MIN);
  assert.equal(count(d.entries), 1);
  assert.equal(sessions(d.entries)[0].pauses, 1);
  assert.equal(todayData(d, d.entries, "2026-12-27").n, 20 * MIN);
  assert.equal(todayData(d, d.entries, "2026-12-28").part, 1);
  assert.equal(streakData(d, d.entries, "2026-12-28").current, 2);
});
test("overlaps form independent collision groups, short cards reserve only visual room", () => {
  const rows = [
    row("2026-12-28T09:00", "2026-12-28T10:00", "a"),
    row("2026-12-28T09:15", "2026-12-28T09:45", "b"),
    row("2026-12-28T11:00", "2026-12-28T11:30", "c"),
  ];
  const result = calendarBlocks("2026-12-28", [], rows, 15);
  assert.deepEqual(
    result.map((x) => x.columns),
    [2, 2, 1],
  );
  assert.notEqual(result[0].slot, result[1].slot);
  assert.equal(total(result), total(rows));
});
test("overnight plans appear on both dates and are clipped to the visible day", () => {
  const task = { ...newTask("2026-12-27"), at: "23:30", estimate: 120 };
  assert.equal(planInterval(task).end - planInterval(task).start, 2 * HOUR);
  assert.equal(total(calendarBlocks("2026-12-27", [task], [])), 30 * MIN);
  assert.equal(total(calendarBlocks("2026-12-28", [task], [])), 90 * MIN);
});
test("DST, half-hour offsets and skipped civil dates conserve actual elapsed time in isolated timezones", () => {
  const code = `import assert from 'node:assert/strict';import {daily,total,MIN,midnight,add,blank} from './src/model.ts';import {dayScale,calendarBlocks,dayPosition} from './src/calendar.ts';
  for(const [a,b] of [['2026-03-07T23:30','2026-03-09T01:30'],['2026-10-31T23:30','2026-11-02T01:30'],['2026-10-03T23:30','2026-10-05T01:30'],['2011-12-29T23:30','2011-12-31T01:30']]){const e={...blank,id:'id',group:'g',start:Date.parse(a),end:Date.parse(b)};const map=daily([e]);assert.equal(total(Object.values(map).flat()),e.end-e.start);for(const [date,rows]of Object.entries(map)){const blocks=calendarBlocks(date,[],rows);assert.equal(total(blocks),total(rows));for(const block of blocks)assert(dayPosition(date,block.end)>dayPosition(date,block.start));}}
  if(process.env.TZ==='America/New_York'){assert.equal(dayScale('2026-03-08').minutes,1380);assert.equal(dayScale('2026-11-01').minutes,1500);const e={...blank,id:'repeat',group:'g',start:Date.parse('2026-11-01T01:45:00-04:00'),end:Date.parse('2026-11-01T01:15:00-05:00')};assert.equal(total(calendarBlocks('2026-11-01',[],[e])),30*MIN);}`;
  for (const TZ of [
    "UTC",
    "America/New_York",
    "Asia/Kolkata",
    "Australia/Lord_Howe",
    "Pacific/Apia",
  ])
    execFileSync(process.execPath, ["--input-type=module", "-e", code], {
      cwd: process.cwd(),
      env: { ...process.env, TZ },
      timeout: 15000,
    });
});
