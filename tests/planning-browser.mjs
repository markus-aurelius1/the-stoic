import assert from "node:assert/strict";
import { once } from "node:events";
import { chromium } from "playwright-core";
import { initial, MIN, add } from "../src/model.ts";

process.argv[2] = "0";
const { server } = await import("../server.mjs");
if (!server.listening) await once(server, "listening");
const browser = await chromium.launch({
  channel: process.env.STOIC_BROWSER || "chrome",
});
const p = await browser.newPage({
  viewport: { width: 1536, height: 842 },
  reducedMotion: "reduce",
});
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
p.setDefaultTimeout(6000);
const button = (name) =>
  p
    .getByRole("button", { name, exact: true })
    .filter({ visible: true })
    .first();
const click = async (name) => button(name).click();
async function sizes(focus = false) {
  for (const [width, height] of focus
    ? [
        [1920, 1053],
        [1536, 842],
        [1280, 702],
      ]
    : [
        [375, 812],
        [1536, 842],
      ]) {
    await p.setViewportSize({ width, height });
    await p.evaluate(() => document.fonts.ready.then(() => true));
    const issues = await p.evaluate((focus) => {
      const root = document.documentElement,
        result = [];
      if (root.scrollWidth > innerWidth + 1) result.push("Horizontal overflow");
      if (focus) {
        if (root.scrollHeight > innerHeight + 1)
          result.push("Vertical overflow");
        for (const b of document.querySelectorAll(
          ".studio button,.topbar nav button,.studio .digits",
        )) {
          const r = b.getBoundingClientRect();
          if (!r.width || !r.height) continue;
          if (
            r.left < -0.6 ||
            r.right > innerWidth + 0.6 ||
            r.top < -0.6 ||
            r.bottom > innerHeight + 0.6
          )
            result.push(b.className + " outside");
          if (
            b.matches(".controls button,.studiofoot button,.focus-revise") &&
            !b.contains(
              document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2),
            )
          )
            result.push(b.className + " covered");
        }
      }
      return result;
    }, focus);
    assert.deepEqual(
      issues,
      [],
      width + " × " + height + " " + issues.join(", "),
    );
  }
}
const daily = p.locator(".daily-plan");
const checkDaily = async (text) =>
  daily.getByText(text, { exact: true }).first().waitFor();
