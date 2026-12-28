import { chromium } from "playwright-core";
import { once } from "node:events";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
import { decodeBackup } from "../src/store.ts";
process.argv[2] = "0";
const { server } = await import("../server.mjs");
if (!server.listening) await once(server, "listening");
const base = "http://127.0.0.1:" + server.address().port;
const profile = await mkdtemp(join(tmpdir(), "stoic-playlist-test-"));
const errors = [];
let ctx, page;
async function restart() {
  await ctx?.close();
  ctx = await chromium.launchPersistentContext(profile, {
    channel: "msedge",
    headless: true,
    serviceWorkers: "block",
    viewport: { width: 1400, height: 880 },
  });
  page = ctx.pages()[0] || (await ctx.newPage());
  page.on("pageerror", (e) => {
    console.error(e);
    errors.push(e);
  });
  page.setDefaultTimeout(12000);
  await page.goto(base);
  await page.locator(".first-run,.studio").first().waitFor();
  if (await page.locator(".first-run").count())
    await page
      .getByRole("button", { name: "Start", exact: true })
      .press("Enter");
  await button("Start focus").waitFor();
}
const button = (name, scope = page) =>
  scope.getByRole("button", { name, exact: true }).first();
const click = (name, scope) => button(name, scope).click();
const modal = () => page.locator("dialog[open]").first();
const field = (name) => modal().getByLabel(name, { exact: true });
const disappeared = () => modal().waitFor({ state: "hidden" });
const saved = async () => {
  await click("Sound");
  await click("Open Sound Studio");
  await click("Your music", modal());
};
const status = () => page.locator(".playlistControls");
const track = async (name) =>
  status().getByText(name, { exact: true }).waitFor();
