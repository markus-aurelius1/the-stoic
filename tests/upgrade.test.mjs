import { inverse, replay } from "../src/edits.ts";
import { logAnswers, correct } from "../src/writing.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import "fake-indexeddb/auto";
import {
  load,
  change,
  readBackup,
  exportBackup,
  exportArchive,
  historyFor,
  environmentFiles,
  checkpoint,
  backups,
  snapshot,
  cleanupDeferred,
} from "../src/store.ts";
import {
  initial,
  verify,
  begin,
  complete,
  reschedule,
  uid,
  blank,
  MIN,
  HOUR,
} from "../src/model.ts";
import {
  removeRows,
  restoreBins,
  restoreItem,
  merge,
  resetData,
  duplicateSelection,
  validateExtras,
} from "../src/management.ts";
test("revision migration reconstructs legacy v1 and v2 segments without trusting cached totals", () => {
  for (const version of [1, 2]) {
    const d = initial();
    d.version = version;
    delete d.thoughts;
    delete d.revision;
    delete d.knowledge;
    const task = d.tasks[0];
    for (const [i, minutes] of [
      [0, 20],
      [1, 6],
      [2, 15],
    ]) {
      const start = midnight("2024-06-0" + (i + 1)) + 8 * HOUR;
      d.entries.push({
        ...row(),
        task: task.id,
        subject: task.subject,
        start,
        end: start + minutes * MIN,
      });
    }
    const migrated = restoreData(d);
    assert.deepEqual(migrated.thoughts, {});
    assert.deepEqual(migrated.entries, d.entries);
    assert.equal(migrated.knowledge[0].events.length, 0);
    assert.equal(migrated.knowledge[0].history[0].source, "Inferred");
    assert.equal(migrated.knowledge[0].estimated, true);
    assert.equal(migrated.knowledge[0].next, "");
    assert.equal(migrated.revision.autoPlan, false);
    assert.equal(migrated.knowledge[0].total, 41 * MIN);
    assert.deepEqual(
      restoreData({ ...migrated, knowledge: [{ total: 9000 }] }),
      migrated,
    );
  }
});
const at = Date.parse("2025-01-31T12:00Z");
const fresh = async () =>
  change(await load(), (v) => resetData(v, "factory"), { reset: "factory" });
