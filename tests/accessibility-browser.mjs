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
  "Focus Studio",
  "Tasks",
  "Calendar",
  "Time log",
  "Analytics",
  "Goals",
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
    const button = (name) =>
      page
        .getByRole("button", { name, exact: true })
        .filter({ visible: true })
        .first();
    // The app renders after IndexedDB loads, and isVisible() does not wait.
    await button("Open sidebar").waitFor();
    const record = async (where) => {
      await page.waitForTimeout(250);
      for (const problem of await page.evaluate(audit))
        found.push(`${viewport.width}px ${where}: ${problem}`);
    };
    for (const name of pages) {
      // Narrow screens keep navigation behind the workspace menu.
      if (!(await button(name).isVisible()))
        await button("Open sidebar").click();
      await button(name).click();
      await record(name);
    }
    for (const name of ["Settings", "Search and commands"]) {
      if (!(await button(name).isVisible())) continue;
      await button(name).click();
      await record(name + " dialog");
      await page.keyboard.press("Escape");
      assert.equal(
        await page.locator("dialog[open]").count(),
        0,
        name + " closes on Escape",
      );
    }
    assert.deepEqual(errors, []);
    await page.close();
  }
  assert.deepEqual(found, []);
  console.log("Accessibility structure checks passed on desktop and phone.");
} finally {
  await browser?.close();
  server.close();
}
