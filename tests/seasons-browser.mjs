import { chromium } from "playwright-core";
import { once } from "node:events";
import assert from "node:assert/strict";
import { landscapes, seasons } from "../src/seasons.ts";
import sharp from "sharp";
process.argv[2] = "0";
const { server } = await import("../server.mjs");
if (!server.listening) await once(server, "listening");
const browser = await chromium.launch({
  channel: "msedge",
  headless: true,
  args: ["--force-prefers-no-reduced-motion"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  page.setDefaultTimeout(18000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.text().includes("Showing still scenery") || m.type() === "error")
      console.log(m.text().slice(0, 450));
  });
  await page.addInitScript(() => {
    window.paints = 0;
    const proto = WebGL2RenderingContext.prototype,
      draw = proto.drawArrays;
    proto.drawArrays = function (...a) {
      if (this.canvas.closest(".environment .vista")) window.paints++;
      return draw.apply(this, a);
    };
  });
  await page.goto("http://127.0.0.1:" + server.address().port + "/");
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  const shot = async (name, w = 1080) =>
    sharp(await page.screenshot())
      .resize(w)
      .jpeg({ quality: 90 })
      .toFile("tmp/season-art/" + name + ".jpg");
  await click("Start");
  await click("Start focus");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.context().setOffline(true);
  for (const [i, season] of seasons.entries()) {
    const s = landscapes.find((x) => x.season === season);
    await click("Backdrop");
    await click(season);
    await page.locator(".scene-feature .vista[data-ready]").waitFor();
    if (i === 0) {
      await click("Filters");
      await page.getByLabel("Environment type").selectOption("Study");
      await click("Favourite " + s.name);
      await click("Favourites");
      await page.locator(".scene-choice").first().waitFor();
    }
    if (i === 1) {
      await page.context().setOffline(false);
      await page.getByRole("button", { name: /^Play .*Renewal/ }).click();
      await page.waitForTimeout(1000);
      await page.context().setOffline(true);
    }
    if (i === 3) await shot("studio");
    await click(s.name);
    await page
      .locator(".environment .vista[data-id=" + s.id + "] canvas:not([hidden])")
      .waitFor();
    await page.locator(".environment .stage-layer:only-child").waitFor();
    await page
      .getByRole("button", { name: "Pause", exact: true })
      .first()
      .waitFor();
    await shot(season);
    console.log(season, "rendered offline with an active timer");
  }
  await click("Backdrop");
  await click("Monsoon");
  await click("Rain on Plitvice");
  await page
    .locator('.environment .vista[data-id="mirror"] canvas:not([hidden])')
    .waitFor();
  await click("Backdrop");
  await click("Wallpapers");
  await click("Adjust");
  assert.equal(
    await page.getByRole("switch", { name: "Lightning" }).isChecked(),
    false,
  );
  await page.getByLabel("Lighting", { exact: true }).selectOption("Sunset");
  const speed = page.getByRole("slider", { name: "Animation speed" });
  const haze = page.getByRole("slider", { name: "Background haze" });
  const weather = page.getByRole("switch", { name: "Pause weather" });
  await haze.press("Home");
  await weather.click();
  await speed.press("ArrowRight");
  await page.waitForFunction(
    () =>
      document.querySelector('input[aria-label="Animation speed"]')?.value ===
      "101",
  );
  await click("Close");
  await page.reload();
  await page
    .locator('.environment .vista[data-id="mirror"] canvas:not([hidden])')
    .waitFor();
  await click("Backdrop");
  await click("Wallpapers");
  await click("Adjust");
  assert.equal(
    await page.getByLabel("Lighting", { exact: true }).inputValue(),
    "Sunset",
  );
  assert.equal(await speed.inputValue(), "101");
  assert.equal(await haze.inputValue(), "0");
  assert(await weather.isChecked());
  assert.equal(
    await page
      .locator(".environment")
      .evaluate((el) => getComputedStyle(el, "::after").opacity),
    "0",
  );
  await weather.click();
  await haze.press("End");
  await click("Close");
  const count = () => page.evaluate(() => window.paints);
  for (const width of [1440, 2560, 3840]) {
    await page.setViewportSize({ width, height: Math.round((width * 9) / 16) });
    await page.waitForTimeout(1000);
    const start = Date.now(),
      n = await count();
    await page.waitForTimeout(1800);
    const delta = (await count()) - n;
    console.log(
      width,
      "px",
      Math.round((1000 * delta) / (Date.now() - start)),
      "draws/sec",
      await page
        .locator(".environment canvas")
        .evaluate((c) => [c.width, c.height]),
    );
    assert(delta > 0);
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForTimeout(550);
  const frozen = await count();
  await page.waitForTimeout(600);
  assert.equal(await count(), frozen);
  await page.setViewportSize({ width: 390, height: 844 });
  await click("Backdrop");
  await click("Summer");
  await page.locator(".scene-feature .vista[data-ready]").waitFor();
  await shot("phone", 390);
  assert(
    await page
      .locator(".collection")
      .evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
  );
  await click("Moraine Lake");
  await page
    .locator('.environment .vista[data-id="lake"] canvas:not([hidden])')
    .waitFor();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      value: true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  const hidden = await count();
  await page.waitForTimeout(450);
  assert.equal(await count(), hidden);
  assert.deepEqual(errors, []);
  console.log("Seasonal Studio checks passed");
} finally {
  await browser.close();
  server.close();
}
