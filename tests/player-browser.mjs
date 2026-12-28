// Use a disposable profile and an ephemeral loopback origin. Leave playback
// and account authentication to the user in the official YouTube UI.
import { chromium } from "playwright-core";
import { once } from "node:events";
import assert from "node:assert/strict";
const preview = process.argv.includes("--preview");
process.argv[2] = "0";
const { server } = await import("../server.mjs");
if (!server.listening) await once(server, "listening");
let browser;
try {
  browser = await chromium.launch({
    channel: process.env.STOIC_BROWSER || "msedge",
    headless: true,
  });
  const desktop = { width: 1440, height: 900 };
  const page = await browser.newPage({ viewport: desktop });
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const button = (name) =>
    page.getByRole("button", { name, exact: true }).first();
  const click = (name) => button(name).click();
  const player = page.locator(".yt-panel");
  const frame = player.locator("iframe");
  const dialog = page.locator("dialog[open]");
  const picture = async (name) => {
    if (!preview) return;
    await page.waitForTimeout(650);
    await page.screenshot({ path: "tmp/" + name + ".jpg", quality: 92 });
  };
  const drag = async (name, x, y) => {
    const box = await button(name).boundingBox();
    const sx = box.x + box.width / 2,
      sy = box.y + box.height / 2;
    await page.mouse.move(sx, sy);
    await page.mouse.down();
    await page.mouse.move(sx + x, sy + y, { steps: 12 });
    await page.mouse.up();
    await page.waitForTimeout(150);
  };
  const choose = async () => {
    await click("Sound");
    await click("Open Sound Studio");
    await click("Radio");
    await click("Listen to Lofi Girl");
    await frame.waitFor();
  };
  await page.goto("http://127.0.0.1:" + server.address().port + "/");
  await page.getByRole("button", { name: "Start", exact: true }).press("Enter");
  await choose();
  await page.waitForFunction(
    () =>
      document.querySelector(".yt-panel iframe")?.title !==
      "YouTube video player",
  );
  const original = await frame.elementHandle();
  const content = await original.contentFrame();
  let reloads = 0;
  page.on("framenavigated", (f) => {
    if (f === content) reloads++;
  });
  async function check() {
    assert.equal(await frame.count(), 1);
    assert(await original.evaluate((el) => el.isConnected));
    assert(!content.isDetached());
    assert.equal(reloads, 0, "YouTube navigated");
    const box = await frame.boundingBox();
    assert(box.width >= 200 && box.height >= 200, JSON.stringify(box));
    const p = await player.boundingBox(),
      view = page.viewportSize();
    assert(
      p.x >= 0 &&
        p.y >= 0 &&
        p.x + p.width <= view.width + 1 &&
        p.y + p.height <= view.height + 1,
      JSON.stringify({ p, view }),
    );
    assert(
      await frame.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return [
          [1, 1],
          [r.width - 1, 1],
          [1, r.height - 1],
          [r.width - 1, r.height - 1],
          [r.width / 2, r.height / 2],
        ].every(([x, y]) => document.elementFromPoint(r.x + x, r.y + y) === el);
      }),
      "obscured iframe",
    );
  }
  await check();
  await click("More radio options");
  await check();
  assert.equal(
    await player.getByRole("link", { name: "Sign in" }).getAttribute("href"),
    "https://www.youtube.com/signin",
  );
  await page.keyboard.press("Escape");
  await click("Start focus");
  await button("Pause").waitFor();
  await picture("player");
  for (const section of [
    "Today",
    "Tasks",
    "Calendar",
    "Progress",
    "Sessions",
    "Analytics",
    "Goals",
    "Achievements",
    /^Focus \d+:\d{2}/,
  ]) {
    await click(section);
    await check();
  }
  await button("Pause").waitFor();
  const initial = await player.boundingBox();
  await drag("Move radio player", -430, -230);
  const moved = await player.boundingBox();
  assert(
    Math.abs(initial.x - moved.x - 430) < 2 &&
      Math.abs(initial.y - moved.y - 230) < 2,
    JSON.stringify({ initial, moved }),
  );
  await drag("Resize radio player", 90, 22);
  const resized = await player.boundingBox();
  assert(
    Math.abs(resized.width - moved.width - 90) < 2,
    JSON.stringify({
      resized,
      moved,
      placement: await page.evaluate(() =>
        localStorage.getItem("stoic.youtube.layout"),
      ),
    }),
  );
  await check();
  await button("Move radio player").press("ArrowLeft");
  await button("Resize radio player").press("ArrowRight");
  const saved = await player.boundingBox();
  assert.equal(saved.width, resized.width + 12);
  assert.equal(saved.x, resized.x - 12);
  await click("Stations");
  await dialog.waitFor();
  await picture("player-stations");
  await check();
  await click("Ambience");
  await click("Mixer");
  await page.locator(".add-sound summary").click();
  await click("Toggle Pink noise");
  await click("Stop ambience");
  await check();
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  assert.deepEqual(await player.boundingBox(), saved);
  await button("Move radio player").press("Home");
  assert.deepEqual(await player.boundingBox(), initial);
  await click("Settings");

  await dialog.waitFor();
  await check();
  await click("Close");
  await check();
  for (const view of [
    { width: 1024, height: 768 },
    { width: 844, height: 390 },
    { width: 390, height: 844 },
    { width: 320, height: 660 },
  ]) {
    await page.setViewportSize(view);
    await page.waitForTimeout(200);
    await picture("player-" + view.width);
    await check();
    const clock = await page.locator(".studio .digits").boundingBox();
    const panel = await player.boundingBox();
    assert(
      clock.x + clock.width <= panel.x ||
        panel.y + panel.height <= clock.y ||
        clock.y + clock.height <= panel.y,
      JSON.stringify({ clock, panel }),
    );
    await click("Stations");
    await dialog.waitFor();
    await picture("stations-" + view.width);
    await check();
    const d = await dialog.boundingBox(),
      p = await player.boundingBox();
    assert(
      d.y >= p.y + p.height || d.x + d.width <= p.x,
      JSON.stringify({ d, p }),
    );
    assert(
      await page
        .locator(".sound-body")
        .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      "Station browser overflows at " + view.width,
    );
    await click("Close");
    await check();
    if (view.width === 390) {
      await click("More");
      await check();
      await click("Calendar");
      await check();
      await click("Tasks");
      await check();
      await click(/^Focus \d+:\d{2}/);
      await check();
    }
  }
  await page.setViewportSize(desktop);
  await page.waitForTimeout(200);
  await check();
  await drag("Move radio player", -62, -43);
  const last = await player.boundingBox();
  if (preview) {
    await click("More radio options");
    const [login] = await Promise.all([
      page.context().waitForEvent("page"),
      player.getByRole("link", { name: "Sign in" }).click(),
    ]);
    await login.waitForLoadState("domcontentloaded");
    console.log(
      "Sign-in destination",
      new URL(login.url()).origin,
      await login.title(),
    );
    await login.close();
    await page.bringToFront();
    await check();
  }
  await click("More radio options");
  await click("Reload radio player");
  await original.waitForElementState("hidden");
  await frame.waitFor();
  assert.deepEqual(await player.boundingBox(), last);
  await click("Close radio player");
  assert.equal(await frame.count(), 0);
  await page.reload();
  await choose();
  assert.deepEqual(await player.boundingBox(), last);
  await click("Stations");
  await click("Your music");
  await click("Play album");
  assert.equal(await frame.count(), 0);
  await click("Stop music");
  await click("Close");
  // Exercise a network failure before the IFrame API has ever been loaded
  // in this profile. No page modifications or replacement YouTube responses.
  const offline = await browser.newPage({ viewport: desktop });
  await offline.goto(page.url());
  await offline
    .getByRole("button", { name: "Start", exact: true })
    .press("Enter");
  const open = async (name) =>
    offline.getByRole("button", { name, exact: true }).first().click();
  await open("Sound");
  await open("Open Sound Studio");
  await open("Radio");
  await offline.context().setOffline(true);
  await open("Listen to Lofi Girl");
  await offline.locator(".yt-panel [role=alert]").waitFor();
  await open("More radio options");
  assert(await offline.getByLabel("Radio selection").isVisible());
  await offline.context().setOffline(false);
  await open("Reload radio player");
  await offline.locator(".yt-panel iframe").waitFor();
  await offline.locator(".yt-panel [role=alert]").waitFor({ state: "hidden" });
  await offline.close();
  assert.deepEqual(errors, []);
  console.log(
    "Passed station persistence across seven pages, timer, dialogs, drag, resize, keyboard, mobile, reload, layout recall and source handoff",
  );
} finally {
  await browser?.close();
  server.close();
}
