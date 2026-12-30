import test from "node:test";
import assert from "node:assert/strict";
import "fake-indexeddb/auto";
import { fixture, today } from "./study-fixture.mjs";
import {
  initial,
  HOUR,
  MIN,
  begin,
  toggle,
  finish,
  restoreData,
} from "../src/model.ts";
import { widgetSummary, todayData } from "../src/progress.ts";
import { studyRange } from "../src/analysis.ts";
import {
  claimReminder,
  load,
  change,
  backups,
  snapshot,
  readBackup,
  exportArchive,
  exportBackup,
  environmentFiles,
  decodeBackup,
} from "../src/store.ts";
import { due, nextDue, webCopy } from "../src/folderBackup.ts";

test("One timer, two saved segments, same active time in Today, replay and agenda", () => {
  const d = initial(),
    start = Date.parse(today + "T08:00:00");
  begin(d, start, { mode: "Stopwatch", task: d.tasks[0].id });
  toggle(d, start + MIN);
  const reopened = restoreData(JSON.parse(JSON.stringify(d)));
  toggle(reopened, start + 2 * MIN);
  finish(reopened, start + 5 * MIN);
  const args = [reopened, reopened.entries, today];
  assert.equal(reopened.entries.length, 2);
  assert.equal(widgetSummary(...args).sessions, 1);
  assert.equal(widgetSummary(...args).activeMs, 4 * MIN);
  assert.equal(todayData(...args).n, 4 * MIN);
  assert.equal(studyRange(...args, today, today).n, 4 * MIN);
  assert.deepEqual(Object.keys(widgetSummary(...args)), [
    "date",
    "activeMs",
    "sessions",
    "goalMs",
    "dueReviews",
  ]);
});

test("One reminder across simultaneous claims, restart, and a new reminder date", async () => {
  const claim = () => claimReminder("test-task", today);
  assert.deepEqual((await Promise.all([claim(), claim()])).sort(), [
    false,
    true,
  ]);
  await load();
  assert.equal(await claim(), false);
  assert.equal(await claimReminder("test-task", "2026-01-03"), true);
});

test("Device schedule catches up once, web rotation ignores modifications and interrupted writes", async () => {
  const s = { last: 1, hours: 24, keep: 2, files: [] };
  assert.equal(nextDue(s), 1 + 24 * HOUR);
  assert.ok(due(s, 72 * HOUR));
  s.last = 72 * HOUR;
  assert.ok(!due(s, 72 * HOUR));
  const archive = await exportArchive(await load());
  const files = new Map([
    ["Stoic-unknown.stoic", "mine"],
    ["unfinished.partial", "mine"],
  ]);
  let fail = false;
  s.handle = {
    queryPermission: async () => "granted",
    async getFileHandle(name, opts) {
      if (!files.has(name) && !opts?.create)
        throw new DOMException("missing", "NotFoundError");
      return {
        getFile: async () => files.get(name),
        createWritable: async () => ({
          write: async (blob) => {
            if (fail) throw new DOMException("disk full", "QuotaExceededError");
            files.set(name, blob);
          },
          close: async () => {},
          abort: async () => {},
        }),
      };
    },
    removeEntry: async (name) => files.delete(name),
  };
  await webCopy(s, archive);
  const old = s.files[0].name;
  await webCopy(s, archive);
  const last = s.files[0].name;
  fail = true;
  await assert.rejects(webCopy(s, archive), /disk full/);
  assert.equal(files.get(last), archive);
  assert.equal(files.get(old), archive);
  fail = false;
  files.set(old, new Blob(["user file"]));
  await webCopy(s, archive);
  await webCopy(s, archive);
  assert.ok(!files.has(last));
  assert.equal(await files.get(old).text(), "user file");
  assert.equal(files.get("Stoic-unknown.stoic"), "mine");
  assert.equal(files.get("unfinished.partial"), "mine");
  assert.equal(files.size, 5);
  s.handle.queryPermission = async () => "denied";
  await assert.rejects(webCopy(s, archive), /expired/);
});

test("Restore preserves covered records and attachments, rejects tampering and rolls back a failed media write", async () => {
  const original = fixture();
  original.journal[today] = "A note";
  original.thoughts.test = {
    at: 1,
    text: "Private",
    group: "old",
    subject: "",
  };
  original.photos.push({ id: "custom", files: "custom", name: "Sample" });
  const art = new File(["sample"], "image.png", { type: "image/png" });
  const stored = await change(await load(), (d) => Object.assign(d, original), {
    media: [["environment:custom", { art }]],
  });
  const archive = await exportArchive(stored),
    copy = await readBackup(archive);
  assert.ok(copy.createdAt && copy.appVersion);
  assert.deepEqual(copy.data, stored);
  const bad = JSON.parse(await exportBackup(stored));
  bad.media[0].art.name = "changed";
  await assert.rejects(decodeBackup(bad), /checksum/);
  await assert.rejects(
    readBackup(new Blob([archive.slice(0, -1), "!"])),
    /checksum/,
  );
  const revised = await change(
    stored,
    (d) => {
      d.tasks[0].name = "Edited";
      d.journal = {};
      d.thoughts = {};
    },
    { media: [["environment:custom", { art: new File(["new"], "new.png") }]] },
  );
  const keys = await backups();
  await assert.rejects(
    change(revised, () => {}, {
      restore: { ...copy, media: [["environment:custom", { art: () => {} }]] },
    }),
  );
  assert.deepEqual(await backups(), keys);
  assert.deepEqual(await load(), revised);
  assert.equal(await (await environmentFiles("custom")).art.text(), "new");
  const restored = await change(revised, () => {}, { restore: copy });
  assert.deepEqual(restored, { ...stored, rev: restored.rev });
  assert.equal(await (await environmentFiles("custom")).art.text(), "sample");
  const previous = await snapshot((await backups())[0]);
  assert.deepEqual(previous.data, revised);
  assert.equal(await previous.media[0][1].art.text(), "new");
});
