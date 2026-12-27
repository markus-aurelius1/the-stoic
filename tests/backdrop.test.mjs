import { test } from "node:test";
import assert from "node:assert/strict";
import { progress, amount } from "../src/backdrop.ts";
import { initial, begin, HOUR, restoreData, scenes } from "../src/model.ts";
import { scenes as drawn } from "../src/snow.ts";
test("amount follows the three prototype steps", () => {
  assert.deepEqual(["Light", "Medium", "Heavy"].map(amount), [0.2, 0.6, 1]);
});
test("bank follows whole seconds and clamps at the planned length or one hour", () => {
  const d = initial(),
    start = Date.now();
  assert.equal(progress(undefined, start), 0);
  begin(d, start);
  assert.equal(progress(d.timer, start + 999), 0);
  assert.equal(progress(d.timer, start + d.timer.limit / 2), 0.5);
  assert.equal(progress(d.timer, start + 2 * d.timer.limit), 1);
  d.timer.limit = 0;
  assert.equal(progress(d.timer, start + HOUR / 2), 0.5);
  assert.equal(progress(d.timer, start + 2 * HOUR), 1);
});
test("the seven rendered scenes and imported media survive restore", () => {
  const d = initial();
  assert.deepEqual(Object.keys(drawn), [
    "snowfall",
    "first",
    "wind",
    "lamp",
    "rain",
    "stars",
    "plain",
  ]);
  for (const id of [...Object.keys(drawn), "custom"]) {
    assert.ok(scenes[id]);
    d.settings.scene = id;
    assert.equal(restoreData(d).settings.scene, id);
  }
});
