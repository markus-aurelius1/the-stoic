import { chromium } from "playwright-core";
import { once } from "node:events";
import { initial, blank, MIN } from "../src/model.ts";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

async function restore(p, data) {
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  for (const name of ["Start", "Settings", "Your data", "Data and storage"])
    await click(name);
  await p.locator("dialog input[type=file]").setInputFiles({
    name: "five.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(data)),
  });
  await Promise.all([p.waitForEvent("load"), click("Restore backup")]);
  await p.locator(".studio").waitFor();
}
// Playwright forces focus while attached. Disconnect for the Windows sample.
async function minimized(url, data, instrument) {
  const profile = await mkdtemp(join(tmpdir(), "stoic-edge-"));
  const edge = spawn(
    join(
      process.env["ProgramFiles(x86)"],
      "Microsoft",
      "Edge",
      "Application",
      "msedge.exe",
    ),
    [
      "--user-data-dir=" + profile,
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-sync",
      "--remote-debugging-port=0",
      "about:blank",
    ],
    { stdio: "ignore" },
  );
  let browser, endpoint;
  try {
    for (let i = 0; i < 100 && !endpoint; i++) {
      await delay(100);
      const port = await readFile(
        join(profile, "DevToolsActivePort"),
        "utf8",
      ).catch(() => "");
      if (port) endpoint = "http://127.0.0.1:" + Number(port.split("\n")[0]);
    }
    assert(endpoint, "No Edge debugging endpoint");
    browser = await chromium.connectOverCDP(endpoint);
    const context = browser.contexts()[0];

    const page = await context.newPage();
    await page.setViewportSize({ width: 2560, height: 1440 });
    await page.addInitScript(instrument);
    await page.goto(url);
    await restore(page, data);
    await page.bringToFront();
    await page
      .getByRole("button", { name: "Start focus", exact: true })
      .click();
    await page.waitForFunction(() => window.draws > 30 && window.caps > 0);
    const session = await context.newCDPSession(page);
    const { windowId } = await session.send("Browser.getWindowForTarget");
    await page.evaluate(() => {
      window.samples = [];
      for (const t of [2000, 5000])
        setTimeout(
          () =>
            samples.push([
              document.visibilityState,
              window.draws,
              window.caps,
              performance.now(),
            ]),
          t,
        );
    });
    const { webSocketDebuggerUrl } = await fetch(
      endpoint + "/json/version",
    ).then((r) => r.json());
    await browser.close();
    // Minimise after focus emulation has been removed, so Edge delivers the
    // visibility change with no automation client attached to the page.
    const socket = new WebSocket(webSocketDebuggerUrl);
    await once(socket, "open");
    try {
      socket.send(
        JSON.stringify({
          id: 1,
          method: "Browser.setWindowBounds",
          params: {
            windowId,
            bounds: { windowState: "minimized" },
          },
        }),
      );
      const [reply] = await once(socket, "message");
      assert.deepEqual(JSON.parse(reply.data), { id: 1, result: {} });
    } finally {
      socket.close();
    }
    await delay(7100);
    browser = await chromium.connectOverCDP(endpoint);
    const target = browser
      .contexts()[0]
      .pages()
      .find((p) => p.url() === url);
    const [a, z] = await target.evaluate(() => window.samples);
    console.log("minimized", a, z);
    assert.equal(a[0], "hidden");
    assert.equal(z[0], "hidden");
    assert(z[3] - a[3] > 2000);
    assert.deepEqual(a.slice(1, 3), z.slice(1, 3));
  } finally {
    if (browser?.isConnected()) {
      const session = await browser.newBrowserCDPSession();
      await session.send("Browser.close").catch(() => {});
      await browser.close();
    }
    if (edge.exitCode === null)
      await Promise.race([once(edge, "exit"), delay(3000)]);
    if (edge.exitCode === null) edge.kill();
    assert.equal(dirname(resolve(profile)), resolve(tmpdir()));
    await rm(profile, {
      recursive: true,
      force: true,
      maxRetries: 5,
      retryDelay: 300,
    });
  }
}
const headed = process.argv.includes("--window");
const soak = process.argv.includes("--soak");
process.argv[2] = "0";
const { server } = await import("../server.mjs");
if (!server.listening) await once(server, "listening");
const launch = () =>
  chromium.launch({
    channel: "msedge",
    headless: !headed,
    ignoreDefaultArgs: headed
      ? [
          "--disable-backgrounding-occluded-windows",
          "--disable-renderer-backgrounding",
          "--disable-background-timer-throttling",
        ]
      : [],
    args: ["--enable-precise-memory-info"],
  });
