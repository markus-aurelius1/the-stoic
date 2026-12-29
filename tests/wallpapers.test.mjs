import { test } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { initial, restoreData, scenes } from "../src/model.ts";
import {
  backdrops,
  catalogue,
  nextBackdrop,
  select,
} from "../src/wallpaper.ts";
import { landscapes, seasons, artURL, seasonOf } from "../src/seasons.ts";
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
  assert.deepEqual(Object.keys(scenes), [...catalogue, "custom"]);
  d.settings.scene = "custom";
  d.wallpapers.photo = "personal";
  for (const id of [...catalogue, "snowfall"]) {
    assert.equal(nextBackdrop(d), id);
    select(d, id);
  }
  assert.equal(d.wallpapers.recent.length, catalogue.length);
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

test("each season has four UHD photos, a study and an original print", async () => {
  const data = initial();
  data.wallpapers.pool = "Current season";
  for (const season of seasons) {
    const selection = landscapes.filter((s) => s.season === season);
    assert.equal(selection.length, 6);
    assert.equal(selection.filter((s) => s.room).length, 1);
    assert.equal(selection.filter((s) => s.kind === "Minimal").length, 1);
    for (const scene of selection) {
      select(data, scene.id);
      assert.equal(seasonOf(nextBackdrop(data)), season);
      const meta = await sharp("public" + artURL(scene)).metadata();
      assert(meta.width >= (scene.room ? 1600 : 3840));
      assert(meta.height >= (scene.room ? 900 : 2160));
      assert.equal(
        (await sharp("public" + artURL(scene, true)).metadata()).width,
        520,
      );
    }
  }
});
