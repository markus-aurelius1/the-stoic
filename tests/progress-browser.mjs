import assert from "node:assert/strict";
import { once } from "node:events";
import { chromium } from "playwright-core";
import {
  initial,
  blank,
  add,
  midnight,
  MIN,
  HOUR,
  uid,
  total,
} from "../src/model.ts";
import { readFile } from "node:fs/promises";

process.argv[2] = "0";
const { server } = await import("../server.mjs");
if (!server.listening) await once(server, "listening");
const browser = await chromium.launch({
  channel: process.env.STOIC_BROWSER || "msedge",
});
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
    serviceWorkers: "block",
  });
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e));
  const button = (name) =>
    page
      .getByRole("button", { name, exact: true })
      .filter({ visible: true })
      .first();
  const click = (name) => button(name).click();
  const select = (name, value) =>
    page.getByLabel(name, { exact: true }).selectOption(value);
  const shot = async (name) => {
    await page.screenshot({
      path: "tmp/progress-review/" + name + ".jpg",
      quality: 90,
    });
  };
  const today = "2026-05-20";
  await page.clock.setFixedTime(new Date(today + "T16:00:00"));
  await page.goto("http://127.0.0.1:" + server.address().port);
  await click("Start");
  const d = initial();
  d.projects.push({
    id: "exam",
    name: "Finals",
    exam: "",
    target: 0,
    archived: false,
  });
  d.subjects[0].project = "exam";
  d.subjects[0].paper = "Paper 1";
  d.subjects[1].project = "exam";
  d.draft.task = d.tasks[0].id;
  d.draft.subject = d.tasks[0].subject;
  for (let i = 0; i < 780; i++) {
    const date = add(today, -i);
    if (i % 8 === 5) continue;
    for (let j = 0; j <= (i % 3) + 1; j++) {
      const start = midnight(date) + (8 + j * 2) * HOUR;
      const n = j === 1 ? 15 : 20 + (((i + j) * 31) % 60);
      d.entries.push({
        ...blank,
        id: uid(),
        group: uid(),
        start,
        end: start + n * MIN,
        subject: d.subjects[(i + j) % d.subjects.length].id,
        kind: j === 1 ? "Break" : "Focus",
      });
    }
  }
  // A large allocation with several shares below one tenth of a percent.
  for (let i = 0; i < 36; i++) {
    const id = uid(),
      start = midnight(add(today, -775)) + i * MIN;
    d.subjects.push({
      ...d.subjects[2],
      id,
      name: "Extended subject title " + i,
      color:
        "#" +
        ((0x57ac23 + 4785329 * i) % 0xffffff).toString(16).padStart(6, "0"),
    });
    d.entries.push({
      ...blank,
      id: uid(),
      group: uid(),
      subject: id,
      kind: "Focus",
      start,
      end: start + MIN,
    });
  }
  for (const name of ["Settings", "Your data", "Data and storage"])
    await click(name);
  await page.locator("dialog input[type=file]").setInputFiles({
    name: "example.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(d)),
  });
  await Promise.all([page.waitForEvent("load"), click("Restore backup")]);
  assert.equal(await page.locator("nav button").first().innerText(), "Focus");
  assert.equal(
    await page.locator("button.intention").innerText(),
    d.tasks[0].name,
  );
  await click("Progress");
  await page.locator(".heroGrid").waitFor();
  await page.locator(".streakdays button.today.on").waitFor();
  assert.equal(await page.locator(".streakline").count(), 0);
  const curve = await page.locator(".curve").boundingBox();
  assert.ok(curve.x > 670 && curve.y < 440);
  await shot("dashboard-verified");
  await click("Sessions");
  const years = page.locator(".ledger>[data-level=root]");
  assert.equal(await years.count(), 3);
  assert.equal(await page.locator(".ledger .entry").count(), 0);
  await years.first().locator("h2 button").first().click();
  await page.locator('.ledger [data-level="month"] h2 button').first().click();
  await page.locator(".logday button").first().click();
  await page.locator(".log .entry").first().waitFor();
  await click("Collapse all");
  assert.equal(await page.locator(".logday").count(), 0);
  await click("Expand all");
  assert.ok((await page.locator(".ledger .entry").count()) <= 60);
  await click("Show more");
  assert.ok((await page.locator(".ledger .entry").count()) > 60);
  for (const key of ["Task", "Week", "Project", "Subject", "Day"])
    await select("Group sessions", key);
  await click("Analytics");
  await page.locator(".wheelIndex button").first().waitFor();
  // Hit the outside of a real SVG arc, away from the readout.
  const wheel = page.locator(".wheel svg");
  await wheel.scrollIntoViewIfNeeded();
  const rect = await wheel.boundingBox();
  await page.mouse.click(
    rect.x + rect.width * 0.55,
    rect.y + rect.height * 0.14,
  );
  await page.locator(".atlasDetail").waitFor();
  assert.equal(
    await page.locator(".sector").first().getAttribute("aria-pressed"),
    "true",
  );
  await click("Close subject statistics");
  for (const range of ["Week", "Month", "Year", "Custom"]) {
    await select("Report period", range);
    assert.ok((await page.locator(".sector").count()) > 0);
  }
  await select("Report period", "Today");
  await select("Subject", d.subjects[2].id);
  await page.getByText("No matching time").waitFor();
  await select("Report project", "exam");
  await select("Paper", "Paper 1");
  assert.equal(await page.locator(".sector").count(), 1);
  const slice = page.locator(".sector").first();
  await slice.press("Enter");
  assert.match(await page.locator(".atlasDetail").innerText(), /Paper 1/);
  await page
    .locator(".atlasDetail")
    .getByRole("button", { name: "View sessions" })
    .click();
  await page.locator("dialog").waitFor();
  await page.keyboard.press("Escape");
  await select("Subject", d.subjects[0].id);
  await select("Report period", "Today");
  assert.match(await page.locator(".wheelIndex").innerText(), /100%/);
  await select("Report project", "");
  await select("Report period", "Last week");
  await click("Compare");
  await select("Comparison period", "Custom");
  await page.getByLabel("Compare from", { exact: true }).fill("2026-04-01");
  await page.getByLabel("Compare through", { exact: true }).fill("2026-04-30");
  assert.match(await page.locator(".reportRange").innerText(), /Daily average/);
  await click("Compare");
  await click("Area");
  await select("Allocate by", "Project");
  await select("Allocation measure", "Daily average");
  await click("Views");
  await page.getByLabel("Chart height").selectOption("Tall");
  await page.getByRole("checkbox", { name: "Study patterns" }).uncheck();
  await click("Move Allocation down");
  assert.equal(
    await page.locator(".reportModule h2").first().innerText(),
    "Focus by day",
  );
  await page.getByLabel("View name").fill("April review");
  await click("Save view");
  await click("Reset layout and filters");
  await click("April review");
  assert.equal(await page.locator(".patterns").count(), 0);
  await click("Views");
  await shot("compare-verified");
  await page.locator(".duets button").last().click();
  await page.locator("dialog").waitFor();
  await page.keyboard.press("Escape");
  await click("Filter");
  await select("Session type", "Break");
  await click("More");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    click("JSON"),
  ]);
  const data = JSON.parse(await readFile(await download.path(), "utf8"));
  assert.ok(
    total(data.entries) > 0 && data.entries.every((x) => x.kind === "Break"),
  );
  assert.equal(data.comparison.days.length, 30);
  await page.reload();
  await click("Progress");
  await click("Sessions");
  assert.equal(await page.getByLabel("Group sessions").inputValue(), "Day");
  await click("Analytics");
  await click("Views");
  await click("April review");
  assert.equal(
    await page.getByLabel("Report period").inputValue(),
    "Last week",
  );
  await click("Reset layout and filters");
  await click("Views");
  await select("Report period", "All time");
  await page.locator(".patterns").waitFor();
  assert.equal(await page.locator(".sector").count(), d.subjects.length);
  const tiny = page.locator(".wheelIndex button").last();
  assert.match(await tiny.innerText(), /<0.1%/);
  await tiny.click();
  assert.match(
    await page.locator(".atlasDetail").innerText(),
    /Extended subject title/,
  );
  await click("Close subject statistics");
  for (const width of [1920, 1440, 1366, 720, 390, 320]) {
    await page.setViewportSize({
      width,
      height: width === 1920 ? 1080 : width === 1366 ? 768 : 900,
    });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      "overflow at " + width,
    );
    if (width >= 1366) await shot("report-" + width);
    if (width === 390) await shot("report-verified-phone");
  }
  assert.deepEqual(errors, []);
  console.log(
    "Passed history, lazy loading, view persistence, custom comparison, layout, activity export, drill-down and responsive reports",
  );
} finally {
  await browser.close();
  server.close();
}
