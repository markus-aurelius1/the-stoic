import { syncKnowledge } from "../src/revision.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import "fake-indexeddb/auto";
import {
  initial,
  day,
  midnight,
  uid,
  blank,
  verify,
  restoreData,
  newTask,
  total,
  focus,
  count,
  daily,
  live,
  begin,
  complete,
  MIN,
  syncLabels,
} from "../src/model.ts";
import {
  removeRows,
  restoreBins,
  discard,
  merge,
  freeSlot,
  duplicate,
  resetData,
  resetLabels,
  since,
  editLabel,
  reorder,
} from "../src/management.ts";
import {
  load,
  change,
  backups,
  snapshot,
  background,
  exportBackup,
  decodeBackup,
  environmentFiles,
} from "../src/store.ts";
const at = midnight("2025-02-01");
const row = (i = 0) => ({
  ...blank,
  id: uid(),
  group: uid(),
  start: at + i * MIN,
  end: at + (i + 1) * MIN,
});
function workspace() {
  const d = initial(),
    t = d.tasks[0],
    p = { id: uid(), name: "Exam", exam: "", archived: false, target: 5 };
  d.projects.push(p);
  d.subjects[0].project = p.id;
  d.entries.push(
    { ...row(), subject: t.subject, task: t.id, tags: "English, Review" },
    row(1),
  );
  t.topic = "Tests";
  t.repeat = "Weekly";
  d.tasks.push({ ...newTask(), parent: t.id, name: "Child" });
  d.views.push({
    subject: t.subject,
    name: "Work",
    q: "",
    priority: "Any priority",
  });
  d.goals.push({
    id: uid(),
    name: "Prepare",
    target: 1,
    from: "",
    due: "",
    subject: t.subject,
    milestone: false,
  });
  syncLabels(d);
  syncKnowledge(d);
  return d;
}
for (const mode of ["keep", "cascade", "transfer"]) {
  test(
    "Subject deletion " + mode + " preserves all relationships on restore",
    () => {
      const d = workspace(),
        before = structuredClone(d);
      const [s, next] = d.subjects;
      removeRows(d, "subjects", [s.id], mode, next.id);
      verify(d);
      if (mode === "cascade") {
        assert.equal(d.entries.length, 1);
        assert.equal(d.tasks.at(-1).parent, "");
        assert.equal(d.goals.length, 0);
      } else {
        assert.equal(total(d.entries), 2 * MIN);
        for (const r of [d.tasks[0], d.entries[0], d.views[0], d.goals[0]])
          assert.equal(r.subject, mode === "transfer" ? next.id : "");
      }
      const copy = restoreData(JSON.parse(JSON.stringify(d)));
      restoreBins(copy, [copy.trash[0].id]);
      verify(copy);
      syncKnowledge(copy);
      assert.deepEqual(copy, before);
    },
  );
}
test("Bulk restore keeps later edits and reconnects existing children and projects", () => {
  const d = workspace(),
    [s] = d.subjects;
  removeRows(d, "projects", [s.project]);
  removeRows(d, "tasks", [d.tasks[0].id, d.tasks[1].id]);
  d.entries[0].description = "Edited after deletion";
  restoreBins(
    d,
    d.trash.map((b) => b.id),
  );
  verify(d);
  assert.equal(s.project, d.projects[0].id);
  assert.equal(d.entries[0].description, "Edited after deletion");
  assert.equal(d.tasks.at(-1).parent, d.tasks[0].id);
});
test("Deletion guards active subjects and tasks. Discard saves bounded elapsed time to Trash", () => {
  const d = workspace(),
    t = d.tasks[0];
  begin(d, at + 10 * MIN, { task: t.id, subject: t.subject });
  assert.throws(() => removeRows(d, "subjects", [t.subject]), /timer/);
  assert.throws(() => removeRows(d, "tasks", [t.id]), /timer/);
  discard(d, at + 2 * 3600000);
  assert.equal(d.timer, null);
  restoreBins(d, [d.trash[0].id]);
  verify(d);
  assert.equal(total(d.entries), 27 * MIN);
});
test("Merge never bills gaps and overlapping copy finds the nearest free interval", () => {
  const d = initial();
  d.entries = [row(-1), row(), row(1)];
  const ids = d.entries.map((x) => x.id);
  assert.throws(() => merge(d, [ids[0], ids[2]]), /adjacent/);
  merge(d, ids);
  verify(d);
  assert.equal(count(d.entries), 1);
  assert.equal(total(d.entries), 3 * MIN);
  const slot = freeSlot(d.entries, row());
  assert.equal(slot.end, at - MIN);
  assert.equal(slot.start, at - 2 * MIN);
  assert.deepEqual(Object.values(daily(d.entries)).map(total), [MIN, 2 * MIN]);
  assert.equal(total(since(d.entries, at)), 2 * MIN);
});
test("Tags and topics rename globally, recurring duplicates get independent successors", () => {
  const d = workspace(),
    t = d.tasks[0];
  editLabel(d, "tags", "English", "Grammar");
  editLabel(d, "topics", "Tests", "Exam");
  assert.equal(d.entries[0].tags, "Grammar, Review");
  assert.equal(t.topic, "Exam");
  complete(d, t.id, at);
  duplicate(d, "tasks", t.id);
  const copy = d.tasks.at(-1);
  assert.equal(copy.next, "");
  assert.equal(copy.done, 0);
  complete(d, copy.id, at);
  assert.notEqual(copy.next, t.next);
  reorder(d, "tasks", copy.id, t.id);
  assert.equal(d.tasks[0].id, copy.id);
  verify(d);
});
test("Every granular reset produces a reloadable workspace and protects unrelated history", () => {
  for (const key of Object.keys(resetLabels)) {
    const d = workspace();
    resetData(d, key, at + MIN);
    syncKnowledge(d);
    verify(d);
    assert.deepEqual(restoreData(d), d);
    assert.equal(
      total(focus(d.entries)),
      ["history", "factory"].includes(key) ? 0 : 2 * MIN,
    );
  }
});
test("Snapshot and full export retain media. Revision conflicts and a failed restore roll back", async () => {
  let d = await load();
  const id = uid(),
    file = new File(["payload"], "custom.png", { type: "image/png" });
  d = await change(
    d,
    (v) => {
      Object.assign(v, workspace());
      v.photos.push({ id, name: "Photo", files: id });
      v.settings.scene = "custom";
    },
    {
      media: [
        ["scene", file],
        ["environment:" + id, { art: file }],
      ],
    },
  );
  const parsed = JSON.parse(await exportBackup(d));
  const backup = await decodeBackup(parsed);
  assert.equal(await backup.media[0][1].art.text(), "payload");
  const bad = structuredClone(parsed);
  bad.media[0].art.size = 1;
  await assert.rejects(decodeBackup(bad));
  await assert.rejects(decodeBackup({ ...parsed, format: "newer" }));
  await assert.rejects(
    change(
      d,
      (v) => {
        v.entries[1].start -= 1;
      },
      { media: [["scene", new File(["wrong"], "bad")]] },
    ),
    /overlap/,
  );
  assert.equal(await (await background()).text(), "payload");
  const prior = d;
  d = await change(d, (v) => resetData(v, "photos"), { reset: "photos" });
  assert.equal(await background(), undefined);
  assert.equal(await environmentFiles(id), undefined);
  const copy = await snapshot((await backups())[0]);
  assert.equal(copy.media.length, 2);
  await assert.rejects(
    change(prior, (v) => (v.settings.name = "stale")),
    /Another tab/,
  );
  d = await change(d, () => {}, { restore: copy });
  assert.equal(await (await background()).text(), "payload");
  d = await change(d, (v) => resetData(v, "factory"), { reset: "factory" });
  assert.equal((await backups()).length, 0);
  assert.equal(await background(), undefined);
  assert.equal((await load()).entries.length, 0);
});
test("Conflict while restoring from Trash cannot partially restore records", async () => {
  const base = await load(),
    d = await change(base, (v) => {
      v.entries.push(row());
      removeRows(v, "entries", [v.entries[0].id]);
      v.entries.push(row());
    });
  await assert.rejects(
    change(d, (v) => restoreBins(v, [v.trash[0].id])),
    /overlap/,
  );
  assert.deepEqual(await load(), d);
});
test("Station recovery reconnects playlists, favourites and saved focus music", () => {
  const d = initial(),
    url = "https://example.org/radio",
    key = "url:" + url;
  d.studio.stations = [{ name: "Quiet", url }];
  d.playlists.push({ id: uid(), name: "My list", tracks: [key] });
  d.studio.favourites = [key];
  d.studio.focus = key;
  const before = structuredClone(d);
  removeRows(d, "stations", [url]);
  assert.deepEqual(d.playlists[0].tracks, []);
  const data = restoreData(d);
  restoreBins(data, [data.trash[0].id]);
  assert.deepEqual(data, before);
});
test("Scheduled Trash expiry is opt-in and captures the pre-cleanup state", async () => {
  const d = await load();
  const old = await change(d, (v) => {
    v.trash[0].at = Date.now() - 8 * 86400000;
  });
  assert.equal(old.trash.length, 1);
  const after = await change(old, (v) => {
    v.retention = 7;
  });
  assert.equal(after.trash.length, 0);
  assert.equal((await snapshot((await backups())[0])).data.trash.length, 1);
});
test("Malformed references, invalid timers and same-length media corruption are rejected", async () => {
  const d = initial();
  d.tasks[0].subject = "missing";
  assert.throws(() => restoreData(d), /subject/);
  const timer = initial();
  begin(timer, at);
  timer.timer.limit += 1;
  assert.throws(() => restoreData(timer), /timer/);
  const current = await load();
  const data = await change(
    current,
    (v) => {
      v.settings.scene = "custom";
    },
    {
      media: [["scene", new File(["ABC"], "test.png", { type: "image/png" })]],
    },
  );
  const copy = JSON.parse(await exportBackup(data));
  copy.media[0].art.base64 = btoa("ABD");
  await assert.rejects(decodeBackup(copy), /checksum/);
});
test("Every committed edit conserves day, hour and subject totals across a full study workflow", async () => {
  const { hours, groups } = await import("../src/analysis.ts");
  let d = await load();
  async function step(action, expected) {
    d = await change(d, action);
    const stored = await load();
    assert.deepEqual(stored, d);
    verify(stored);
    const f = focus(stored.entries);
    assert.equal(total(f), expected * MIN);
    assert.equal(total(Object.values(daily(f)).flat()), expected * MIN);
    assert.equal(total(hours(f).flat(2)), expected * MIN);
    assert.equal(
      groups(f, (e) => e.subject).reduce((n, g) => n + g.n, 0),
      expected * MIN,
    );
  }
  await step((v) => Object.assign(v, workspace()), 2);
  await step((v) => {
    v.entries[1].kind = "Break";
  }, 1);
  await step((v) => {
    v.entries[0].start -= 2 * MIN;
  }, 3);
  await step((v) => {
    v.entries[0].archived = true;
  }, 3);
  await step(
    (v) =>
      removeRows(
        v,
        "subjects",
        [v.subjects[0].id],
        "transfer",
        v.subjects[1].id,
      ),
    3,
  );
  await step((v) => removeRows(v, "tasks", [v.tasks[0].id]), 3);
  await step(
    (v) =>
      removeRows(
        v,
        "entries",
        v.entries.map((x) => x.id),
      ),
    0,
  );
  await step(
    (v) =>
      restoreBins(
        v,
        v.trash.map((b) => b.id),
      ),
    3,
  );
  assert.equal(d.entries[0].subject, d.subjects[0].id);
  assert.equal(d.entries[0].task, d.tasks[0].id);
  await step((v) => resetData(v, "history"), 0);
});
test("Competing tabs cannot both start tracking from the same revision", async () => {
  const [a, b] = await Promise.all([load(), load()]);
  const outcomes = await Promise.allSettled([
    change(a, (v) => begin(v, at)),
    change(b, (v) => begin(v, at + 1)),
  ]);
  assert.equal(outcomes.filter((x) => x.status === "fulfilled").length, 1);
  const winner = outcomes.find((x) => x.status === "fulfilled").value;
  assert.deepEqual(await load(), winner);
  assert.equal(live(winner, at + MIN).length, 1);
});
