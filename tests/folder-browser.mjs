// Exercise browser writable streams, persisted handles and Web Locks with a
// disposable origin-private folder in place of the OS picker.
import { chromium } from "playwright-core";
import { once } from "node:events";
import assert from "node:assert/strict";
process.argv[2] = "0";
const { server } = await import("../server.mjs");
if (!server.listening) await once(server, "listening");
const browser = await chromium.launch({
  channel: process.env.STOIC_BROWSER || "chrome",
});
const context = await browser.newContext({
  serviceWorkers: "block",
  reducedMotion: "reduce",
});
const p = await context.newPage();
const url = "http://127.0.0.1:" + server.address().port;
const click = (name) =>
  p.getByRole("button", { name, exact: true }).first().click();
const folder = async () => {
  for (const name of ["Settings", "Your data", "Data and storage"])
    await click(name);
  await p.locator("summary").filter({ hasText: "Scheduled backups" }).click();
};
const copies = () =>
  p.evaluate(async () => {
    const folder = await navigator.storage.getDirectory();
    return Array.fromAsync(folder.keys());
  });
try {
  await context.addInitScript(() => {
    window.showDirectoryPicker = () => navigator.storage.getDirectory();
  });
  p.setDefaultTimeout(14000);
  await p.goto(url);
  await click("Start");
  await folder();
  assert.deepEqual(await copies(), []);
  await click("Choose folder and enable");
  await p.getByText(/Last successful backup/).waitFor();
  await p.getByRole("button", { name: "Back up now" }).click();
  await p.getByText("Working…", { exact: true }).waitFor({ state: "hidden" });
  assert.equal((await copies()).length, 2);
  await p.getByRole("combobox", { name: "Keep" }).selectOption("2");
  await p.getByRole("combobox", { name: "Frequency" }).selectOption("1");
  await click("Back up now");
  await p.getByText("Working…", { exact: true }).waitFor({ state: "hidden" });
  const before = await copies();
  assert.equal(before.length, 2);
  await context.addInitScript(() => {
    const now = Date.now;
    Date.now = () => now() + 4 * 3600000;
  });
  const other = await context.newPage();
  await Promise.all([p.reload(), other.goto(url)]);
  await p.waitForFunction(async (old) => {
    const files = await Array.fromAsync(
      (await navigator.storage.getDirectory()).keys(),
    );
    return (
      files.length === 2 &&
      files.some((x) => !old.includes(x)) &&
      !files.some((x) => x.endsWith(".partial"))
    );
  }, before);
  await folder();
  const after = await copies();
  assert.equal(after.filter((x) => !before.includes(x)).length, 1);
  await p.evaluate(() => {
    FileSystemDirectoryHandle.prototype.queryPermission = async () => "denied";
  });
  await click("Back up now");
  await p.getByText(/Folder access expired/).waitFor();
  assert.deepEqual(await copies(), after);
  await click("Stop backups");
  await p.getByText(/Scheduled backups · Off/).waitFor();
  assert.deepEqual(await copies(), after);
  console.log(
    "PASS opt-in browser schedule, real private folder streams, retention, two-window catch-up, revoked access, disable",
  );
} catch (error) {
  console.error((await p.locator("body").innerText()).slice(-2200));
  throw error;
} finally {
  await browser.close();
  server.close();
}
