import { chromium } from "playwright-core";
import { once } from "node:events";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { decodeBackup } from "../src/store.ts";
process.argv[2] = "0";
const { server } = await import("../server.mjs");
if (!server.listening) await once(server, "listening");
let b, p;
try {
  b = await chromium.launch({ channel: "msedge", headless: true });
  p = await b.newPage({ serviceWorkers: "block" });
  p.setDefaultTimeout(10000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e));
  await p.goto("http://127.0.0.1:" + server.address().port + "/");
  await p.getByRole("button", { name: "Start", exact: true }).press("Enter");
  const button = (name, root = p) =>
    root.getByRole("button", { name, exact: true }).first();
  const click = (name, root) => button(name, root).click();
  const dialog = p.locator("dialog[open]").first();
  const close = () => click("Close", dialog);
  const storage = async () => {
    await click("Settings");
    await click("Your data");
    await click("Data and storage", dialog);
  };
  const manage = async (k) => {
    await click("Settings");
    await click("Your data");
    await click("Manage records", dialog);
    await dialog.getByLabel("Record type").selectOption(k);
  };
  const read = async () =>
    p.evaluate(
      () =>
        new Promise((ok) => {
          const r = indexedDB.open("the-stoic");
          r.onsuccess = () => {
            const db = r.result,
              tx = db.transaction(["state", "media", "backups"]);
            const data = tx.objectStore("state").get("main"),
              media = tx.objectStore("media").getAllKeys(),
              backups = tx.objectStore("backups").getAllKeys();
            tx.oncomplete = () => {
              ok({
                data: data.result,
                media: media.result,
                backups: backups.result,
              });
              db.close();
            };
          };
        }),
    );
  await click("Backdrop");
  await click("Wallpapers");
  await p.locator(".wall-import input").setInputFiles("public/icon-192.png");
  await dialog.waitFor({ state: "hidden" });
  await manage("photos");
  await click("Rename icon-192.png", dialog);
  await dialog.getByLabel("Rename", { exact: true }).fill("My wallpaper");
  await click("Save", dialog);
  await dialog.getByText("My wallpaper", { exact: true }).waitFor();
  await close();
  await manage("presets");
  await click("New", dialog);
  await dialog.getByLabel("Name", { exact: true }).fill("Quiet");
  await click("Save changes", dialog);
  await dialog.getByText("Quiet", { exact: true }).waitFor();
  await close();
  await manage("stations");
  await click("New", dialog);
  await dialog.getByLabel("Name", { exact: true }).fill("Test");
  await dialog
    .getByLabel("Stream or YouTube URL")
    .fill("https://example.org/music");
  await click("Save changes", dialog);
  await dialog.getByText("Test", { exact: true }).waitFor();
  await close();
  await manage("playlists");
  await click("New", dialog);
  await dialog.getByLabel("Name", { exact: true }).fill("Timeless");
  await dialog.getByRole("switch", { name: "Test", exact: true }).click();
  await click("Save changes", dialog);
  await dialog.getByText("Timeless", { exact: true }).waitFor();
  await close();
  await storage();
  const [file] = await Promise.all([
    p.waitForEvent("download"),
    click("Download full backup", dialog),
  ]);
  const buffer = await readFile(await file.path()),
    backup = await decodeBackup(JSON.parse(buffer));
  assert.equal(backup.media.length, 2);
  assert.equal(backup.data.photos[0].name, "My wallpaper");
  assert.equal(backup.data.playlists[0].tracks.length, 1);
  await dialog.locator("input[type=file]").setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"version":999}'),
  });
  await dialog
    .getByRole("status")
    .getByText(/Unable to/i)
    .or(dialog.locator(".notice"))
    .first()
    .waitFor();
  assert.equal((await read()).data.rev, backup.data.rev);
  await click("Wallpapers & environments", dialog);
  await Promise.all([
    p.waitForEvent("load"),
    click("Reset wallpapers & environments", dialog),
  ]);
  await button("Start focus").waitFor();
  assert.deepEqual((await read()).media, []);
  // Corrupt only this disposable test database to exercise the independent recovery screen.
  await p.evaluate(
    () =>
      new Promise((ok) => {
        const r = indexedDB.open("the-stoic");
        r.onsuccess = () => {
          const db = r.result,
            tx = db.transaction("state", "readwrite");
          tx.objectStore("state").put({ broken: true }, "main");
          tx.oncomplete = () => {
            db.close();
            ok();
          };
        };
      }),
  );
  await p.reload();
  await p.getByText("Recover your workspace").waitFor();

  await p
    .getByRole("button", { name: /^Restore / })
    .first()
    .click();
  await Promise.all([p.waitForEvent("load"), click("Restore backup", dialog)]);
  await button("Start focus").waitFor();
  assert.equal((await read()).media.length, 2);
  await p.evaluate(async () => {
    await caches.open("wallpaper-packs-v1");
    await caches.open("field-recordings-v1");
    await caches.open("other-app");
    localStorage.setItem("stoic.youtube.layout", "{}");
    localStorage.setItem("other", "safe");
  });
  await storage();
  await click("Reset The Stoic", dialog);
  await dialog.getByLabel("Type RESET to confirm").fill("RESET");
  await Promise.all([p.waitForEvent("load"), click("Reset The Stoic", dialog)]);
  await button("Start focus").waitFor();
  const clean = await read();
  assert.deepEqual(clean.media, []);
  assert.deepEqual(clean.backups, []);
  assert.equal(
    await p.evaluate(() => localStorage.getItem("stoic.youtube.layout")),
    null,
  );
  assert.equal(await p.evaluate(() => localStorage.getItem("other")), "safe");
  const keys = await p.evaluate(() => caches.keys());
  assert(keys.includes("other-app"));
  assert(!keys.includes("field-recordings-v1"));
  await storage();
  await dialog
    .locator("input[type=file]")
    .setInputFiles({ name: "good.json", mimeType: "application/json", buffer });
  await Promise.all([p.waitForEvent("load"), click("Restore backup", dialog)]);
  await button("Start focus").waitFor();
  assert.equal((await read()).media.length, 2);
  const empty = await b.newPage({
    viewport: { width: 390, height: 844 },
    serviceWorkers: "block",
  });
  await empty.addInitScript(() => {
    localStorage.setItem("stoic.background", "#000000");
  });
  await empty.goto(p.url());
  await empty.locator(".first-run").waitFor();
  await empty.evaluate(
    () =>
      new Promise((resolve) => {
        const r = indexedDB.open("the-stoic");
        r.onsuccess = () => {
          const db = r.result,
            tx = db.transaction("state", "readwrite");
          tx.objectStore("state").put({ broken: true }, "main");
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
        };
      }),
  );
  await empty.reload();
  await empty.getByText(/No local snapshots/).waitFor();
  assert.ok(
    await empty
      .locator(".recovery")
      .evaluate(
        (el) =>
          getComputedStyle(el).getPropertyValue("--ink").trim() &&
          document.documentElement.scrollWidth <= innerWidth,
      ),
  );
  const input = empty.locator("input[type=file]");
  await input.focus();
  await input.setInputFiles({
    name: "archive.json",
    mimeType: "application/json",
    buffer,
  });
  await empty.getByRole("dialog", { name: "Restore workspace?" }).waitFor();
  await empty.keyboard.press("Escape");
  assert.ok(await input.evaluate((el) => el === document.activeElement));
  await empty.close();
  await click("Stopwatch");
  await button("Edit time 00:00").waitFor();
  await click("Start focus");
  await button("Pause").waitFor();
  // Apply the gap only on startup. A running page could otherwise observe
  // the clock jump first and overwrite its last verified exit timestamp.
  await p.addInitScript(() => {
    const realNow = Date.now;
    Date.now = () => realNow() + 7 * 60000;
  });
  await p.reload();
  await p.getByRole("dialog", { name: "Check your timer" }).waitFor();
  await click("Keep timing", dialog);
  await button("Pause").waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Passed media backup, inline edits, presets, playlists, malformed import, startup recovery, storage isolation and full restore.",
  );
} catch (error) {
  if (p && !p.isClosed())
    console.error((await p.locator("body").innerText()).slice(-1200));
  throw error;
} finally {
  await b?.close();
  server.close();
}
