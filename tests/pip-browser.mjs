// Real Edge Document Picture-in-Picture and YouTube. No simulated views.
import { chromium } from "playwright-core";
import { checkRadio, checkFace, checkHandoff } from "./pip-state.mjs";
import { once } from "node:events";
import assert from "node:assert/strict";
const offline = process.argv.includes("--offline");
const preview = process.argv.includes("--preview");
process.argv[2] = "0";
const { server } = await import("../server.mjs");
if (!server.listening) await once(server, "listening");
let browser;
try {
  browser = await chromium.launch({
    channel: process.env.STOIC_BROWSER || "msedge",
    headless: true,
    args: ["--window-size=1440,900"],
  });
  for (const desktop of [false, true])
    await checkRadio(
      browser,
      "http://127.0.0.1:" + server.address().port,
      desktop,
      preview,
    );
  await checkFollow();
  await checkDesktopFollow();
  await checkFace(browser, preview);
  await checkHandoff(
    browser,
    "http://127.0.0.1:" + server.address().port + "/",
  );
  if (!offline) await live();
} finally {
  await browser?.close();
  server.close();
}
async function live() {
  const p = await browser.newPage({ viewport: null });
  p.setDefaultTimeout(16000);
  const errors = [];
  function inspect(page) {
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 150));
    });
  }
  inspect(p);
  p.context().on("page", inspect);
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const ready = () =>
    p.waitForFunction(() =>
      document
        .querySelector(".yt-screen iframe")
        ?.title?.includes("lofi hip hop"),
    );
  const pop = async () => {
    await click("Open radio in Picture-in-Picture");
    await p.waitForFunction(() =>
      documentPictureInPicture.window?.document
        .querySelector("iframe")
        ?.contentDocument?.querySelector(".yt-panel"),
    );
    assert.equal(await p.locator(".yt-screen iframe").count(), 0);
    await p.waitForFunction(() =>
      documentPictureInPicture.window?.document
        .querySelector("iframe")
        ?.contentDocument?.querySelector(".yt-screen iframe")
        ?.title?.includes("lofi hip hop"),
    );
    await p.evaluate(() => {
      window.testPlayer = documentPictureInPicture.window.document
        .querySelector("iframe")
        .contentDocument.querySelector(".yt-screen iframe");
    });
  };
  const check = async () => {
    const stats = await p.evaluate(() => {
      const pip = documentPictureInPicture.window;
      const doc = pip.document.querySelector("iframe").contentDocument;
      const f = doc.querySelector(".yt-screen iframe");
      const r = f.getBoundingClientRect();
      return {
        same: f === window.testPlayer,
        visible: !doc.hidden && !pip.document.hidden,
        timer:
          !!doc.querySelector(".yt-foot time") &&
          !pip.document.querySelector(".mini-face"),
        width: r.width,
        height: r.height,
        accessible:
          doc.elementFromPoint(r.x + 2, r.y + 2) === f &&
          doc.elementFromPoint(r.right - 2, r.bottom - 2) === f,
        title: f.title,
        inline: document.querySelectorAll(".yt-screen iframe").length,
      };
    });
    console.log(
      stats.title,
      stats.width,
      stats.height,
      stats.timer ? "with timer" : "",
    );
    assert(
      stats.same &&
        stats.visible &&
        stats.accessible &&
        stats.width >= 200 &&
        stats.height >= 200 &&
        stats.timer &&
        !stats.inline,
      JSON.stringify(stats),
    );
  };
  const dock = async () => {
    const popout = p
      .context()
      .pages()
      .find((tab) => tab !== p && !tab.isClosed());
    await popout
      .frameLocator('iframe[title="The Stoic · Study radio"]')
      .getByRole("button", { name: "Dock radio in The Stoic" })
      .click();
    await ready();
  };
  await p.goto("http://127.0.0.1:" + server.address().port + "/");
  await p.getByRole("button", { name: "Start", exact: true }).press("Enter");
  await click("Sound");
  await click("Open Sound Studio");
  await click("Radio");
  await click("Listen to Lofi Girl");
  await ready();
  await click("Start focus");
  await p.waitForFunction(() =>
    documentPictureInPicture.window?.document.querySelector(".mini-face"),
  );
  await p.evaluate(() => documentPictureInPicture.window.close());
  await p.waitForFunction(() => !documentPictureInPicture.window);
  await pop();
  await check();
  const dev = await p.context().newCDPSession(p);
  const { windowId } = await dev.send("Browser.getWindowForTarget");
  await dev.send("Browser.setWindowBounds", {
    windowId,
    bounds: { windowState: "minimized" },
  });
  const readTime = () =>
    p.evaluate(
      () =>
        documentPictureInPicture.window.document
          .querySelector("iframe")
          .contentDocument.querySelector(".yt-foot time").textContent,
    );
  const first = await readTime();
  await p.waitForTimeout(1550);
  assert.notEqual(await readTime(), first);
  assert.equal(
    (await dev.send("Browser.getWindowBounds", { windowId })).bounds
      .windowState,
    "minimized",
  );
  await check();
  await dev.send("Browser.setWindowBounds", {
    windowId,
    bounds: { windowState: "normal" },
  });
  await click("Tasks");
  await click("Settings");

  await click("Close");
  await check();
  await click(/^Focus \d+:\d{2}/);
  await click("Mini timer");
  await check();
  if (preview) {
    const popout = p
      .context()
      .pages()
      .find((tab) => tab !== p && !tab.isClosed());
    await popout.screenshot({ path: "tmp/pip-preview.jpg", quality: 92 });
  }
  await dock();
  assert(
    await p.evaluate(
      () =>
        !!documentPictureInPicture.window?.document.querySelector(".mini-face"),
    ),
  );
  await pop();
  await check();
  await p.evaluate(() => documentPictureInPicture.window.close());
  await ready();
  assert.equal(await p.locator(".yt-panel").count(), 1);
  await pop();
  await check();
  await dock();
  await p.waitForFunction(() => !documentPictureInPicture.window);
  await pop();
  await click(/^Focus \d+:\d{2}/);
  await click("Sound");
  await click("Open Sound Studio");
  await click("Your music");
  await click("Play album");
  await p.waitForFunction(() => !documentPictureInPicture.window);
  assert.equal(await p.locator(".yt-panel").count(), 0);
  await click("Stop music");
  await click("Radio");
  // Simulate a browser without the API. Keep the existing in-app embed.
  await click("Listen to Lofi Girl");
  await ready();
  await p.evaluate(() => {
    window.inline = document.querySelector(".yt-screen iframe");
    Object.defineProperty(window, "documentPictureInPicture", {
      value: undefined,
    });
  });
  await click("Open radio in Picture-in-Picture");
  await p
    .locator(".toast")
    .getByText(/Picture-in-Picture unavailable/)
    .waitFor();
  assert(await p.evaluate(() => window.inline.isConnected));
  assert.deepEqual(errors, []);
  console.log(
    "Passed native pop-out, navigation, shared timer, docking, OS close and local audio handoff",
  );
}

