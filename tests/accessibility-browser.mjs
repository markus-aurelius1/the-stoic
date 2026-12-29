// Structural accessibility checks on every page and main dialog: names, image
// alternatives, unique ids, tab order and no sideways scrolling on a phone.
// This does not replace screen reader or contrast review.
import { chromium } from "playwright-core";
import { once } from "node:events";
import assert from "node:assert/strict";
process.argv[2] = "0";
const { server } = await import("../server.mjs");
if (!server.listening) await once(server, "listening");

function audit() {
  const visible = (el) => el.checkVisibility() && !el.closest("[inert]");
  const describe = (el) => el.outerHTML.slice(0, 140);
  const text = (el) => el?.textContent?.trim();
  const name = (el) =>
    el.getAttribute("aria-label")?.trim() ||
    (el.getAttribute("aria-labelledby") || "")
      .split(" ")
      .map((id) => text(document.getElementById(id)))
      .join("")
      .trim() ||
    [...(el.labels || [])].map(text).join("") ||
    (el.matches("button, a, summary") &&
      (text(el) || el.querySelector("img[alt]:not([alt=''])")?.alt)) ||
    el.getAttribute("title")?.trim() ||
    el.getAttribute("placeholder")?.trim();
  const problems = [];
  const controls =
    "button, a[href], input:not([type=hidden]), select, textarea, summary";
  for (const el of document.querySelectorAll(controls))
    if (visible(el) && !name(el)) problems.push("No name: " + describe(el));
  // WCAG 2.5.3: a spoken label must contain the words a sighted user reads.
  const words = (s) =>
    (s || "")
      .toLowerCase()
      .replace(/[^\p{L}]+/gu, " ")
      .trim();
  for (const el of document.querySelectorAll(
    "button[aria-label], a[aria-label]",
  )) {
    const shown = words(el.innerText);
    if (
      visible(el) &&
      shown.length > 2 &&
      !words(el.getAttribute("aria-label")).includes(shown)
    )
      problems.push("Label differs from visible text: " + describe(el));
  }
  for (const el of document.querySelectorAll("img:not([alt])"))
    problems.push("No alt: " + describe(el));
  const ids = [...document.querySelectorAll("[id]")].map((el) => el.id);
  for (const id of new Set(ids.filter((id, i) => ids.indexOf(id) !== i)))
    problems.push("Duplicate id: " + id);
  for (const el of document.querySelectorAll("[tabindex]"))
    if (el.tabIndex > 0) problems.push("Positive tabindex: " + describe(el));
  if (!document.documentElement.lang) problems.push("Page has no language");
  if (document.documentElement.scrollWidth > innerWidth + 1)
    problems.push("Page scrolls sideways");
  return problems;
}

