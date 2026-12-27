// node --test quotes.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { build } from "../scripts/build-quotes.mjs";
import { createEngine, shuffle, steps, moodFor } from "../src/quotes.ts";
const tsv = readFileSync(
  new URL("../data/quote_sources.tsv", import.meta.url),
  "utf8",
);
const data = JSON.parse(
  readFileSync(new URL("../src/quotes.json", import.meta.url), "utf8"),
);
const deck = data.quotes.filter((q) => q.mood === "work");

test("the library is reproducible and complete", () => {
  assert.deepEqual(build(tsv), data);
  assert.equal(data.quotes.length, 1000);
  assert.equal(new Set(data.quotes.map((q) => q.id)).size, 1000);
  for (const q of data.quotes)
    assert(data.sources[q.source] && q.text && q.author);
  for (const q of data.quotes.filter((q) => q.mood))
    assert(q.text.length <= 125, q.text);
});
test("same seed and position, same quote, regardless of input order", () => {
  const a = createEngine(deck, "seed-1"),
    b = createEngine([...deck].reverse(), "seed-1");
  for (const p of [0, 1, 7, 79, 80, 81, 400]) assert.equal(a(p).id, b(p).id);
  const c = createEngine(deck, "seed-2");
  assert(
    Array.from({ length: 40 }, (_, i) => a(i).id !== c(i).id).filter(Boolean)
      .length > 30,
  );
});
test("every pass shows each quote once, with no early repeats or author clumps", () => {
  const moods = ["begin", "work", "rest", "done"].map((m) =>
    data.quotes.filter((q) => q.mood === m),
  );
  for (const pool of [...moods, data.quotes]) {
    const passes = [0, 1, 2].map((c) => shuffle(pool, "s", c));
    for (const p of passes)
      assert.equal(new Set(p.map((q) => q.id)).size, pool.length);
    const all = passes.flat(),
      keep = Math.min(20, Math.floor(pool.length / 3));
    let last = new Map(),
      nearest = Infinity;
    all.forEach((q, i) => {
      if (last.has(q.id)) nearest = Math.min(nearest, i - last.get(q.id));
      last.set(q.id, i);
    });
    assert(nearest >= keep, "repeat after " + nearest);
    const clumps = all.filter(
      (q, i) => i && all[i - 1].author === q.author,
    ).length;
    assert(
      clumps / all.length < 0.05,
      "adjacent authors " + clumps + "/" + all.length,
    );
  }
});
test("session steps and moods", () => {
  assert.equal(steps(0, 15), 0);
  assert.equal(steps(15 * 60000, 15), 1);
  assert.equal(steps(9e9, 0), 0);
  assert.equal(
    moodFor({ running: true, paused: false, kind: "Focus" }),
    "work",
  );
  assert.equal(
    moodFor({ running: true, paused: false, kind: "Break" }),
    "rest",
  );
  assert.equal(
    moodFor({ running: false, paused: true, kind: "Focus" }),
    "rest",
  );
  assert.equal(
    moodFor({ running: false, paused: false, kind: "Focus" }),
    "begin",
  );
});

test("focus subset and reference positions", () => {
  const focus = JSON.parse(
    readFileSync(new URL("../src/quotes-focus.json", import.meta.url), "utf8"),
  );
  assert.deepEqual(focus, {
    ...data,
    quotes: data.quotes.filter((q) => q.mood),
  });
  assert.deepEqual(
    ["begin", "work", "rest", "done"].map(
      (m) => focus.quotes.filter((q) => q.mood === m).length,
    ),
    [34, 80, 46, 25],
  );
  const get = createEngine(deck, "the-stoic");
  assert.deepEqual(
    [0, 1, 2, 79].map((i) => get(i).id),
    ["ecae694bde", "3c99c1d463", "dc3c5429f4", "4c7168f1bf"],
  );
});