async function checkFollow() {
  const p = await browser.newPage();
  p.setDefaultTimeout(8000);
  try {
    await p.goto("http://127.0.0.1:" + server.address().port + "/");
    await p.getByRole("button", { name: "Start", exact: true }).press("Enter");
    const button = (name) =>
      p.getByRole("button", { name, exact: true }).first();
    const face = () =>
      p.waitForFunction(() =>
        documentPictureInPicture.window?.document.querySelector(
          ".mini-face time",
        ),
      );
    await button("Start focus").press("Enter");
    await face();
    await p.evaluate(() => documentPictureInPicture.window.close());
    await p.waitForFunction(() => !documentPictureInPicture.window);
    await button("Pause").click();
    await button("Resume").click();
    await button("Pause").waitFor();
    assert.equal(
      await p.evaluate(() => !!documentPictureInPicture.window),
      false,
    );
    await button("Finish session").click();
    await button("Done").click();
    await button("Start focus").click();
    await face();
    await p.evaluate(() => documentPictureInPicture.window.close());
    await p.waitForFunction(() => !documentPictureInPicture.window);
    for (const mode of ["off", "fullscreen", "refused"]) {
      await p.reload();
      await button("Pause").waitFor();
      await button("Finish session").click();
      await button("Done").click();
      await button("Start focus").waitFor();
      await button("Settings").click();
      await p
        .getByRole("dialog", { name: "Settings" })
        .getByRole("button", { name: "Timer", exact: true })
        .click();
      await p
        .getByLabel("When I switch to another app")
        .selectOption(mode === "off" ? "Do nothing" : "Show the mini timer");
      await p.keyboard.press("Escape");
      await p.evaluate(() => {
        window.calls = 0;
        documentPictureInPicture.requestWindow = async () => {
          window.calls++;
          throw Error("Refused");
        };
      });
      if (mode === "fullscreen") {
        await button("Full screen focus").click();
        await p.waitForFunction(() => document.fullscreenElement);
      }
      await button("Start focus").click();
      await button("Pause").waitFor();
      assert.equal(
        await p.evaluate(() => window.calls),
        mode === "refused" ? 1 : 0,
      );
      assert.equal(
        await p.getByText(/Picture-in-Picture unavailable/).count(),
        0,
      );
    }
    await button("Mini timer").click();
    await p.getByText(/Picture-in-Picture unavailable/).waitFor();
    await p
      .getByRole("navigation")
      .getByRole("button", { name: /^Focus [0-9]/ })
      .click();
    await button("Pause").waitFor();
    console.log(
      "Automatic PiP, dismissal, new session, opt-out, fullscreen and fallback passed",
    );
  } finally {
    await p.close();
  }
}

