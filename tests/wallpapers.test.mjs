import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import sharp from "sharp";
import catalog from "../src/wallpapers.json" with { type: "json" };
import { initial, restoreData } from "../src/model.ts";
import { scapes } from "../src/library.ts";
test("Original wallpapers decode at every tier with unique visuals and animated companions", async () => {
  const hashes = new Set(),
    signatures = [];
  for (const wall of catalog.items) {
    const root = "public/walls/" + wall.id;
    assert(scapes.some((s) => s.id === wall.sound));
    assert(!hashes.has(wall.hash));
    hashes.add(wall.hash);
    for (const [suffix, width, height, bytes] of [
      ["", wall.w, wall.h, wall.bytes],
      ["-m", 2880, 1620, wall.medium],
      ["-t", 800, 450],
    ]) {
      const image = await readFile(root + suffix + ".webp");
      const src = sharp(image, { failOn: "warning" });
      const info = await src.metadata();
      assert.equal(info.width, width);
      assert.equal(info.height, height);
      if (bytes) assert.equal(image.length, bytes);
      if (!suffix)
        assert.equal(
          createHash("sha256").update(image).digest("hex"),
          wall.hash,
        );
      const pixels = await src
        .resize(32, 18, { fastShrinkOnLoad: false })
        .removeAlpha()
        .raw()
        .toBuffer();
      if (!suffix) {
        for (const earlier of signatures) {
          const delta =
            pixels.reduce((n, v, i) => n + Math.abs(v - earlier[i]), 0) /
            pixels.length;
          assert(delta > 12, "Check near duplicate " + wall.name);
        }
        signatures.push(pixels);
      }
    }
    for (const mode of ["live", "still"]) {
      const svg = await readFile(root + "-" + mode + ".svg");
      assert.equal(svg.includes("@keyframes blink"), mode === "live");
      assert((await sharp(svg).png().toBuffer()).length > 2000);
    }
  }
  assert.equal(hashes.size, 12);
  assert(catalog.items.some((w) => w.starter));
});
test("Legacy settings get motion preferences without overwriting existing selections", () => {
  const d = initial();
  delete d.wallpapers;
  d.settings.scene = "rome";
  d.settings.motion = false;
  const saved = restoreData(d);
  assert.equal(saved.settings.scene, "rome");
  assert.equal(saved.settings.motion, false);
  assert.equal(saved.wallpapers.look.blur, 0);
  assert.equal(saved.wallpapers.look.fit, "Fill");
});