const pages = [
  "Today",
  "Focus",
  "Tasks",
  "Calendar",
  "Revision",
  "Progress",
  "Sessions",
  "Analytics",
  "Goals",
  "Achievements",
];
let browser;
const found = [];
try {
  browser = await chromium.launch({
    channel: process.env.STOIC_BROWSER || "msedge",
    headless: true,
  });
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ]) {
    const page = await browser.newPage({ viewport, serviceWorkers: "block" });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (/Content Security Policy/i.test(m.text())) errors.push(m.text());
    });
    await page.goto("http://127.0.0.1:" + server.address().port + "/");
    const nameField = page.getByLabel("Your name (optional)");
    await nameField.waitFor();
    assert.ok(await nameField.evaluate((el) => el === document.activeElement));
    assert.equal(await page.locator(".first-run .swatches button").count(), 6);
    await page.locator(".backdrop canvas").waitFor();
    await page.keyboard.press("Enter");
    const button = (name) =>
      page
        .getByRole("button", { name, exact: true })
        .filter({ visible: true })
        .first();
    // The app renders after IndexedDB loads, and isVisible() does not wait.
    await button("Settings").waitFor();
    const record = async (where) => {
      await page.waitForTimeout(250);
      for (const problem of await page.evaluate(audit))
        found.push(`${viewport.width}px ${where}: ${problem}`);
    };
    for (const name of pages) {
      if (viewport.width < 760 && name === "Calendar") {
        await button("More").click();
        await page
          .getByRole("dialog", { name: "More" })
          .getByRole("button", { name, exact: true })
          .click();
      } else await button(name).click();
      await record(name);
    }
    for (const name of ["Settings", "Search and commands"]) {
      if (name === "Search and commands")
        await page.keyboard.press("Control+k");
      else await button(name).click();
      await page
        .getByRole("dialog", {
          name: name === "Settings" ? name : "Quick actions",
        })
        .waitFor();
      await record(name + " dialog");
      if (name === "Settings") {
        const search = page.getByRole("searchbox", { name: "Search settings" });
        if (viewport.width === 390) {
          assert.equal(
            await page.locator(".settings-results").isVisible(),
            false,
          );
          await button("Focus screen").click();
          await button("Back").click();
          await button("Appearance").waitFor();
        }
        await search.fill("inactivity");
        await page.getByLabel("Inactivity check (min)").waitFor();
        assert.equal(await page.locator(".setting-row").count(), 1);
        await search.fill("missing preference");
        await button("Clear search").click();
      } else {
        for (const group of ["Pages", "Actions", "Library", "Tasks"])
          await page
            .getByRole("region", { name: group, exact: true })
            .waitFor();
        await button("Change backdrop").waitFor();
        await button("Ticking").waitFor();
        await button("Show mini timer Off").waitFor();
      }
      await page.keyboard.press("Escape");
      assert.equal(
        await page.locator("dialog[open]").count(),
        0,
        name + " closes on Escape",
      );
    }
    for (const name of pages) {
      await page.keyboard.press("Control+k");
      const field = page.getByPlaceholder("Search pages, tasks and actions…");
      await field.waitFor();
      assert.ok(await field.evaluate((el) => el === document.activeElement));
      await page.keyboard.type(name);
      await page.keyboard.press("Enter");
      await field.waitFor({ state: "hidden" });
      if (pages.indexOf(name) >= pages.indexOf("Progress")) {
        // The command dialog closes before the view transition commits its section.
        await page
          .getByRole("button", {
            name: name === "Progress" ? "Dashboard" : name,
            exact: true,
            pressed: true,
          })
          .first()
          .waitFor();
        assert.equal(
          await button(name === "Progress" ? "Dashboard" : name).getAttribute(
            "aria-pressed",
          ),
          "true",
        );
      } else if (name === "Focus") {
        await page.locator(".studio").waitFor();
      } else {
        await page.locator("main").waitFor();
        assert.equal(await page.locator(".app-snow").count(), 0);
        assert.equal(
          await page.locator("nav [aria-current] span").textContent(),
          name,
        );
      }
    }
    await button("Today").press("Enter");
    await page
      .locator("main")
      .getByRole("button", { name: "More", exact: true })
      .press("Enter");
    await page.getByRole("button", { name: /Study streak/ }).press("Enter");
    assert.equal(
      await button("Dashboard").getAttribute("aria-pressed"),
      "true",
    );
    await button("Focus").click();
    for (const key of ["b", "s"]) {
      await page.keyboard.press(key);
      const panel =
        key === "b"
          ? page.locator(".backdrop-panel")
          : page.getByRole("dialog", { name: "Sound Studio" });
      await panel.waitFor();
      assert.equal(
        key === "b"
          ? await panel.getAttribute("aria-label")
          : await panel.locator("h2").innerText(),
        key === "b" ? "Backdrop" : "Sound Studio",
      );
      assert.equal(
        await panel.evaluate((el) => el.contains(document.activeElement)),
        true,
      );
      await record(key + " panel");
      await page.keyboard.press("Escape");
      assert.equal(
        await page
          .locator("button[data-key=" + key + "]")
          .evaluate((el) => el === document.activeElement),
        true,
      );
      await panel.waitFor({ state: "detached" });
    }
    await button("Edit time 25:00").press("Enter");
    await record("typed duration");
    await page.keyboard.press("Escape");
    await page.evaluate(() =>
      Object.defineProperty(window, "documentPictureInPicture", {
        value: undefined,
      }),
    );
    await button("Start focus").click();
    await button("Pause").waitFor();
    await button("Mini timer").click();
    await page.getByText(/Picture-in-Picture unavailable/).waitFor();
    const timer = page
      .getByRole("navigation")
      .getByRole("button", { name: /^Focus \d+:\d{2}/ });
    await timer.press("Enter");
    await button("Pause").click();
    await button("Resume").waitFor();
    if (viewport.width === 1440) {
      await button("Settings").click();
      await button("Cozy").click();
      await page.locator('.app[data-theme="Cozy"]').waitFor();
      const bg = await page
        .locator(".app")
        .evaluate((el) => getComputedStyle(el).backgroundColor);
      // Inspect the paint hint before any application module can read IndexedDB.
      await page.route("**/assets/*.js", (route) =>
        route.fulfill({ body: "", contentType: "text/javascript" }),
      );
      const origin = new URL(page.url()).origin;
      for (const path of ["/", "/mini.html", "/radio-window.html"]) {
        await page.goto(origin + path);
        assert.equal(
          await page
            .locator("html")
            .evaluate((el) => getComputedStyle(el).backgroundColor),
          bg,
        );
      }
    }
    assert.deepEqual(errors, []);
    await page.close();
  }

  // Keyboard only, including first run and the focus and log journeys.
  const p = await browser.newPage({ reducedMotion: "reduce" });
  await p.addInitScript(() =>
    Object.defineProperty(window, "documentPictureInPicture", {
      value: undefined,
    }),
  );
  await p.goto("http://127.0.0.1:" + server.address().port + "/");
  const key = (k) => p.keyboard.press(k);
  const tabTo = async (target) => {
    await target.waitFor();
    for (let i = 0; i < 55; i++) {
      if (await target.evaluate((el) => el === document.activeElement)) return;
      await key("Tab");
    }
    throw Error("Unreachable " + target);
  };
  const button = (name) => p.getByRole("button", { name, exact: true }).first();
  await p.getByLabel("Your name (optional)").waitFor();
  await p.keyboard.type("Alex");
  await key("Enter");
  await tabTo(button("Edit time 25:00"));
  await key("Enter");
  await p.keyboard.type("1500");
  await key("Enter");
  await button("Edit time 15:00").waitFor();
  await tabTo(button("Start focus"));
  await key("Enter");
  await button("Pause").waitFor();
  await p.waitForTimeout(1200);
  await tabTo(button("Pause"));
  await key("Enter");
  await button("Resume").waitFor();
  const quote = p.locator("blockquote");
  const before = await quote.innerText();
  await key("q");
  await p.waitForFunction(
    (text) => document.querySelector("blockquote").innerText !== text,
    before,
  );
  await key("b");
  await tabTo(button("First snow"));
  await key("Enter");
  await p
    .locator(".backdrop-grid button[aria-pressed=true] [data-scene=first]")
    .waitFor();
  await key("Escape");
  await tabTo(button("Finish session"));
  await key("Enter");
  await button("Done").click();
  await button("Start focus").waitFor();
  await tabTo(button("Progress"));
  await key("Enter");
  await tabTo(button("Sessions"));
  await key("Enter");
  await tabTo(button("Expand all"));
  await key("Enter");
  await p.locator(".log .entry").first().waitFor();
  await tabTo(button("Focus"));
  await key("Enter");
  await p.emulateMedia({ forcedColors: "active" });
  await p.locator(".backdrop canvas").waitFor({ state: "hidden" });
  assert.equal(
    await button("Start focus").evaluate(
      (el) => getComputedStyle(el).borderTopStyle,
    ),
    "solid",
  );
  assert.match(await p.locator(".digits").ariaSnapshot(), /timer "15:00"/);
  await p.emulateMedia({ forcedColors: "none" });
  // Chromium's layout viewport and device scale at 200% on a 1440×900 display.
  const session = await p.context().newCDPSession(p);
  await session.send("Emulation.setDeviceMetricsOverride", {
    width: 720,
    height: 450,
    deviceScaleFactor: 2,
    mobile: false,
  });
  for (const name of pages) {
    await key("Control+k");
    const search = p.getByPlaceholder("Search pages, tasks and actions…");
    await search.waitFor();
    await p.keyboard.type(name);
    await key("Enter");
    await search.waitFor({ state: "hidden" });
    for (const problem of await p.evaluate(audit))
      found.push("200% " + name + ": " + problem);
  }
  await p.close();
  assert.deepEqual(found, []);
  console.log("Accessibility structure checks passed on desktop and phone.");
} finally {
  await browser?.close();
  server.close();
}
