// Driven by VerifyMini. A fresh browser plays a local video stream offline.
import { chromium } from "playwright-core";
import { once } from "node:events";
const browser = await chromium.launch({
  channel: "msedge",
  headless: false,
  ignoreDefaultArgs: ["--enable-automation"],
  args: ["--start-maximized"],
});
try {
  const page = await browser.newPage({ viewport: null });
  const closed = once(process.stdin, "end");
  const next = once(process.stdin, "data");
  await page.setContent(
    "<title>Stoic foreground fixture</title><video muted autoplay></video>",
  );
  await page.evaluate(() => {
    const canvas = document.createElement("canvas"),
      ctx = canvas.getContext("2d"),
      video = document.querySelector("video");
    setInterval(() => {
      ctx.fillStyle = "navy";
      ctx.fillRect(0, 0, 300, 150);
      ctx.fillStyle = "white";
      ctx.fillText(String(performance.now()), 20, 70);
    }, 40);
    video.srcObject = canvas.captureStream(25);
    video.onclick = () => video.requestFullscreen();
  });
  await page.bringToFront();
  if (await Promise.race([next, closed.then(() => false)])) {
    const cdp = await page.context().newCDPSession(page);
    const { windowId } = await cdp.send("Browser.getWindowForTarget");
    await cdp.send("Browser.setWindowBounds", {
      windowId,
      bounds: { windowState: "normal" },
    });
    await cdp.send("Browser.setWindowBounds", {
      windowId,
      bounds: { windowState: "fullscreen" },
    });
    await page.click("video");
    await page.waitForFunction(
      () => document.fullscreenElement?.currentTime > 0.2,
    );
    await page.waitForFunction(
      () => {
        const video = document.fullscreenElement?.getBoundingClientRect();
        return video?.width === screen.width && video.height === screen.height;
      },
      undefined,
      { timeout: 5000 },
    );
    await page.evaluate(() => (document.title = "Stoic video fixture"));
    await closed;
  }
} finally {
  await browser.close();
}