test("writing survives legacy upgrades, reload, undo, archive and JSON restore", async () => {
  const old = initial();
  delete old.writingGoal;
  delete old.answers;
  for (const version of [1, 2]) {
    const d = restoreData({ ...old, version });
    assert.deepEqual(d.answers, []);
    assert.equal(d.writingGoal.target, 500);
    assert.equal(d.writingGoal.essays, false);
  }
  const base = await fresh();
  const a = await change(base, (d) => {
    logAnswers(d, "GS-1", at, "2025-01-30", 4, true);
    d.writingGoal = {
      essays: true,
      target: 350,
      deadline: "2025-12-31",
      started: "2025-01-30",
    };
  });
  const b = await change(await load(), (d) =>
    correct(d, a.answers[1], { date: "2025-01-29", paper: "Essay" }),
  );
  assert.equal(b.answers[1].paper, "Essay");
  const c = await change(b, (d) => correct(d, b.answers[1]));
  assert.equal(c.answers.length, 3);
  const undo = await change(await load(), () => {}, { direction: "past" });
  assert.deepEqual(undo.answers, b.answers);
  const redo = await change(undo, () => {}, { direction: "future" });
  assert.deepEqual(redo.answers, c.answers);
  for (const file of [
    new Blob([await exportBackup(redo)]),
    await exportArchive(redo),
  ]) {
    const restore = await readBackup(file);
    const restored = await change(await load(), () => {}, { restore });
    assert.deepEqual(restored.answers, redo.answers);
    assert.deepEqual(restored.writingGoal, a.writingGoal);
  }
  assert.throws(
    () => restoreData({ ...a, answers: [...a.answers, a.answers[0]] }),
    /Duplicate/,
  );
});
const row = (n = 0) => ({
  ...blank,
  id: uid(),
  group: uid(),
  start: at + n * MIN,
  end: at + (n + 1) * MIN,
});
test("monthly recurrences keep month-end anchor, reminder lead time and final occurrence", () => {
  const d = initial(),
    t = d.tasks[0];
  Object.assign(t, {
    due: "2024-01-31",
    repeat: "Monthly",
    repeatUntil: "2024-03-31",
    remind: "2024-01-30T08:20",
  });
  complete(d, t.id, at);
  const next = d.tasks.at(-1);
  assert.equal(next.due, "2024-02-29");
  assert.equal(next.remind, "2024-02-28T08:20");
  complete(d, next.id, at);
  const march = d.tasks.at(-1);
  assert.equal(march.due, "2024-03-31");
  assert.equal(march.remind, "2024-03-30T08:20");
  complete(d, march.id, at);
  assert.equal(march.next, "");
  verify(d);
  reschedule(march, "2024-03-17");
  assert.equal(march.remind, "2024-03-16T08:20");
  assert.equal(march.monthDay, undefined);
  march.next = t.id;
  assert.throws(() => verify(d), /loop/);
});
test("weekdays skip weekends and copying related tasks builds a separate hierarchy", () => {
  const d = initial(),
    [parent, child] = d.tasks;
  child.parent = parent.id;
  Object.assign(parent, {
    due: "2025-01-31",
    repeat: "Weekdays",
    remind: "2025-01-30T09:00",
  });
  complete(d, parent.id, at);
  assert.equal(d.tasks.at(-1).due, "2025-02-03");
  assert.equal(d.tasks.at(-1).remind, "2025-02-02T09:00");
  duplicateSelection(d, "tasks", [child.id, parent.id]);
  verify(d);
  assert.equal(d.tasks.at(-2).parent, d.tasks.at(-1).id);
  assert.equal(d.tasks.at(-1).next, "");
});
for (const parentFirst of [true, false])
  for (const restoreParent of [true, false]) {
    test(
      "independent trash groups reconnect in either order " +
        parentFirst +
        " " +
        restoreParent,
      () => {
        const d = initial(),
          t = d.tasks[0],
          subject = t.subject;
        const removeSubject = () => removeRows(d, "subjects", [subject]),
          removeTask = () => removeRows(d, "tasks", [t.id]);
        if (parentFirst) {
          removeSubject();
          removeTask();
        } else {
          removeTask();
          removeSubject();
        }
        const id = d.trash.find(
          (b) =>
            b.items[0].collection === (restoreParent ? "subjects" : "tasks"),
        ).id;
        restoreBins(d, [id]);
        verify(d);
        restoreBins(d, [d.trash[0].id]);
        verify(d);
        assert.equal(d.tasks.find((x) => x.id === t.id).subject, subject);
      },
    );
  }
