// Regenerates docs/screenshots from invented demo data in a throwaway browser
// profile. No personal data or third-party video artwork. Build first.
import { initial } from "../src/model.ts";
import { chromium } from "playwright-core";
import { once } from "node:events";
import { mkdir } from "node:fs/promises";
if (process.argv.includes("--windows")) {
  const pass =
    process.argv.find((x) => /^--pass=\d+$/.test(x))?.slice(7) ?? "1";
  const { checkRadio } = await import("../tests/pip-state.mjs");
  const { themes } = await import("../src/model.ts");
  process.argv[2] = "0";
  const { server } = await import("../server.mjs");
  if (!server.listening) await once(server, "listening");
  const browser = await chromium.launch({ channel: "msedge" });
  try {
    const url = "http://127.0.0.1:" + server.address().port;
    for (const desktop of [true, false]) {
      await checkRadio(
        browser,
        url,
        desktop,
        false,
        async (main, player, child) => {
          const click = (name, root = main) =>
            root.getByRole("button", { name, exact: true }).first().click();
          await main.emulateMedia({ reducedMotion: "reduce" });
          await click("Settings");
          for (const theme of themes) {
            await click(theme);
            await child
              .locator("html[data-theme=" + theme + "]")
              .waitFor({ state: "attached" });
            for (const [width, height] of [
              [1440, 900],
              [390, 844],
            ]) {
              await player.setViewportSize({ width, height });
              const base =
                "tmp/matrix-" +
                pass +
                "/" +
                theme +
                "-" +
                width +
                "/" +
                (desktop ? "desktop-radio" : "pip-radio");
              await player.screenshot({ path: base + ".jpg", quality: 90 });
              await click("More radio options", child);
              await player.screenshot({
                path: base + "-options.jpg",
                quality: 90,
              });
              await player.keyboard.press("Escape");
            }
          }
          await main.keyboard.press("Escape");
        },
      );
    }
  } finally {
    await browser.close();
    server.close();
  }
} else if (process.argv.includes("--matrix")) {
  const { matrix } = await import("./matrix.mjs");
  await matrix(process.argv.slice(2));
} else await demo();
async function demo() {
  process.argv[2] = "0";
  const { server } = await import("../server.mjs");
  if (!server.listening) await once(server, "listening");
  const output = process.env.STOIC_SCREENSHOTS || "docs/screenshots";
  await mkdir(output, { recursive: true });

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
      .getByRole("button", { name: "Start", exact: true })
      .first()
      .waitFor();
    await page.getByRole("button", { name: "Start", exact: true }).click();
    const data = initial();
    data.tasks.forEach((t) => (t.due = "2026-01-15"));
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
    const click = (name) =>
      page
        .getByRole("button", { name, exact: true })
        .filter({ visible: true })
        .first()
        .click();
    for (const label of ["Settings", "Your data", "Data and storage"])
      await click(label);
    await page.locator("dialog input[type=file]").setInputFiles({
      name: "demo.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(data)),
    });
    await Promise.all([page.waitForEvent("load"), click("Restore backup")]);
    const shot = async (name) => {
      await page.waitForTimeout(900);
      await page.screenshot({
        path: `${output}/${name}.jpg`,
        quality: 85,
      });
      console.log(name);
    };
    for (const [name, file] of [
      ["Focus", "focus-studio"],
      ["Today", "today"],
      ["Tasks", "tasks"],
      ["Calendar", "calendar"],
      ["Progress", "analytics"],
    ]) {
      await click(name);
      await shot(file);
    }
    for (const name of ["Sessions", "Analytics", "Goals", "Achievements"]) {
      await click(name);
      await shot(name.toLowerCase() + "-desktop");
      await page.setViewportSize({ width: 390, height: 844 });
      await shot(name.toLowerCase() + "-phone");
      await page.setViewportSize({ width: 1440, height: 900 });
    }
    await click("Analytics");
    await page.locator(".atlas").scrollIntoViewIfNeeded();
    await page.locator(".wheelIndex button").first().click();
    await page
      .locator(".atlas")
      .evaluate((el) => el.scrollIntoView({ block: "center" }));
    await page.mouse.move(1, 1);
    await shot("subject-distribution");
    await click("Focus");
    await click("Sound");
    await shot("sound-studio");
    await page.keyboard.press("Escape");
    await click("Backdrop");
    await click("Spring");
    await page.locator(".scene-feature [data-ready]").waitFor();
    await shot("wallpapers");
    await page.keyboard.press("Escape");
    await page.setViewportSize({ width: 390, height: 844 });
    await click("Today");
    await shot("phone-today");
  } finally {
    await browser.close();
    server.close();
  }
}
