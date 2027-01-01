import assert from "node:assert/strict";
import { once } from "node:events";
import { chromium } from "playwright-core";
import { initial, add, midnight, papers, HOUR } from "../src/model.ts";
import { logAnswers } from "../src/writing.ts";
process.argv[2] = "0";
const { server } = await import("../server.mjs");
if (!server.listening) await once(server, "listening");
const browser = await chromium.launch({
  channel: process.env.STOIC_BROWSER || "msedge",
});
try {
  const page = await browser.newPage({
    viewport: { width: 1920, height: 1080 },
    serviceWorkers: "block",
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const today = "2026-09-24";
  const at = midnight(today) + 14 * HOUR;
  await page.clock.setFixedTime(at);
  const button = (name, scope = page) =>
    scope.getByRole("button", { name, exact: true }).first();
  const click = (name, scope) => button(name, scope).click();
  const dialog = page.locator("dialog[open]");
  const capture = async (name) =>
    page.screenshot({ path: "tmp/writing-" + name + ".png", fullPage: true });
  await page.goto("http://127.0.0.1:" + server.address().port);
  await click("Start");
  await click("Progress");
  await click("Analytics");
  await click("Answer writing");
  const counters = page.locator(".aw-plus");
  await counters.last().waitFor();
  assert.equal(await counters.count(), 7);
  await capture("empty");
  await button("Add one GS-1").dblclick();
  await page.locator(".aw-dial strong", { hasText: "0.2%" }).waitFor();
  await click("Add one Essay");
  await click("Edit target");
  await dialog.getByLabel("Total answers").fill("10");
  await dialog.getByLabel("Finish by", { exact: false }).fill(add(today, 8));
  await dialog.getByRole("checkbox").check();
  await click("Save target", dialog);
  await page.getByText("20%", { exact: true }).first().waitFor();
  await click("Add entries");
  await dialog.getByLabel("Paper").selectOption("GS-2");
  await dialog.getByLabel("Writing date").fill(add(today, -1));
  await dialog.getByLabel("Quantity").fill("4");
  await click("Add entries", dialog);
  await page.locator(".aw-dial strong", { hasText: "60%" }).waitFor();
  await click("History");
  await dialog
    .locator(".aw-history button")
    .filter({ hasText: "GS-2" })
    .first()
    .click();
  await dialog.getByLabel("Paper").selectOption("GS-4");
  await click("Save correction", dialog);
  await click("History");
  await dialog
    .locator(".aw-history button")
    .filter({ hasText: "GS-4" })
    .click();
  await click("Delete entry", dialog);
  await page.locator(".aw-dial strong", { hasText: "50%" }).waitFor();
  await page.locator(".toast button").filter({ hasText: "Undo" }).click();
  await page.locator(".aw-dial strong", { hasText: "60%" }).waitFor();
  await page.reload();
  await click("Progress");
  await click("Analytics");
  await page.locator(".aw-dial strong", { hasText: "60%" }).waitFor();
  await click("Study time");
  await page.getByLabel("Report period", { exact: true }).waitFor();
  const data = initial();
  data.writingGoal.deadline = add(today, 50);
  for (let i = 0; i < 101; i++) {
    if (i % 6 !== 3)
      for (let j = 0; j < 1 + (i % 3); j++)
        logAnswers(
          data,
          papers[(i + j) % 6],
          at,
          add(today, -i),
          1 + ((i + j) % 3),
          true,
        );
    if (i % 25 === 0) logAnswers(data, "Essay", at, add(today, -i), 1, true);
  }
  for (const label of ["Settings", "Your data", "Data and storage"])
    await click(label);
  await page.locator("dialog input[type=file]").setInputFiles({
    name: "writing.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(data)),
  });
  await Promise.all([page.waitForEvent("load"), click("Restore backup")]);
  await click("Progress");
  await click("Analytics");
  await click("Answer writing");
  await page.locator(".aw-bars").waitFor();
  const check = async () =>
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      "horizontal page overflow",
    );
  for (const width of [1920, 390, 1024, 320]) {
    await page.setViewportSize({ width, height: width === 1920 ? 1080 : 844 });
    await check();
    if (width === 1920)
      assert.ok((await counters.last().boundingBox()).y < 840);
    for (const view of [
      "Volume",
      "Trajectory",
      "Consistency",
      "Coverage",
      "Essays",
    ]) {
      await page
        .locator(".aw-charts")
        .getByRole("button", { name: view, exact: true })
        .click();
      await check();
      if (width >= 390) await capture(width + "-" + view);
    }
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await click("Volume", page.locator(".aw-charts"));
  await page.getByLabel("Writing period").selectOption("Custom");
  await page.getByLabel("Writing from").fill(today);
  await page.getByLabel("Writing through").fill(add(today, -1));
  await page.locator(".aw-graphs [role=alert]").waitFor();
  await page.getByLabel("Writing through").fill(today);
  const bar = page.locator(".aw-bars>div").first();
  await bar.scrollIntoViewIfNeeded();
  await page.mouse.move(1, 1);
  await bar.hover();
  await page
    .getByRole("tooltip")
    .filter({ hasText: "Sociology Paper-1" })
    .waitFor();
  for (const theme of ["Light", "Pastel", "Cozy", "OLED", "Minimal", "Dark"]) {
    await click("Settings");
    await click(theme, dialog);
    await page.locator('.app[data-theme="' + theme + '"]').waitFor();
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    await check();
    if (theme === "Light") await capture(theme);
  }
  await click("Study time");
  await page.getByLabel("Report period", { exact: true }).waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "PASS writing counters, corrections, undo, reload, target, charts, custom dates and four sizes",
  );
} finally {
  await browser.close();
  server.close();
}
