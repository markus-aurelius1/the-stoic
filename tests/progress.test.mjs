import { test } from "node:test";
import assert from "node:assert/strict";
import {
  openingSentence,
  seasonHeights,
  season,
  ridgePath,
} from "../src/analysis.ts";
import { HOUR, midnight, add } from "../src/model.ts";
const today = "2026-12-27";
function row(date, hours, kind = "Focus") {
  const start = midnight(date);
  return { start, end: start + hours * HOUR, kind };
}
test("weekly sentence handles no data and a first week", () => {
  assert.equal(
    openingSentence([], today),
    "You haven’t recorded any focus time this week.",
  );
  assert.equal(
    openingSentence([row(today, 1.5), row(add(today, -7), 2, "Break")], today),
    "You focused for 1 h 30 min this week.",
  );
});
test("weekly comparison describes less, equal and more without judgement", () => {
  for (const [n, phrase] of [
    [2, "2 h less than last week"],
    [4, "the same as last week"],
    [6, "2 h more than last week"],
  ])
    assert.equal(
      openingSentence([row(add(today, -7), 4), row(today, n)], today),
      "You focused for " + n + " h this week, " + phrase + ".",
    );
});
test("90 local days include today, split midnight and ignore breaks", () => {
  const days = season(
    [
      row(add(today, -90), 1),
      row(today, 2, "Break"),
      {
        start: midnight(today) - HOUR,
        end: midnight(today) + HOUR,
        kind: "Focus",
      },
    ],
    today,
  );
  assert.equal(days.length, 90);
  assert.equal(days.at(-1).k, today);
  assert.deepEqual(
    days.map((x) => x.n),
    [...Array(88).fill(0), HOUR, HOUR],
  );
});
test("ridge preserves empty days, peak ties and bounded smooth controls", () => {
  const empty = Array(90).fill(0);
  assert.deepEqual(seasonHeights(empty), Array(90).fill(1));
  const h = seasonHeights([...empty.slice(4), 2, 4, 0, 4]);
  assert.deepEqual(h.slice(-4), [50.5, 100, 1, 100]);
  assert.equal(
    ridgePath([1, 100, 1]),
    "M0 99 C0.5 99 0.5 0 1 0 C1.5 0 1.5 99 2 99",
  );
});
