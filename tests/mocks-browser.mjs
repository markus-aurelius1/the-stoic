import assert from "node:assert/strict";
import { once } from "node:events";
import { chromium } from "playwright-core";
import { add, initial, midnight, HOUR } from "../src/model.ts";
process.argv[2] = "0";
const { server } = await import("../server.mjs");
if (!server.listening) await once(server, "listening");
const browser = await chromium.launch({
  channel: process.env.STOIC_BROWSER || "msedge",
});
try {
  const desktop = { width: 1440, height: 900 },
    mobile = { width: 390, height: 844 };
  const page = await browser.newPage({
    serviceWorkers: "block",
    reducedMotion: "reduce",
    viewport: desktop,
  });
  page.setDefaultTimeout(9000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const today = "2026-09-24",
    at = midnight(today) + 14 * HOUR;
  await page.clock.setFixedTime(at);
  const dialog = page.locator("dialog[open]"),
    pm = page.locator(".pm");
  const click = (name, scope = page) =>
    scope.getByRole("button", { name, exact: true }).first().click();
  const field = (name) =>
    ["Paper", "Type"].includes(name)
      ? dialog.getByRole("combobox", { name, exact: true })
      : dialog.getByLabel(name, { exact: true });
  const press = (k) => page.keyboard.press(k);
  const check = async () =>
    assert.ok(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth + 1 &&
          [...document.querySelectorAll(".pm-hero,.pm-details,.pm-form")].every(
            (x) => x.scrollWidth <= x.clientWidth + 1,
          ),
      ),
      "horizontal overflow",
    );
  const navigate = async () => {
    await click("Progress");
    await click("Analytics");
  };
  await page.goto("http://127.0.0.1:" + server.address().port);
  await click("Start");
  await page.evaluate(() =>
    localStorage.setItem("stoic.progress.v1.writing", "true"),
  );
  await navigate();
  await page.locator(".aw").waitFor();
  await click("Prelims mocks");
  await click("Study time", pm);
  await click("Prelims mocks");
  await click("Answer writing", pm);
  await click("Study time");
  await press("Control+k");
  await field("Search pages, tasks and actions").fill("Add mock");
  await press("Enter");
  await field("Mock name").waitFor();
  assert.ok(
    await field("Mock name").evaluate((el) => el === document.activeElement),
  );
  await page.keyboard.type("Vision FLT 12");
  assert.equal(await field("Total questions").inputValue(), "100");
  await field("Attempted").focus();
  await page.keyboard.type("70");
  await press("Tab");
  await page.keyboard.type("42");
  assert.equal(await field("Incorrect").inputValue(), "28");
  await field("Incorrect").fill("30");
  await field("Attempted").fill("80");
  assert.equal(await field("Correct").inputValue(), "50");
  await dialog.getByText("80.00 marks").waitFor();
  await field("Incorrect").fill("81");
  await dialog.getByRole("alert").waitFor();
  await field("Incorrect").fill("30");
  await press("Enter");
  await pm.locator(".pm-score strong", { hasText: "80.00" }).waitFor();
  await page.reload();
  await navigate();
  await click("Add mock", pm);
  assert.equal(await field("Mock name").inputValue(), "Vision FLT 13");
  await field("Mock name").fill("Reasoning 1");
  await field("Paper").selectOption("CSAT");
  assert.equal(await field("Total questions").inputValue(), "80");
  await field("Total questions").fill("42");
  await field("Type").selectOption("Sectional");
  await click("Other", dialog);
  await field("Other subject").fill("Data analysis");
  await press("Enter");
  await click("Reasoning", dialog);
  assert.equal(await field("Total questions").inputValue(), "42");
  await field("Attempted").fill("33");
  await field("Correct").fill("21");
  await click("Save mock", dialog);
  await pm.getByText("Reasoning 1", { exact: true }).first().waitFor();
  await click("Attempts", pm);
  await pm.getByText("Clearing CSAT", { exact: true }).waitFor();
  await click("Add mock", pm);
  await click("Data analysis", dialog);
  await click("Reasoning", dialog);
  assert.equal(await field("Total questions").inputValue(), "42");
  await press("Escape");
  await click("GS", pm);
  await click("Mocks", pm);
  await pm.locator(".pm-test").first().click();
  await field("Correct").fill("53");
  await click("Save mock", dialog);
  await pm.locator(".pm-test", { hasText: "88.00" }).click();
  await click("Delete", dialog);
  await pm.locator(".pm-empty").waitFor();
  await click("Undo", page.locator(".toast"));
  await pm.locator(".pm-score strong", { hasText: "88.00" }).waitFor();
  await click("Set GS goal", pm);
  await field("Goal out of 200").fill("100");
  await click("Save goal", dialog);
  await pm.getByText("Goal 100", { exact: true }).first().waitFor();
  await click("Attempts", pm);
  await pm.getByText("Routes to 100", { exact: true }).waitFor();
  await click("Mocks", pm);
  await pm.getByLabel("Search mocks").fill("Missing");
  await pm.getByText("Change your filters to find a mock.").waitFor();
  await pm.getByLabel("Search mocks").fill("Vision");
  await pm.locator(".pm-test").waitFor();
  await click("Study time", pm);
  async function restore(n, theme) {
    const d = initial();
    d.settings.theme = theme;
    d.mockGoal.gs = n > 1 ? 105 : 0;
    d.mocks = Array.from({ length: n }, (_, i) => {
      const sectional = i % 4 === 2 && i < n - 1;
      const attempted = sectional ? 40 : 64 + ((i * 7) % 31);
      const correct = sectional
        ? i % 8 === 2
          ? 31
          : 22
        : Math.round(
            attempted * (0.66 + 0.05 * Math.sin(i * 2) + (i % 25) * 0.002),
          );
      return {
        id: "fixture" + i,
        name: (sectional ? "Topic test " : "Vision FLT ") + (i + 1),
        date: add(today, (i - n + 1) * 2),
        at: at - (n - i),
        paper: "GS",
        type: sectional ? "Sectional" : "FLT/PYQ",
        subjects: sectional ? [i % 8 === 2 ? "Polity" : "Economy"] : [],
        total: sectional ? 50 : 100,
        attempted,
        correct,
      };
    });
    for (const label of ["Settings", "Your data", "Data and storage"])
      await click(label);
    await dialog.locator("input[type=file]").setInputFiles({
      name: "mocks.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(d)),
    });
    await Promise.all([
      page.waitForEvent("load"),
      click("Restore backup", dialog),
    ]);
    await navigate();
    await click("Prelims mocks");
    await pm.waitFor();
    await page.locator('.app[data-theme="' + theme + '"]').waitFor();
    await page.evaluate(() => document.fonts.ready);
  }
  for (const n of [0, 1, 25, 200]) {
    for (const theme of n === 200 ? ["Pastel"] : ["Light", "OLED"]) {
      await restore(n, theme);
      for (const viewport of [desktop, mobile]) {
        await page.setViewportSize(viewport);
        await page.mouse.move(0, 0);
        await page.evaluate(() => window.scrollTo(0, 0));
        await check();
        if (n !== 200)
          await page.screenshot({
            path:
              "tmp/mocks-" + n + "-" + theme + "-" + viewport.width + ".png",
          });
      }
      if (n >= 25) {
        const plot = pm.getByRole("group", { name: "Score map", exact: true });
        await plot.focus();
        await press("Home");
        await pm
          .locator(".pm-read")
          .first()
          .getByText(/Vision FLT 1,/)
          .waitFor();
        await press("ArrowRight");
        await pm
          .locator(".pm-read")
          .first()
          .getByText(/Vision FLT 2,/)
          .waitFor();
        await press("End");
        for (const width of [390, 320, 720, 1440]) {
          await page.setViewportSize({ width, height: 844 });
          for (const tab of ["Subjects", "Attempts", "Mocks", "Trend"]) {
            await click(tab, pm);
            await check();
          }
        }
        await click("Add mock", pm);
        await field("Type").selectOption("Sectional");
        await page.setViewportSize(mobile);
        await check();
        if (n === 200) {
          await click("Polity", dialog);
          await field("Mock name").fill("Polity review");
          await field("Total questions").fill("10");
          await field("Attempted").fill("10");
          await field("Correct").fill("2");
          await dialog.getByText("-1.33 marks").waitFor();
          await dialog.screenshot({ path: "tmp/mocks-entry.png" });
          await field("Attempted").fill("0");
          await field("Incorrect").fill("0");
          await dialog.getByText("— accuracy").waitFor();
          await click("Save mock", dialog);
          await pm
            .locator(".pm-latest h2", { hasText: "Polity review" })
            .waitFor();
          await pm.locator(".pm-score b", { hasText: "—" }).waitFor();
          await pm.getByLabel("Mock period").selectOption("30");
          await pm.getByText(/16 GS mocks/).waitFor();
          await page.emulateMedia({ forcedColors: "active" });
          await check();
          await page.emulateMedia({ forcedColors: "none" });
        } else {
          await press("Escape");
        }
      }
      await page.setViewportSize(desktop);
      await click("Study time", pm);
    }
  }
  assert.deepEqual(errors, []);
  console.log(
    "PASS mock entry, keyboard, corrections, undo, reload, view preference, charts and responsive layouts",
  );
} finally {
  await browser.close();
  server.close();
}
