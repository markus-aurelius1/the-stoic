// Headless Chromium simulates DIP sizes, not the Windows shell. Desktop/Verify.cs
// additionally checks the actual WebView client and fullscreen restoration.
import { chromium } from "playwright-core";
import { once } from "node:events";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { initial, modes, themes } from "../src/model.ts";
process.argv[2] = "0";
const { server } = await import("../server.mjs");
if (!server.listening) await once(server, "listening");
const url = "http://127.0.0.1:" + server.address().port;
const log = [],
  errors = [];
const output = "tmp/fit-290";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  channel: process.env.STOIC_BROWSER || "msedge",
});
const longest = JSON.parse(
  await readFile("src/quotes.json", "utf8"),
).quotes.sort((a, b) => b.text.length - a.text.length)[0];
const displays = [
  [1920, 1080],
  [1366, 768],
  [1536, 864],
  [2560, 1440],
  [3840, 2160],
  [3440, 1440],
];
try {
  for (const scale of [1, 1.25, 1.5]) {
    const p = await browser.newPage({
      deviceScaleFactor: scale,
      serviceWorkers: "block",
      reducedMotion: "reduce",
    });
    p.setDefaultTimeout(10000);
    p.on("pageerror", (e) => errors.push(e.message));
    await p.addInitScript(() => {
      const now = Date.now;
      window.delta = 0;
      Date.now = () => now() + window.delta;
    });
    await p.goto(url);
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).first().click();
    await click("Start");
    await p.locator(".studio").waitFor();
    const install = async (data) => {
      await p.evaluate(
        (data) =>
          new Promise((resolve, reject) => {
            const r = indexedDB.open("the-stoic");
            r.onsuccess = () => {
              const tx = r.result.transaction("state", "readwrite");
              tx.objectStore("state").put(data, "main");
              tx.objectStore("state").put(data.rev, "revision");
              tx.oncomplete = () => {
                r.result.close();
                resolve();
              };
              tx.onerror = () => reject(tx.error);
            };
          }),
        data,
      );
      await p.reload();
      await p.locator(".studio").waitFor();
      await p.evaluate(() => document.fonts.ready.then(() => true));
    };
    const check = async (label, stress = false) => {
      const report = await p.evaluate(
        ({ stress, longest }) => {
          const root = document.documentElement;
          const q = document.querySelector(".focus-quote");
          if (stress && q) {
            q.dataset.long = "";
            q.querySelector("blockquote").textContent = longest.text;
            q.querySelector("figcaption").textContent = longest.author;
          }
          const issues = [],
            boxes = {};
          for (const el of document.querySelectorAll(
            ".topbar,.topbar nav button,.studio :is(.modes,.digits,.session-scale,.timerbody>.about,.focus-line,.controls,.focustoday,.focus-quote>div:first-child,.dock,.recap,button:not([hidden]),input)",
          )) {
            const b = el.getBoundingClientRect(),
              name =
                el.className ||
                el.getAttribute("aria-label") ||
                el.textContent.slice(0, 12);
            if (!b.width || !b.height) {
              if (
                el.matches(
                  ".digits,.focustoday,.dock,.modes:not(.finished *),.controls",
                )
              )
                issues.push("missing " + name);
              continue;
            }
            if (
              b.left < -0.51 ||
              b.right > innerWidth + 0.51 ||
              b.top < -0.51 ||
              b.bottom > innerHeight + 0.51
            )
              issues.push("outside " + name);
            if (
              el.matches(".controls button,.studiofoot>button") &&
              !el.contains(
                document.elementFromPoint(
                  b.x + b.width / 2,
                  b.y + b.height / 2,
                ),
              )
            )
              issues.push("obstructed " + name);
            if (el.matches("button,input,.topbar,.recap .controls")) continue;
            for (const [k, r] of Object.entries(boxes)) {
              if (
                Math.min(r.right, b.right) - Math.max(r.left, b.left) > 1 &&
                Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top) > 1 &&
                !el.matches(".recap .controls")
              )
                issues.push(k + " overlaps " + name);
            }
            boxes[name] = b.toJSON();
          }
          if (root.scrollWidth > innerWidth)
            for (const el of document.querySelectorAll(".studio *")) {
              if (el.getBoundingClientRect().right > innerWidth + 1)
                issues.push("spill " + el.tagName + "." + el.className);
            }
          const dx = root.scrollWidth - innerWidth,
            dy = root.scrollHeight - innerHeight;
          if (dx || dy || scrollY || scrollX)
            issues.push("scroll " + [dx, dy, scrollX, scrollY]);
          return {
            width: innerWidth,
            height: innerHeight,
            dpr: devicePixelRatio,
            state: document.querySelector(".studio").dataset.state,
            dx,
            dy,
            issues,
            boxes,
          };
        },
        { stress, longest },
      );
      const { boxes, ...row } = report;
      log.push({ label, ...row });
      if (row.issues.length) {
        errors.push([label, row.width, row.height, row.issues]);
        if (errors.length <= 4)
          await writeFile(
            output + "/issue" + errors.length + ".json",
            JSON.stringify(report, null, 2),
          );
      }
    };
    const d = initial();
    d.settings.scene = "plain";
    d.settings.follow = false;
    // Keep hit targets exposed while sweeping many sizes. The native suite checks fading.
    d.settings.fade = false;
    d.draft.task = d.tasks[0].id;
    d.draft.subject = d.tasks[0].subject;
    d.draft.title =
      "Review yesterday’s notes on algebra and differential equations ".repeat(
        2,
      );
    d.tasks[0].name = "Integration exercises for the final exam ".repeat(3);
    const matrix = async (state, stress = false) => {
      for (const [w, h] of displays) {
        for (const [mode, width, height] of [
          ["maximized", Math.floor(w / scale), Math.floor(h / scale) - 84],
          [
            "windowed",
            Math.max(800, Math.floor((0.78 * w) / scale)),
            Math.max(400, Math.floor((0.8 * h) / scale) - 60),
          ],
          ["fullscreen-size", Math.floor(w / scale), Math.floor(h / scale)],
        ]) {
          await p.setViewportSize({ width, height });
          await check([state, w, h, mode].join("-"), stress);
        }
      }
    };
    await install(d);
    await matrix("idle");
    await p.locator(".edit-clock").click();
    await p.locator(".digits.editor").waitFor();
    await matrix("editing");
    await p.keyboard.press("Escape");
    await p.locator(".digits.editor").waitFor({ state: "hidden" });
    await click("Start focus");
    await p.locator("[data-state=running]").waitFor();
    await matrix("running");
    await click("Pause");
    await p.locator("[data-state=paused]").waitFor();
    await matrix("paused");
    await click("Resume");
    await p.locator("[data-state=running]").waitFor();
    await p.evaluate(() => (window.delta += 26 * 60000));
    await p.locator(".recap").waitFor();
    await matrix("recap");
    await p.setViewportSize({ width: 1536, height: 842 });
    await check("native client equivalent");
    await click("Start break");
    await p.locator("[data-state=break]").waitFor();
    await matrix("break");
    await p.evaluate(() => (window.delta += 6 * 60000));
    await p.locator("[data-summary=Break]").waitFor();
    await check("break-end");
    for (const [i, mode] of modes.entries()) {
      d.draft.mode = mode;
      d.draft.minutes = 720;
      d.settings.theme = themes[i % themes.length];
      d.settings.flip = i % 2 === 0;
      await install(d);
      for (const height of [
        614,
        616,
        640,
        691,
        741,
        821,
        Math.floor(1080 / scale) - 84,
        Math.floor(1080 / scale),
      ]) {
        await p.setViewportSize({ width: Math.floor(1920 / scale), height });
        await check(mode + "-" + d.settings.theme);
      }
    }
    await click("Clock");
    await check("clock");
    d.quotes.pool = "Full";
    d.settings.flip = true;
    await install(d);
    await p
      .locator(".focus-quote blockquote:not(:empty)")
      .waitFor({ state: "attached" });
    await matrix("longest quote", true);
    if (scale === 1) {
      for (const [width, height] of [
        [390, 844],
        [1280, 640],
        [1920, 996],
        [1536, 780],
        [1280, 636],
      ]) {
        await p.setViewportSize({ width, height });
        await check("long quote", true);
      }
    }
    await p.close();
    console.log(scale, log.length + " checks", errors.length + " errors");
  }
} finally {
  await browser.close();
  server.close();
  await writeFile(
    output + "/results.json",
    JSON.stringify({ log, errors }, null, 2),
  );
}
console.log(errors.slice(0, 12));
assert.equal(errors.length, 0);
