// Focused calendar QA uses invented records and an ephemeral browser context.
import { chromium } from "playwright-core";
import { once } from "node:events";
import assert from "node:assert/strict";
import { initial, blank, MIN } from "../src/model.ts";
process.argv[2] = "0";
const { server } = await import("../server.mjs");
if (!server.listening) await once(server, "listening");
const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    serviceWorkers: "block",
    reducedMotion: "reduce",
  });
  const p = await context.newPage(),
    errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(10000);
  await p.clock.setFixedTime(new Date("2026-12-28T14:00"));
  await p.goto("http://127.0.0.1:" + server.address().port);
  const click = (name) =>
    p
      .getByRole("button", { name, exact: true })
      .filter({ visible: true })
      .first()
      .click();
  for (const name of ["Start", "Settings", "Your data", "Data and storage"])
    await click(name);
  const d = initial();
  d.tasks = [];
  d.settings.goal = 1;
  const entry = (id, start, end, title) => ({
    ...blank,
    id,
    group: id,
    start: Date.parse(start),
    end: Date.parse(end),
    title,
    subject: d.subjects[0].id,
  });
  d.entries = [
    entry("night", "2026-12-27T23:30", "2026-12-28T01:30", "Night focus"),
    entry("tiny", "2026-12-28T08:00:00", "2026-12-28T08:00:20", "Quick review"),
    entry("study", "2026-12-28T09:00", "2026-12-28T10:30", "Morning study"),
  ];
  await p.locator("dialog input[type=file]").setInputFiles({
    name: "calendar-fixture.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(d)),
  });
  await Promise.all([p.waitForEvent("load"), click("Restore backup")]);
  await click("Calendar");
  await p.locator('[data-entry="night"]').waitFor();
  const night = p.locator('[data-entry="night"]');
  assert.equal(await night.count(), 1);
  assert(
    Math.abs(
      (await night.evaluate((el) => parseFloat(el.style.height))) - 108,
    ) < 1,
  );
  const tiny = p.locator('[data-entry="tiny"]');
  assert.equal(await tiny.count(), 1);
  assert.equal(await tiny.evaluate((el) => parseFloat(el.style.height)), 18);
  await night.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await night.click();
  const dialog = p.getByRole("dialog");
  await dialog.getByLabel("Title", { exact: true }).waitFor();
  assert.equal(
    await dialog
      .getByLabel("Start", { exact: true })
      .inputValue()
      .catch(() =>
        dialog.locator("input[type=datetime-local]").first().inputValue(),
      ),
    "2026-12-27T23:30",
  );
  await p.keyboard.press("Escape");
  await click("Previous");
  assert.equal(await p.locator('[data-entry="night"]').count(), 1);
  assert(
    Math.abs(
      (await p
        .locator('[data-entry="night"]')
        .evaluate((el) => parseFloat(el.style.height))) - 36,
    ) < 1,
  );
  await p
    .locator(".cal")
    .getByRole("button", { name: "Today", exact: true })
    .click();
  await click("Month");
  assert.equal(await p.locator(".month > button").count(), 35);
  await p.screenshot({ path: "tmp/calendar-month-desktop.png" });
  await click("Week");
  await p.locator(".timeScroll").evaluate((el) => (el.scrollTop = 7 * 72));
  await p.screenshot({ path: "tmp/calendar-week-desktop.png" });
  await click("Zoom calendar in");
  assert.match(await p.locator(".calendarDensity").innerText(), /133%/);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.locator(".daylines").waitFor();
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await click("Month");
  await p.screenshot({ path: "tmp/calendar-month-phone.png" });
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  const stored = await p.evaluate(
    () =>
      new Promise((resolve) => {
        const r = indexedDB.open("the-stoic");
        r.onsuccess = () => {
          const db = r.result,
            q = db.transaction("state").objectStore("state").get("main");
          q.onsuccess = () => {
            resolve(q.result);
            db.close();
          };
        };
      }),
  );
  assert.equal(stored.entries.length, 3);
  assert.equal(
    stored.entries.find((e) => e.id === "night").end -
      stored.entries.find((e) => e.id === "night").start,
    120 * MIN,
  );
  assert.deepEqual(errors, []);
  console.log(
    "PASS calendar: midnight heights, short records, original editor, week boundary, adaptive month, zoom, mobile, no data mutation or console errors",
  );
} finally {
  await browser.close();
  server.close();
}
