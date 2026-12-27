import { test } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { initial, restoreData, scenes } from "../src/model.ts";
import { backdrops, nextBackdrop, select } from "../src/wallpaper.ts";
test("rotation cycles through drawn backdrops and honours favourites", () => {
  const d = initial();
  assert.deepEqual(backdrops, [
    "snowfall",
    "first",
    "wind",
    "lamp",
    "rain",
    "stars",
    "plain",
  ]);
  assert.deepEqual(Object.keys(scenes), [...backdrops, "custom"]);
  d.settings.scene = "custom";
  d.wallpapers.photo = "personal";
  for (const id of [...backdrops, "snowfall"]) {
    assert.equal(nextBackdrop(d), id);
    select(d, id);
  }
  assert.equal(d.wallpapers.recent.length, 7);
  assert.equal(d.wallpapers.photo, "personal");
  d.wallpapers.pool = "Favourites";
  assert.equal(nextBackdrop(d), undefined);
  d.wallpapers.liked = ["rain", "stars"];
  assert.equal(nextBackdrop(d), "rain");
  select(d, "rain");
  assert.equal(nextBackdrop(d), "stars");
  select(d, "stars");
  assert.equal(nextBackdrop(d), "rain");
});
test("both installation icons render the bundled SVG", async () => {
  for (const n of [192, 512]) {
    const pixels = await sharp("public/icon-" + n + ".png")
      .raw()
      .toBuffer();
    const svg = await sharp("public/icon.svg").resize(n, n).raw().toBuffer();
    assert.ok(svg.equals(pixels));
  }
});
test("Legacy settings get motion preferences without overwriting existing selections", () => {
  const d = initial();
  delete d.wallpapers;
  d.settings.scene = "rome";
  d.settings.motion = false;
  const saved = restoreData(d);
  assert.equal(saved.settings.scene, "snowfall");
  assert.equal(saved.settings.motion, false);
  assert.equal(saved.wallpapers.look.blur, 0);
  assert.equal(saved.wallpapers.look.fit, "Fill");
});