async function checkDesktopFollow() {
  const ctx = await browser.newContext({ serviceWorkers: "block" });
  const origin = "https://app.thestoic.local";
  try {
    await ctx.route("**/*", async (r) => {
      const u = new URL(r.request().url());
      if (u.origin !== origin) return r.abort();
      await r.fulfill({
        response: await ctx.request.get(
          "http://127.0.0.1:" + server.address().port + u.pathname,
        ),
      });
    });
    await ctx.addInitScript(() => {
      const bridge = new EventTarget();
      window.sent = [];
      bridge.postMessage = (msg) => sent.push(msg);
      window.chrome.webview = bridge;
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(8000);
    await p.goto(origin + "/");
    await p.getByRole("button", { name: "Start", exact: true }).press("Enter");
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).first().click();
    const signal = async (data) =>
      p.evaluate(async (data) => {
        chrome.webview.dispatchEvent(new MessageEvent("message", { data }));
        await new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        );
      }, data);
    const shown = () =>
      p.evaluate(() => sent.filter((m) => m.startsWith("mini-show ")).length);
    await click("Start focus");
    await click("Pause");
    await p.getByRole("button", { name: "Resume", exact: true }).waitFor();
    await signal("app:away");
    await p.waitForFunction(() => sent.some((m) => m.startsWith("mini-show ")));
    await signal("mini:restore");
    await signal("app:back");
    assert.equal(await p.evaluate(() => sent.at(-1)), "mini-hide");
    await signal("app:away");
    await p.waitForFunction(() => sent.at(-1).startsWith("mini-show "));
    await signal("mini:closed");
    const before = await shown();
    await signal("app:back");
    await signal("app:away");
    assert.equal(await shown(), before);
    await signal("app:back");
    await click("Finish session");
    await click("Done");
    await click("Start focus");
    await click("Sound");
    await click("Open Sound Studio");
    await click("Radio");
    const popup = p.waitForEvent("popup");
    await click("Listen to College Music");
    const radio = await popup;
    radio.setDefaultTimeout(8000);
    await radio.locator(".yt-pop").click();
    await radio.locator(".yt-foot time").waitFor();
    await signal("app:away");
    assert.equal(await shown(), before);
    await radio.locator(".yt-pop").click();

    await p.waitForFunction(
      (n) => sent.filter((m) => m.startsWith("mini-show ")).length > n,
      before,
    );
    console.log(
      "Desktop restore, dismissal, new session and radio handoff passed",
    );
  } finally {
    await ctx.close();
  }
}
