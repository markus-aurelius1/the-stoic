// Separate, network-isolated test of the app's playback commands.
// The live embed readiness test never asks YouTube to play a video.
import { themes, initial, begin, MIN } from "../src/model.ts";
import { miniState } from "../src/miniState.ts";
import assert from "node:assert/strict";

export async function checkHandoff(browser, url) {
  const ctx = await browser.newContext();
  try {
    const origin = new URL(url).origin;
    await ctx.route("**/*", (route) =>
      new URL(route.request().url()).origin === origin
        ? route.continue()
        : route.abort(),
    );
    await ctx.addInitScript((allowed) => {
      if (location.origin !== allowed) return;
      window.YT = {
        Player: class {
          state = -1;
          volume = 100;
          muted = false;
          constructor(el, { events }) {
            window.testAudio = this;
            this.events = events;
            this.time = Number(new URL(el.src).searchParams.get("start"));
            queueMicrotask(() => events.onReady());
          }
          getCurrentTime() {
            return this.time;
          }
          getPlayerState() {
            return this.state;
          }
          getVolume() {
            return this.volume;
          }
          isMuted() {
            return this.muted;
          }
          setVolume(v) {
            this.volume = v;
          }
          mute() {
            this.muted = true;
          }
          pauseVideo() {
            this.state = 2;
          }
          playVideo() {
            this.state = 1;
            this.events.onStateChange({ data: 1 });
          }
          destroy() {
            this.state = 0;
          }
        },
      };
      window.testHidden = (hidden) => {
        Object.defineProperty(document, "hidden", {
          value: hidden,
          configurable: true,
        });
        document.dispatchEvent(new Event("visibilitychange"));
      };
    }, origin);
    const p = await ctx.newPage();
    p.setDefaultTimeout(16000);
    await p.goto(url);
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).first().click();

    await p.evaluate(() => {
      const api = documentPictureInPicture,
        request = api.requestWindow.bind(api);
      api.requestWindow = (opts) => {
        window.requested = opts;
        return request(opts);
      };
    });
    await click("Mini timer");
    await p.waitForFunction(() =>
      documentPictureInPicture.window?.document.querySelector(
        ".mini-face time",
      ),
    );
    assert.deepEqual(
      await p.evaluate(() => [requested.width, requested.height]),
      [264, 72],
    );
    await click("Settings");
    for (const theme of themes) {
      await click(theme);
      await p.waitForFunction((theme) => {
        const el =
          documentPictureInPicture.window?.document.querySelector(".mini-face");
        return (
          el?.dataset.theme === theme &&
          getComputedStyle(el).getPropertyValue("--accent").trim().length > 0
        );
      }, theme);
    }
    await p.keyboard.press("Escape");
    await p.waitForFunction(() =>
      documentPictureInPicture.window?.document.querySelector(
        '[aria-label="Start"]',
      ),
    );
    await p.evaluate(() =>
      documentPictureInPicture.window.document
        .querySelector('[aria-label="Start"]')
        .click(),
    );
    await p.waitForFunction(() =>
      documentPictureInPicture.window?.document.querySelector(
        '[aria-label="Pause"]',
      ),
    );
    await p.evaluate(() =>
      documentPictureInPicture.window.document
        .querySelector('[aria-label="Open The Stoic"]')
        .click(),
    );
    await p.waitForFunction(() => !documentPictureInPicture.window);
    await click("Sound");
    await click("Open Sound Studio");
    await click("Radio");
    await click("Listen to College Music");
    await p.waitForFunction(() => !!window.testAudio);
    await p.evaluate(() => {
      window.testAudio.time = 127;
      window.testAudio.volume = 35;
      window.testAudio.mute();
      window.testAudio.state = 1;
    });
    await click("Open radio in Picture-in-Picture");
    await p.waitForFunction(
      () =>
        documentPictureInPicture.window?.document.querySelector("iframe")
          ?.contentWindow.testAudio?.state === 1,
      undefined,
      { polling: 100 },
    );
    const observed = await p.evaluate(() => {
      const child =
        documentPictureInPicture.window.document.querySelector(
          "iframe",
        ).contentWindow;
      const audio = child.testAudio;
      window.testHidden(true);
      const playing = audio.state;
      child.testHidden(true);
      return {
        playing,
        paused: audio.state,
        old: window.testAudio.state,
        volume: audio.volume,
        muted: audio.muted,
        time: audio.time,
      };
    });
    assert.deepEqual(observed, {
      playing: 1,
      paused: 2,
      old: 0,
      volume: 35,
      muted: true,
      time: 127,
    });
    console.log(
      "Passed isolated handoff, hidden main document and hidden player pause checks",
    );
  } finally {
    await ctx.close();
  }
}

