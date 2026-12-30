import { test } from "node:test";
import assert from "node:assert/strict";
import "fake-indexeddb/auto";
import {
  load,
  change,
  historyFor,
  exportBackup,
  decodeBackup,
  environmentFiles,
  background,
  backups,
} from "../src/store.ts";
import {
  MIN,
  initial,
  uid,
  verify,
  begin,
  finish,
  total,
  blank,
  complete,
} from "../src/model.ts";
import {
  removeRows,
  restoreBins,
  resetData,
  duplicate,
} from "../src/management.ts";
import { inverse, replay, depth } from "../src/edits.ts";
const tick = Date.parse("2025-01-01T02:00:00Z");
const edit = async (fn, opts) => change(await load(), fn, opts);
const back = () => edit(() => {}, { direction: "past" });
const forward = () => edit(() => {}, { direction: "future" });
const reset = () => edit((v) => resetData(v, "factory"), { reset: "factory" });
const same = (x, y) => assert.deepEqual({ ...x, rev: 0 }, { ...y, rev: 0 });
test("undo, redo, branching and stale concurrent history are transactional", async () => {
  const a = await reset();
  const b = await edit((v) => {
    v.subjects[0].name = "History";
  });
  const c = await edit((v) =>
    removeRows(v, "subjects", [v.subjects[0].id], "cascade"),
  );
  same(await back(), b);
  same(await back(), a);
  same(await forward(), b);
  const old = await load();
  same(await forward(), c);
  await assert.rejects(
    change(old, () => {}, { direction: "future" }),
    /Another tab/,
  );
  await back();
  await edit((v) => (v.settings.name = "New branch"));
  await assert.rejects(forward(), /No changes/);
  same(await back(), b);
});
test("timing, automatic wallpaper rotation and radio recents do not erase undo or logged time", async () => {
  await reset();
  await edit((v) => {
    v.tasks[0].name = "Paper";
  });
  await edit((v) =>
    begin(v, tick, { subject: v.subjects[0].id, task: v.tasks[0].id }),
  );
  await edit((v) => finish(v, tick + MIN));
  const orig = await back();
  assert.equal(total(orig.entries), MIN);
  assert.equal(orig.timer, null);
  await edit(
    (v) => {
      v.studio.recent = ["piano"];
      v.settings.scene = "lamp";
    },
    { passive: true },
  );
  const result = await forward();
  assert.equal(result.tasks[0].name, "Paper");
  assert.equal(result.settings.scene, "lamp");
  assert.equal(total(result.entries), MIN);
  assert.deepEqual(result.studio.recent, ["piano"]);
});
test("failed undo for active task leaves history intact. Logged time is reconnected by redo", async () => {
  await reset();
  const a = await edit((v) => duplicate(v, "tasks", v.tasks[0].id));
  const t = a.tasks.at(-1);
  await edit((v) => begin(v, tick, { subject: t.subject, task: t.id }));
  await assert.rejects(back(), /timer/);
  assert.equal(historyFor(await load()).past.length, 1);
  await edit((v) => finish(v, tick + MIN));
  assert.equal((await back()).entries[0].task, "");
  assert.equal((await forward()).entries[0].task, t.id);
});
test("media, playlist, previous file and trash survive reverse operations without detached keys", async () => {
  await reset();
  const song = new File(["A"], "test.wav", { type: "audio/wav" });
  const picture = new File(["B"], "wall.webp", { type: "image/webp" });
  const id = uid(),
    key = "file:" + id;
  const created = await edit(
    (v) => {
      v.playlists.push({
        id,
        name: "Example",
        tracks: [key],
        local: [{ key, files: id, name: song.name }],
      });
      v.photos.push({ id: "photo", files: "picture", name: picture.name });
      v.settings.scene = "custom";
      v.wallpapers.photo = "photo";
    },
    {
      media: [
        ["environment:" + id, { song }],
        ["scene", picture],
        ["environment:picture", { art: picture }],
      ],
    },
  );
  assert.equal(
    (await decodeBackup(JSON.parse(await exportBackup(created)))).media.length,
    3,
  );
  await back();
  assert.equal(await background(), undefined);
  assert.equal(await environmentFiles(id), undefined);
  same(await forward(), created);
  assert.equal(await (await environmentFiles(id)).song.text(), "A");
  await edit((v) => removeRows(v, "photos", ["photo"]));
  assert.equal(await background(), undefined);
  await back();
  assert.equal(await (await background()).text(), "B");
  await edit((v) => removeRows(v, "playlists", [id]));
  const recycled = await load();
  await edit((v) => restoreBins(v, [v.trash[0].id]));
  same(await back(), recycled);
  same(await forward(), created);
});
test("history coalesces fields, is bounded and clears at destructive boundaries", async () => {
  await reset();
  for (const name of ["A", "Al", "Ali"])
    await edit((v) => (v.settings.name = name), { group: "name" });
  assert.equal((await back()).settings.name, "");
  for (let i = 0; i < depth + 5; i++)
    await edit((v) => (v.settings.workspace = "workspace " + i));
  assert.equal(historyFor(await load()).past.length, depth);
  await edit((v) => (v.trash = []), { irreversible: true, backup: true });
  await assert.rejects(back(), /No changes/);
  await edit((v) => (v.settings.name = "Test"));
  await edit((v) => {}, { restore: { data: initial() } });
  await assert.rejects(back(), /No changes/);
  await reset();
  assert.equal((await backups()).length, 0);
});
test("round trip complex history across recurrence, reorder, metadata, deletion and restoration", async () => {
  const d = initial();
  d.tasks[0].repeat = "Daily";
  d.entries.push({
    ...blank,
    id: uid(),
    group: uid(),
    subject: d.subjects[0].id,
    task: d.tasks[0].id,
    start: tick,
    end: tick + MIN,
  });
  const after = structuredClone(d);
  complete(after, after.tasks[0].id, tick);
  after.tasks.reverse();
  after.subjects.reverse();
  removeRows(after, "subjects", [after.subjects.at(-1).id], "cascade");
  after.settings.accent = "#ff00ff";
  after.journal.Week = "notes";
  const undo = inverse(d, after),
    redo = inverse(after, d);
  replay(after, undo);
  verify(after);
  same(after, d);
  replay(after, redo);
  verify(after);
  assert.equal(after.trash.length, 1);
});