test("selective restore reconnects linked tasks but never overwrites a later manual decision", () => {
  const d = initial(),
    t = d.tasks[0],
    s = t.subject,
    x = { ...row(), subject: s, task: t.id };
  d.entries.push(x);
  removeRows(d, "subjects", [s], "cascade");
  const id = d.trash[0].id;
  restoreItem(d, id, "entries", x.id);
  verify(d);
  assert.equal(d.entries[0].task, "");
  assert.equal(d.entries[0].subject, "");
  d.entries[0].subject = d.subjects[0].id;
  restoreBins(d, [id]);
  verify(d);
  assert.equal(d.entries[0].task, t.id);
  assert.notEqual(d.entries[0].subject, s);
});
test("adjacent explicit and inherited assignments merge by effective project", () => {
  const d = initial();
  d.projects.push({
    id: "p",
    name: "Project",
    exam: "",
    archived: false,
    target: 4,
  });
  d.subjects[0].project = "p";
  d.entries = [row(), row(1)].map((x) => ({ ...x, subject: d.subjects[0].id }));
  d.entries[1].project = "p";
  merge(
    d,
    d.entries.map((x) => x.id),
  );
  verify(d);
  assert.equal(d.entries.length, 1);
  assert.equal(d.entries[0].end, at + 2 * MIN);
});
test("binary and JSON backups validate media and retain an interrupted timer", async () => {
  const a = await fresh(),
    bytes = new Uint8Array(4194310);
  bytes.set([1, 2, 3, 4], 4194306);
  const f = new File([bytes], "café.wav", { type: "audio/wav" }),
    key = "file:song";
  const data = await change(
    a,
    (v) => {
      v.playlists.push({
        id: "abc",
        name: "Music",
        tracks: [key],
        local: [{ key, files: "song", name: f.name }],
      });
      begin(v, at);
    },
    { media: [["environment:song", { song: f }]] },
  );
  const archive = await exportArchive(data),
    copy = await readBackup(archive);
  assert.equal(copy.data.timer.id, data.timer.id);
  assert.equal(copy.media[0][1].song.name, f.name);
  assert.deepEqual(
    new Uint8Array(await copy.media[0][1].song.arrayBuffer()),
    bytes,
  );
  await assert.rejects(readBackup(archive.slice(0, -1)), /Incomplete/);
  await assert.rejects(readBackup(new Blob([archive, "x"])), /trailing/);
  await assert.rejects(
    readBackup(new Blob([archive.slice(0, -1), "x"])),
    /checksum/,
  );
  await assert.rejects(
    readBackup(new Blob([archive.slice(0, 122), "x", archive.slice(123)])),
    /checksum/,
  );
  await assert.rejects(
    change(data, () => {}, { restore: copy }),
    /timer/,
  );
  const b = await change(data, (v) => {
    v.timer = null;
  });
  const c = await change(b, () => {}, { restore: copy });
  assert.equal(c.timer.id, data.timer.id);
  const e = await change(c, (v) => {
    v.timer = null;
    v.playlists = [];
  });
  assert.equal(await environmentFiles("song"), undefined);
  const json = await readBackup(new Blob([await exportBackup(e)]));
  assert.equal(json.data.timer, null);
});
test("periodic snapshots capture edits without touching revision or undo", async () => {
  const a = await fresh(),
    b = await change(a, (v) => {
      v.settings.name = "Checkpoint";
    });
  const time = Date.now() + 2 * HOUR;
  assert.equal(await checkpoint(time), true);
  assert.equal(await checkpoint(time + HOUR), false);
  const c = await load();
  assert.equal(c.rev, b.rev);
  assert.equal(historyFor(c).past.length, 1);
  assert.equal(
    (await snapshot((await backups())[0])).data.settings.name,
    "Checkpoint",
  );
});
test("pending cache cleanup retries after interruption and leaves unrelated caches alone", async () => {
  const a = await fresh(),
    removed = [];
  globalThis.caches = {
    keys: async () => {
      throw Error("interrupted");
    },
  };
  try {
    await load();
    assert.equal(cleanupDeferred, true);
    globalThis.caches = {
      keys: async () => ["wallpaper-art", "field-recordings-a", "unrelated"],
      delete: async (key) => removed.push(key),
    };
    const b = await load();
    assert.equal(b.rev, a.rev);
    assert.equal(cleanupDeferred, false);
    await load();
    assert.deepEqual(removed, ["wallpaper-art", "field-recordings-a"]);
  } finally {
    delete globalThis.caches;
  }
});
test("sound reset strips attached music, preserves artwork and retains the pre-reset snapshot", async () => {
  const a = await fresh(),
    song = new File(["a"], "song.wav"),
    art = new File(["b"], "art.webp");
  const b = await change(
    a,
    (d) => {
      d.wallpapers.saved.push({
        name: "Desk",
        files: "desk",
        scene: "custom",
        look: d.wallpapers.look,
        levels: { Rain: 0.2 },
        master: 1,
        music: "",
        musicVolume: 0.5,
        motion: false,
      });
    },
    { media: [["environment:desk", { song, art }]] },
  );
  const c = await change(b, (v) => resetData(v, "sound"), { reset: "sound" }),
    saved = await environmentFiles(c.wallpapers.saved[0].files);
  assert.equal(await saved.art.text(), "b");
  assert.equal(saved.song, undefined);
  assert.equal(await environmentFiles("desk"), undefined);
  assert.equal(
    await (await snapshot((await backups())[0])).media[0][1].song.text(),
    "a",
  );
});
test("invalid playlist file references and repeated track keys are rejected", () => {
  const d = initial();
  d.playlists.push({ id: "abc", name: "Test", tracks: ["file:a"] });
  assert.throws(() => validateExtras(d), /playlist/);
  d.playlists[0].tracks = ["x", "x"];
  assert.throws(() => validateExtras(d), /playlist/);
});

