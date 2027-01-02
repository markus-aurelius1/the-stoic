import assert from "node:assert/strict";
import { once } from "node:events";
import { chromium } from "playwright-core";
import {
  initial,
  MIN,
  HOUR,
  blank,
  uid,
  midnight,
  add,
  newTask,
} from "../src/model.ts";
process.argv[2] = "0";
const { server } = await import("../server.mjs");
if (!server.listening) await once(server, "listening");
const browser = await chromium.launch({
  channel: process.env.STOIC_BROWSER || "msedge",
});
try {
  const p = await browser.newPage({
    viewport: { width: 1366, height: 900 },
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(15000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const click = (name) =>
    p
      .getByRole("button", { name, exact: true })
      .filter({ visible: true })
      .first()
      .click();
  const shot = async (name) => {
    await p.screenshot({ path: "tmp/revision-" + name + ".png" });
    assert.equal(
      await p.evaluate(
        () => document.documentElement.scrollWidth > innerWidth + 1,
      ),
      false,
      name,
    );
  };
  const today = "2026-12-21";
  await p.clock.install({ time: new Date(today + "T16:00:00") });
  await p.goto("http://127.0.0.1:" + server.address().port);
  await click("Start");
  await p.waitForFunction(() => navigator.serviceWorker.controller !== null);
  const d = initial();
  delete d.revision;
  delete d.knowledge;
  d.settings.follow = false;
  d.settings.idle = 5;
  d.projects.push({
    id: "exam",
    name: "Winter finals",
    exam: "",
    archived: false,
    target: 0,
  });
  d.subjects[0].project = "exam";
  d.tasks.push({
    ...newTask("", d.subjects[0].id),
    name: "Substitution and partial fractions",
    parent: d.tasks[0].id,
    tags: "calculus",
  });
  for (const [i, days] of [
    [0, [14, 13, 11]],
    [1, [35]],
    [2, [1]],
    [3, [6, 5, 3]],
    [4, [3, 2]],
  ]) {
    const task = d.tasks[i];
    // Only completed tasks enter the queue since 2.10.1.
    task.done = midnight(add(today, -days[0])) + 18 * HOUR;
    for (const ago of days) {
      const start = midnight(add(today, -ago)) + (6 + i * 2) * HOUR;
      d.entries.push({
        ...blank,
        task: task.id,
        subject: task.subject,
        id: uid(),
        group: uid(),
        start,
        end: start + (i === 1 ? 70 : 25) * MIN,
      });
    }
  }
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
  await click("Revision");
  await p.locator(".rev-info").first().waitFor();
  await shot("queue");
  await click("Learning analytics");
  await p.locator(".rev-map").waitFor();
  await shot("analytics");
  await p.getByLabel("Activity period").selectOption("Year");
  await p.getByLabel("Forecast horizon").selectOption("30");
  await click("Library");
  await p.getByLabel("Search knowledge").fill("calculus");
  await p.locator(".rev-info").first().click();
  await p.locator(".rev-trail").waitFor();
  await shot("topic");
  await click("Close");
  await p.getByLabel("Search knowledge").fill("");
  await click("Queue");
  await click("4 active subjects");
  await p.getByRole("switch").first().click();
  await p.getByText("Inactive", { exact: true }).first().waitFor();
  await click("Close");
  await click("3 active subjects");
  await p.getByRole("switch").first().click();
  await p.locator('dialog [aria-checked="true"]').nth(3).waitFor();
  await click("Close");
  await click("Revision settings");
  await click("Extend to 180 days");
  await click("Save settings");
  await p.locator("dialog").waitFor({ state: "hidden" });
  await p.setViewportSize({ width: 375, height: 812 });
  await p.clock.fastForward(6000);
  await shot("phone");
  await click("Learning analytics");
  await p.locator(".rev-map").waitFor();
  await shot("mobile-analytics");
  await click("Queue");
  await click("Revise Review thermodynamics notes");
  await p.getByRole("button", { name: "Pause", exact: true }).waitFor();
  await p.clock.fastForward(2 * MIN);
  await click("Pause");
  await p.clock.fastForward(MIN);
  await click("Resume");
  await p.clock.fastForward(2 * MIN);
  await click("Finish session");
  await click("Done");
  await click("Revision");
  await p.getByRole("button", { name: /Recently revised/ }).click();
  await p.locator(".rev-info").first().click();
  await p.locator(".rev-trail details").first().locator("summary").click();
  await p
    .getByText(/Explicit/)
    .first()
    .waitFor();
  await click("Mark as learning");
  await p
    .getByText(/Learning override/)
    .first()
    .waitFor();
  await click("Mark as revision");
  await p
    .getByText(/Explicit/)
    .first()
    .waitFor();
  await click("Close");
  await click("Tasks");
  await click("New task");
  await p.getByLabel("Task name", { exact: true }).fill("Review next proof");
  await shot("new-task");
  await p.keyboard.press("Enter");
  await p.locator("dialog").waitFor({ state: "hidden" });
  await p.reload();
  await click("Revision");
  await p.locator(".rev-info").first().waitFor();
  await p.setViewportSize({ width: 1070, height: 840 });
  await click("Settings");
  await p.locator('dialog .swatches button[data-theme="Light"]').click();
  await click("Close");
  await shot("light");
  await p.locator(".rev-info").first().click();
  await click("Defer a day");
  await p.getByRole("button", { name: "Reset suggestion" }).waitFor();
  await click("Dismiss");
  await click("Reset suggestion");
  await p.locator("summary").filter({ hasText: "Schedule a revision" }).click();
  await p.getByLabel("Revision date").fill(add(today, 1));
  await click("Schedule");
  await p
    .getByText(/Scheduled for/)
    .first()
    .waitFor();
  await click("Close");
  await click("Calendar");
  await p.locator('.rev-calendar button[data-plan="true"]').first().waitFor();
  assert.equal(
    await p.locator('.rev-calendar button[data-plan="false"]').count(),
    0,
  );
  await click("Filter");
  await p.getByRole("switch", { name: "Revision forecast" }).click();
  await p.locator('.rev-calendar button[data-plan="false"]').first().waitFor();
  await click("Progress");
  await p.locator(".rev-progress").waitFor();
  await click("Revision");
  await p.locator(".rev-info").first().waitFor();
  await click("Revise Read Meditations, Book II");
  await p.getByRole("button", { name: "Pause", exact: true }).waitFor();
  await p.clock.fastForward(6 * MIN);
  await p.getByRole("button", { name: "Resume", exact: true }).waitFor();
  await click("Finish session");
  await click("Done");
  await click("Revision");
  await p
    .getByRole("button", { name: "Revise Read Meditations, Book II" })
    .waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "PASS migrated library, queue, subject activation, settings, focus, corrections, keyboard task creation and responsive views",
  );
} finally {
  await browser.close();
  server.close();
}
