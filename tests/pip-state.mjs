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
    await mockPlayer(ctx, origin);
    const p = await ctx.newPage();
    p.setDefaultTimeout(16000);
    await p.goto(url);
    await p.getByRole("button", { name: "Start", exact: true }).press("Enter");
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
      [404, 108],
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
    viewport: { width: 404, height: 108 },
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
      await waitForControls("0.42");
      assert.deepEqual(
        await actions.evaluate((el) => {
          const s = getComputedStyle(el);
          return [s.transitionDuration, s.transitionTimingFunction];
        }),
        ["0.24s", "cubic-bezier(0.18, 0.78, 0.22, 1)"],
      );
      const box = await timer.boundingBox();
      await shot(theme, "rest");
      await page.keyboard.press("Tab");
      await waitForControls("1");
      await page.evaluate(() => document.activeElement.blur());
      await page.mouse.move(133, 35);
      assert.deepEqual(await timer.boundingBox(), box);
      await waitForControls("1");
      await shot(theme, "hover");
      assert.equal(
        await page
          .locator("main")
          .evaluate(
            (el) =>
              el.scrollWidth <= el.clientWidth &&
              el.scrollHeight <= el.clientHeight,
          ),
        true,
      );
      await page.getByRole("button", { name: "Reset", exact: true }).click();
      await page.getByRole("button", { name: "Cancel" }).click();
      assert.equal(await page.locator(".mini-confirm").count(), 0);
      await page.click('[aria-label="Options"]');
      await page.setViewportSize({ width: 404, height: 248 });
      await shot(theme, "expanded");
      assert.ok(await page.locator("section input").isVisible());
      await page.keyboard.press("Escape");
      await page.evaluate(() => document.activeElement.blur());
      await page.setViewportSize({ width: 404, height: 108 });
      await page.mouse.move(-1, -1);
      await show({ ...state, from: 0, banked: now - state.from, paused: true });
      assert.equal(await page.locator("small").textContent(), "Paused");
      await waitForControls("0.42");
      await shot(theme, "paused");
      await show({ ...state, prompt: "blocked" });
      assert.equal(await page.locator(".prompt").count(), 0);
      assert.equal(await actions.locator("button:enabled").count(), 0);
      const restore = page.getByRole("button", { name: "Open The Stoic" });
      assert.ok(await restore.isVisible());
      assert.equal(await restore.getAttribute("title"), null);
      await show({ ...state, prompt: "break" });
      assert.equal(
        await page.locator("main i").evaluate(
          (e) =>
            e
              .getAnimations()
              .find((a) => a.animationName === "mini-pulse")
              ?.effect.getTiming().iterations,
        ),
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
    await page.setViewportSize({ width: 328, height: 108 });
    for (const minutes of [65, 600]) {
      const state = miniState(d, { accent: "#abcdef", onAccent: "#123456" });
      await show({
        ...state,
        black: true,
        subject: "W".repeat(60),
        task: "Chapter 6: Work and Economic Life ".repeat(15),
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
      assert(
        box.x >= 0 && box.x + box.width <= (await actions.boundingBox()).x,
      );
      assert(
        await page.evaluate(() => {
          const root = document.documentElement;
          const b = document.querySelector(".mini-tools b");
          return (
            root.scrollWidth <= innerWidth &&
            root.scrollHeight <= innerHeight &&
            b.scrollWidth > b.clientWidth &&
            b.title.includes("Chapter 6") &&
            [...document.querySelectorAll("button")].every(
              (el) => el.getBoundingClientRect().right <= innerWidth,
            )
          );
        }),
      );
    }
    console.log("Mini timer states passed for six appearances");
  } finally {
    await page.close();
  }
}

export function mockPlayer(ctx, origin) {
  return ctx.addInitScript(installPlayer, origin);
}
function installPlayer(allowed) {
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
}

export async function checkRadio(browser, url, desktop, preview, capture) {
  const origin = desktop ? "https://app.thestoic.local" : url;
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    serviceWorkers: "block",
  });
  try {
    await ctx.route("**/*", async (r) => {
      const u = new URL(r.request().url());
      if (u.href === "https://www.youtube.com/iframe_api")
        return r.fulfill({
          contentType: "text/javascript",
          body:
            "(" +
            installPlayer.toString() +
            ")(location.origin);window.onYouTubeIframeAPIReady()",
        });
      if (
        u.origin === "https://www.youtube.com" &&
        u.pathname.startsWith("/embed/")
      )
        return r.fulfill({
          contentType: "text/html",
          body: "<body style='background:black'></body>",
        });
      if (u.origin !== origin) return r.abort();
      if (!desktop) return r.continue();
      return r.fulfill({ response: await ctx.request.get(url + u.pathname) });
    });
    await mockPlayer(ctx, origin);
    await ctx.addInitScript((desktop) => {
      if (desktop) {
        const bridge = new EventTarget();
        window.sent = [];
        bridge.postMessage = (m) => sent.push(m);
        window.chrome.webview = bridge;
      }
      const now = Date.now;
      Date.now = () => now() + Number(localStorage.getItem("testOffset"));
    }, desktop);
    const p = await ctx.newPage();
    ctx.setDefaultTimeout(16000);
    const errors = [];
    ctx.on("weberror", (e) => errors.push(e.error().message));
    await p.goto(origin);
    await p.getByRole("button", { name: "Start", exact: true }).press("Enter");
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).first().click();
    await click("Settings");
    await p
      .getByRole("dialog", { name: "Settings" })
      .getByRole("button", { name: "Timer", exact: true })
      .click();
    await p
      .getByLabel("When I switch to another app")
      .selectOption("Do nothing");
    await p.keyboard.press("Escape");

    await click("Edit time 25:00");
    await p.keyboard.type("100");
    await p.keyboard.press("Enter");
    await click("Sound");
    await click("Radio");
    const popup = desktop ? p.waitForEvent("popup") : null;
    await click("Listen to Lofi Girl");
    const player = popup ? await popup : p;
    const foot = player.locator(".yt-foot");
    const compare = async (root) => {
      const digits = p.locator(".digits[role=timer]");
      const expected = await digits.getAttribute("aria-label");
      const time = root.locator(".yt-foot time");
      await time.waitFor();
      const actual = await time.textContent();
      if (actual !== expected)
        assert.equal(actual, await digits.getAttribute("aria-label"));
      assert.equal((await root.locator(".yt-foot").boundingBox()).height, 36);
    };
    async function check(label, running = false) {
      await compare(player);
      assert.equal(await foot.locator("span").textContent(), label);
      if (!desktop) {
        await click("Stations");
        await p.locator("dialog[open]").waitFor();
        await compare(p);
        await click("Close");
      }
      const pip = desktop ? null : ctx.waitForEvent("page");
      await player.locator(".yt-pop").click();
      const child = desktop
        ? player
        : (await pip).frameLocator('iframe[title="The Stoic · Study radio"]');
      await child.getByLabel("Dock radio in The Stoic").waitFor();
      await compare(child);
      if (capture && label === "Ready")
        await capture(p, desktop ? player : await pip, child);
      if (desktop)
        assert(
          await p.evaluate(
            () => sent.includes("pin 0") && !sent.includes("pin 1"),
          ),
        );
      if (running && desktop) {
        await player.locator(".yt-move").press("ArrowLeft");
        await player.locator(".yt-size").press("Shift+ArrowDown");
        assert(
          await p.evaluate(
            () =>
              sent.includes("move ArrowLeft 12") &&
              sent.includes("size ArrowDown 48"),
          ),
        );
        await p.evaluate(() => window.testHidden(true));
        const before = await foot.locator("time").textContent();
        await player.waitForFunction(
          (before) =>
            document.querySelector(".yt-foot time").textContent !== before,
          before,
        );
        await p.evaluate(() => window.testHidden(false));
        await compare(player);
      }
      if (running && preview && desktop) await pictures(p, player, click);
      await child.locator(".yt-pop").click();
      await player.getByLabel("Open radio in Picture-in-Picture").waitFor();
    }
    await check("Ready");
    await foot.getByLabel("Start timer").click();
    await foot.getByLabel("Pause timer").waitFor();
    const subject = await foot.locator("span").textContent();
    await check(subject, true);
    await player.evaluate(() => {
      testAudio.state = 1;
    });
    await foot.getByLabel("Pause timer").click();
    await p.getByRole("button", { name: "Resume", exact: true }).waitFor();
    assert.equal(await player.evaluate(() => testAudio.state), 1);
    await check(subject);
    await foot.getByLabel("Start timer").click();
    await foot.getByLabel("Pause timer").waitFor();
    await p.evaluate(() => localStorage.setItem("testOffset", "61000"));
    await click("Start break");
    await p.getByRole("button", { name: "End break" }).waitFor();
    await check("Break");
    await click("End break");
    await click("Stopwatch");
    await click("Start focus");
    await foot.getByLabel("Pause timer").waitFor();
    await p.waitForTimeout(1100);
    await check(await foot.locator("span").textContent());
    if (!desktop && preview) {
      for (const theme of ["Light", "OLED"]) {
        await click("Settings");

        await click(theme);
        await click("Close");
        for (const [width, height] of [
          [1440, 900],
          [390, 844],
        ]) {
          await p.setViewportSize({ width, height });
          await p.waitForTimeout(300);
          await p.screenshot({ path: "tmp/radio-" + theme + width + ".jpg" });
        }
      }
    }
    assert.deepEqual(errors, []);
    console.log(
      "Radio matches Focus for ready, running, paused, break and stopwatch",
      desktop ? "Windows bridge" : "inline and PiP",
    );
  } finally {
    await ctx.close();
  }
}
async function pictures(p, player, click) {
  await click("Settings");

  for (const theme of themes) {
    await click(theme);
    await player.waitForFunction(
      (theme) => document.documentElement.dataset.theme === theme,
      theme,
    );
    for (const width of [280, 348, 720]) {
      await player.setViewportSize({
        width,
        height: 78 + Math.max(200, (width * 9) / 16),
      });
      await player.evaluate(() => document.activeElement.blur());
      await player.screenshot({
        path: "tmp/radio-" + theme + "-" + width + ".jpg",
      });
      await player.getByLabel("More radio options").click();
      assert(
        await player
          .locator(".yt-head")
          .evaluate((el) => el.scrollWidth <= el.clientWidth),
      );
      await player.keyboard.press("Escape");
    }
  }
  await click("Close");
}