import { reportingPeriod, groups } from "../src/analysis.ts";
import {
  midnight,
  clip,
  restoreData,
  total,
  count,
  toggle,
  finish,
} from "../src/model.ts";
test("v1 and v2 fixtures with a three-segment session restore unchanged", () => {
  const d = initial();
  begin(d, at, { mode: "Stopwatch", subject: d.subjects[0].id });
  toggle(d, at + 5 * MIN);
  toggle(d, at + 10 * MIN);
  toggle(d, at + 15 * MIN);
  toggle(d, at + 20 * MIN);
  finish(d, at + 35 * MIN);
  d.entries.push(row(60));
  const v2 = JSON.parse(JSON.stringify(d)),
    { journal, views, ...rest } = v2,
    v1 = { ...rest, version: 1 },
    summary = (x) =>
      groups(x.entries, (e) => e.group).map((g) => [
        g.key,
        g.items.length,
        g.n,
      ]);
  assert.equal(d.entries.length, 4);
  for (const fixture of [v1, v2]) {
    const r = restoreData(JSON.parse(JSON.stringify(fixture)));
    assert.equal(r.version, 2);
    assert.equal(r.wallpapers.atmosphere.haze, 100);
    assert.equal(r.wallpapers.atmosphere.paused, false);
    assert.deepEqual(r.entries, v2.entries);
    assert.deepEqual(summary(r), summary(v2));
    assert.equal(count(r.entries), 2);
    assert.equal(total(r.entries), 25 * MIN + MIN);
  }
  assert.deepEqual(
    summary(v2).find((g) => g[1] === 3),
    [v2.entries[0].group, 3, 25 * MIN],
  );
});

test("report ranges exclude calendar days before reset, and reversed log filters never count negative time", () => {
  const cutoff = midnight("2025-02-20") + 3 * HOUR;
  assert.deepEqual(reportingPeriod("2025-02-01", "2025-02-25", cutoff), {
    from: "2025-02-20",
    to: "2025-02-25",
    beforeCutoff: false,
  });
  assert.equal(
    reportingPeriod("2025-01-01", "2025-01-31", cutoff).beforeCutoff,
    true,
  );
  assert.deepEqual(clip([row()], at + 2000, at + 1000), []);
});

test("backdrop settings migrate and keep the Stars backdrop", () => {
  const d = initial();
  d.settings.scene = "stars";
  delete d.wallpapers.amount;
  delete d.wallpapers.ground;
  const restored = restoreData(d);
  assert.equal(restored.settings.scene, "stars");
  assert.equal(restored.wallpapers.amount, "Medium");
  assert.equal(restored.wallpapers.ground, "Appearance");
  restored.settings.scene = "stars";
  restored.wallpapers.amount = "Heavy";
  restored.wallpapers.ground = "Black";
  const saved = restoreData(restored);
  assert.equal(saved.settings.scene, "stars");
  assert.equal(saved.wallpapers.amount, "Heavy");
  assert.equal(saved.wallpapers.ground, "Black");
});

