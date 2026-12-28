// Production integration tests use a temporary browser profile, loopback
// server and a fresh origin. No access to the user's timer or storage.
import { chromium } from "playwright-core";
import { once } from "node:events";
import assert from "node:assert/strict";
import { stations, scapes, groups, packs } from "../src/library.ts";
const radio = process.argv.includes("--radio");
process.argv[2] = "0";
const { server } = await import("../server.mjs");
if (!server.listening) await once(server, "listening");
let b;
try {
  b = await chromium.launch({
    channel: process.env.STOIC_BROWSER || "msedge",
    headless: true,
  });
  const c = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await c.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const button = (name) =>
    page.getByRole("button", { name, exact: true }).first();
  const click = (name) => button(name).click();
  // Hosted runners decode audio far slower than a desktop machine.
  const timeout = process.env.CI ? 60_000 : 18_000;
  const wait = async (fn) => {
    try {
      await page.waitForFunction(fn, undefined, { timeout });
    } catch (error) {
      console.log(
        "Audio state:",
        await page.evaluate(() => ({
          layers: window.layers,
          music: window.music,
          peak: window.peak?.(),
          notices: [...document.querySelectorAll(".audio-notice")].map(
            (el) => el.textContent,
          ),
        })),
      );
      throw error;
    }
  };
  await page.addInitScript(() => {
    window.layers = 0;
    window.started = 0;
    window.music = 0;
    window.AudioContext = class extends AudioContext {
      createBufferSource() {
        const source = super.createBufferSource();
        const start = source.start.bind(source);
        source.start = (...args) => {
          if (source.buffer.numberOfChannels !== 2)
            throw Error("Mono recording");
          start(...args);
          window.layers++;
          window.started++;
        };
        source.addEventListener("ended", () => window.layers--);
        return source;
      }
      createWaveShaper() {
        const shaper = super.createWaveShaper();
        const meter = this.createAnalyser();
        shaper.connect(meter);
        window.peak = () => {
          const samples = new Float32Array(meter.fftSize);
          meter.getFloatTimeDomainData(samples);
          return Math.max(...samples);
        };
        return shaper;
      }
    };
    window.Audio = class extends Audio {
      constructor() {
        super();
        this.addEventListener("play", () => window.music++);
        this.addEventListener("pause", () => window.music--);
      }
    };
  });
  await page.goto("http://127.0.0.1:" + server.address().port + "/");
  await page.getByRole("button", { name: "Start", exact: true }).press("Enter");
  await click("Sound");
  await click("Open Sound Studio");
  if (radio) {
    await click("Radio");
    const unavailable = [];
    for (const s of stations) {
      await click("Listen to " + s.name);
      if (s.external) {
        assert.equal(
          await page.locator(".external-radio a").first().getAttribute("href"),
          s.url,
        );
        console.log(s.name, "external");
        await click("Back to stations");
        continue;
      }
      // Wait for the official player to identify the selection, without
      // clicking Play, seeking, skipping ads or accessing the media stream.
      const choices = [
        "Main selection",
        ...(s.playlist
          ? ["Fallback playlist"]
          : s.alternates.map((_, i) => "Alternative " + (i + 1))),
      ];
      for (const choice of choices) {
        if (choice !== "Main selection") {
          const prior = await page.$(".yt-screen iframe");
          await click("More radio options");
          await page
            .getByLabel("Radio selection")
            .selectOption({ label: choice });
          if (prior) await prior.waitForElementState("hidden");
        }
        try {
          await wait(() => {
            const iframe = document.querySelector(".yt-screen iframe");
            return (
              document.querySelector(".yt-panel [role=alert]") ||
              (iframe?.title && iframe.title !== "YouTube video player")
            );
          });
          const status = await page
            .locator(".yt-panel [role=alert]")
            .allTextContents();
          if (status.length) throw Error(status.join(" "));
          const frame = page.locator(".yt-screen iframe");
          const rect = await frame.boundingBox();
          assert(rect.width >= 200 && rect.height >= 200);
          console.log(s.name, choice, await frame.getAttribute("title"));
        } catch (e) {
          unavailable.push([s.name, choice, e.message]);
        }
      }
      await click("Stations");
      await page.getByRole("dialog", { name: "Sound Studio" }).waitFor();
      await click("Close radio player");
      assert.equal(await page.locator("iframe").count(), 0);
    }
    assert.deepEqual(unavailable, []);
  } else {
    await click("Ambience");
    await click("Mixer");
    await page.locator(".add-sound summary").click();
    for (const name of groups.Noise) {
      await click("Toggle " + name);
      await wait(() => window.peak?.() > 0.001);
      await click("Clear");
      await page.waitForTimeout(1050);
      assert.equal(await page.evaluate(() => window.peak()), 0);
    }
    await click("Ambience");
    await click("Soundscapes");
    for (const s of scapes) {
      await click("Play " + s.name);
      await page.waitForFunction(
        (n) =>
          window.layers === n &&
          !document.querySelector(".spin") &&
          window.peak?.() > 0.00001,
        Object.keys(s.levels).length,
      );
      assert.equal(await page.locator(".audio-notice").count(), 0);
      console.log(s.name, await page.evaluate(() => window.peak()));
    }
    await click("Stop audio");
    await wait(() => !window.layers);
    await click("Sound settings and downloads");
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    for (let i = 0; i < packs.length; i++) {
      await click("Download");
      await page.waitForFunction(
        (n) =>
          [...document.querySelectorAll(".sound-settings button")].filter(
            (b) => b.innerText === "Remove",
          ).length === n,
        i + 1,
      );
    }
    await page.getByLabel("When focus starts").selectOption("rainy-cafe");
    await click("Ambience");
    await click("Soundscapes");
    await click("Favourite Rainy café");
    await click("Play The Rainy Library");
    await click("Edit mix");
    await page.getByLabel("Mix name").fill("Reading");
    await click("Save mix");
    await page.getByText("Mix saved", { exact: true }).first().waitFor();
    await c.setOffline(true);
    await page.reload();
    await click("Sound");
    await click("Open Sound Studio");
    await click("Saved");
    await page.getByText("Reading", { exact: true }).click();
    // "Reading" is the saved Rainy Library mix. A crossfade to another take adds
    // a source for a few seconds, so require at least one source per layer.
    await page.waitForFunction(
      (n) => window.layers >= n && window.peak?.() > 0.001,
      Object.keys(scapes[0].levels).length,
      { timeout },
    );
    await click("Favourites");
    assert(await button("Play Rainy café").isVisible());
    await click("Your music");
    await click("Play album");
    await wait(() => window.music === 1);
    await click("Close");
    await click("Start focus");
    await wait(() => window.layers === 3);
    await click("Today");
    await click("Settings");
    await click("About");
    await click("Workspace menu");
    await click("Sound Studio");
    await click("Ambience");
    await click("Soundscapes");
    assert(await button("Pause Rainy café").isVisible());
    assert.equal(await page.evaluate(() => window.music), 1);
    await page.setViewportSize({ width: 375, height: 812 });
    for (const name of [
      "Ambience",
      "Soundscapes",
      "Mixer",
      "Saved",
      "Radio",
      "Your music",
      "Ticking",
      "Alarm",
    ]) {
      await click(name);
      assert(
        await page.evaluate(
          () =>
            document.querySelector(".sound-body").scrollWidth <=
            document.querySelector(".sound-body").clientWidth,
        ),
      );
    }
    await click("Stop audio");
    await wait(() => !window.layers && window.peak() === 0);
    await click("Ambience");
    await click("Mixer");
    await page.locator(".add-sound summary").click();
    await click("Toggle Pencil writing");
    await wait(() => window.layers === 1);
    await page.waitForFunction(() => window.layers === 2, undefined, {
      timeout: 41000,
    });
    await wait(() => window.layers === 1);
    assert(await page.evaluate(() => window.peak() > 0 && window.peak() < 1));
    console.log(
      "Passed offline playback, mix recall, session preset and two-source crossfade",
    );
  }
  assert.deepEqual(errors, []);
} finally {
  await b?.close();
  server.close();
}
