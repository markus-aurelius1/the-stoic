// Separate, network-isolated test of the app's playback commands.
// The live embed readiness test never asks YouTube to play a video.
import assert from "node:assert/strict";

export async function checkHandoff(browser, url) {
  const ctx = await browser.newContext();
  try {
    const origin = new URL(url).origin;
    await ctx.route("**/*", (route) =>
      new URL(route.request().url()).origin === origin
        ? route.continue()
        : route.abort(),
    );
    await ctx.addInitScript((allowed) => {
      if (location.origin !== allowed) return;
      window.YT = {
        Player: class {
          state = -1;
          volume = 100;
          muted = false;
          constructor(el, { events }) {
            window.testAudio = this;
            this.events = events;
            this.time = Number(new URL(el.src).searchParams.get("start"));
            queueMicrotask(() => events.onReady());
          }
          getCurrentTime() {
            return this.time;
          }
          getPlayerState() {
            return this.state;
          }
          getVolume() {
            return this.volume;
          }
          isMuted() {
            return this.muted;
          }
          setVolume(v) {
            this.volume = v;
          }
          mute() {
            this.muted = true;
          }
          pauseVideo() {
            this.state = 2;
          }
          playVideo() {
            this.state = 1;
            this.events.onStateChange({ data: 1 });
          }
          destroy() {
            this.state = 0;
          }
        },
      };
      window.testHidden = (hidden) => {
        Object.defineProperty(document, "hidden", {
          value: hidden,
          configurable: true,
        });
        document.dispatchEvent(new Event("visibilitychange"));
      };
    }, origin);
    const p = await ctx.newPage();
    p.setDefaultTimeout(16000);
    await p.goto(url);
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).first().click();
    await click("Sound");
    await click("Open Sound Studio");
    await click("Radio");
    await click("Listen to College Music");
    await p.waitForFunction(() => !!window.testAudio);
    await p.evaluate(() => {
      window.testAudio.time = 127;
      window.testAudio.volume = 35;
      window.testAudio.mute();
      window.testAudio.state = 1;
    });
    await click("Open radio in Picture-in-Picture");
    await p.waitForFunction(
      () =>
        documentPictureInPicture.window?.document.querySelector("iframe")
          ?.contentWindow.testAudio?.state === 1,
      undefined,
      { polling: 100 },
    );
    const observed = await p.evaluate(() => {
      const child =
        documentPictureInPicture.window.document.querySelector(
          "iframe",
        ).contentWindow;
      const audio = child.testAudio;
      window.testHidden(true);
      const playing = audio.state;
      child.testHidden(true);
      return {
        playing,
        paused: audio.state,
        old: window.testAudio.state,
        volume: audio.volume,
        muted: audio.muted,
        time: audio.time,
      };
    });
    assert.deepEqual(observed, {
      playing: 1,
      paused: 2,
      old: 0,
      volume: 35,
      muted: true,
      time: 127,
    });
    console.log(
      "Passed isolated handoff, hidden main document and hidden player pause checks",
    );
  } finally {
    await ctx.close();
  }
}