test("old backups preserve pictures, profiles, saved and trashed environments through a second export", async () => {
  const photo = new File(["picture bytes"], "garden.png", {
    type: "image/png",
  });
  const base = await change(
    await fresh(),
    (d) => {
      d.photos.push({ id: "cafe", name: photo.name, files: "garden" });
      d.wallpapers.photo = "cafe";
      d.wallpapers.look.blur = 7;
      d.settings.scene = "custom";
    },
    {
      media: [
        ["scene", photo],
        ["environment:garden", { art: photo }],
      ],
    },
  );
  const legacy = structuredClone(base);
  const w = legacy.wallpapers;
  w.snow = false;
  w.pool = "Study rooms";
  w.rotation = "Interval";
  w.liked = [
    "library",
    "cabin",
    "stars",
    "wall:stars",
    "custom",
    "missing",
    "rome",
  ];
  w.recent = [
    "garden",
    "forum",
    "desk",
    "journal",
    "unknown",
    "seneca",
    "kyoto",
  ];
  legacy.settings.companion = true;
  legacy.profiles.push({
    id: "p",
    name: "cafe",
    settings: { ...legacy.settings, scene: "meadow" },
  });
  legacy.studio.focus = "kyoto";
  legacy.studio.favourites = ["kyoto", "mix:kyoto"];
  legacy.studio.recent = ["kyoto"];
  const environment = {
    name: "library",
    scene: "library",
    look: w.look,
    levels: {},
    master: 1,
    music: "",
    musicVolume: 0.5,
    motion: false,
  };
  w.saved.push(environment, { ...environment, name: "Rain", scene: "kyoto" });
  removeRows(legacy, "environments", ["Rain"]);
  const before = await exportBackup(legacy);
  const copy = await readBackup(new Blob([before]));
  const d = copy.data;
  verify(d);
  assert.equal(d.settings.scene, "custom");
  assert.equal(d.settings.companion, true);
  assert.equal(d.wallpapers.snow, false);
  assert.deepEqual(d.photos, base.photos);
  assert.equal(d.wallpapers.photo, "cafe");
  assert.equal(d.wallpapers.look.blur, 7);
  assert.equal(d.wallpapers.rotation, "Interval");
  assert.equal(d.wallpapers.pool, "All");
  assert.deepEqual(d.wallpapers.liked, ["lamp", "stars", "custom", "snowfall"]);
  assert.deepEqual(d.wallpapers.recent, ["first", "plain", "snowfall", "rain"]);
  assert.equal(d.profiles[0].settings.scene, "first");
  assert.equal(d.profiles[0].name, "cafe");
  assert.equal(d.studio.focus, "rainy-cafe");
  assert.deepEqual(d.studio.favourites, ["rainy-cafe", "mix:kyoto"]);
  assert.deepEqual(d.studio.recent, ["rainy-cafe"]);
  assert.equal(d.wallpapers.saved[0].scene, "lamp");
  assert.equal(d.trash[0].items[0].value.scene, "rain");
  const saved = await change(base, () => {}, { restore: copy });
  assert.deepEqual(await load(), saved);
  const again = await readBackup(await exportArchive(saved));
  verify(again.data);
  assert.deepEqual(again.data, saved);
  assert.equal(again.media.length, 2);
  for (const [, file] of again.media)
    assert.equal(await (file.art ?? file).text(), await photo.text());
  restoreBins(again.data, [again.data.trash[0].id]);
  assert.equal(again.data.wallpapers.saved[1].scene, "rain");
  verify(again.data);
});
test("legacy undo and redo frames migrate scenes including profiles in Trash", () => {
  const a = initial(),
    b = structuredClone(a);
  a.settings.scene = "cafe";
  a.wallpapers.liked = ["desk", "journal"];
  a.wallpapers.pool = "Favourites";
  a.profiles.push({
    id: "p",
    name: "Profile",
    settings: { ...a.settings, scene: "wall:stars" },
  });
  removeRows(a, "profiles", ["p"]);
  b.wallpapers.recent = ["twilight", "rome"];
  b.settings.scene = "meadow";
  for (const [from, to] of [
    [a, b],
    [b, a],
  ]) {
    const current = restoreData(from);
    replay(current, inverse(to, from));
    verify(current);
    assert.deepEqual(current, restoreData(to));
  }
});
test("startup retires only old wallpaper caches once without changing the workspace", async () => {
  const d = await fresh();
  await load();
  const removed = [];
  globalThis.caches = {
    keys: async () => [
      "wallpaper-packs-v1",
      "wallpaper-recent-v1",
      "field-recordings-v1",
      "other",
    ],
    delete: async (k) => removed.push(k),
  };
  try {
    assert.deepEqual(await load(), d);
    assert.deepEqual(await load(), d);
    assert.deepEqual(removed, ["wallpaper-packs-v1", "wallpaper-recent-v1"]);
  } finally {
    delete globalThis.caches;
  }
});

