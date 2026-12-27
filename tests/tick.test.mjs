// node --test tick.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { renderTick, ticks } from "../src/tick.ts";
test("ticks are repeatable, seamless, quiet between beats and never clip", () => {
  for (const [name, t] of Object.entries(ticks)) {
    const a = renderTick(name),
      b = renderTick(name);
    assert.deepEqual(a.left, b.left);
    assert.equal(a.left.length, t.seconds * 44100);
    const peak = a.left.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    assert(
      peak <= t.gain + 1e-6 && peak > t.gain * 0.5,
      name + " peak " + peak,
    );
    // A beat starts on sample 0, so compare the join with the steepest step inside.
    let step = 0;
    for (let i = 1; i < a.left.length; i++)
      step = Math.max(step, Math.abs(a.left[i] - a.left[i - 1]));
    assert(Math.abs(a.left[0] - a.left.at(-1)) <= step, name + " seam");
    // Energy sits on the beats: the last fifth before each beat is near silent.
    const beat = 44100 / t.beats;
    let quiet = 0,
      all = 0;
    for (let i = 0; i < a.left.length; i++) {
      const e = a.left[i] ** 2;
      all += e;
      if ((i % beat) / beat > 0.8) quiet += e;
    }
    assert(quiet / all < 0.01, name + " tail " + quiet / all);
    const mean = a.left.reduce((m, v) => m + v, 0) / a.left.length;
    assert(Math.abs(mean) < 1e-3, name + " offset");
  }
});
