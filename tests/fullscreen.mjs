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
      { timeout: idle ? 5000 : 1500 },
    );
  };
  await click("Full screen focus");
  await check(false);
  await check(true);
  await page.mouse.move(330, 440);
  await check(false);
  await click("Sound Studio");
  await page.waitForTimeout(3500);
  assert.equal(await page.locator(".studio.idle").count(), 0);
  await click("Close");
  await check(true);
  await page.keyboard.press("Tab");
  await check(false);
  await click("Exit fullscreen");
  await page.waitForTimeout(3400);
  await check(false);
  console.log(
    "Fullscreen mouse, keyboard, modal and ordinary window checks passed",
  );
} finally {
  await browser.close();
  server.close();
}
