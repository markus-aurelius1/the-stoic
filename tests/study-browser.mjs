import assert from "node:assert/strict";
import { once } from "node:events";
import { chromium } from "playwright-core";
import { fixture, today } from "./study-fixture.mjs";
import { MIN } from "../src/model.ts";

const flags = process.argv.slice(2);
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
p.setDefaultTimeout(10000);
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

const press = (k) => p.keyboard.press(k),
  dialog = p.locator("dialog[open]");
const close = async () => {
  await press("Escape");
  await dialog.waitFor({ state: "hidden" });
};
const command = async (q) => {
  await press("Control+k");
  const field = p.getByPlaceholder("Search pages, tasks and actions…");
  await field.fill(q);
  await press("Enter");
};
const visible = async (text) =>
  p
    .getByText(text, { exact: true })
    .filter({ visible: true })
    .first()
    .waitFor();

const run = (k) => !flags.length || flags.includes(k);
const noScroll = async () =>
  assert.equal(
    await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    true,
  );
try {
  await p.clock.install({ time: new Date(today + "T10:00:00") });
  await p.goto("http://127.0.0.1:" + server.address().port);
  await click("Start");
  await p.waitForFunction(() => navigator.serviceWorker.controller !== null);
  const d = fixture();
  const early = Date.parse("2026-01-01T12:00");
  d.entries.push({
    ...d.entries.find((e) => e.id === "old"),
    id: "prep",
    group: "prep",
    task: d.tasks[1].id,
    subject: d.tasks[1].subject,
    start: early,
    end: early + 5 * MIN,
  });
  for (const name of ["Settings", "Your data", "Data and storage"])
    await click(name);
  await p.locator("dialog input[type=file]").setInputFiles({
    name: "study.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(d)),
  });
  await Promise.all([p.waitForEvent("load"), click("Restore backup")]);
  await p.context().setOffline(true);
  await p.reload();
  await button("Start focus").waitFor();
  const intent = p.locator("button.intention");
  if (run("focus")) {
    await sizes(true);
    await button("Start focus").focus();
    await press("Control+k");
    await p.getByPlaceholder("Search pages, tasks and actions…").fill("start");
    await press("ArrowDown");
    assert.equal(
      await p.locator(".commands .selected").getAttribute("id"),
      "command1",
    );
    await press("ArrowUp");
    await close();
    assert.ok(
      await button("Start focus").evaluate(
        (el) => document.activeElement === el,
      ),
    );
    await intent.press("Enter");
    await dialog.waitFor();
    await press("Control+k");
    assert.equal(await dialog.getAttribute("aria-label"), "Select task");
    await close();
    await command("Change backdrop");
    await click("Adjust");
    const light = p.getByLabel("Lighting", { exact: true });
    await light.selectOption("Local time");
    await p.getByLabel("Dawn hour").selectOption("5");
    await p.waitForFunction(
      () => document.querySelector('[aria-label="Dawn hour"]')?.value === "5",
    );
    await close();
    await p.locator('.stage-layer .vista[data-id="blossom"]').waitFor();
    await press("r");
    await p.getByLabel("Ritual name").fill("Morning reading");
    await press("Enter");
    await click("Favourite Morning reading");
    await p
      .locator(
        'button[aria-label="Favourite Morning reading"][aria-pressed="true"]',
      )
      .waitFor();
    await close();
    await click("Clock");
    await command("Morning reading");
    await dialog.waitFor({ state: "hidden" });
    await p
      .locator('.studio .modes button[aria-pressed="true"]')
      .filter({ hasText: "Timer" })
      .waitFor();
    await button("Start focus").waitFor();
    await click("Start focus");
    await button("Pause").waitFor();
    await p.clock.fastForward(2 * MIN);
    await button("Pause").focus();
    await press("c");
    const thought = p
      .getByLabel("Capture a thought", { exact: true })
      .filter({ visible: true })
      .and(p.locator("input"));
    await thought.fill("Private distraction");
    await press("Enter");
    await thought.waitFor({ state: "hidden" });
    assert.ok(
      await button("Pause").evaluate((el) => document.activeElement === el),
    );
    await sizes(true);
    await p.clock.fastForward(MIN);
    await command("Distraction journal");
    await visible("Private distraction");
    await click("Edit");
    await p.getByLabel("Edit thought").fill("Private revision");
    await click("Save");
    await visible("Private revision");
    await close();
    await click("Finish session");
    await p.locator(".recap").waitFor();
    assert.match(await p.locator(".recap").innerText(), /3m saved/);
    await sizes(true);
    await click("Replay day");
    await visible("1 / 5 · Study blocks");
    await close();
    await p.reload();
    await button("Start focus").waitFor();
    await command("Distraction journal");
    await visible("Private revision");
    await click("Move to Tasks");
    await visible("No thoughts yet.");
    await close();
    console.log(
      "PASS setup, local lighting, favourite ritual, keyboard and journal, uninterrupted timer, recap, offline reload, three Focus client sizes",
    );
  }
  if (run("progress")) {
    await click("Progress");
    await click("Analytics");
    await p.getByLabel("Report period").selectOption("Today");
    await p.locator(".insights summary").focus();
    await press("Enter");
    await visible("40m");
    await visible("10m");
    await click("Filter");
    await p.getByLabel("Report tag").selectOption({ label: "algebra" });
    await visible("1h / 1h");
    await p.getByLabel("Report tag").selectOption("");
    await click("Filter");
    await sizes();
    await click("Replay period");
    await visible("1 / 5 · Study blocks");
    await noScroll();
    await click("Year");
    await visible("2026-01-01 – 2026-01-02");
    await p.locator(".replay-stage .replayBook .hit").first().focus();
    await press("ArrowRight");
    await click("Next");
    await visible("2 / 5 · Subject balance");
    await click("Month");
    await click("Week");
    await click("Day");
    await p.getByLabel("Replay chapter").focus();
    await press("End");
    await visible("5 / 5 · Next step");
    await click("Back");
    await visible("4 / 5 · Review progress");
    await click("Back");
    await visible("3 / 5 · Milestones");
    const [download] = await Promise.all([
      p.waitForEvent("download"),
      click("Save as image"),
    ]);
    assert.match(download.suggestedFilename(), /\.png$/);
    await p.setViewportSize({ width: 375, height: 812 });
    await noScroll();
    await p.setViewportSize({ width: 1536, height: 842 });
    await p.emulateMedia({ reducedMotion: "no-preference" });
    await click("Play");
    await click("Pause");
    await close();
    await click("Sessions");
    await p.locator(".ledgerBranch").first().waitFor();
    assert.equal(await p.locator(".ledgerBranch .taskname").count(), 0);
    console.log(
      "PASS Progress, collapsed history, period switching, reduced motion, keyboard scrub, local image and playback",
    );
  }
  assert.deepEqual(errors, []);
} catch (e) {
  console.error(errors, (await p.locator("body").innerText()).slice(-1500));
  throw e;
} finally {
  await browser.close();
  server.close();
}
