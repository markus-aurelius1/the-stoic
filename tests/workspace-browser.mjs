import { chromium } from "playwright-core";
import { once } from "node:events";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { readBackup } from "../src/store.ts";
process.argv[2] = "0";
const { server } = await import("../server.mjs");
if (!server.listening) await once(server, "listening");
const url = "http://127.0.0.1:" + server.address().port;
let browser, page;
try {
  browser = await chromium.launch({ channel: "msedge", headless: true });
  page = await browser.newPage({
    viewport: { width: 1420, height: 940 },
    serviceWorkers: "block",
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e));
  page.setDefaultTimeout(12000);
  await page.goto(url);
  const button = (name, root = page) =>
    root.getByRole("button", { name, exact: true }).first();
  const click = (name, root) => button(name, root).click();
  const modal = page.locator("dialog[open]").first();
  const field = (name) => modal.getByLabel(name, { exact: true }).first();
  const close = () => click("Close", modal);
  const storage = async () => {
    await click("Settings");
    await click("Data & Storage", modal);
  };
  const gone = () => modal.waitFor({ state: "hidden" });
  const wait = async (text) =>
    page.getByText(text, { exact: true }).first().waitFor();
  await click("Goals");
  await page.getByPlaceholder("New habit").fill("Read a book");
  await click("Add habit");
  await page.getByLabel("Habit week", { exact: true }).fill("2025-02-10");
  await click("Read a book · 2025-02-11");
  await page.locator(".habitdays button[aria-pressed=true]").waitFor();
  await page.getByLabel("Reflection date").fill("2025-02-10");
  const note = page.getByPlaceholder("What helped you study?", {
    exact: false,
  });
  await note.fill("Timing notes");
  await note.blur();
  await wait("Reflection saved");
  await page.keyboard.press("Control+z");
  await wait("Change undone");
  assert.equal(await note.inputValue(), "");
  await page.keyboard.press("Control+y");
  await wait("Change redone");
  assert.equal(await note.inputValue(), "Timing notes");
  await click("Time log");
  await click("Add time");
  await field("Title").fill("Review");
  await field("Start").fill("2025-02-10T23:45");
  await field("End").fill("2025-02-11T00:45");
  await field("Tags").fill("A, B");
  await click("Save entry", modal);
  await gone();
  await click("Select all");
  await page.getByLabel("Bulk tag action").selectOption("Replace");
  await page.getByPlaceholder("Replace tags").fill("C");
  await click("Apply");
  await wait("Entries updated");
  await click("Analytics");
  await page.getByLabel("Report period").selectOption("All time");
  await page.getByText("More filters", { exact: true }).click();
  await page.getByLabel("Report tag").selectOption("C");
  assert.equal(await page.locator(".reporthero .net strong").innerText(), "1h");
  await page.getByLabel("Report tag").selectOption("A");
  assert.equal(await page.locator(".reporthero .net strong").innerText(), "0m");
  await click("Settings");
  await click("Manage records", modal);
  await field("Record type").selectOption("tasks");
  const checks = modal.locator(".recordRow input[type=checkbox]");
  await checks.nth(0).click();
  await checks.nth(2).click({ modifiers: ["Shift"] });
  await wait("3 selected");
  await click("Complete", modal);
  await wait("3 records updated");
  await click("Select all (4)", modal);
  await click("Delete", modal);
  await click("Move to Trash", modal);
  await gone();
  await click("Settings");
  await click("Trash (1)", modal);
  await click("Review items", modal);
  assert.equal(
    await modal.getByRole("button", { name: "Restore item" }).count(),
    4,
  );
  await click("Restore item", modal);
  await wait("Item restored");
  await click("Restore", modal);
  await wait("Trash is empty.");
  await close();
  console.log(
    "Historical habits, reflection undo/redo, tag edits, reports, range selection, bulk completion and selective restoration passed",
  );
  await click("Focus Studio");
  await click("Wallpapers");
  await modal
    .locator(".wall-import input")
    .setInputFiles("public/icon-192.png");
  await gone();
  await click("Focus Studio");
  await click("Start focus");
  await button("Pause").waitFor();
  await storage();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    click("Download media archive", modal),
  ]);
  const buffer = await readFile(await download.path()),
    copy = await readBackup(new Blob([buffer]));
  assert.equal(copy.data.tasks.length, 4);
  assert.equal(copy.data.tasks.filter((x) => x.done).length, 3);
  assert.deepEqual(copy.data.habits[0].days, ["2025-02-11"]);
  assert.equal(copy.media.length, 2);
  assert.equal(copy.data.entries[0].tags, "C");
  assert.ok(copy.data.timer);
  await close();
  await click("Reset timer");
  await click("Confirm", modal);
  await button("Start focus").waitFor();
  await storage();
  await modal.locator("input[type=file]").setInputFiles({
    name: "workspace.stoic",
    mimeType: "application/octet-stream",
    buffer,
  });
  await wait("Backup validated");
  await Promise.all([
    page.waitForEvent("load"),
    click("Restore backup", modal),
  ]);
  await button("Pause").waitFor();
  await storage();
  const [json] = await Promise.all([
    page.waitForEvent("download"),
    click("Download full backup", modal),
  ]);
  const result = await readBackup(
    new Blob([await readFile(await json.path())]),
  );
  assert.deepEqual(result.data.timer, copy.data.timer);
  assert.deepEqual(result.data.entries, copy.data.entries);
  assert.equal(result.media.length, 2);
  assert.ok(result.media[0][1].size || result.media[0][1].art.size);
  assert.deepEqual(errors, []);
  console.log(
    "Binary download, checked import, active timer recovery, wallpaper and JSON re-export passed",
  );
} catch (error) {
  if (page && !page.isClosed()) {
    console.error((await page.locator("body").innerText()).slice(-1150));
    await page.screenshot({ path: "tmp/workspace-error.png" });
  }
  throw error;
} finally {
  await browser?.close();
  server.close();
}
