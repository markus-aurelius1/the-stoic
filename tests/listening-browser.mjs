import { chromium } from "playwright-core";
import { once } from "node:events";
import assert from "node:assert/strict";
const preview = process.argv.includes("--preview");
process.argv[2] = "0";
const { server } = await import("../server.mjs");
if (!server.listening) await once(server, "listening");
const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  const p = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  p.setDefaultTimeout(12000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.addInitScript(() => {
    window.contexts = 0;
    window.AudioContext = class extends AudioContext {
      constructor(opts) {
        super(opts);
        window.contexts++;
      }
      createWaveShaper() {
        const a = super.createWaveShaper(),
          meter = this.createAnalyser();
        meter.fftSize = 16384;
        a.connect(meter);
        window.level = () => {
          const data = new Float32Array(meter.fftSize);
          meter.getFloatTimeDomainData(data);
          return data.reduce((p, x) => Math.max(p, Math.abs(x)), 0);
        };
        return a;
      }
    };
  });
  await p.goto("http://127.0.0.1:" + server.address().port + "/");
  const button = (name) => p.getByRole("button", { name, exact: true }).first();
  const click = (name) => button(name).click();
  await button("Start").press("Enter");
  await click("Study music");
  await p.locator(".records").waitFor();
  if (preview) {
    await p.waitForTimeout(500);
    await p.screenshot({
      path: "docs/screenshots/sound-studio.jpg",
      quality: 90,
    });
  }
  assert(
    await p
      .locator(".record > button:first-child")
      .first()
      .evaluate(
        (el) => parseFloat(getComputedStyle(el).borderBottomLeftRadius) < 5,
      ),
  );
  if (preview) {
    await browser.close();
    server.close();
    process.exit(0);
  }
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await p.context().setOffline(true);
  for (const name of ["Still Hours", "Driftwood", "Blue Silence"]) {
    await click("Play " + name);
    await p.waitForFunction(
      () => window.level?.() > 0.0005 && !document.querySelector(".spin"),
    );
    await p.waitForTimeout(1950);
    console.log(name, await p.evaluate(() => level()));
  }
  await click("Noise");
  await click("Toggle Pink noise");
  await click("Mixer");
  await click("Solo Pink noise");
  await click("Solo Pink noise");
  await click("Mute Pink noise");
  await click("Unmute Pink noise");
  await p.getByLabel("Mix name").fill("Pond");
  await click("Save mix");
  await p.waitForTimeout(650);
  await p.reload();
  await click("Study music");
  await button("Resume mix").waitFor();
  await click("Resume mix");
  await p.waitForFunction(() => window.level?.() > 0.001);
  await click("Ticking");
  await click("Preview Pendulum");
  await button("Stop preview Pendulum").waitFor();
  await click("Stop preview Pendulum");
  await click("Close");
  await click("Start focus");
  // The audio pauses with the timer and returns with it.
  await click("Pause");
  await p.waitForTimeout(1500);
  assert.equal(await p.evaluate(() => level()), 0);
  await click("Resume");
  await p.waitForFunction(() => window.level?.() > 0.001);
  await click("Pause audio");
  await p.waitForTimeout(1500);
  assert.equal(await p.evaluate(() => level()), 0);
  assert.equal(await p.evaluate(() => contexts), 1);
  assert.deepEqual(errors, []);
  console.log(
    "Offline worklet, layering, solo/mute, restoration, preview and independent transport passed",
  );
} finally {
  await browser.close();
  server.close();
}
