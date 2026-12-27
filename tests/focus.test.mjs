import { test } from "node:test";
import assert from "node:assert/strict";
import { clock } from "../src/model.ts";
import { numerals, parseTime, typedTime, editTime } from "../src/focusTime.ts";
test("Focus keeps both minute digits and drops only a leading hour zero", () => {
  for (const [s, value] of [
    [0, "00:00"],
    [3599, "59:59"],
    [3600, "1:00:00"],
    [36000, "10:00:00"],
    [86400, "24:00:00"],
  ])
    assert.equal(numerals(clock(s * 1000)), value);
});
test("Edit a selection from the right and cancel without applying", () => {
  let d = editTime("2500", "1", true);
  assert.equal(typedTime(d), "00:01");
  for (const key of "0500") d = editTime(d, key, false);
  assert.equal(typedTime(d), "1:05:00");
  assert.equal(parseTime(d), 65);
  assert.equal(editTime(d, "Escape", false), null);
  assert.equal(editTime(d, "Backspace", false), "1050");
  assert.equal(editTime(d, "Delete", true), "");
});
test("Typed timer preserves seconds within the existing range", () => {
  for (const d of [
    "",
    "0",
    "59",
    "160",
    "1x",
    "16000",
    "240001",
    "999999",
    "1000000",
  ])
    assert.equal(parseTime(d), undefined, d);
  for (const [d, n] of [
    ["100", 1],
    ["130", 1.5],
    ["9000", 90],
    ["240000", 1440],
  ])
    assert.equal(parseTime(d), n);
});
