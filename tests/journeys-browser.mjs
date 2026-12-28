import { chromium } from "playwright-core";
import { once } from "node:events";
import assert from "node:assert/strict";
import { MIN, day } from "../src/model.ts";
process.argv[2] = "0";
const { server } = await import("../server.mjs");
if (!server.listening) await once(server, "listening");
const url = "http://127.0.0.1:" + server.address().port + "/";
const browser = await chromium.launch({ channel: "msedge" });
try {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  await context.addInitScript(() =>
    Object.defineProperty(window, "documentPictureInPicture", {
      value: undefined,
    }),
  );
  const p = await context.newPage();
  p.setDefaultTimeout(12000);
  const errors = [];
  context.on("weberror", (e) => errors.push(e.error().message));
  const button = (name, root = p) =>
    root.getByRole("button", { name, exact: true }).first();
  const click = (name) => button(name).click();
  const wait = (name) => button(name).waitFor();
  const state = () =>
    p.evaluate(
      () =>
        new Promise((resolve) => {
          const req = indexedDB.open("the-stoic");
          req.onsuccess = () => {
            const db = req.result;
            const read = db
              .transaction("state")
              .objectStore("state")
              .get("main");
            read.onsuccess = () => {
              db.close();
              resolve(read.result);
            };
          };
        }),
    );
  await p.clock.install({ time: new Date(2026, 1, 10, 9) });
  await p.goto(url);
  await click("Start");
  await p.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await p.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await context.setOffline(true);
  await p.reload();
  await click("Start focus");
  for (let round = 1; round <= 4; round++) {
    await wait("Pause");
    assert.match(
      await p.locator(".about").innerText(),
      new RegExp("round " + round + " of 4"),
    );
    await p.clock.fastForward(25 * MIN + 1000);
    await click("Start break");
    await wait("End break");
    const minutes = round === 4 ? 15 : 5;
    assert.equal((await state()).timer.limit, minutes * MIN);
    await p.clock.fastForward(minutes * MIN + 1000);
    await wait("Done");
    await click(round === 4 ? "Done" : "Start focus");
  }
  const entries = (await state()).entries;
  assert.equal(entries.length, 8);
  assert.equal(
    entries.filter((e) => e.kind === "Focus" && e.end - e.start === 25 * MIN)
      .length,
    4,
  );
  console.log("Four Pomodoros and all breaks offline");
  await click("Stopwatch");
  await wait("Edit time 00:00");
  await p.clock.setSystemTime(new Date(2026, 1, 10, 23, 59));
  await p.waitForTimeout(650);
  await click("Start focus");
  await wait("Pause");
  await p.clock.fastForward(2 * MIN);
  await click("Finish session");
  await click("Done");
  await wait("Start focus");
  const night = (await state()).entries.at(-1);
  assert.equal(day(night.start), "2026-02-10");
  assert.equal(day(night.end), "2026-02-11");
  await click("Progress");
  await click("Sessions");
  await p.locator(".log .entry").first().waitFor();
  await click("Focus");
  const second = await context.newPage();
  await second.goto(url);
  await button("Start focus", second).waitFor();
  await p.bringToFront();
  await click("Start focus");
  await wait("Pause");
  await button("Pause", second).waitFor();
  await p.clock.fastForward(10 * MIN);
  await click("Pause at last check");
  await wait("Resume");
  await button("Resume", second).waitFor();
  assert.equal((await state()).timer.from, 0);
  await second.close();
  await click("Finish session");
  await click("Done");
  await wait("Start focus");
  await p.reload();
  await wait("Start focus");
  assert.deepEqual(errors, []);
  console.log("Midnight, sleep review, two windows and offline reload passed");
} finally {
  await browser.close();
  server.close();
}
