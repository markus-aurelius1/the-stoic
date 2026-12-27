import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import sharp from "sharp";
import { once } from "node:events";
process.argv[2] = "0";
const { server } = await import("../server.mjs");
if (!server.listening) await once(server, "listening");
// Hosted Windows runners turn OS animations off. SVG images read that setting
// from the browser, not from page emulation, so it has to be set at launch.
const browser = await chromium.launch({
  channel: "msedge",
  headless: true,
  args: ["--force-prefers-no-reduced-motion"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on("pageerror", (e) => {
    console.log(e.message);
    errors.push(e);
  });
  page.on("response", (r) => {
    if (r.status() >= 400) console.log(r.status(), r.url());
  });
  await page.addInitScript(() => {
    const proto = WebGL2RenderingContext.prototype;
    const draw = proto.drawArraysInstanced,
      clear = proto.clear;
    proto.clear = function (...args) {
      clear.apply(this, args);
      const canvas = this.canvas;
      if (!canvas.closest(".backdrop")) return;
      canvas.frames = (canvas.frames ?? 0) + 1;
      if (canvas.sample) canvas.painted = false;
    };
    proto.drawArraysInstanced = function (...args) {
      draw.apply(this, args);
      const canvas = this.canvas;
      if (!canvas.sample) return;
      const pixels = new Uint8Array(canvas.width * canvas.height * 4);
      this.readPixels(
        0,
        0,
        canvas.width,
        canvas.height,
        this.RGBA,
        this.UNSIGNED_BYTE,
        pixels,
      );
      canvas.painted = pixels.some((n, i) => i % 4 === 3 && n > 0);
      canvas.sample = false;
    };
  });
  await page.goto("http://127.0.0.1:" + server.address().port + "/");
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  const art = page.locator(".app > .environment .wall-base").last();
  const wait = (ms) => page.waitForTimeout(ms);
  const shot = async (name, w = 1120) => {
    await wait(800);
    await sharp(await page.screenshot())
      .resize(w)
      .png()
      .toFile("tmp/" + name + ".png");
  };
  const canvas = page.locator(".backdrop canvas");
  await canvas.waitFor();
  await page.waitForFunction(
    () => document.querySelector(".backdrop canvas")?.frames > 1,
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  await wait(400);
  const frames = () => canvas.evaluate((c) => c.frames);
  const stopped = await frames();
  await wait(350);
  assert.equal(await frames(), stopped);
  await click("Backdrop");
  const panel = page.locator(".backdrop-panel");
  for (const tile of await panel.locator("canvas[data-scene]").all()) {
    const id = await tile.getAttribute("data-scene");
    if (id === "snowfall") continue;
    const before = await canvas.evaluate((c) => {
      c.sample = true;
      return c.frames;
    });
    await tile.locator("..").click();
    await page.waitForFunction(
      (n) => document.querySelector(".backdrop canvas").frames > n,
      before,
    );
    assert.equal(await frames(), before + 1, id + " must paint once");
    assert.equal(await canvas.evaluate((c) => c.painted), id !== "plain", id);
  }
  await canvas.evaluate((c) => (c.sample = true));
  await panel.locator('[data-scene="snowfall"]').locator("..").click();
  await page.waitForFunction(
    () => document.querySelector(".backdrop canvas").painted,
  );
  await page.keyboard.press("Escape");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.waitForFunction(
    (n) => document.querySelector(".backdrop canvas").frames > n + 1,
    await frames(),
  );
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      value: true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  const hidden = await frames();
  await wait(350);
  assert.equal(await frames(), hidden);
  await page.evaluate(() => {
    delete document.hidden;
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.waitForFunction(
    (n) => document.querySelector(".backdrop canvas").frames > n + 1,
    hidden,
  );
  await canvas.evaluate(
    (c) =>
      new Promise((resolve) => {
        const ext = c.getContext("webgl2").getExtension("WEBGL_lose_context");
        c.addEventListener(
          "webglcontextlost",
          () =>
            setTimeout(() => {
              c.sample = true;
              c.painted = false;
              ext.restoreContext();
            }, 100),
          { once: true },
        );
        c.addEventListener("webglcontextrestored", () => resolve(true), {
          once: true,
        });
        ext.loseContext();
      }),
  );
  await page.waitForFunction(
    () => document.querySelector(".backdrop canvas").painted,
  );

  await click("Wallpapers");
  await click(
    "Preview " +
      (
        await import("../src/wallpapers.json", { with: { type: "json" } })
      ).default.items.find((w) => w.id === "twilight").name,
  );
  await click("Apply wallpaper");
  await art.waitFor();
  await shot("focus");
  const firstArt = page.locator(".app > .environment .wall-art").last();
  const isFirstPainted =
    (await firstArt.getAttribute("data-painted")) === "true";
  if (isFirstPainted) {
    assert(
      await page.locator(".app > .environment .wall-effect").count(),
      "painted wallpaper must render animated effects",
    );
    assert.equal(
      await page.locator(".app > .environment .wall-friend").count(),
      0,
      "painted wallpaper must not show legacy SVG character overlay",
    );
  } else {
    await page.addStyleTag({
      content: ".wall-effect,.wall-steam{display:none!important}",
    });
    const friend = page.locator(".wall-friend").first();
    const clip = await friend.boundingBox();
    const before = await page.screenshot({ clip });
    await wait(1130);
    assert(
      !before.equals(await page.screenshot({ clip })),
      "character must animate",
    );
    await page.evaluate(() =>
      document.querySelector("style:last-of-type")?.remove(),
    );
  }
  await click("Wallpapers");
  await shot("gallery");
  await click("Favourite Rainy Library");
  await click("Favourites");
  await click("Preview Rainy Library");
  await click("Fullscreen preview");
  await shot("preview");
  await click("Apply wallpaper");
  await page.waitForFunction(
    () =>
      document
        .querySelector(".environment .wall-art")
        ?.getAttribute("data-wall") === "library",
  );
  await wait(750);
  assert.equal(await art.evaluate((img) => img.naturalWidth), 3840);
  await click("Exit fullscreen");
  await click("Wallpapers");
  await click("Adjust");
  await shot("tune");
  await page.getByRole("switch", { name: "Motion" }).click();
  await page.waitForSelector(".environment .wall-art:not(.is-motion)");
  await page.getByRole("switch", { name: "Motion" }).click();
  await page.waitForSelector(".environment .wall-art.is-motion");
  await click("Fit");
  await click("Fill");
  await page
    .getByLabel("Rotation", { exact: true })
    .selectOption("New session");
  await page.getByLabel("Rotation", { exact: true }).selectOption("Off");
  await click("Offline");
  await page
    .getByRole("button", { name: "Download", exact: true })
    .first()
    .click();
  await page.getByText("Collection ready offline.").waitFor();
  await click("Environments");
  await page.getByPlaceholder("Name this environment").fill("Rain desk");
  await click("Save environment");
  await page.getByRole("button", { name: "Use", exact: true }).click();
  await wait(900);
  for (const [w, h] of [
    [1920, 1080],
    [2560, 1440],
    [3840, 2160],
    [3440, 1440],
  ]) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForFunction(
      (width) => {
        const a = document.querySelectorAll(".app > .environment .wall-base");
        return a.length === 1 && a[0].naturalWidth === width;
      },
      w > 2880 ? 3840 : 2880,
    );
    await shot("view" + w, 960);
    const dim = await art.evaluate((img) => [
      img.naturalWidth,
      img.naturalHeight,
      img.clientWidth,
      img.clientHeight,
    ]);
    console.log(w, dim);
    assert.equal(dim[0], w > 2880 ? 3840 : 2880);
    assert(Math.abs(dim[2] / dim[3] - 16 / 9) < 0.003);
  }
  await page.setViewportSize({ width: 1366, height: 768 });
  await click("Wallpapers");
  await page.getByPlaceholder("Search moods, colours, places…").fill("space");
  await click("Preview Pocket Galaxy");
  await click("Apply wallpaper");
  await wait(1200);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.context().setOffline(true);
  await page.reload();
  await art.waitFor();
  await wait(750);
  assert.equal(
    await page.locator(".wall-art").first().getAttribute("data-wall"),
    "stars",
  );
  await click("Wallpapers");
  await click("Favourites");
  await click("Preview Rainy Library");
  await click("Apply wallpaper");
  await page.waitForFunction(() => {
    const layers = document.querySelectorAll(".app > .environment .wall-art");
    return (
      layers.length === 1 && layers[0].getAttribute("data-wall") === "library"
    );
  });
  assert.equal(
    await page.locator(".wall-art").first().getAttribute("data-wall"),
    "library",
  );
  await page.context().setOffline(false);
  await click("Wallpapers");
  await page
    .locator(".wall-import input")
    .setInputFiles("public/walls/cafe.webp");
  await page.waitForSelector(".app > .environment .wall-surface > img");
  await click("Wallpapers");
  await click("Environments");
  await page.getByPlaceholder("Name this environment").fill("Local study test");
  await click("Save environment");
  await page.getByText("Local study test", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Play scene" }).first().click();
  await page.waitForSelector(".app > .environment .wall-surface > img", {
    state: "detached",
  });
  await page.waitForSelector(".app > .environment .wall-art");
  await click("Wallpapers");
  await click("Environments");
  await page
    .locator(".wall-pack")
    .filter({ hasText: "Local study test" })
    .getByText("Use", { exact: true })
    .click();
  await page.waitForSelector(".app > .environment .wall-surface > img");
  await click("Wallpapers");
  await click("Adjust");
  await page
    .getByLabel("Rotation", { exact: true })
    .selectOption("New session");
  await page.getByLabel("Rotate through").selectOption("Favourites");
  await click("Close");
  await click("Start focus");
  await page.waitForSelector(".environment .wall-art[data-wall='library']");
  await page.setViewportSize({ width: 412, height: 840 });
  await click("Wallpapers");
  await shot("mobile", 412);
  assert(
    await page
      .locator(".wall-tags button")
      .evaluateAll((buttons) =>
        buttons.every((b) => b.scrollWidth <= b.clientWidth + 1),
      ),
  );
  assert.deepEqual(errors, []);
  console.log("Wallpaper browser checks passed");
} finally {
  await browser.close();
  server.close();
}