export async function checkFace(browser, preview) {
  const page = await browser.newPage({
    viewport: { width: 264, height: 72 },
    locale: "en-US",
  });
  try {
    page.setDefaultTimeout(5000);
    await page.route("**/*", (r) => {
      const url = new URL(r.request().url());
      return url.hostname === "app.thestoic.local" &&
        /^\/(assets\/[\w.-]+|mini.html|appearance.js)$/.test(url.pathname)
        ? r.fulfill({ path: "dist" + url.pathname })
        : r.abort();
    });
    await page.addInitScript(() => {
      const bridge = new EventTarget();
      window.commands = [];
      bridge.postMessage = (m) => commands.push(m);
      window.chrome.webview = bridge;
      Date.now = () => new Date(2026, 1, 10, 11, 9, 32).getTime();
      window.post = (data) =>
        bridge.dispatchEvent(new MessageEvent("message", { data }));
    });
    await page.goto("https://app.thestoic.local/mini.html");
    const now = await page.evaluate(() => Date.now());
    const d = initial();
    d.draft.subject = d.subjects[0].id;
    d.subjects[0].name = "Organic chemistry";
    begin(d, now - 25 * MIN + 448000);
    const show = async (state) => {
      await page.evaluate(
        (state) => post("state " + JSON.stringify(state)),
        state,
      );
      await page.waitForFunction(
        (theme) => document.querySelector("main")?.dataset.theme === theme,
        state.theme,
      );
      await page.waitForTimeout(170);
    };
    const shot = async (theme, name) => {
      if (preview)
        await page.screenshot({
          path: "tmp/mini-" + theme + "-" + name + ".png",
        });
    };
    const timer = page.locator("time"),
      actions = page.locator(".mini-actions");
    const waitForControls = (opacity) =>
      page.waitForFunction(
        (expected) =>
          getComputedStyle(document.querySelector(".mini-actions")).opacity ===
          expected,
        opacity,
      );
    for (const theme of themes) {
      d.settings.theme = theme;
      const colors = await page.evaluate((theme) => {
        const s = document.createElement("span");
        s.dataset.theme = theme;
        document.body.append(s);
        const css = getComputedStyle(s);
        const result = {
          accent: css.getPropertyValue("--accent"),
          onAccent: css.getPropertyValue("--on-accent"),
        };
        s.remove();
        return result;
      }, theme);
      const state = miniState(d, colors);
      await page.mouse.move(-1, -1);
      await show(state);
      await page.waitForFunction(() => commands.includes("ready"));
      assert.equal(await timer.textContent(), "07:28");
      await waitForControls("0");
      const box = await timer.boundingBox();
      await shot(theme, "rest");
      await page.keyboard.press("Tab");
      await waitForControls("1");
      await page.evaluate(() => document.activeElement.blur());
      await page.mouse.move(133, 35);
      assert.deepEqual(await timer.boundingBox(), box);
      await waitForControls("1");
      await shot(theme, "hover");
      await page.click('[aria-label="Options"]');
      await page.setViewportSize({ width: 264, height: 212 });
      await shot(theme, "expanded");
      await page.keyboard.press("Escape");
      await page.evaluate(() => document.activeElement.blur());
      await page.setViewportSize({ width: 264, height: 72 });
      await page.mouse.move(-1, -1);
      await show({ ...state, from: 0, banked: now - state.from, paused: true });
      assert.equal(await page.locator("small").textContent(), "Paused");
      await waitForControls("0");
      await shot(theme, "paused");
      await show({ ...state, prompt: "break" });
      assert.equal(
        await page
          .locator("main i")
          .evaluate((e) => e.getAnimations()[0]?.effect.getTiming().iterations),
        2,
      );
      await page
        .locator("main i")
        .evaluate((e) =>
          Promise.all(e.getAnimations().map((a) => a.finished)).then(
            () => true,
          ),
        );
      assert.equal(await timer.textContent(), "00:00");
      assert.equal((await timer.boundingBox()).width, box.width);
      await shot(theme, "finished");
      await page.click(".prompt");
      assert.equal(
        await page.evaluate(() => commands.at(-1)),
        "toggle " + d.rev,
      );
      await show({ ...state, prompt: "finished" });
      assert.equal(
        await page.locator(".prompt").textContent(),
        "Open The Stoic",
      );
    }
    await page.setViewportSize({ width: 240, height: 72 });
    for (const minutes of [65, 600]) {
      const state = miniState(d, { accent: "#abcdef", onAccent: "#123456" });
      await show({
        ...state,
        black: true,
        subject: "W".repeat(60),
        from: now,
        target: minutes * MIN,
      });
      assert.equal(
        await timer.textContent(),
        minutes === 65 ? "1:05:00" : "10:00:00",
      );
      assert.equal(
        await page.locator(".mini-row").getAttribute("title"),
        "W".repeat(60),
      );
      await actions.hover();
      const box = await timer.boundingBox();
      assert(box.x + box.width <= (await actions.boundingBox()).x);
    }
    console.log("Mini timer states passed for six appearances");
  } finally {
    await page.close();
  }
}
