import { chromium } from "playwright-core";
import { once } from "node:events";
import assert from "node:assert/strict";
import { contrast } from "../src/accent.ts";
import { themes } from "../src/model.ts";
process.argv[2] = "0";
const { server } = await import("../server.mjs");
if (!server.listening) await once(server, "listening");
const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  const p = await browser.newPage({
    viewport: { width: 1360, height: 880 },
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(15000);
  await p.goto("http://127.0.0.1:" + server.address().port + "/");
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  await click("Start");
  await click("Settings");
  await click("Focus screen");
  await p
    .locator("select:has(option:text-is('Always black'))")
    .selectOption({ label: "Always black" });
  await p.locator(".app[data-ground=black]").waitFor();
  await p.keyboard.press("Escape");
  for (const theme of themes) {
    await click("Settings");
    await click("Appearance");
    await click(theme);
    await p.locator('.app[data-theme="' + theme + '"]').waitFor();
    await p.locator("input[type=color]").first().fill("#101720");
    await p.keyboard.press("Escape");
    await click("Sound");
    await click("Ticking");
    await click("Mantel clock");
    const selected = p.locator(".movements [aria-pressed=true]");
    await p.waitForFunction(
      () =>
        document.querySelector(".movements [aria-pressed=true]")?.innerText ===
        "Mantel clock",
    );
    const [fg, bg, text] = await selected.evaluate((el) => {
      const c = getComputedStyle(el);
      return [
        c.color,
        c.backgroundColor,
        getComputedStyle(document.querySelector(".app"))
          .getPropertyValue("--accent-text")
          .trim(),
      ];
    });
    const hex = (rgb) =>
      "#" +
      rgb
        .match(/\d+/g)
        .map((n) => (+n).toString(16).padStart(2, "0"))
        .join("");
    assert(contrast(hex(fg), hex(bg)) >= 4.5);
    assert(
      contrast(
        text.length === 4 ? "#" + text.slice(1).replace(/./g, "$&$&") : text,
        "#161719",
      ) >= 4.5,
    );
    console.log(theme, fg, bg, text);
    if (theme === "Light")
      await p.locator("dialog").screenshot({ path: "tmp/qa263/clock.png" });
    await click("Mixer");
    assert.equal(await p.locator(".movements").count(), 0);
    await p.keyboard.press("Escape");
  }
} finally {
  await browser.close();
  server.close();
}