test("undo after timer completion changes notes on every segment and keeps a newer timer intact", async () => {
  await reset();
  const first = await edit((v) =>
    begin(v, tick, { mode: "Stopwatch", notes: "old" }),
  );
  await edit((v) => {
    v.draft.notes = v.timer.notes = "revised";
  });
  await edit((v) => {
    v.timer.parts = [{ start: tick, end: tick + MIN }];
    v.timer.from = tick + 2 * MIN;
  });
  await edit((v) => finish(v, tick + 3 * MIN));
  const last = await edit((v) => begin(v, tick + 4 * MIN, { notes: "new" }));
  const undone = await back();
  assert.equal(undone.timer.id, last.timer.id);
  assert.notEqual(undone.timer.id, first.timer.id);
  assert.equal(undone.draft.notes, "new");
  assert.equal(undone.timer.notes, "new");
  assert.deepEqual(
    undone.entries.map((x) => x.notes),
    ["old", "old"],
  );
  const redone = await forward();
  assert.deepEqual(
    redone.entries.map((x) => x.notes),
    ["revised", "revised"],
  );
  await edit((v) => finish(v, tick + 5 * MIN));
});
test("a task rename remains reversible after focus starts without resetting progress", async () => {
  const d = await reset();
  await edit((v) => (v.tasks[0].name = "Study"));
  await edit((v) => begin(v, tick, { task: v.tasks[0].id }));
  const x = await back();
  assert.equal(x.tasks[0].name, d.tasks[0].name);
  assert.equal(x.tasks[0].progress, true);
  assert.equal(x.tasks[0].starter, false);
  await edit((v) => finish(v, tick + MIN));
});
test("new JSON backups check metadata and still accept older envelopes", async () => {
  const v = await reset();
  const copy = JSON.parse(await exportBackup(v));
  await decodeBackup(copy);
  copy.data.settings.name = "Changed";
  await assert.rejects(decodeBackup(copy), /checksum/);
  // Recreate an actual pre-checksum envelope without modern metadata.
  delete copy.manifestChecksum;
  delete copy.appVersion;
  delete copy.createdAt;
  delete copy.stateChecksum;
  assert.equal((await decodeBackup(copy)).data.settings.name, "Changed");
});