const close = async () => {
  await p.keyboard.press("Escape");
  await p.locator("dialog").waitFor({ state: "hidden" });
};
const stop = async () => {
  await click("Finish session");
  await click("Done");
  await p.locator(".recap").waitFor({ state: "hidden" });
};
try {
  const date = "2026-01-01";
  await p.clock.install({ time: new Date(date + "T10:00:00") });
  await p.goto("http://127.0.0.1:" + server.address().port);
  await click("Start");
  await p.waitForFunction(() => navigator.serviceWorker.controller !== null);
  const d = initial();
  d.tasks = [];
  delete d.revision;
  delete d.knowledge;
  d.settings.follow = false;
  d.settings.motion = false;
  d.projects = [
    {
      id: "e",
      name: "Winter finals",
      exam: add(date, 14),
      target: 0,
      archived: false,
    },
  ];
  d.subjects[0].project = "e";
  for (const name of ["Settings", "Your data", "Data and storage"])
    await click(name);
  await p.locator("dialog input[type=file]").setInputFiles({
    name: "legacy.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(d)),
  });
  await Promise.all([p.waitForEvent("load"), click("Restore backup")]);
  await p.context().setOffline(true);
  await p.reload();
  await click("Tasks");
  await click("New task");
  await p.getByLabel("Task name", { exact: true }).fill("Eigenvectors");
  await p
    .locator("dialog")
    .getByLabel("Subject", { exact: true })
    .selectOption(d.subjects[0].id);
  await p.keyboard.press("Enter");
  await p.locator("dialog").waitFor({ state: "hidden" });
  await click("Focus");
  await click("Focus rituals");
  await p.getByLabel("Ritual name").fill("Preparation");
  await click("Save current");
  await click("Preparation");
  await p.locator("dialog").waitFor({ state: "hidden" });
  await click("Today");
  await checkDaily("Eigenvectors");
  await daily.locator("summary").focus();
  await p.keyboard.press("Enter");
  await click("Apply to calendar");
  await button("Undo").waitFor();
  await p.keyboard.press("Control+z");
  await p.getByText("Change undone", { exact: true }).waitFor();
  await daily.getByRole("button", { name: "Start", exact: true }).click();
  await button("Pause").waitFor();
  await p.clock.fastForward(2 * MIN);
  await click("Capture a thought");
  await p
    .getByPlaceholder("Capture a thought")
    .fill("Private synthetic thought");
  await p.keyboard.press("Enter");
  await p.locator(".capture").waitFor({ state: "hidden" });
  await p.reload();
  await button("Pause").waitFor();
  await click("Pause");
  await button("Resume").waitFor();
  await p.clock.fastForward(MIN);
  await click("Resume");
  await button("Pause").waitFor();
  await p.clock.fastForward(2 * MIN);
  await stop();
  const saved = await p.evaluate(
    () =>
      new Promise((resolve) => {
        const r = indexedDB.open("the-stoic");
        r.onsuccess = () => {
          const q = r.result
            .transaction("state")
            .objectStore("state")
            .get("main");
          q.onsuccess = () => {
            resolve(q.result);
            r.result.close();
          };
        };
      }),
  );
  assert.equal(saved.entries.length, 2);
  assert.equal(new Set(saved.entries.map((e) => e.group)).size, 1);
  assert.ok(saved.entries.every((e) => e.task === saved.tasks[0].id));
  assert.equal(
    Object.values(saved.thoughts)[0].text,
    "Private synthetic thought",
  );
  assert.equal(saved.presets[0].name, "Preparation");
  assert.equal(
    Math.floor(saved.entries.reduce((n, e) => n + e.end - e.start, 0) / MIN),
    4,
  );
  await click("Today");
  await checkDaily("0 reviews due");
  await p.clock.fastForward(24 * 60 * MIN);
  await checkDaily("1 review due");
  await sizes();
  await p.screenshot({ path: "tmp/plan-today.png" });
  await click("Focus");
  await p.locator(".focus-revise").waitFor();
  await sizes(true);
  await p.setViewportSize({ width: 1536, height: 842 });
  await click("Today");
  await daily.getByRole("button", { name: "Revise" }).click();
  await button("Pause").waitFor();
  await p.clock.fastForward(4 * MIN);
  await stop();
  await click("Today");
  await checkDaily("0 reviews due");
  await click("Revision");
  await click("Exam prep");
  const topic = p
    .locator(".topic-grid button")
    .filter({ hasText: "Eigenvectors" });
  await topic.waitFor();
  assert.equal(await topic.getAttribute("data-state"), "Studied");
  await topic.focus();
  await p.keyboard.press("Enter");
  await p.locator(".rev-trail").waitFor();
  assert.equal(await p.locator(".rev-trail details").count(), 2);
  await close();
  await p.getByText("Map topics or paste syllabus").click();
  await p.getByLabel("Paste syllabus").fill("Matrices\n  Rank\n  Trace");
  await click("Add 3 tasks");
  await p.getByText("1 / 3", { exact: true }).first().waitFor();
  await sizes();
  await p.screenshot({ path: "tmp/plan-exam.png" });
  await p.clock.fastForward(2 * 24 * 60 * MIN);
  await p.locator('.topic-grid [data-state="Due"]').waitFor();
  await topic.click();
  await click("Mark reviewed");
  await p.getByText("No time added").first().waitFor();
  await close();
  await p.reload();
  await click("Revision");
  await click("Exam prep");
  await p.locator('.topic-grid [data-state="Studied"]').waitFor();
  await click("Today");
  await checkDaily("0 reviews due");
  await daily.locator("summary").click();
  await daily.getByRole("switch").click();
  await daily.locator('[aria-checked="true"]').waitFor();
  await click("Calendar");
  await p
    .getByRole("button", { name: /Planned, (Rank|Trace)/ })
    .first()
    .waitFor({ state: "attached" });
  assert.deepEqual(errors, []);
  console.log(
    "PASS offline legacy restore, keyboard creation, plan undo, pause/resume, 3 maximized 1080p sizes, timed and manual reviews, heatmap, leaf coverage, auto plan and Calendar",
  );
} catch (e) {
  console.error(errors, (await p.locator("body").innerText()).slice(-1300));
  throw e;
} finally {
  await browser.close();
  server.close();
}
