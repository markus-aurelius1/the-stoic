import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import sharp from "sharp";
import { once } from "node:events";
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
  await page.locator(".first-run").waitFor();
  await page.waitForFunction(
    () => document.querySelector(".backdrop canvas")?.frames > 1,
  );
  await page.keyboard.press("Enter");
  await page.locator(".studio").waitFor();
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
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
  const welcomeFrames = await canvas.evaluate((c) => c.frames);
  await page.waitForFunction(
    (n) => document.querySelector(".backdrop canvas")?.frames > n + 1,
    welcomeFrames,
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

  await shot("focus");
  const dialog = page.locator("dialog[open]");
  const selected = async (name) => {
    await click("Backdrop");
    await panel
      .getByRole("button", { name, exact: true, pressed: true })
      .waitFor();
    await page.keyboard.press("Escape");
  };
  await click("Backdrop");
  await click("Wallpapers");
  await shot("gallery");
  await click("Favourite Lamplight");
  await click("Favourites");
  await click("Lamplight");
  await selected("Lamplight");
  await click("Full screen focus");
  await canvas.waitFor();
  await click("Exit fullscreen");
  await click("Backdrop");
  await click("Wallpapers");
  await click("Adjust");
  const motion = page.getByRole("switch", { name: "Motion" });
  await motion.click();
  await wait(500);
  const still = await frames();
  await wait(350);
  assert.equal(await frames(), still);
  await motion.click();
  await page.waitForFunction(
    (n) => document.querySelector(".backdrop canvas").frames > n,
    still,
  );
  const rotation = page.getByLabel("Rotation", { exact: true });
  await rotation.selectOption("New session");
  await rotation.selectOption("Off");
  await click("Environments");
  const saveEnvironment = async (name) => {
    await page.getByPlaceholder("Name this environment").fill(name);
    await click("Save environment");
    await dialog.getByText(name, { exact: true }).waitFor();
  };
  const recall = async (name) => {
    await dialog
      .locator(".wall-row")
      .filter({ hasText: name })
      .getByText("Use", { exact: true })
      .click();
    await dialog.waitFor({ state: "hidden" });
  };
  await saveEnvironment("Rain desk");
  await recall("Rain desk");
  for (const [width, height] of [
    [1920, 1080],
    [2560, 1440],
    [3840, 2160],
    [3440, 1440],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForFunction(
      ([w, h]) => {
        const c = document.querySelector(".backdrop canvas");
        return (
          c.clientWidth === w &&
          c.clientHeight === h &&
          c.width > 0 &&
          c.height > 0
        );
      },
      [width, height],
    );
    await shot("view" + width, 960);
  }
  await page.setViewportSize({ width: 1366, height: 768 });
  await click("Backdrop");
  await click("Wallpapers");
  await click("Stars");
  await selected("Stars");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.context().setOffline(true);
  await page.reload();
  await selected("Stars");
  await click("Backdrop");
  await click("Wallpapers");
  await click("Favourites");
  await click("Lamplight");
  await selected("Lamplight");
  await page.context().setOffline(false);
  await click("Backdrop");
  await click("Wallpapers");
  await page.locator(".wall-import input").setInputFiles("public/icon-192.png");
  const photo = page.locator(".app > .environment .wall-surface > img");
  await photo.waitFor();
  await click("Backdrop");
  await click("Wallpapers");
  await click("Adjust");
  await shot("tune");
  await click("Fit");
  await click("Fill");
  await click("Fit");
  await click("Environments");
  await saveEnvironment("Local study test");
  await recall("Rain desk");
  await photo.waitFor({ state: "detached" });
  await selected("Lamplight");
  await click("Backdrop");
  await click("Wallpapers");
  await click("Environments");
  await recall("Local study test");
  await photo.waitFor();
  assert.equal(await photo.evaluate((img) => img.style.objectFit), "contain");
  await page.reload();
  await photo.waitFor();
  assert.equal(await photo.evaluate((img) => img.naturalWidth), 192);
  await click("Backdrop");
  await click("Wallpapers");
  await click("Adjust");
  await rotation.selectOption("New session");
  await page.getByLabel("Rotate through").selectOption("Favourites");
  await click("Close");
  await click("Start focus");
  await canvas.waitFor();
  await selected("Lamplight");
  await page.setViewportSize({ width: 390, height: 844 });
  await click("Backdrop");
  await click("Wallpapers");
  await shot("mobile", 390);
  assert(
    await dialog
      .locator(".tabs button")
      .evaluateAll(
        (buttons) =>
          buttons.length > 0 &&
          buttons.every((b) => b.scrollWidth <= b.clientWidth + 1),
      ),
  );
  // Record a tiny silent clip locally so the video path needs no bundled fixture.
  const bytes = await page.evaluate(async () => {
    const c = document.createElement("canvas");
    c.width = c.height = 48;
    const ctx = c.getContext("2d"),
      stream = c.captureStream(15);
    const recorder = new MediaRecorder(stream, { mimeType: "video/webm" });
    const chunks = [];
    recorder.ondataavailable = (e) => chunks.push(e.data);
    const stopped = new Promise((resolve) => (recorder.onstop = resolve));
    // Wait for encoded frames. Stopping on a fixed delay can yield only a header.
    recorder.start(100);
    for (let i = 0; i < 120; i++) {
      if (chunks.reduce((n, c) => n + c.size, 0) >= 450) break;
      ctx.clearRect(0, 0, 48, 48);
      ctx.fillRect(0, 0, 8 * (1 + (i % 6)), 48);
      await new Promise((resolve) => setTimeout(resolve, 80));
    }
    recorder.stop();
    await stopped;
    stream.getTracks().forEach((track) => track.stop());
    const clip = new Blob(chunks, { type: recorder.mimeType });
    const sample = document.createElement("video");
    const url = URL.createObjectURL(clip);
    try {
      await new Promise((resolve, reject) => {
        sample.onloadeddata = resolve;
        sample.onerror = () => reject(Error("The test clip did not decode"));
        sample.src = url;
      });
    } finally {
      URL.revokeObjectURL(url);
    }
    return Array.from(new Uint8Array(await clip.arrayBuffer()));
  });
  await page.locator(".wall-import input").setInputFiles({
    name: "clip.webm",
    mimeType: "video/webm",
    buffer: Buffer.from(bytes),
  });
  const video = page.locator(".app > .environment video");
  await video.waitFor();
  await page.waitForFunction(
    () =>
      document.querySelector(".app > .environment video")?.videoWidth === 48 &&
      !document.querySelector(".app > .environment video").paused,
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForFunction(
    () => document.querySelector(".app > .environment video").paused,
  );
  await page.reload();
  await video.waitFor();
  await click("Backdrop");
  await panel
    .getByRole("button", { name: "icon-192.png", exact: true })
    .click();
  await photo.waitFor();
  assert.deepEqual(errors, []);
  console.log("Wallpaper browser checks passed");
} finally {
  await browser.close();
  server.close();
}
