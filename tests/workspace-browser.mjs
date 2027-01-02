import { createEngine } from "../src/quotes.ts";
import { chromium } from "playwright-core";
import { once } from "node:events";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { readBackup } from "../src/store.ts";
import { duration } from "../src/model.ts";
process.argv[2] = "0";
const { server } = await import("../server.mjs");
if (!server.listening) await once(server, "listening");
const url = "http://127.0.0.1:" + server.address().port;
let browser, page;
try {
  browser = await chromium.launch({ channel: "msedge", headless: true });
  page = await browser.newPage({
    viewport: { width: 1420, height: 940 },
    serviceWorkers: "block",
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e));
  page.setDefaultTimeout(12000);

  {
    const context = await browser.newContext({ reducedMotion: "reduce" });
    context.setDefaultTimeout(12000);
    const first = await context.newPage();
    await first.clock.install();
    await first.goto(url);
    await first
      .getByRole("button", { name: "Start", exact: true })
      .press("Enter");
    const quote = ".focus-quote blockquote";
    const ready = (p, text) =>
      p.waitForFunction(
        ([selector, text]) =>
          document.querySelector(selector)?.textContent === text,
        [quote, text],
      );
    const state = () =>
      first.evaluate(
        () =>
          new Promise((resolve) => {
            const open = indexedDB.open("the-stoic");
            open.onsuccess = () => {
              const req = open.result
                .transaction("state")
                .objectStore("state")
                .get("main");
              req.onsuccess = () => {
                resolve(req.result);
                open.result.close();
              };
            };
          }),
      );
    await first.locator(quote).waitFor();
    await first.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await first.waitForFunction(() => !!navigator.serviceWorker.controller);
    const data = JSON.parse(await readFile("src/quotes.json", "utf8"));
    const { seed } = (await state()).quotes;
    const get = createEngine(
      data.quotes.filter((q) => q.mood === "work"),
      seed,
    );
    await first
      .getByRole("button", { name: "Start focus", exact: true })
      .click();
    await ready(first, get(0).text);
    await first.keyboard.press("q");
    await ready(first, get(1).text);
    await first.reload();
    await ready(first, get(1).text);
    const second = await context.newPage();
    await second.goto(url);
    await ready(second, get(1).text);
    await first.keyboard.press("Control+k");
    await first
      .getByRole("dialog")
      .getByRole("button", { name: "Next quote", exact: true })
      .click();
    await ready(second, get(2).text);
    await ready(first, get(2).text);
    const before = await state();
    for (const p of [first, second])
      await p.evaluate(() => {
        window.writes = [];
        for (const [proto, methods] of [
          [IDBObjectStore.prototype, ["put", "add", "clear", "delete"]],
          [Storage.prototype, ["setItem", "removeItem", "clear"]],
        ])
          for (const method of methods) {
            const original = proto[method];
            proto[method] = function (...args) {
              window.writes.push(method);
              return original.apply(this, args);
            };
          }
      });
    await first.clock.fastForward(601000);
    for (const p of [first, second]) {
      await ready(p, get(3).text);
      assert.deepEqual(await p.evaluate(() => window.writes), []);
      assert.equal(
        await p.locator(".focus-quote [aria-live]").textContent(),
        "",
      );
    }
    assert.deepEqual(await state(), before);
    await context.setOffline(true);
    await first.bringToFront();
    await first.mouse.move(20, 20); // Wake the controls after ten idle minutes.
    await first
      .getByRole("button", { name: "Settings", exact: true })
      .first()
      .click();
    await first
      .getByRole("button", { name: "Focus screen", exact: true })
      .click();
    await first
      .getByRole("combobox", { name: "Quotes", exact: true })
      .selectOption({ label: "Full library" });
    await first.keyboard.press("Escape");
    await ready(first, createEngine(data.quotes, seed)(1).text);
    await first.getByRole("button", { name: "Quote options" }).click();
    await first.getByRole("button", { name: "Source", exact: true }).click();
    await first.locator(".quote-options p").waitFor();
    await context.close();
    console.log(
      "Quote reload, shared shuffle, idle writes and offline library passed",
    );
  }
  await page.goto(url);
  await page.getByRole("button", { name: "Pastel", exact: true }).click();
  await page.locator('.app[data-theme="Pastel"]').waitFor();
  await page.getByLabel("Your name (optional)").fill("Sam");
  await page.keyboard.press("Enter");
  await page.locator(".studio").waitFor();
  await page.reload();
  await page.locator('.app[data-theme="Pastel"] .studio').waitFor();
  assert.equal(await page.locator(".first-run").count(), 0);
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  assert.equal(
    await page.getByLabel("Your name", { exact: true }).inputValue(),
    "Sam",
  );
  await page.keyboard.press("Escape");
  const button = (name, root = page) =>
    root.getByRole("button", { name, exact: true }).first();
  const click = (name, root) => button(name, root).click();
  const modal = page.locator("dialog[open]").first();
  const field = (name) => modal.getByLabel(name, { exact: true }).first();
  const close = () => click("Close", modal);
  const storage = async () => {
    await click("Settings");
    await click("Your data");
    await click("Data and storage", modal);
  };
  const gone = () => modal.waitFor({ state: "hidden" });
  const wait = async (text) =>
    page.getByText(text, { exact: true }).first().waitFor();

  {
    const page = await browser.newPage({ serviceWorkers: "block" });
    page.setDefaultTimeout(9000);
    await page.clock.install();
    await page.goto(url);
    await page
      .getByRole("button", { name: "Start", exact: true })
      .press("Enter");
    const button = (name) =>
        page.getByRole("button", { name, exact: true }).first(),
      click = (name) => button(name).click(),
      modal = page.locator("dialog[open]");
    await click("Clock");
    await page.locator(".studio .controls").waitFor({ state: "hidden" });
    assert.equal(await page.locator(".studio .controls").count(), 0);
    await click("Pomodoro");
    await click("Edit time 25:00");
    await page.keyboard.type("100");
    await page.keyboard.press("Escape");
    await click("Edit time 25:00");
    await page.keyboard.type("100");
    await page.keyboard.press("Enter");
    await button("Edit time 01:00").waitFor();
    await click("Start focus");
    await button("Pause").waitFor();
    assert.match(
      await page.locator(".about").innerText(),
      /until .*round 1 of 4/,
    );
    await click("Pause");
    await button("Resume").waitFor();
    assert.match(await page.locator(".about").innerText(), /paused/);
    await click("Resume");
    await button("Pause").waitFor();
    await page.clock.setSystemTime(new Date(Date.now() + 61000));
    await button("Start break").waitFor();
    assert.match(await page.locator(".about").innerText(), /saved/);
    assert.equal(await modal.count(), 0);
    await click("Start break");
    await button("End break").waitFor();
    assert.match(await page.locator(".about").innerText(), /Break\s+until/);
    await click("End break");
    await button("Start focus").waitFor();

    await click("Start focus");
    await button("Pause").waitFor();
    await click("Today");
    await page.clock.setSystemTime(new Date(Date.now() + 126000));
    await page.getByRole("dialog", { name: "Session saved" }).waitFor();
    await click("Done");
    await page.close();
  }
  await click("Progress");
  // The streak card, session windows, dial, daily curve and year use saved sessions.
  assert.equal(await page.locator(".streakdays button").count(), 7);
  assert.equal(await page.locator(".activity .windows").count(), 14);
  assert.equal(await page.locator(".monthBook button").count(), 6);
  assert.equal(await page.locator(".hourDial .hit").count(), 24);
  assert.equal(await page.locator(".curve .hit").count(), 97);
  await click("90D, last 90 days");
  assert.equal(await page.locator(".plot").first().locator(".hit").count(), 90);
  const zero = page.locator(".plot i.zero");
  assert.ok(await zero.count());
  assert.ok(
    await zero.evaluateAll((nodes) =>
      nodes.every((n) => n.getBoundingClientRect().height <= 4),
    ),
  );
  await click("Achievements");
  await page.locator(".medals > li").first().waitFor();
  assert.equal(await page.locator(".medals > li").count(), 32);
  await click("Analytics");
  const ridge = page.locator(".season .hit");
  await ridge.first().waitFor();
  assert.equal(await ridge.count(), 90);
  assert.equal(await page.locator(".season tbody tr").count(), 90);
  await ridge.last().press("ArrowLeft");
  assert.ok(
    await ridge.nth(88).evaluate((el) => document.activeElement === el),
  );
  const bars = page.locator(".overview .plot .hit");
  await bars.first().press("ArrowRight");
  assert.ok(await bars.nth(1).evaluate((el) => document.activeElement === el));
  assert.match(await bars.nth(1).getAttribute("aria-label"), /\d+ (min|h|s)/);
  await bars.nth(1).press("Enter");
  await modal.waitFor();
  await page.keyboard.press("Escape");
  await gone();
  await click("Goals");
  await page.getByPlaceholder("New habit").fill("Read a book");
  await click("Add habit");
  await page.getByLabel("Habit week", { exact: true }).fill("2025-02-10");
  await click("Read a book, 2025-02-11");
  await page.locator(".habitdays button[aria-pressed=true]").waitFor();
  await page.getByLabel("Reflection date").fill("2025-02-10");
  const note = page.getByPlaceholder("What helped you study?", {
    exact: false,
  });
  await note.fill("Timing notes");
  await note.blur();
  await wait("Reflection saved");
  await page.keyboard.press("Control+z");
  await wait("Change undone");
  assert.equal(await note.inputValue(), "");
  await page.keyboard.press("Control+y");
  await wait("Change redone");
  assert.equal(await note.inputValue(), "Timing notes");
  await click("Sessions");
  await click("Add time");
  await field("Title").fill("Review");
  await field("Start").fill("2025-02-10T23:45");
  await field("End").fill("2025-02-11T00:45");
  await field("Tags").fill("A, B");
  await click("Save entry", modal);
  await gone();
  assert.equal(await page.locator(".log .entry").count(), 0);
  await click("Expand all");
  assert.deepEqual(await page.locator(".logday h2 b").allInnerTexts(), [
    "45m",
    "15m",
  ]);
  await click("More");
  await click("Select all");
  await page.getByLabel("Bulk tag action").selectOption("Replace");
  await page.getByPlaceholder("Replace tags").fill("C");
  await click("Apply");
  await wait("Entries updated");
  await click("Filter");
  await page.getByLabel("Session tag").selectOption("A");
  await page.getByText("No sessions match.").first().waitFor();
  await page.getByLabel("Session tag").selectOption("C");
  await page.locator(".log .entry").first().waitFor();
  await click("Analytics");
  await page.getByLabel("Report period").selectOption("All time");
  await click("Filter");
  await page.getByLabel("Report tag").selectOption("C");
  assert.equal(await page.locator(".reportRange strong").innerText(), "1h");
  await page.getByLabel("Report tag").selectOption("A");
  assert.equal(await page.locator(".reportRange strong").innerText(), "0m");
  await click("Settings");
  await click("Your data");
  await click("Manage records", modal);
  await field("Record type").selectOption("tasks");
  const checks = modal.locator(".recordRow input[type=checkbox]");
  await checks.nth(0).click();
  await checks.nth(2).click({ modifiers: ["Shift"] });
  await wait("3 selected");
  await click("Complete", modal);
  await wait("3 records updated");
  await click("Select all (4)", modal);
  await click("Delete", modal);
  await click("Delete tasks", modal);
  await gone();
  await click("Settings");
  await click("Your data");
  await click("Trash (1)", modal);
  await click("Review items", modal);
  assert.equal(
    await modal.getByRole("button", { name: "Restore item" }).count(),
    4,
  );
  await click("Restore item", modal);
  await wait("Item restored");
  await click("Restore", modal);
  await wait("Trash is empty.");
  await close();
  console.log(
    "Historical habits, reflection undo/redo, tag edits, reports, range selection, bulk completion and selective restoration passed",
  );
  await click("Focus");
  await click("Backdrop");
  await click("Wallpapers");
  await modal
    .locator(".wall-import input")
    .setInputFiles("public/icon-192.png");
  await gone();
  await click("Focus");
  await click("Start focus");
  await button("Pause").waitFor();
  await storage();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    click("Download media archive", modal),
  ]);
  const buffer = await readFile(await download.path()),
    copy = await readBackup(new Blob([buffer]));
  assert.equal(copy.data.tasks.length, 4);
  assert.equal(copy.data.tasks.filter((x) => x.done).length, 3);
  assert.deepEqual(copy.data.habits[0].days, ["2025-02-11"]);
  assert.equal(copy.media.length, 2);
  assert.equal(copy.data.entries[0].tags, "C");
  assert.ok(copy.data.timer);
  await close();
  await click("Notes");
  await click("Reset timer");
  await click("Reset timer", modal);
  await button("Start focus").waitFor();
  await storage();
  await modal.locator("input[type=file]").setInputFiles({
    name: "workspace.stoic",
    mimeType: "application/octet-stream",
    buffer,
  });
  await wait("Backup validated");
  await Promise.all([
    page.waitForEvent("load"),
    click("Restore backup", modal),
  ]);
  await button("Pause").waitFor();
  await storage();
  const [json] = await Promise.all([
    page.waitForEvent("download"),
    click("Download full backup", modal),
  ]);
  const result = await readBackup(
    new Blob([await readFile(await json.path())]),
  );
  assert.deepEqual(result.data.timer, copy.data.timer);
  assert.deepEqual(result.data.entries, copy.data.entries);
  assert.equal(result.media.length, 2);
  assert.ok(result.media[0][1].size || result.media[0][1].art.size);
  assert.deepEqual(errors, []);
  console.log(
    "Binary download, checked import, active timer recovery, wallpaper and JSON re-export passed",
  );
  // A fresh context keeps this case apart from the restored workspace above.
  page = await browser.newPage({
    viewport: { width: 1420, height: 940 },
    serviceWorkers: "block",
  });
  const p = page;
  p.on("pageerror", (e) => errors.push(e));
  p.setDefaultTimeout(12000);
  await p.goto(url);
  await p.getByRole("button", { name: "Start", exact: true }).press("Enter");
  const nav = p.locator("nav[aria-label=Workspace]");
  await nav.waitFor();
  await p.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const req = indexedDB.open("the-stoic", 2);
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const tx = req.result.transaction("state", "readwrite"),
            store = tx.objectStore("state"),
            get = store.get("main");
          get.onsuccess = () => {
            const data = get.result,
              subject = data.subjects[0].id,
              at = (s) => new Date(s).getTime(),
              entry = (id, group, start, end) => ({
                id,
                group,
                subject,
                task: "",
                kind: "Focus",
                description: "",
                notes: "",
                tags: "",
                start: at(start),
                end: at(end),
              });
            data.entries.push(
              entry("seg-1", "long", "2025-03-05T10:00", "2025-03-05T10:05"),
              entry("seg-2", "long", "2025-03-05T10:10", "2025-03-05T10:15"),
              entry("seg-3", "long", "2025-03-05T10:20", "2025-03-05T10:35"),
              entry("single", "single", "2025-03-05T12:00", "2025-03-05T12:20"),
              entry("night", "night", "2025-03-10T23:50", "2025-03-11T00:20"),
            );
            store.put(data, "main");
          };
          tx.oncomplete = () => resolve(null);
          tx.onerror = () => reject(tx.error);
        };
      }),
  );
  await p.reload();
  const pb = (name, root = p) =>
    root.getByRole("button", { name, exact: true }).first();
  const dialog = p.locator("dialog[open]").first();
  const failures = [];
  const check = (ok, message) => ok || failures.push(message);
  const go = (name) => nav.getByRole("button", { name, exact: true }).click();
  const pauseGap = () => p.waitForTimeout(1100);
  await go("Focus");
  await pb("Stopwatch").click();
  await pb("Select subject").click();
  await dialog.getByRole("button", { name: "Physics" }).first().click();
  await dialog.waitFor({ state: "hidden" });
  await pb("Start focus").click();
  await p
    .getByText(/since /)
    .first()
    .waitFor();
  for (let i = 0; i < 2; i++) {
    await pauseGap();
    await pb("Pause").click();
    await pb("Resume").waitFor();
    await pauseGap();
    await pb("Resume").click();
    await pb("Pause").waitFor();
  }
  await pauseGap();
  await pb("Finish session").click();
  await pb("Done").click();
  await pb("Start focus").waitFor();
  const today = await p.evaluate(() => {
    const t = new Date();
    return [t.getFullYear(), t.getMonth() + 1, t.getDate()]
      .map((n) => String(n).padStart(2, "0"))
      .join("-");
  });
  const range = async (from, to) => {
    await pb("All time", p.locator(".log")).click();
    await p.getByLabel("From", { exact: true }).fill(from);
    await p.getByLabel("Through", { exact: true }).fill(to);
    await p.getByLabel("Group sessions").selectOption("Calendar");
    await pb("Expand all", p.locator(".log")).click();
    await p.locator(".logday").first().waitFor();
    await pb("More", p.locator(".log")).click();
    await p.getByLabel("Group sessions").selectOption("Subject");
  };
  const history = async () => {
    await go("Progress");
    await pb("Sessions").click();
  };
  await history();
  await range(today, today);
  const paused = await p.locator(".log .entries .entry").count();
  check(paused === 1, "Paused Stopwatch shows " + paused + " Time log rows");
  const read = () =>
    p.evaluate(
      () =>
        new Promise((resolve, reject) => {
          const req = indexedDB.open("the-stoic", 2);
          req.onerror = () => reject(req.error);
          req.onsuccess = () => {
            const get = req.result
              .transaction("state")
              .objectStore("state")
              .get("main");
            get.onsuccess = () => resolve(get.result);
            get.onerror = () => reject(get.error);
          };
        }),
    );
  const since = new Date(today + "T00:00").getTime();
  const segments = async () =>
    (await read()).entries
      .filter((e) => e.start >= since)
      .sort((a, b) => a.start - b.start);
  const stored = await segments();
  const spent = duration(stored.reduce((n, e) => n + e.end - e.start, 0));
  check(
    stored.length === 3 && new Set(stored.map((e) => e.group)).size === 1,
    "Paused Stopwatch stored " + stored.length + " segments",
  );
  const header = p.locator(".log .sessionGroup > h2 button");
  check(
    (await header.count()) === 1,
    "Today's Time log shows " + (await header.count()) + " subject groups",
  );
  const heading = await header.first().innerText();
  check(
    heading.includes("Physics") && heading.includes("1 session"),
    "Subject group header reads " + JSON.stringify(heading),
  );
  const cumulative = await header.first().locator("b").innerText();
  check(cumulative === spent, "Group total " + cumulative + " vs " + spent);
  const session = p.locator(".log .sessionGroup .entry");
  const line = await session.first().innerText();
  check(line.includes("2 pauses"), "Session row reads " + JSON.stringify(line));
  check(
    (await session.first().locator("b").innerText()) === spent,
    "Session row total differs from " + spent,
  );
  await session.first().locator(".taskname").click();
  const pieces = dialog.locator(".entries .entry");
  await pieces.nth(2).waitFor();
  check(
    (await pieces.count()) === 3,
    "Session dialog shows " + (await pieces.count()) + " segments",
  );
  await pieces.nth(1).locator(".taskname").click();
  const notes = dialog.getByLabel("Notes", { exact: true });
  await notes.fill("Second stretch");
  await pb("Save entry", dialog).click();
  await p.getByText("Time saved", { exact: true }).first().waitFor();
  await dialog.waitFor({ state: "hidden" });
  const edited = await segments();
  check(
    edited.length === 3 &&
      edited[1].id === stored[1].id &&
      edited[1].notes === "Second stretch" &&
      edited.every((e) => e.group === stored[0].group) &&
      edited.filter((e) => e.notes).length === 1,
    "Segment edit saved " + JSON.stringify(edited.map((e) => e.notes)),
  );
  check(
    (await p.locator(".log .entries .entry").count()) === 1,
    "Edited session no longer shows as one row",
  );
  await go("Focus");
  await pb("Start focus").click();
  await pauseGap();
  await pb("Pause").click();
  await pb("Resume").waitFor();
  await go("Today");
  await p.locator(".daytotal button").first().click();
  await dialog.waitFor();
  const rows = await dialog.locator(".entries .entry").allInnerTexts();
  const active = rows.filter((x) => x.includes("Active")).length;
  check(!active, "Focus today lists " + active + " Active rows");
  await pb("Close", dialog).click();
  await dialog.waitFor({ state: "hidden" });
  await history();
  await range("2025-03-05", "2025-03-05");
  await p.getByLabel("Sort entries").selectOption("Longest");
  const longest = await p.locator(".log .entries .entry b").first().innerText();
  check(longest === "25m", "Longest sort puts " + longest + " first");
  await go("Calendar");
  await pb("More").click();
  await pb("Year").click();
  await p.locator(".pickdate input").fill("2025-03-11");
  await p.getByRole("button", { name: "Mar 11, 20m", exact: true }).click();
  await dialog.waitFor();
  const night = await dialog.locator(".entries .entry b").allInnerTexts();
  check(
    night.length === 1 && night[0] === "20m",
    "Second day of a midnight entry shows " + JSON.stringify(night),
  );
  await pb("Close", dialog).click();
  await dialog.waitFor({ state: "hidden" });
  await go("Focus");
  await pb("Resume").click();
  await pb("Pause").waitFor();
  await go("Today");
  const focusTime = p.locator(".daytotal button").first().locator("strong");
  const before = await focusTime.innerText();
  let after = before;
  for (let i = 0; i < 16 && after === before; i++) {
    await p.waitForTimeout(500);
    after = await focusTime.innerText();
  }
  check(after !== before, "Today focus time stayed at " + before);
  await p.locator(".daytotal button").first().click();
  await dialog.waitFor();
  const listed = await dialog.locator(".entries .entry").allInnerTexts();
  check(
    listed.length === 1 && !listed.some((x) => x.includes("Active")),
    "Focus today with a running timer lists " + JSON.stringify(listed),
  );
  await pb("Close", dialog).click();
  await dialog.waitFor({ state: "hidden" });
  await history();
  await range(today, today);
  const running = await p.locator(".log .entries .entry").count();
  check(running === 1, "Running timer adds " + (running - 1) + " log rows");
  const summary = await p
    .locator(".log .sessionGroup > h2 button")
    .allInnerTexts();
  check(
    summary.length === 1 && summary[0].includes("1 session"),
    "Time log groups with a running timer read " + JSON.stringify(summary),
  );
  // The analytics period and the sessions behind it, through the dialog.
  await pb("Analytics").click();
  const reported = dialog.locator(".entries .entry");
  const listing = async (period) => {
    await p.getByLabel("Report period").selectOption(period);
    await p.getByRole("button", { name: /^Sessions \d+/ }).click();
    await reported.first().waitFor();
  };
  await listing("Today");
  check(
    (await reported.count()) === 1,
    "Reports lists " + (await reported.count()) + " sessions today",
  );
  await pb("Close", dialog).click();
  await dialog.waitFor({ state: "hidden" });
  await listing("All time");
  await reported.nth(3).waitFor();
  const all = await reported.allInnerTexts();
  check(
    // Only today's timer has an intact trace. The legacy group has unmeasured gaps.
    all.length === 4 &&
      all.filter((x) => x.includes("2 pauses")).length === 1 &&
      all.some((x) => x.includes("25m") && !x.includes("pause")),
    "Reports lists " + JSON.stringify(all),
  );
  assert.deepEqual(failures, []);
  assert.deepEqual(errors, []);
  console.log(
    "Paused sessions, subject groups, segment edits, running timer, report sessions, longest sort and midnight pieces passed",
  );
} catch (error) {
  if (page && !page.isClosed()) {
    console.error((await page.locator("body").innerText()).slice(-1150));
    await page.screenshot({ path: "tmp/workspace-error.png" });
  }
  throw error;
} finally {
  await browser?.close();
  server.close();
}