let b = await launch();
try {
  const options = {
    viewport: { width: 2560, height: 1440 },
    serviceWorkers: "block",
  };
  let p = await b.newPage(options);
  const url = "http://127.0.0.1:" + server.address().port + "/";
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const instrument = () => {
    window.AudioWorkletNode = class extends AudioWorkletNode {
      constructor(...args) {
        super(...args);
        window.noise = this;
      }
    };
    requestAnimationFrame(() => {
      window.firstBackground = getComputedStyle(
        document.documentElement,
      ).backgroundColor;
    });
    window.draws = window.caps = window.sources = 0;
    for (const [proto, key, count] of [
      [WebGL2RenderingContext.prototype, "drawArraysInstanced", "draws"],
      [CanvasRenderingContext2D.prototype, "clearRect", "caps"],
      [AudioBufferSourceNode.prototype, "start", "sources"],
    ]) {
      const orig = proto[key];
      proto[key] = function (...args) {
        window[count]++;
        return orig.apply(this, args);
      };
    }
    new MutationObserver((_, observer) => {
      if (document.querySelector(".studio .controls button:enabled")) {
        window.readyTime = performance.now();
        observer.disconnect();
      }
    }).observe(document, { childList: true, subtree: true });
  };
  await p.goto(url);
  const data = initial();
  data.draft.minutes = 60;
  data.settings.follow = false;
  data.studio.tick.kind = "Mantel clock";
  const date = new Date();
  date.setHours(8, 0, 0, 0);
  const end = +date;
  date.setFullYear(date.getFullYear() - 5);
  while (+date < end) {
    for (let j = 0; j < 4; j++) {
      const start = +date + j * 90 * MIN,
        id = String(start);
      data.entries.push({
        ...blank,
        id,
        group: id,
        subject: data.subjects[j].id,
        start,
        end: start + 25 * MIN,
      });
    }
    date.setDate(date.getDate() + 1);
  }
  console.log(data.entries.length);
  await restore(p, data);
  const storageState = await p.context().storageState({ indexedDB: true });
  await b.close();
  b = await launch();
  p = await b.newPage({ ...options, storageState });
  const cdp = await p.context().newCDPSession(p);
  await p.addInitScript(instrument);
  await p.goto(url);
  await p.waitForFunction(
    () =>
      window.readyTime && performance.getEntriesByName("first-paint").length,
  );
  console.log(
    await p.evaluate(() => ({
      paint: performance.getEntriesByName("first-paint")[0].startTime,
      background: window.firstBackground,
      expected: getComputedStyle(document.querySelector(".app"))
        .backgroundColor,
      usable: window.readyTime,
    })),
  );
  if (soak) {
    for (const name of [
      "Start focus",
      "Sound",
      "Open Sound Studio",
      "Ambience",
      "Mixer",
    ])
      await click(name);
    await p.locator(".add-sound summary").click();
    await click("Toggle Brown noise");
    await p.keyboard.press("Escape");
    await p.waitForFunction(
      () =>
        window.sources >= 1 &&
        window.noise?.context.state === "running" &&
        window.draws > 0,
    );
    const start = performance.now();
    for (let minute = 0; minute <= 30; minute++) {
      await p.waitForTimeout(
        Math.max(0, start + minute * 60000 - performance.now()),
      );
      await cdp.send("HeapProfiler.collectGarbage");
      const { usedSize, embedderHeapUsedSize } = await cdp.send(
        "Runtime.getHeapUsage",
      );
      console.log(
        new Date().toISOString(),
        minute,
        usedSize,
        embedderHeapUsedSize,
        await cdp.send("Memory.getDOMCounters"),
        await p.evaluate(() => [
          window.draws,
          window.sources,
          window.noise.context.state,
          document.querySelector("[role=timer]")?.ariaLabel,
        ]),
      );
    }
  } else {
    await p.waitForTimeout(3000);
    const count = () =>
      p.evaluate(() => [window.draws, window.caps, performance.now()]);
    const a = await count();
    await p.waitForTimeout(10000);
    const z = await count();
    console.log("fps", (1000 * (z[0] - a[0])) / (z[2] - a[2]));
    assert(z[0] > a[0]);
    await click("Start focus");
    await p.waitForTimeout(1500);
    const quiet = async (label) => {
      const before = await count();
      await p.waitForTimeout(2150);
      const after = await count();
      console.log(label, after[0] - before[0], after[1] - before[1]);
      assert.deepEqual(after.slice(0, 2), before.slice(0, 2));
    };
    await p.evaluate(() => {
      Object.defineProperty(document, "hidden", {
        value: true,
        configurable: true,
      });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await quiet("hidden");
    await p.evaluate(() => {
      delete document.hidden;
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await p.waitForTimeout(500);
    for (const name of ["Today", "Tasks", "Calendar", "Progress", "Focus"]) {
      console.log(
        name,
        await p.evaluate(async (name) => {
          const button = [...document.querySelectorAll("nav button")].find(
            (b) => b.innerText.startsWith(name),
          );
          const frame = () => new Promise((r) => requestAnimationFrame(r));
          await frame();
          const start = performance.now();
          button.click();
          await frame();
          if (!button.hasAttribute("aria-current")) throw Error(name);
          return performance.now() - start;
        }, name),
      );
      await p.waitForTimeout(300);
      if (name === "Today") await quiet("other page");
      if (name === "Progress") {
        await click("Sessions");
        const rows = p.locator(".log .entry");
        // The work-page transition swaps content after capturing the old view.
        await rows.first().waitFor();
        assert.equal(await rows.count(), 60);
        await click("Show more");
        assert.equal(await rows.count(), 120);
      }
    }
    if (headed) await minimized(url, data, instrument);
  }
} finally {
  await b.close();
  server.close();
}
