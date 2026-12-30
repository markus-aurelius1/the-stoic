import test from "node:test";
import assert from "node:assert/strict";
import { ink } from "../src/ink.ts";

test("lettering keeps the appearance's tone over a backdrop that suits it", () => {
  assert.deepEqual(ink(0.05, 0.2, "light"), { tone: "light", shade: 0 });
  assert.deepEqual(ink(0.8, 0.95, "dark"), { tone: "dark", shade: 0 });
});

test("lettering turns over a backdrop that does not", () => {
  assert.equal(ink(0.8, 0.95, "light").tone, "dark");
  assert.equal(ink(0.05, 0.2, "dark").tone, "light");
});

test("a picture with both extremes gets shade behind the lettering", () => {
  for (const home of ["light", "dark"]) {
    const { shade } = ink(0.1, 0.95, home);
    assert(shade > 0.3 && shade <= 0.85);
  }
});

test("large numerals need less shade than small text", () => {
  assert(ink(0.1, 0.9, "light", "large").shade < ink(0.1, 0.9, "light").shade);
});