test("undo after a restart reads an old scene and keeps the redo branch", async () => {
  const legacy = structuredClone(await fresh());
  legacy.settings.scene = "cabin";
  legacy.wallpapers.liked = ["garden", "forum"];
  legacy.wallpapers.pool = "Fresh air";
  const saved = await change(legacy, (d) => {
    d.settings.scene = "wind";
    d.wallpapers.liked = ["wind"];
    d.wallpapers.pool = "Favourites";
  });
  const undone = await change(await load(), () => {}, { direction: "past" });
  assert.equal(undone.settings.scene, "lamp");
  assert.deepEqual(undone.wallpapers.liked, ["first"]);
  assert.equal(undone.wallpapers.pool, "All");
  assert.deepEqual(await load(), undone);
  const redone = await change(await load(), () => {}, { direction: "future" });
  assert.deepEqual(redone, { ...saved, rev: redone.rev });
});

test("quotes migrate once, preserve opt-out and keep clock positions out of undo", () => {
  const old = initial();
  assert.equal(old.settings.quotes, true);
  old.settings.quotes = false;
  delete old.quotes;
  const d = restoreData(old);
  assert.equal(d.settings.quotes, true);
  assert.ok(d.quotes.seed);
  assert.deepEqual(d.quotes, {
    seed: d.quotes.seed,
    at: { begin: 0, work: 0, rest: 0, done: 0, full: 0 },
    every: 10,
    pool: "Focus",
  });
  d.settings.quotes = false;
  d.quotes.pool = "Full";
  d.quotes.every = 5;
  d.quotes.at.full = 8;
  assert.deepEqual(restoreData(d), d);
  d.settings.quotes = true;
  begin(d, at, { mode: "Stopwatch" });
  finish(d, at + 11 * MIN);
  assert.equal(d.quotes.at.full, 11);
  const before = structuredClone(d);
  d.quotes.at.full++;
  d.quotes.every = 0;
  replay(d, inverse(before, d));
  assert.equal(d.quotes.at.full, 12);
  assert.equal(d.quotes.every, 5);
});

test("concurrent upgrades persist one shared shuffle seed", async () => {
  const old = structuredClone(await fresh());
  delete old.quotes;
  old.settings.quotes = false;
  // Seed the isolated fake database with a pre-upgrade workspace.
  const { openDB } = await import("idb");
  const db = await openDB("the-stoic", 2);
  await db.put("state", old, "main");
  db.close();
  const [first, second] = await Promise.all([load(), load()]);
  assert.equal(first.rev, old.rev + 1);
  assert.equal(first.settings.quotes, true);
  assert.deepEqual(second, first);
  assert.deepEqual(await load(), first);
});

