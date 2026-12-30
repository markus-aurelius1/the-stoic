import assert from "node:assert/strict";
import test from "node:test";
import "fake-indexeddb/auto";
import { fixture, mid, today } from "./study-fixture.mjs";
import {
  initial,
  begin,
  finish,
  toggle,
  add,
  midnight,
  blank,
  MIN,
  HOUR,
  verify,
  elapsed,
} from "../src/model.ts";
import { studyRange, reportData } from "../src/analysis.ts";
import { todayData, studyRecords, widgetSummary } from "../src/progress.ts";
import {
  applyRitual,
  snapshotRitual,
  captureThought,
  convertThought,
} from "../src/focusTools.ts";
import { load, change, exportArchive, readBackup } from "../src/store.ts";
import { lighting } from "../src/seasons.ts";
import { syncKnowledge, recordReview } from "../src/revision.ts";
import { removeRows, resetData } from "../src/management.ts";
const mix = {
  levels: { "Light rain": 0.5 },
  music: "missing",
  master: 0.8,
  musicVolume: 0.5,
  tick: { kind: "Wristwatch", volume: 0.2, breaks: false },
};
test("Today, calendar periods, records and replay reconcile active intervals and one logical session across midnight", () => {
  const d = fixture(),
    t = todayData(d, d.entries, today),
    history = studyRecords(d, today);
  assert.deepEqual(widgetSummary(d, d.entries, today), {
    date: today,
    activeMs: t.n,
    sessions: t.sessions,
    goalMs: 4 * HOUR,
    dueReviews: 0,
  });
  assert.equal(t.n, 85 * MIN);
  assert.equal(t.sessions, 3);
  assert.equal(history.n, 105 * MIN);
  for (const range of ["Today", "Week", "Month", "Year", "Custom"]) {
    const report = reportData(d, d.entries, today, {
      range,
      a: add(today, -1),
      b: today,
      year: "2026",
      unit: "Day",
    });
    const replay = studyRange(d, d.entries, today, report.from, report.to);
    assert.equal(report.n, range === "Today" ? t.n : history.n);
    assert.equal(report.n, replay.n);
    assert.equal(report.figures.sessions, 3);
    assert.equal(report.figures.breaks, 5 * MIN);
    const x = replay.detail;
    assert.equal(x.measured, 2);
    assert.equal(x.pauses, 1);
    assert.equal(x.paused, 10 * MIN);
    assert.equal(x.longest, 40 * MIN);
    assert.equal(x.median, 20 * MIN + (range === "Today" ? 0 : 10 * MIN));
    assert.equal(x.interruptions, 1);
    assert.equal(x.targets, 1);
    assert.equal(x.met, 1);
    assert.equal(x.plan, HOUR);
    assert.equal(x.patterns.hour.quality, null);
  }
  const filters = {
    project: "exam",
    subject: d.subjects[0].id,
    task: d.tasks[0].id,
    tag: "algebra",
  };
  const only = studyRange(d, d.entries, today, today, today, filters);
  assert.equal(only.n, HOUR);
  assert.equal(only.detail.rate, 1);
  for (const key of Object.keys(filters))
    assert.equal(
      studyRange(d, d.entries, today, today, today, {
        ...filters,
        [key]: "none",
      }).n,
      0,
    );
  const x = studyRange(d, d.entries, today, add(today, -1), add(today, -1));
  assert.equal(x.n, 20 * MIN);
  assert.equal(x.detail.longest, 20 * MIN);
  assert.equal(d.trash.length, 2);
});
test("Incomplete timer groups, historical imports, manual time and edits never invent detail", () => {
  const d = fixture();
  removeRows(d, "entries", [
    d.entries.find((e) => e.start === mid + 7 * HOUR).id,
  ]);
  const r = studyRecords(d, today);
  assert.equal(r.detail.longest, 30 * MIN);
  assert.equal(r.detail.targets, 0);
  d.entries = d.entries.filter((e) => e.id === "old");
  const old = studyRecords(d, today);
  assert.equal(old.detail.longest, null);
  assert.equal(old.detail.rate, null);
  assert.equal(old.n, 15 * MIN);
  d.entries.push({ ...d.entries[0], id: "overlap" });
  assert.throws(() => verify(d), /overlap/);
});
test("Pause time splits at midnight, timed goals require an entire session, breaks stay separate", () => {
  const d = initial();
  begin(d, mid - 15 * MIN);
  toggle(d, mid - 5 * MIN);
  toggle(d, mid + 5 * MIN);
  finish(d, mid + 15 * MIN);
  const prev = add(today, -1);
  for (const k of [prev, today]) {
    const x = studyRange(d, d.entries, today, k, k).detail;
    assert.equal(x.paused, 5 * MIN);
    assert.equal(x.pauses, k === prev ? 1 : 0);
    assert.equal(x.targets, 0);
  }
  const x = studyRecords(d, today).detail;
  assert.equal(x.targets, 1);
  assert.equal(x.met, 0);
});
test("Rest, away dates and completed manual reviews feed records without creating time", () => {
  const d = initial(),
    first = "2025-12-15",
    last = add(first, 13);
  d.settings.rest = [5, 6];
  d.settings.away = [{ from: add(first, 2), to: add(first, 2) }];
  for (const i of [0, 1, 3, 4, 7, 8, 9, 10, 11]) {
    const at = midnight(add(first, i)) + HOUR;
    begin(d, at, { task: d.tasks[0].id, subject: d.tasks[0].subject });
    finish(d, at + MIN);
  }
  syncKnowledge(d);
  recordReview(d, d.knowledge[0], "Reviewed", midnight(last) + HOUR);
  syncKnowledge(d);
  const r = studyRecords(d, last);
  assert.equal(r.n, 9 * MIN);
  assert.equal(r.detail.consistent, 2);
  assert.equal(r.figures.bestStreak, 9);
  assert.equal(r.detail.mostReviews, 1);
  assert.equal(r.detail.reviews.length, 1);
  d.entries.splice(1, 1);
  syncKnowledge(d);
  assert.equal(studyRecords(d, last).detail.consistent, 1);
});
test("Quality uses one rating per start, separately from volume, and suppresses thin samples", () => {
  const d = initial();
  for (let i = 0; i < 6; i++)
    for (const h of [8, 14]) {
      const at = midnight(add(today, -i)) + h * HOUR;
      begin(d, at);
      toggle(d, at + MIN);
      toggle(d, at + 2 * MIN);
      finish(d, at + (h === 8 ? 21 : 8) * MIN);
      for (const e of d.entries.slice(-2)) e.quality = h === 8 ? 1 : 3;
    }
  const { hour, rated } = studyRecords(d, today).detail.patterns;
  assert.equal(rated, 12);
  assert.equal(hour.peak.i, 8);
  assert.equal(hour.quality.best.i, 14);
  assert.equal(
    studyRange(d, d.entries, today, add(today, -3), today).detail.patterns.hour
      .quality,
    null,
  );
});
test("Local grades cross-fade over an hour, wrap midnight, and support still frames and manual overrides", () => {
  const cycle = [6, 9, 17, 20];
  assert.deepEqual(lighting("Original", cycle, mid), [0, 0, 0, 1]);
  assert.deepEqual(
    lighting("Original", cycle, mid + 6.5 * HOUR),
    [0.5, 0, 0, 0.5],
  );
  assert.deepEqual(
    lighting("Original", cycle, mid + 6.5 * HOUR, true),
    [1, 0, 0, 0],
  );
  assert.deepEqual(lighting("Sunset", undefined, mid), [0, 0, 1, 0]);
});
test("Ritual with a deleted subject and missing custom image keeps the prior backdrop and mute", () => {
  const d = initial();
  d.draft.subject = d.subjects[0].id;
  d.settings.scene = "custom";
  const p = snapshotRitual(d, "Reading", mix, true, "missing");
  d.studio.master = 0;
  d.settings.scene = "blossom";
  removeRows(d, "subjects", [d.draft.subject]);
  applyRitual(d, p);
  verify(d);
  assert.equal(d.draft.subject, "");
  assert.equal(d.settings.scene, "blossom");
  assert.equal(d.studio.master, 0);
  assert.equal(d.timer, null);
  begin(d, mid);
  assert.throws(() => applyRitual(d, p), /Finish/);
});
test("A private capture is undoable without touching the clock. Ritual media, lighting and journal survive archive restore", async () => {
  let d = await load();
  d = await change(
    d,
    (v) => {
      v.wallpapers.atmosphere.cycle = [5, 10, 16, 21];
      v.settings.scene = "blossom";
      v.presets.push(snapshotRitual(v, "Morning", mix, true, "local"));
      begin(v, mid, { mode: "Stopwatch" });
    },
    {
      media: [
        ["environment:local", { song: new File(["audio"], "local.wav") }],
      ],
    },
  );
  const timer = d.timer;
  d = await change(d, (v) => captureThought(v, "private", mid + MIN));
  assert.deepEqual(d.timer, timer);
  assert.equal(d.entries.length, 0);
  assert.equal(elapsed(d.timer, mid + 2 * MIN), 2 * MIN);
  const id = Object.keys(d.thoughts)[0];
  assert.equal(d.thoughts[id].group, timer.id);
  const copy = await readBackup(await exportArchive(d));
  assert.deepEqual(copy.data.thoughts, d.thoughts);
  assert.deepEqual(copy.data.presets, d.presets);
  assert.equal(copy.media[0][1].song.name, "local.wav");
  assert.deepEqual(copy.data.wallpapers.atmosphere.cycle, [5, 10, 16, 21]);
  d = await change(d, (v) => convertThought(v, id));
  assert.equal(d.tasks.at(-1).name, "private");
  assert.equal(d.thoughts[id], undefined);
  d = await change(d, () => {}, { direction: "past" });
  assert.equal(d.thoughts[id].text, "private");
  assert.deepEqual(d.timer, timer);
});
test("Resetting wallpaper media preserves the ritual's subject and local song", async () => {
  let d = await load();
  const file = new File(["sample"], "sample.wav");
  d = await change(
    d,
    (v) => {
      finish(v, mid + 2 * MIN);
      v.draft.subject = v.subjects[0].id;
      v.settings.scene = "custom";
      v.presets = [snapshotRitual(v, "Study", mix, true, "pair")];
    },
    {
      media: [
        [
          "environment:pair",
          { art: new File(["photo"], "image.webp"), song: file },
        ],
      ],
    },
  );
  d = await change(d, (v) => resetData(v, "photos"), { reset: "photos" });
  const copy = await readBackup(await exportArchive(d));
  assert.equal(copy.media[0][1].art, undefined);
  assert.equal(copy.media[0][1].song.name, file.name);
  assert.equal(copy.data.presets[0].ritual.subject, d.draft.subject);
});
test("30,000 logged intervals conserve totals across an edited history", () => {
  const d = initial();
  for (let i = 0; i < 30000; i++)
    d.entries.push({
      ...blank,
      id: "s" + i,
      group: "s" + i,
      start: mid - i * 15 * MIN,
      end: mid - i * 15 * MIN + MIN,
    });
  assert.equal(studyRecords(d, today).n, 30000 * MIN);
  d.entries.pop();
  assert.equal(studyRecords(d, today).figures.sessions, 29999);
});
