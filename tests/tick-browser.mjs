import { chromium } from "playwright-core";
import { once } from "node:events";
import assert from "node:assert/strict";
process.argv[2] = "0";
const { server } = await import("../server.mjs");
if (!server.listening) await once(server, "listening");
const b = await chromium.launch({
  channel: process.env.STOIC_BROWSER || "msedge",
  headless: true,
});
try {
  const c = await b.newContext();
  await c.addInitScript(() => {
    window.starts = 0;
    window.AudioContext = class extends AudioContext {
      constructor(opts) {
        super(opts);
        window.audio = this;
        const meter = (window.meter = this.createAnalyser());
        meter.fftSize = 32768;
        const connect = WaveShaperNode.prototype.connect;
        WaveShaperNode.prototype.connect = function (dest, ...args) {
          if (dest === meter.context.destination) connect.call(this, meter);
          return connect.call(this, dest, ...args);
        };
      }
      createBufferSource() {
        const s = super.createBufferSource();
        const start = s.start.bind(s);
        s.start = (...args) => {
          window.starts++;
          start(...args);
        };
        return s;
      }
    };
  });
  const page = await c.newPage();
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  await page.goto("http://127.0.0.1:" + server.address().port + "/");
  await page.getByRole("button", { name: "Start", exact: true }).press("Enter");
  await click("Start focus");
  await click("Sound");
  await click("Ticking");
  await click("Mantel clock");
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => window.starts);
  await page.evaluate(() => {
    window.edges = [];
    new MutationObserver(() => edges.push(performance.now())).observe(
      document.querySelector("[role=timer]"),
      { attributes: true, attributeFilter: ["aria-label"] },
    );
    window.measure = () => {
      const data = new Float32Array(meter.fftSize);
      meter.getFloatTimeDomainData(data);
      const time = audio.currentTime;
      const i = data.findIndex((v) => Math.abs(v) > 0.002);
      const beat = time + (i - data.length) / audio.sampleRate;
      const stamp = audio.getOutputTimestamp();
      const output = stamp.performanceTime + 1000 * (beat - stamp.contextTime);
      return {
        i,
        delta: output - edges.at(-1),
        beat,
        output,
        edge: edges.at(-1),
        starts,
        hidden: document.hidden,
        latency: audio.outputLatency,
        base: audio.baseLatency,
      };
    };
  });
  async function measure() {
    const sample = await page.evaluate(async () => {
      const start = performance.now();
      // Measure a full-strength beat after the output buffer and fade-in.
      const settled =
        start + 1000 * (audio.baseLatency + audio.outputLatency) + 500;
      while (!(edges.at(-1) > settled)) {
        if (performance.now() - start > 5000)
          throw Error("Timer did not advance");
        await new Promise((r) => setTimeout(r, 40));
      }
      // Read the same attack three times. A render quantum can advance
      // between reading the analyser and sampling currentTime.
      const readings = [];
      for (let n = 0; n < 3; n++) {
        await new Promise((r) => setTimeout(r, 75));
        readings.push(measure());
      }
      if (readings.some((r) => r.i < 0))
        throw Error("No tick at the displayed change");
      return readings.sort((a, b) => a.output - b.output)[1];
    });
    console.log(sample);
    assert(sample.i >= 0);
    assert(Math.abs(sample.delta) <= 15, "beat offset " + sample.delta);
    return sample;
  }
  await measure();
  await click("Pause");
  await page.waitForTimeout(850);
  assert.equal(await page.evaluate(() => measure().i), -1);
  await click("Resume");
  await page.waitForFunction(() => window.starts >= 2);
  await measure();
  const previous = await page.evaluate(() => window.starts);
  await page.evaluate(() => audio.suspend());
  await page.waitForTimeout(350);
  await page.evaluate(() => audio.resume());
  await page.waitForFunction((n) => window.starts > n, previous);
  await measure();
  const other = await c.newPage();
  await other.bringToFront();
  await other.goto(page.url());
  await other
    .getByRole("button", { name: "Pause", exact: true })
    .first()
    .waitFor();
  await other.mouse.click(20, 300);
  await page.waitForTimeout(700);
  assert.equal(await other.evaluate(() => window.starts), 0);

  await page.close();
  await other.waitForFunction(() => window.starts > 0);
  console.log("Passed single-tab ticking and handover");
} finally {
  await b.close();
  server.close();
}
