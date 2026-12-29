import { chromium } from "playwright-core";
import { once } from "node:events";
import assert from "node:assert/strict";
process.argv[2] = "0";
const { server } = await import("../server.mjs");
if (!server.listening) await once(server, "listening");
const b = await chromium.launch({ channel: "msedge" });
try {
  const p = await b.newPage({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "no-preference",
    serviceWorkers: "block",
  });
  p.setDefaultTimeout(15000);
  await p.addInitScript(() => {
    Object.defineProperty(window, "documentPictureInPicture", {
      value: undefined,
    });
    const now = Date.now;
    window.offset = 0;
    Date.now = () => now() + window.offset;
    window.events = [];
    window.banks = [];
    window.clears = window.grains = 0;
    for (const kind of ["animationstart", "transitionrun"])
      document.addEventListener(
        kind,
        (event) => {
          const css = getComputedStyle(event.target);
          events.push([
            event.animationName || event.propertyName,
            event.animationName
              ? css.animationDuration
              : css.transitionDuration.split(",")[0],
            event.target.className,
          ]);
        },
        true,
      );
    const gl = WebGL2RenderingContext.prototype,
      locations = new WeakMap();
    const location = gl.getUniformLocation,
      uniform = gl.uniform1f,
      draw = gl.drawArraysInstanced;
    gl.getUniformLocation = function (program, name) {
      const loc = location.call(this, program, name);
      if (loc) locations.set(loc, name);
      return loc;
    };
    gl.uniform1f = function (loc, value) {
      if (locations.get(loc) === "bank" && this.canvas.closest(".backdrop"))
        banks.push([performance.now(), value]);
      return uniform.call(this, loc, value);
    };
    gl.drawArraysInstanced = function (...args) {
      if (this.canvas.closest(".backdrop")) window.framesDrawn++;
      return draw.apply(this, args);
    };
    window.framesDrawn = 0;
    const ctx = CanvasRenderingContext2D.prototype,
      arc = ctx.arc,
      clear = ctx.clearRect;
    ctx.arc = function (...args) {
      if (this.canvas.matches(".caps")) window.grains++;
      return arc.apply(this, args);
    };
    ctx.clearRect = function (...args) {
      if (this.canvas.matches(".caps")) window.clears++;
      return clear.apply(this, args);
    };
  });
  const btn = (name) => p.getByRole("button", { name, exact: true }).first();
  const click = (name) => btn(name).click();
  const key = (k) => p.keyboard.press(k);
  const animation = async (name, duration) =>
    p.waitForFunction(
      ([name, ms]) =>
        events.some(([what, time]) => what === name && time === ms),
      [name, duration],
    );
  const count = () => p.evaluate(() => [framesDrawn, clears]);
  const jump = (ms) => p.evaluate((ms) => (window.offset += ms), ms);
  await p.goto("http://127.0.0.1:" + server.address().port);
  await click("Start");
  await p.waitForFunction(() => framesDrawn > 2);
  await click("Settings");
  await animation("open-dialog", "0.21s");
  // New workspaces open in Dark, so a change of theme starts from there.
  await click("Light");
  await p.waitForFunction(() =>
    document
      .getAnimations()
      .some(
        (a) =>
          a.effect?.pseudoElement?.includes("view-transition") &&
          a.effect.getTiming().duration === 520,
      ),
  );
  await p.locator('.app[data-theme="Light"]').waitFor();
  await key("Escape");
  await key("b");
  await animation("panel-up", "0.34s");
  await key("Escape");
  await animation("panel-close", "0.14s");
  await p.locator(".backdrop-panel").waitFor({ state: "detached" });
  await click("Tasks");
  assert.equal(
    await p.locator("main").evaluate((el) => el.getAnimations().length),
    0,
  );
  await p.locator(".task .tick").first().click();
  await animation("close-task", "0.24s");
  await animation("draw-check", "0.24s");
  await click("Focus");
  const center = () =>
    p.locator(".controls .primary").evaluate((el) => {
      const r = el.getBoundingClientRect();
      return [r.x + r.width / 2, r.y + r.height / 2];
    });
  const before = await center();
  await click("Start focus");
  await btn("Pause").waitFor();
  assert.deepEqual(await center(), before);
  // Flip cards fold first, then the new half lands.
  await animation("flap-fold", "0.21s");
  await animation("flap-land", "0.21s");
  await key("b");
  await click("Digital");
  await key("Escape");
  // Focus in the dock keeps the controls on screen.
  await btn("Pause").focus();
  await animation("rise", "0.15s");
  await animation("filter", "0.42s");
  await p.waitForFunction(
    () =>
      events.filter(([e, t]) => e === "filter" && t === "0.42s").length >= 2,
  );
  await p.waitForFunction(() => banks.at(-1)[1] > banks[0][1]);
  await jump(60000);
  await p.waitForFunction(() => grains >= 16);
  await animation("opacity", "0.7s");
  await p.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      value: true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  const hidden = await count();
  await p.waitForTimeout(2150);
  assert.deepEqual(await count(), hidden);
  await p.evaluate(() => {
    delete document.hidden;
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await p.waitForFunction((n) => framesDrawn > n, hidden[0]);
  await jump(25 * 60000);
  await btn("Start break").waitFor();
  await animation("settle", "0.52s");
  await animation("saved", "0.52s");
  await p.waitForTimeout(800);
  const bank = await p.evaluate(() => banks);
  const peak = bank.findIndex(
    ([_, v]) => v === Math.max(...bank.map((x) => x[1])),
  );
  assert(bank.at(-1)[1] < bank[peak][1]);
  assert(
    bank.at(-1)[0] - bank[peak][0] >= 500 &&
      bank.at(-1)[0] - bank[peak][0] <= 1600,
  );
  await click("Done");
  for (const system of [true, false]) {
    if (system) await p.emulateMedia({ reducedMotion: "reduce" });
    else {
      await p.emulateMedia({ reducedMotion: "no-preference" });
      await click("Settings");
      await p.getByLabel("Motion effects").click();
      await key("Escape");
      await p.locator(".app.still").waitFor();
    }
    await click("Start focus");
    await btn("Pause").waitFor();
    await key("q");
    await key("b");
    await p.locator(".backdrop-panel").waitFor();
    await key("Escape");
    await p.waitForTimeout(1300);
    assert.equal(await p.evaluate(() => document.getAnimations().length), 0);
    assert(
      await p.locator(".caps").evaluate((c) =>
        c
          .getContext("2d")
          .getImageData(0, 0, c.width, c.height)
          .data.some((x) => x),
      ),
    );
    const a = await count();
    await p.waitForTimeout(1300);
    assert((await count())[0] - a[0] <= 2);
    await click("Finish session");
    await click("Done");
    await btn("Start focus").waitFor();
  }
  console.log(
    "Timing, snow, hidden canvases and both reduced motion preferences passed",
  );
} finally {
  await b.close();
  server.close();
}