function wav(name, seconds, freq) {
  const n = 8000 * seconds,
    b = Buffer.alloc(44 + n * 2);
  b.write("RIFF");
  b.writeUInt32LE(b.length - 8, 4);
  b.write("WAVEfmt ", 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(8000, 24);
  b.writeUInt32LE(16000, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write("data", 36);
  b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++)
    b.writeInt16LE(
      Math.round(1200 * Math.sin((2 * Math.PI * freq * i) / 8000)),
      44 + i * 2,
    );
  return { name, mimeType: "audio/wav", buffer: b };
}
try {
  await restart();
  await click("Tasks");
  await click("More");
  await click("Projects");
  await click("Mathematics");
  await field("Subject name").fill("Algebra");
  await click("Save changes", modal());
  await disappeared();
  await restart();
  await page.keyboard.press("Control+z");
  await page.getByText("Change undone").first().waitFor();
  await click("Tasks");
  await click("More");
  await click("Projects");
  await button("Mathematics").waitFor();
  await restart();
  await page.keyboard.press("Control+Shift+z");
  await page.getByText("Change redone", { exact: false }).first().waitFor();
  await click("Tasks");
  await click("More");
  await click("Projects");
  await button("Algebra").waitFor();
  console.log("Undo and redo survived two process restarts");
  await click("Focus");
  await saved();
  await click("New playlist", modal());
  await field("Name").fill("Two pieces");
  await field("Add local music").setInputFiles([
    wav("First.wav", 2, 320),
    wav("Second.wav", 5, 440),
  ]);
  await click("Save changes", modal());
  await modal().getByText("Two pieces", { exact: true }).waitFor();
  await click("Close", modal());
  await restart();
  await saved();
  await click("Play playlist Two pieces");
  await track("First.wav");
  await track("Second.wav");
  await click("Pause music");
  await click("Previous in playlist");
  await track("First.wav");
  await click("Next in playlist");
  await track("Second.wav");
  await status().waitFor({ state: "hidden" });
  console.log(
    "Local files advanced on actual playback end, skipped and stopped",
  );
  await click("Close", modal());
  await click("Settings");
  await click("Your data");
  await click("Data and storage", modal());
  const [down] = await Promise.all([
    page.waitForEvent("download"),
    click("Download full backup", modal()),
  ]);
  const bundle = await decodeBackup(
    JSON.parse(await readFile(await down.path(), "utf8")),
  );
  assert.equal(bundle.media.filter((x) => x[1].song).length, 2);
  await click("Close", modal());
  await restart();
  await page.route("https://radio.test/**", (r) =>
    r.request().url().includes("missing")
      ? r.abort()
      : r.fulfill({
          status: 200,
          contentType: "audio/wav",
          body: wav("station.wav", 10, 360).buffer,
        }),
  );
  const addStation = async (name, path) => {
    await click("Settings");
    await click("Your data");
    await click("Manage records", modal());
    await field("Record type").selectOption("stations");
    await click("New", modal());
    await field("Name").fill(name);
    await field("Stream or YouTube URL").fill("https://radio.test/" + path);
    await click("Save changes", modal());
    await modal().getByText(name, { exact: true }).waitFor();
    await click("Close", modal());
  };
  await addStation("Offline", "missing");
  await addStation("Live", "stream");
  await saved();
  await click("New playlist", modal());
  await field("Name").fill("Rotation");
  await field("Station limit (seconds)").fill("2");
  await field("Repeat playlist").check();
  await field("Offline").check();
  await field("Live").check();
  await field("Add local music").setInputFiles(wav("Outro.wav", 2, 510));
  await click("Save changes", modal());
  await modal().getByText("Rotation", { exact: true }).waitFor();
  await click("Close", modal());
  await saved();
  await click("Play playlist Rotation");
  await track("Live");
  await click("Pause music");
  await page.waitForTimeout(2400);
  await track("Live");
  await click("Resume music");
  await track("Outro.wav");
  await track("Live");
  await click("Stop playlist");
  await status().waitFor({ state: "hidden" });
  await page.waitForTimeout(2400);
  assert.equal(await status().count(), 0);
  console.log(
    "Failed station skipped, rotation respected pause, repeat and stop",
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: "tmp/queue-phone.png" });
  assert.ok(
    await page
      .locator(".sound-body")
      .evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
  );
  await page.setViewportSize({ width: 1400, height: 880 });
  await click("Your music", modal());
  await modal()
    .locator('input[accept="audio/*"]')
    .setInputFiles([wav("Birdsong.wav", 6, 390), wav("Evening.wav", 6, 445)]);
  await click("Save music queue", modal());
  await field("Name").fill("My queue");
  await click("Move track down", modal());
  await click("Save changes", modal());
  await click("Play playlist My queue", modal());
  await track("Evening.wav");
  await page.waitForTimeout(1200);
  await click("Next in playlist", modal());
  await track("Birdsong.wav");
  await page.waitForTimeout(1200);
  await restart();
  await saved();
  const selected = modal().locator(".playlist").filter({ hasText: "My queue" });
  await click("Resume", selected);
  await track("Birdsong.wav");
  await click("Stop playlist");
  await click("New playlist", modal());
  await field("Name").fill("All offline");
  await field("Repeat playlist").check();
  await field("Offline").check();
  await click("Save changes", modal());
  await modal().getByText("All offline", { exact: true }).waitFor();
  await click("Close", modal());
  let attempts = 0;
  await page.route("https://radio.test/**", (route) => {
    attempts++;
    return route.abort();
  });
  await saved();
  await click("Play playlist All offline");
  await page
    .getByText(/No tracks could play/)
    .first()
    .waitFor();
  await page.waitForTimeout(600);
  assert.equal(attempts, 1);
  assert.equal(await status().count(), 0);
  console.log(
    "Saved temporary queue, track order and last-track resume survived restart. No repeat loop on total failure.",
  );
  assert.deepEqual(errors, []);
} catch (error) {
  console.error((await page.locator("body").innerText()).slice(-1300));
  await page.screenshot({ path: "tmp/playlist-error.png" });
  throw error;
} finally {
  await ctx?.close();
  server.close();
}
