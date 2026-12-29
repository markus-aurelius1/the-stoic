import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { movements } from "../src/model.ts";
import { scores } from "../src/library.ts";
import assets from "../src/acoustics.json" with { type: "json" };
function pcm(item) {
  const b = readFileSync("public" + item.file);
  assert.equal(createHash("sha256").update(b).digest("hex"), item.sha256);
  assert.equal(b.toString("ascii", 0, 4), "RIFF");
  const a = new Int16Array(b.buffer, b.byteOffset + 44, (b.length - 44) / 2);
  assert.equal(a.length, Math.round(b.readUInt32LE(24) * item.seconds));
  assert.equal(a[0], 0);
  assert.equal(a.at(-1), 0);
  return Float32Array.from(a, (x) => x / 32768);
}
test("All packaged clock loops have traceable CC0 sources, quiet seams and headroom", () => {
  assert.deepEqual(
    assets.clocks.map((x) => x.name),
    movements.slice(1),
  );
  assert.deepEqual(
    [...assets.clocks, ...assets.notes].map((t) => t.file.slice(7)).sort(),
    readdirSync("public/audio")
      .filter((n) => n.endsWith(".wav"))
      .sort(),
  );
  for (const c of assets.clocks) {
    assert.equal(c.license, "CC0-1.0");
    assert.match(c.url, /^https:\/\/freesound.org\/people\//);
    const a = pcm(c);
    const peak = a.reduce((p, v) => Math.max(p, Math.abs(v)), 0);
    assert(peak > 0.03 && peak < 0.6);
    assert(Math.abs(a.reduce((p, v) => p + v, 0) / a.length) < 0.0002);
  }
});
test("Audio rendering uses a bounded pool and varies after each phrase", async () => {
  let Renderer;
  globalThis.sampleRate = 22050;
  globalThis.AudioWorkletProcessor = class {
    port = {};
  };
  globalThis.registerProcessor = (_, ctor) => (Renderer = ctor);
  await import("../public/ensemble.js");
  const notes = assets.notes.map((n) => ({ ...n, samples: pcm(n) }));
  for (let mode = 0; mode < scores.length; mode++) {
    const r = new Renderer({ processorOptions: { mode, seed: 147, notes } });
    const buf = [[new Float32Array(128), new Float32Array(128)]];
    const t = performance.now();
    let peak = 0,
      sum = 0,
      silence = 0,
      longest = 0;
    const sections = new Set();
    for (let i = 0; i < Math.ceil((180 * sampleRate) / 128); i++) {
      assert(r.process(null, buf));
      let p = 0;
      for (let j = 0; j < 128; j++)
        p = Math.max(p, Math.abs(buf[0][0][j]), Math.abs(buf[0][1][j]));
      silence = p < 0.0001 ? silence + 128 : 0;
      longest = Math.max(longest, silence);
      peak = Math.max(p, peak);
      sum += p;
      if (i % 1000 === 999) {
        sections.add(sum.toFixed(4));
        sum = 0;
      }
    }
    console.log(scores[mode], {
      peak,
      maxQuietSeconds: longest / sampleRate,
      renderSeconds: (performance.now() - t) / 1000,
    });
    assert(peak > 0.01 && peak < 1);
    assert(longest / sampleRate < 8);
    assert(sections.size >= 30);
    assert.equal(r.voices.length, 24);
    r.port.onmessage({ data: "stop" });
    assert.equal(r.process(null, buf), false);
  }
});
