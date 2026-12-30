import { chromium } from "playwright-core";
import { once } from "node:events";
import assert from "node:assert/strict";
process.argv[2] = "0";
const { server } = await import("../server.mjs");
if (!server.listening) await once(server, "listening");
const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  const page = await browser.newPage();
  await page.goto("http://127.0.0.1:" + server.address().port + "/");
  await page.getByRole("button", { name: "Start", exact: true }).press("Enter");
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  const check = async (idle) => {
    await page.waitForFunction(
      (value) => {
        const foot = getComputedStyle(document.querySelector(".studiofoot"));
        const cursor = getComputedStyle(
          document.querySelector(".studio .controls button"),
        ).cursor;
        return value
          ? foot.opacity === "0" &&
              cursor === "none" &&
              foot.pointerEvents === "none"
          : foot.opacity === "1" && cursor !== "none";
      },
      idle,
      { timeout: idle ? 6500 : 1500 },
    );
  };

  await click("Start focus");
  await check(true);
  await page.mouse.move(330, 440);
  await check(false);
  await page.keyboard.press("f");
  await page.waitForFunction(() => !!document.fullscreenElement);
  await check(true);
  await page.keyboard.press("Tab");
  await check(false);
  await page.keyboard.press("s");
  await page.getByRole("dialog", { name: "Sound Studio" }).waitFor();
  await page.waitForTimeout(4900);
  await check(false);
  await page.keyboard.press("Escape");
  assert.equal(
    await page
      .locator("button[data-key=s]")
      .evaluate((b) => b === document.activeElement),
    true,
  );
  await page.waitForTimeout(4900);
  await check(false);
  await click("Notes");
  await page.waitForTimeout(4900);
  await check(false);
  await click("Close");
  // Full screen belongs to the whole app, so changing tabs keeps it.
  const nav = page.getByRole("navigation").first();
  for (const tab of ["Today", "Tasks", "Focus"]) {
    await nav.getByRole("button", { name: tab }).click();
    await page.waitForTimeout(300);
    assert.equal(
      await page.evaluate(() => !!document.fullscreenElement),
      true,
      tab + " left full screen",
    );
  }
  await click("Exit fullscreen");
  await page.locator(".studio .controls button").first().focus();
  await check(true);
  await page.locator(".modes [aria-pressed=true]").focus();
  await check(false);
  await click("Pause");
  await page.waitForTimeout(4900);
  await check(false);
  console.log(
    "Fullscreen mouse, keyboard, modal and ordinary window checks passed",
  );
} finally {
  await browser.close();
  server.close();
}