test("legacy studios acquire silent ticking without changing mixes", () => {
  const old = initial();
  old.mixes.push({ name: "Desk", levels: { Forest: 0.3 } });
  delete old.studio.tick;
  const d = restoreData(old);
  assert.deepEqual(d.studio.tick, { kind: "Off", volume: 0.45, breaks: false });
  assert.deepEqual(d.mixes, old.mixes);
  d.studio.tick = { kind: "Pocket watch", volume: 0.31, breaks: true };
  assert.deepEqual(restoreData(d).studio.tick, d.studio.tick);
});

test("older workspaces follow by default and preserve an explicit opt-out", () => {
  const d = initial();
  assert.equal(d.settings.follow, true);
  delete d.settings.follow;
  const restored = restoreData(d);
  assert.equal(restored.settings.follow, true);
  restored.settings.follow = false;
  assert.deepEqual(restoreData(restored), restored);
});

test("older tasks and views load with empty filters and preserve tags on restore", () => {
  const old = initial();
  for (const task of old.tasks) delete task.tags;
  old.views.push({ name: "Study", q: "", subject: "", priority: "High" });
  const d = restoreData(old);
  assert.equal(d.tasks[0].tags, "");
  assert.equal(d.views[0].tags, "");
  assert.equal(d.views[0].project, "");
  d.tasks[0].tags = d.views[0].tags = "Review";
  const restored = restoreData(d);
  assert.equal(restored.tasks[0].tags, "Review");
  assert.equal(restored.views[0].tags, "Review");
  assert.ok(restored.tags.some((t) => t.name === "Review"));
});

test("fade controls defaults on for older saves and keeps an explicit opt-out", () => {
  const d = initial();
  assert.equal(d.settings.fade, true);
  delete d.settings.fade;
  const restored = restoreData(d);
  assert.equal(restored.settings.fade, true);
  restored.settings.fade = false;
  assert.deepEqual(restoreData(restored), restored);
});

test("old settings and unrated entries survive restore, including time off and quality when present", () => {
  const d = initial(),
    old = structuredClone(d);
  delete old.settings.away;
  old.subjects[0].color = "#537bc6";
  old.entries.push({
    ...blank,
    id: uid(),
    group: uid(),
    start: at,
    end: at + MIN,
  });
  for (const version of [1, 2]) {
    const copy = restoreData({ ...old, version });
    assert.deepEqual(copy.settings.away, []);
    assert.equal(copy.subjects[0].color, "#537bc6");
    assert.equal(copy.entries[0].quality, undefined);
    copy.entries[0].quality = 3;
    copy.settings.away = [{ from: "2025-01-21", to: "2025-01-25" }];
    assert.deepEqual(restoreData(copy), copy);
    assert.throws(() =>
      restoreData({ ...copy, entries: [{ ...copy.entries[0], quality: 4 }] }),
    );
  }
});
test("Listening settings round-trip without rewriting older environments or timer history", () => {
  const d = initial();
  const listening = {
    ambience: 0.82,
    warmth: 0.37,
    density: 0.73,
    solo: "",
    muted: ["River"],
  };
  const levels = { "Blue Silence": 0.65, River: 0.31 };
  d.studio.last = { title: "Reading", levels };
  d.studio.listening = listening;
  d.studio.tick = { kind: "Pendulum", volume: 0.24, breaks: false };
  d.mixes.push({ name: "Desk", levels, listening, tick: d.studio.tick });
  const copy = restoreData(structuredClone(d));
  assert.deepEqual(copy.studio, d.studio);
  assert.deepEqual(copy.mixes, d.mixes);
  assert.deepEqual(copy.entries, d.entries);
});

test("pre-season settings default safely and custom favourites and seasonal edits survive restore", () => {
  const d = initial();
  delete d.wallpapers.atmosphere;
  const upgraded = restoreData(d);
  assert.equal(upgraded.wallpapers.atmosphere.lightning, false);
  assert.equal(upgraded.wallpapers.atmosphere.speed, 100);
  upgraded.settings.scene = "downpour";
  upgraded.wallpapers.atmosphere.dim = 27;
  upgraded.wallpapers.liked = ["import:kept", "downpour", "lamp"];
  upgraded.wallpapers.pool = "Current season";
  assert.deepEqual(restoreData(structuredClone(upgraded)), upgraded);
});

