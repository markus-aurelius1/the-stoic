import test from "node:test";
import assert from "node:assert/strict";
import {
  fit,
  resize,
  videoHeight,
  chromeHeight,
  gutter,
} from "../src/player-layout.ts";

test("A saved layout stays inside smaller windows with YouTube's minimum viewport", () => {
  const preference = { x: 1780, y: 900, width: 860 };
  for (const width of [230, 320, 375, 640, 1024, 1920]) {
    for (const height of [300, 400, 680, 1080]) {
      const view = { width, height };
      for (const p of [
        fit(view),
        fit(view, preference),
        fit(view, { x: -120, y: -15, width: 0 }),
      ]) {
        assert(p.x >= gutter && p.y >= gutter);
        assert(p.width >= 200 && videoHeight(p.width) >= 200);
        assert(p.x + p.width <= width - gutter);
        assert(p.y + videoHeight(p.width) + chromeHeight <= height - gutter);
        assert.deepEqual(fit(view, p), p);
      }
    }
  }
  assert.deepEqual(preference, { x: 1780, y: 900, width: 860 });
});
test("Resizing from an edge grows inward and respects the aspect ratio", () => {
  const view = { width: 1440, height: 900 };
  const start = fit(view);
  const bigger = resize(view, start, 240, 8);
  assert.equal(bigger.width, start.width + 240);
  assert.equal(bigger.x + bigger.width, view.width - gutter);
  assert.equal(
    bigger.y + videoHeight(bigger.width) + chromeHeight,
    view.height - gutter,
  );
  assert.equal(videoHeight(bigger.width), 360);
  assert.equal(resize(view, start, 0, 90).width, start.width + 160);
  assert.equal(resize(view, start, -5000, 0).width, 280);
});

test("The timer fits inside the original player chrome", () => {
  assert.equal(chromeHeight, 78);
  assert.deepEqual(
    [280, 348, 720].map((w) => videoHeight(w) + chromeHeight),
    [278, 278, 483],
  );
});
