// Regenerates docs/screenshots from invented demo data in a throwaway browser
// profile. No personal data or third-party video artwork. Build first.
import { chromium } from "playwright-core";
import { once } from "node:events";
import { mkdir } from "node:fs/promises";
process.argv[2] = "0";
const { server } = await import("../server.mjs");
if (!server.listening) await once(server, "listening");
await mkdir("docs/screenshots", { recursive: true });

const browser = await chromium.launch({
  channel: process.env.STOIC_BROWSER || "msedge",
  headless: true,
});
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    serviceWorkers: "block",
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  // A fixed afternoon keeps greetings and charts the same between runs.
  await page.clock.setFixedTime(new Date("2026-01-15T16:00:00"));
  await page.goto("http://127.0.0.1:" + server.address().port + "/");
  await page
    .getByRole("button", { name: "Today", exact: true })
    .first()
    .waitFor();
  await page.evaluate(async () => {
    const done = (request) =>
      new Promise((ok, no) => {
        request.onsuccess = () => ok(request.result);
        request.onerror = () => no(request.error);
      });
    const db = await done(indexedDB.open("the-stoic"));
    const read = () => db.transaction("state").objectStore("state").get("main");
    const data = await done(read());
    const lengths = [50, 25, 45, 30, 75, 25];
    for (let ago = 0; ago < 28; ago++) {
      const sessions = ago % 7 === 5 ? 0 : 2 + (ago % 3);
      for (let i = 0; i < sessions; i++) {
        const start = new Date(2026, 0, 15 - ago, 8 + i * 2, 10).getTime();
        const subject = data.subjects[(ago + i) % data.subjects.length];
        const id = crypto.randomUUID();
        data.entries.push({
          id,
          group: id,
          start,
          end: start + lengths[(ago * 3 + i) % lengths.length] * 60000,
          subject: subject.id,
          task: "",
          description: subject.name + " study block",
          notes: "",
          tags: "",
          kind: "Focus",
        });
      }
    }
    const tx = db.transaction("state", "readwrite");
    tx.objectStore("state").put(data, "main");
    await new Promise((ok) => (tx.oncomplete = ok));
    db.close();
  });
  await page.reload();

  const click = (name) =>
    page
      .getByRole("button", { name, exact: true })
      .filter({ visible: true })
      .first()
      .click();
  const shot = async (name) => {
    await page.waitForTimeout(900);
    await page.screenshot({
      path: `docs/screenshots/${name}.jpg`,
      quality: 85,
    });
    console.log(name);
  };
  for (const [name, file] of [
    ["Focus Studio", "focus-studio"],
    ["Today", "today"],
    ["Tasks", "tasks"],
    ["Calendar", "calendar"],
    ["Analytics", "analytics"],
  ]) {
    await click(name);
    await shot(file);
  }
  await click("Focus Studio");
  await click("Sound Studio");
  await shot("sound-studio");
  await page.keyboard.press("Escape");
  await click("Wallpapers");
  await shot("wallpapers");
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 390, height: 844 });
  await click("Open sidebar");
  await page
    .locator("dialog[open] nav")
    .getByRole("button", { name: "Today" })
    .click();
  await shot("phone-today");
} finally {
  await browser.close();
  server.close();
}
