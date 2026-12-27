// Real Edge Document Picture-in-Picture and YouTube. No simulated views.
import { chromium } from "playwright-core";
import { checkFace, checkHandoff } from "./pip-state.mjs";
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
  const check = async (timer) => {
    const stats = await p.evaluate(() => {
      const pip = documentPictureInPicture.window;
      const doc = pip.document.querySelector("iframe").contentDocument;
      const f = doc.querySelector(".yt-screen iframe");
      const r = f.getBoundingClientRect();
      return {
        same: f === window.testPlayer,
        visible: !doc.hidden && !pip.document.hidden,
        timer: !!pip.document.querySelector(".mini-face"),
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
      timer ? "with timer" : "",
    );
    assert(
      stats.same &&
        stats.visible &&
        stats.accessible &&
        stats.width >= 200 &&
        stats.height >= 200 &&
        stats.timer === timer &&
        !stats.inline,
    );
  };
  const dock = async () => {
    const popout = p
      .context()
      .pages()
      .find((tab) => tab !== p && !tab.isClosed());
    await popout
      .frameLocator('iframe[title="The Stoic · Study radio"]')
      .getByRole("button", { name: "Return radio to The Stoic" })
      .click();
    await ready();
  };
  await p.goto("http://127.0.0.1:" + server.address().port + "/");
  await click("Sound");
  await click("Open Sound Studio");
  await click("Radio");
  await click("Listen to Lofi Girl");
  await ready();
  await click("Start focus");
  await pop();
  await check(false);
  const dev = await p.context().newCDPSession(p);
  const { windowId } = await dev.send("Browser.getWindowForTarget");
  await dev.send("Browser.setWindowBounds", {
    windowId,
    bounds: { windowState: "minimized" },
  });
  await p.waitForTimeout(850);
  assert.equal(
    (await dev.send("Browser.getWindowBounds", { windowId })).bounds
      .windowState,
    "minimized",
  );
  await check(false);
  await dev.send("Browser.setWindowBounds", {
    windowId,
    bounds: { windowState: "normal" },
  });
  await click("Tasks");
  await click("Settings");
  await click("Close");
  await check(false);
  await click(/^Focus \d+:\d{2}/);
  await click("Mini timer");
  await p.waitForFunction(() =>
    documentPictureInPicture.window?.document.querySelector(".mini-face"),
  );
  await check(true);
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
  await check(true);
  await p.evaluate(() => documentPictureInPicture.window.close());
  await ready();
  assert.equal(await p.locator(".yt-panel").count(), 1);
  await pop();
  await check(false);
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
