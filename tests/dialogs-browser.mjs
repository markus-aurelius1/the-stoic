// Mount the real modal routes, including automatic expiry and sleep review,
// behind a stable keyboard opener in this temporary test server only.
import { createServer } from "vite";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { themes } from "../src/model.ts";
import { seed, backup, cases } from "./dialog-fixtures.mjs";
const server = await createServer({
  optimizeDeps: { entries: ["index.html"] },
  server: { host: "127.0.0.1", port: 0, hmr: false, watch: null },
  plugins: [
    {
      name: "dialog-fixtures",
      enforce: "pre",
      transform(code, id) {
        if (id.endsWith("/src/store.ts"))
          return code.replace(
            "data = initial();",
            "data = " + JSON.stringify(seed) + ";",
          );
        if (!id.endsWith("/src/main.tsx")) return;
        return code.replace(
          /<Navigation\b[^>]*\/>/,
          (navigation) =>
            navigation +
            '<button id="fixture" onClick={e=>open(JSON.parse(e.currentTarget.dataset.dialog))}>Open fixture</button>',
        );
      },
    },
  ],
});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ channel: "msedge", headless: true });
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    serviceWorkers: "block",
    reducedMotion: "reduce",
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(12000);
  p.setDefaultNavigationTimeout(90000);
  await p.goto(server.resolvedUrls.local[0]);
  const btn = (name) => p.getByRole("button", { name, exact: true }).first();
  const fixture = p.locator("#fixture"),
    dialog = p.locator("dialog[open]");
  await btn("Start").click({ timeout: 60000 });
  await btn("Today").click();
  const inspect = async (label) => {
    const check = await dialog.evaluate((el) => ({
      name: el.getAttribute("aria-label"),
      focused:
        el.contains(document.activeElement) && el !== document.activeElement,
      overflow: Math.max(
        el.scrollWidth - el.clientWidth,
        document.documentElement.scrollWidth - innerWidth,
      ),
      height: el.offsetHeight,
    }));
    assert.ok(check.name?.trim(), label);
    assert.ok(check.focused, label + " lacks first focus");
    assert.ok(
      check.overflow <= 1,
      label + " scrolls sideways by " + check.overflow,
    );
    assert.equal(check.height, 844, label);
  };
  const hints = new Map();
  for (const theme of themes) {
    await btn("Settings").click();
    await btn("Appearance").click();
    await btn(theme).click();
    await p
      .locator('.app[data-theme="' + theme + '"]')
      .waitFor()
      .catch(async (e) => {
        console.log(await dialog.innerText());
        throw e;
      });
    await p.keyboard.press("Escape");
    hints.set(
      theme,
      await p.evaluate(() => localStorage.getItem("stoic.background")),
    );
    for (const m of cases) {
      const label = theme + " " + JSON.stringify(m);
      await fixture.evaluate(
        (el, m) => (el.dataset.dialog = JSON.stringify(m)),
        m,
      );
      await fixture.press("Enter");
      await dialog.waitFor();
      if (m.type === "sounds" && m.text === "Settings")
        await dialog.locator(".sound-settings").waitFor();
      else if (m.type === "sounds" && m.text) await btn(m.text).click();
      if (m.id === "purge") await btn("Empty Trash").click();
      if (m.id === "restore") {
        await dialog.locator("input[type=file]").setInputFiles(backup);
        await btn("Restore backup").waitFor();
      }
      if (m.type === "settings") {
        for (const section of [
          "Appearance",
          "Focus screen",
          "Timer",
          "Sound",
          "Goals and days off",
          "Your data",
          "About",
        ]) {
          await dialog
            .getByRole("button", { name: section, exact: true })
            .click();
          await inspect(section);
          await btn("Back").click();
        }
      }
      await inspect(label);
      await p.keyboard.press("Escape");
      await dialog.waitFor({ state: "hidden" });
      assert.ok(
        await fixture.evaluate((el) => document.activeElement === el),
        label + " lost opener",
      );
    }
    console.log(theme, cases.length, "dialog cases passed");
  }
  await p.evaluate(
    () =>
      new Promise((resolve) => {
        const r = indexedDB.open("the-stoic");
        r.onsuccess = () => {
          const db = r.result,
            tx = db.transaction(["state", "backups"], "readwrite");
          tx.objectStore("state").put({ broken: true }, "main");
          tx.objectStore("backups").clear();
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
        };
      }),
  );
  for (const [theme, bg] of hints) {
    await p.evaluate((bg) => localStorage.setItem("stoic.background", bg), bg);
    await p.reload();
    await p.locator('.fallback[data-theme="' + theme + '"]').waitFor();
    const input = p.locator("input[type=file]");
    await input.focus();
    await input.setInputFiles(backup);
    await dialog.waitFor();
    await inspect(theme + " recovery");
    await p.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    assert.ok(await input.evaluate((el) => document.activeElement === el));
  }
  console.log("Recovery confirmation passed in all appearances");
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.close();
}