test("legacy workspaces default mocks, then preserve results and the GS goal through history and both backups", async () => {
  const old = initial();
  delete old.mocks;
  delete old.mockGoal;
  for (const version of [1, 2]) {
    const restored = restoreData({ ...old, version });
    assert.deepEqual(restored.mocks, []);
    assert.deepEqual(restored.mockGoal, { gs: 0 });
  }
  const mock = {
    id: uid(),
    at,
    date: "2025-01-28",
    paper: "GS",
    type: "Sectional",
    name: "Topic 1",
    subjects: ["Polity"],
    total: 50,
    attempted: 35,
    correct: 24,
  };
  const saved = await change(await fresh(), (d) => {
    d.mocks.push(mock);
    d.mockGoal.gs = 105.5;
  });
  assert.deepEqual(saved.mocks, [mock]);
  assert.deepEqual(await load(), saved);
  const undo = await change(await load(), () => {}, { direction: "past" });
  assert.deepEqual(undo.mocks, []);
  assert.equal(undo.mockGoal.gs, 0);
  const redo = await change(await load(), () => {}, { direction: "future" });
  assert.deepEqual(redo.mocks, [mock]);
  assert.equal(redo.mockGoal.gs, 105.5);
  for (const file of [
    new Blob([await exportBackup(redo)]),
    await exportArchive(redo),
  ]) {
    const restore = await readBackup(file);
    const restored = await change(await fresh(), () => {}, { restore });
    assert.deepEqual(restored.mocks, [mock]);
    assert.equal(restored.mockGoal.gs, 105.5);
  }
  assert.throws(
    () => restoreData({ ...saved, mocks: [mock, mock] }),
    /Duplicate/,
  );
  assert.throws(() => restoreData({ ...saved, mockGoal: { gs: 201 } }));
});

import { noPaper, studyHierarchy, studyRange } from "../src/analysis.ts";
test("Subject papers survive backup, cross midnight, and honor historical exam IDs", () => {
  const old = restoreData(initial());
  const [a, b] = old.subjects;
  assert.equal(a.paper, undefined);
  old.projects.push({
    id: "exam",
    name: "Final",
    exam: "",
    target: 0,
    archived: false,
  });
  a.paper = "Paper 1";
  a.archived = true;
  b.project = "exam";
  const start = midnight("2026-04-01");
  const make = (subject, start, n) => ({
    ...blank,
    subject,
    project: "exam",
    id: uid(),
    group: "split",
    kind: "Focus",
    start,
    end: start + n * MIN,
  });
  old.entries = [
    make(a.id, start - 5 * MIN, 10),
    make(a.id, start + 10 * MIN, 7),
    { ...make(b.id, start + 30 * MIN, 1), group: "other" },
  ];
  const d = restoreData(JSON.parse(JSON.stringify(old)));
  assert.deepEqual(
    studyHierarchy(d, d.entries, "exam", "Paper 1").subjects.map((x) => x.id),
    [a.id],
  );
  const sample = (paper, project = "exam") =>
    studyRange(d, d.entries, "2026-04-01", "2026-04-01", "2026-04-01", {
      paper,
      project,
    });
  assert.equal(sample("Paper 1").n, 12 * MIN);
  assert.equal(sample("Paper 1").figures.sessions, 1);
  assert.equal(total(sample("Paper 1").comparison.rows), 5 * MIN);
  assert.equal(sample(noPaper).n, MIN);
  assert.equal(sample("").n, 13 * MIN);
  assert.equal(sample("Paper 1", "missing").n, 0);
  d.entries[1].end -= MIN;
  assert.equal(sample("Paper 1").n, 11 * MIN);
  d.analyticsSince = start + MIN;
  assert.equal(sample("Paper 1").n, 10 * MIN);
});
