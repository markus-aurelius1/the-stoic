// Isolated Edge profile and ephemeral origin. All resets affect test fixtures only.
import { chromium } from "playwright-core";
import { once } from "node:events";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { verify, focus, total, MIN } from "../src/model.ts";
process.argv[2] = "0";
const { server } = await import("../server.mjs");
if (!server.listening) await once(server, "listening");
let b, p;
try {
  b = await chromium.launch({ channel: "msedge", headless: true });
  p = await b.newPage({
    viewport: { width: 1440, height: 960 },
    serviceWorkers: "block",
  });
  p.setDefaultTimeout(6500);
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e);
    console.error(e);
  });
  const url = "http://127.0.0.1:" + server.address().port;
  await p.goto(url);
  await p.getByRole("button", { name: "Start", exact: true }).press("Enter");
  const button = (name, root = p) =>
    root.getByRole("button", { name, exact: true }).first();
  const click = (name, root) => button(name, root).click();
  const dialog = p.locator("dialog[open]").first();
  const field = (name) => dialog.getByLabel(name, { exact: true }).first();
  const close = () => click("Close", dialog);
  const gone = () => dialog.waitFor({ state: "hidden" });
  const storage = async () => {
    await click("Settings");
    await click("Your data");
    await click("Data and storage", dialog);
  };
  const state = async () => {
    const data = await p.evaluate(
      () =>
        new Promise((ok, no) => {
          const request = indexedDB.open("the-stoic");
          request.onsuccess = () => {
            const db = request.result;
            const req = db
              .transaction("state")
              .objectStore("state")
              .get("main");
            req.onsuccess = () => {
              ok(req.result);
              db.close();
            };
            req.onerror = no;
          };
        }),
    );
    verify(data);
    return data;
  };
  const shot = async (name) => {
    await p.waitForTimeout(340);
    await p.screenshot({ path: "tmp/manage-" + name + ".png" });
  };
  await click("Tasks");
  await click("More");
  await click("Projects");
  await click("Mathematics");
  await field("Subject name").fill("Calculus");
  await field("Description").fill("Series");
  await field("Paper").fill("Methods II");
  await click("Save changes", dialog);
  await gone();
  assert.equal((await state()).subjects[0].name, "Calculus");
  assert.equal((await state()).subjects[0].paper, "Methods II");
  await click("Progress");
  await click("Sessions");
  await click("Add time");
  await field("Title").fill("Revision");
  await field("Subject").selectOption({ label: "Calculus" });
  await field("Start").fill("2025-01-30T23:40");
  await field("End").fill("2025-01-31T00:10");
  await field("Tags").fill("Revision, Final");
  await shot("entry");
  await click("Save entry", dialog);
  await gone();
  assert.equal(total((await state()).entries), 30 * MIN);
  await click("Expand all");
  await p
    .locator("main")
    .getByText("Revision", { exact: true })
    .first()
    .click();
  await click("Split", dialog);
  await click("Save split", dialog);
  await gone();
  assert.equal((await state()).entries.length, 2);
  await click("More");
  await click("Select all");
  await click("Merge");
  await p.getByText("Entries merged", { exact: false }).first().waitFor();
  assert.equal((await state()).entries.length, 1);
  await click("Undo");
  await p.getByText("Change undone").first().waitFor();
  assert.equal((await state()).entries.length, 2);
  await p.keyboard.press("Control+Shift+z");
  await p.getByText("Change redone", { exact: false }).first().waitFor();
  assert.equal((await state()).entries.length, 1);
  await click("Subjects");
  await click("Calculus", dialog);
  await click("Delete", dialog);
  await p.getByRole("dialog", { name: "Delete ‘Calculus’?" }).waitFor();
  await dialog.getByText(/One session moves to General/).waitFor();
  await button("Delete subject", dialog).waitFor();
  await click("Cancel", dialog);
  await click("Subjects");
  await click("Calculus", dialog);
  await click("Merge into…", dialog);
  await dialog.locator("select").selectOption({ label: "Physics" });
  await click("Merge subjects", dialog);
  await gone();
  const merged = await state();
  assert.equal(merged.entries[0].subject, merged.subjects[0].id);
  assert.equal(merged.subjects.length, 3);
  await click("Settings");
  await click("Your data");
  await click("Trash (1)", dialog);
  await click("Restore", dialog);
  await p.getByText("Trash is empty.").waitFor();
  assert.equal((await state()).subjects[0].name, "Calculus");
  await close();
  await click("Tasks");
  await click("More");
  await click("Select all");
  await click("Archive");
  await p.getByText("No tasks in this view.").waitFor();
  await click("Manage & archive");
  await shot("manager");
  await click("Select all (4)", dialog);
  await click("Restore", dialog);
  await dialog.getByText("4 records updated", { exact: false }).waitFor();
  await close();
  await click("Progress");
  await click("Goals");
  await click("New goal");
  await field("Name").fill("Finish calculus");
  await click("Save changes", dialog);
  await dialog.getByText("Finish calculus").waitFor();
  await close();
  await click("Calendar");
  await click("New");
  await click("Add event");
  await field("Event").fill("Exam");
  await click("Add event", dialog);
  await gone();
  await click("Progress");
  await click("Sessions");
  await click("Today");
  await click("Focus");
  await click("Start focus");
  await button("Pause").waitFor();
  await p.reload();
  await button("Pause").waitFor();
  await click("Notes");
  await click("Reset timer");
  await click("Reset timer", dialog);
  await button("Start focus").waitFor();
  assert.equal((await state()).trash.length, 1);
  await storage();
  await shot("storage");
  const [download] = await Promise.all([
    p.waitForEvent("download"),
    click("Download full backup", dialog),
  ]);
  const bytes = await readFile(await download.path());
  assert.equal(JSON.parse(bytes).data.entries.length, 1);
  await click("Study history", dialog);
  await Promise.all([
    p.waitForEvent("load"),
    click("Reset study history", dialog),
  ]);
  await button("Start focus").waitFor();
  assert.equal((await state()).entries.length, 0);
  await storage();
  await dialog.locator("input[type=file]").setInputFiles({
    name: "copy.json",
    mimeType: "application/json",
    buffer: bytes,
  });
  await Promise.all([p.waitForEvent("load"), click("Restore backup", dialog)]);
  await button("Start focus").waitFor();
  assert.equal(total(focus((await state()).entries)), 30 * MIN);
  await p.setViewportSize({ width: 393, height: 852 });
  await storage();
  await shot("phone");
  assert.equal(
    await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    true,
  );
  await click("Reset The Stoic", dialog);
  assert.ok(await button("Reset The Stoic", dialog).isDisabled());
  await field("Type RESET to confirm").fill("RESET");
  await Promise.all([p.waitForEvent("load"), click("Reset The Stoic", dialog)]);
  await button("Start focus").waitFor();
  const clean = await state();
  assert.equal(
    clean.entries.length + clean.trash.length + clean.goals.length,
    0,
  );
  assert.equal(clean.tasks.length, 4);
  assert.deepEqual(errors, []);
  console.log(
    "Planner, log, undo/redo, merge, Trash, goals, calendar, timer, backup, reset and mobile checks passed.",
  );
} catch (e) {
  if (p && !p.isClosed()) {
    console.error((await p.locator("body").innerText()).slice(-1300));
    await p.screenshot({ path: "tmp/manage-error.png" });
  }
  throw e;
} finally {
  await b?.close();
  server.close();
}
