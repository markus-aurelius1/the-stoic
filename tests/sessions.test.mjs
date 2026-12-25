import { test } from "node:test";
import assert from "node:assert/strict";
import {
  initial,
  uid,
  begin,
  finish,
  toggle,
  elapsed,
  live,
  endAt,
  midnight,
  add,
  verify,
  schema,
  count,
  total,
  kinds,
  blank,
  MIN,
  HOUR,
  clip,
  daily,
  day,
} from "../src/model.ts";
import {
  sessions,
  hours,
  completed,
  bySubject,
  order,
} from "../src/analysis.ts";

const lcg = (seed) => {
  let s = seed >>> 0;
  const next = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  return Object.assign(next, {
    int: (a, b) => a + Math.floor(next() * (b - a + 1)),
    pick: (list) => list[Math.floor(next() * list.length)],
    chance: (p) => next() < p,
  });
};
const base = Number(process.env.SESSIONS_SEED) || Date.now() % 2 ** 31;
const forAll = (name, runs, fn) =>
  test(name, () => {
    for (let i = 0; i < runs; i++) {
      const seed = (base + i * 7919) >>> 0;
      try {
        fn(lcg(seed), seed);
      } catch (e) {
        e.message = `${e.message}\n  seed ${seed} (SESSIONS_SEED=${seed} reproduces it as run 0)`;
        throw e;
      }
    }
  });

const origin = midnight("2026-03-02") + 9 * HOUR;
const step = (r) =>
  r.pick([0, 0, 1, r.int(1, 999), r.int(1, 30) * 1000, r.int(1, 40) * MIN]);

// Toggles stop once a Countdown reaches its limit, as the app finishes it then; resuming at the limit would leave a zero-length part.
function timerRun(r, d, from, { open = false } = {}) {
  const subject = r.pick(["", ...d.subjects.map((s) => s.id)]),
    mode = r.pick(["Stopwatch", "Countdown", "Pomodoro", "Flowtime"]);
  begin(d, from, {
    subject,
    mode,
    minutes: r.int(1, 60),
    kind: r.pick(kinds),
  });
  const t = d.timer,
    id = t.id,
    toggles = [];
  let now = from;
  for (let n = r.int(0, 8); n > 0; n--) {
    if (t.limit && elapsed(t, now) >= t.limit) break;
    now += step(r);
    toggle(d, now);
    toggles.push(now);
    assert.equal(d.timer.id, id);
  }
  now += step(r);
  if (t.limit && r.chance(0.3)) now = Math.max(now, endAt(t) + r.int(0, HOUR));
  const n = elapsed(t, now);
  if (!open) finish(d, now);
  return { id, from, toggles, at: now, n, limit: t.limit };
}
function timerRuns(r, d = initial(), runs = r.int(1, 5)) {
  const list = [];
  let at = origin + r.int(0, 20) * HOUR;
  for (let i = 0; i < runs; i++) {
    const run = timerRun(r, d, at, { open: i === runs - 1 && r.chance(0.3) });
    list.push(run);
    at = run.at + step(r);
  }
  return { d, runs: list };
}

const piece = (d, r, start, end, patch = {}) => ({
  ...blank,
  subject: r.pick(["", ...d.subjects.map((s) => s.id)]),
  kind: r.pick(kinds),
  ...(r.chance(0.2) ? { archived: true } : {}),
  start,
  end,
  id: uid(),
  group: uid(),
  ...patch,
});
function storedEntries(r, d = initial(), size = r.int(0, 12)) {
  let at = midnight(add("2026-03-02", r.int(0, 30))) + r.int(0, 23) * HOUR;
  for (let i = 0; i < size; i++) {
    const gap = r.chance(0.2) ? 0 : r.int(1, 120) * MIN,
      start = r.chance(0.2)
        ? midnight(add("2026-03-02", 40 + i)) - r.int(1, 30) * MIN
        : at + gap;
    if (start < at) continue;
    const end = start + r.int(1, 90) * MIN,
      prev = d.entries.at(-1),
      patch =
        prev && r.chance(0.35)
          ? {
              group: prev.group,
              ...(r.chance(0.7)
                ? { subject: prev.subject, kind: prev.kind }
                : {}),
            }
          : {};
    d.entries.push(piece(d, r, start, end, patch));
    at = end;
  }
  return d;
}

// Property 1: Bug Condition - one row per session with active time only
// **Validates: Requirements 2.1, 2.2, 2.5**
forAll("property 1: one row per session with active time only", 150, (r) => {
  const { d, runs } = timerRuns(r),
    list = sessions(d.entries),
    done = runs.filter((x) => (!d.timer || x.id !== d.timer.id) && x.n > 0);
  assert.equal(list.length, done.length);
  for (const x of done) {
    const found = list.filter((s) => s.group === x.id);
    assert.equal(found.length, 1);
    const [s] = found,
      segs = d.entries
        .filter((e) => e.group === x.id)
        .sort((a, b) => a.start - b.start);
    assert.equal(s.n, x.n);
    assert.equal(s.start, Math.min(...segs.map((e) => e.start)));
    assert.equal(s.end, Math.max(...segs.map((e) => e.end)));
    assert.equal(
      s.pauses,
      segs.slice(1).filter((e, i) => e.start > segs[i].end).length,
    );
    assert.deepEqual([...s.ids].sort(), segs.map((e) => e.id).sort());
  }
});
// Property 2: Bug Condition - pieces regroup within any range
// **Validates: Requirements 2.3, 3.6**
const edge = (r, d) => {
  const e = d.entries.length ? r.pick(d.entries) : null;
  return r.pick([
    () => (e ? r.int(e.start, e.end) : origin),
    () => midnight(add(day(e ? e.start : origin), r.int(-1, 1))),
    () => (e ? e.start : origin),
    () => (e ? e.end : origin) + r.int(-90, 90) * MIN,
  ])();
};
const shape = (list) =>
  list
    .map(({ key, n, pauses, start, end }) => ({ key, n, pauses, start, end }))
    .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
forAll("property 2: pieces regroup within any range", 150, (r) => {
  const d = storedEntries(r),
    rows = d.entries;
  for (let i = 0; i < 4; i++) {
    const x = edge(r, d),
      y = r.chance(0.8) ? edge(r, d) : x,
      [a, b] = x <= y ? [x, y] : [y, x],
      cut = clip(rows, a, b),
      list = sessions(cut),
      keys = list.map((s) => s.key);
    assert.equal(new Set(keys).size, keys.length);
    assert.equal(
      list.reduce((n, s) => n + s.n, 0),
      total(cut),
    );
  }
  const whole = shape(sessions(rows));
  assert.deepEqual(shape(sessions(Object.values(daily(rows)).flat())), whole);
  assert.deepEqual(shape(sessions(hours(rows).flat(2))), whole);
});
// Property 3: Bug Condition - running session is never listed
// **Validates: Requirements 2.4, 3.4**
forAll("property 3: running session is never listed", 150, (r) => {
  const g = r.chance(0.5) ? { d: storedEntries(r), runs: [] } : timerRuns(r),
    d = g.d;
  if (d.timer) finish(d, g.runs.at(-1).at);
  const last = Math.max(origin, ...d.entries.map((e) => e.end)),
    run = timerRun(r, d, last + step(r), { open: true }),
    now = run.at + (r.chance(0.5) ? 0 : step(r)),
    t = d.timer;
  assert.equal(t.id, run.id);
  const rows = [...d.entries, ...live(d, now)],
    list = completed(rows, d);
  assert.ok(list.every((e) => e.group !== t.id));
  assert.deepEqual(list, d.entries);
  assert.deepEqual(
    sessions(list).map((s) => s.group),
    sessions(d.entries).map((s) => s.group),
  );
  assert.equal(total(rows), total(d.entries) + elapsed(t, now));
});
// Property 4: Bug Condition - subject grouping partitions and conserves time
// **Validates: Requirements 2.6, 2.7**
forAll(
  "property 4: subject grouping partitions and conserves time",
  150,
  (r) => {
    const d = storedEntries(r),
      rows = d.entries,
      list = sessions(rows),
      sort = r.pick(["Longest", "Newest", "Oldest"]),
      out = bySubject(list, sort),
      sum = (items) => items.reduce((n, s) => n + s.n, 0);
    assert.equal(new Set(out.map((g) => g.key)).size, out.length);
    for (const s of list) {
      const homes = out.filter((g) => g.items.includes(s));
      assert.equal(homes.length, 1);
      assert.equal(homes[0].key, s.subject);
    }
    for (const g of out) {
      assert.ok(g.items.every((s) => s.subject === g.key));
      assert.equal(g.n, sum(g.items));
      assert.equal(
        g.items.length,
        list.filter((s) => s.subject === g.key).length,
      );
    }
    assert.equal(
      out.reduce((n, g) => n + g.items.length, 0),
      list.length,
    );
    assert.equal(
      out.reduce((n, g) => n + g.n, 0),
      total(rows),
    );
    const rank = (g) =>
      sort === "Longest"
        ? -g.n
        : sort === "Newest"
          ? -Math.max(...g.items.map((s) => s.start))
          : Math.min(...g.items.map((s) => s.start));
    for (let i = 1; i < out.length; i++)
      assert.ok(rank(out[i - 1]) <= rank(out[i]));
  },
);
// Property 5: Bug Condition - "Longest" orders sessions by active total
// **Validates: Requirements 2.10**
forAll('property 5: "Longest" orders sessions by active total', 150, (r) => {
  const list = sessions(storedEntries(r).entries),
    before = [...list];
  for (const [sort, rank] of [
    ["Longest", (s) => -s.n],
    ["Newest", (s) => -s.start],
    ["Oldest", (s) => s.start],
  ]) {
    const out = order(list, sort);
    assert.notEqual(out, list);
    assert.equal(out.length, list.length);
    assert.equal(new Set(out).size, list.length);
    assert.ok(out.every((s) => list.includes(s)));
    for (let i = 1; i < out.length; i++)
      assert.ok(rank(out[i - 1]) <= rank(out[i]));
    assert.deepEqual(list, before);
    assert.ok(list.every((s, i) => s === before[i]));
  }
});
test("bySubject keeps General as an empty key", () => {
  const d = initial(),
    r = lcg(2),
    s = d.subjects[0]?.id ?? "x";
  d.entries.push(
    piece(d, r, origin, origin + 10 * MIN, { subject: "" }),
    piece(d, r, origin + HOUR, origin + HOUR + 5 * MIN, { subject: s }),
  );
  const out = bySubject(sessions(d.entries), "Longest");
  assert.deepEqual(
    out.map((g) => [g.key, g.n, g.items.length]),
    [
      ["", 10 * MIN, 1],
      [s, 5 * MIN, 1],
    ],
  );
});
forAll("generated timer runs leave valid workspaces", 150, (r) => {
  const { d, runs } = timerRuns(r);
  verify(d, Math.max(...runs.map((x) => x.at)));
  schema.parse(d);
  const done = runs.filter((x) => !d.timer || x.id !== d.timer.id);
  assert.equal(count(d.entries), done.filter((x) => x.n > 0).length);
  for (const x of done) {
    const rows = d.entries.filter((e) => e.group === x.id);
    assert.equal(total(rows), x.n);
    if (x.limit) assert.ok(x.n <= x.limit);
  }
});
// Property 6: Preservation - timer transitions and stored data are unchanged
// **Validates: Requirements 3.1, 3.2, 3.5**
forAll(
  "property 6: timer transitions and stored data are unchanged",
  150,
  (r) => {
    const d = initial(),
      runs = [];
    let at = origin + r.int(0, 20) * HOUR;
    for (let i = r.int(1, 5); i > 0; i--) {
      const before = d.entries.length,
        run = timerRun(r, d, at, { open: i === 1 && r.chance(0.3) });
      runs.push(run);
      for (const e of d.entries.slice(before)) assert.equal(e.group, run.id);
      at = run.at + step(r);
    }
    verify(d, Math.max(...runs.map((x) => x.at)));
    schema.parse(d);
    const ids = new Set(runs.map((x) => x.id));
    assert.ok(d.entries.every((e) => ids.has(e.group)));
    assert.equal(count(d.entries), new Set(d.entries.map((e) => e.group)).size);
    assert.equal(
      count(d.entries),
      new Set(sessions(d.entries).map((s) => s.group)).size,
    );
  },
);
test("live totals include the open timer while running and while paused", () => {
  const d = initial(),
    t0 = origin;
  d.entries.push(piece(d, lcg(1), t0 - 2 * HOUR, t0 - HOUR));
  const stored = total(d.entries);
  begin(d, t0, { mode: "Stopwatch" });
  toggle(d, t0 + 10 * MIN);
  toggle(d, t0 + 15 * MIN);
  for (const [now, n] of [
    [t0 + 20 * MIN, 15 * MIN],
    [t0 + HOUR, 55 * MIN],
  ]) {
    assert.equal(elapsed(d.timer, now), n);
    assert.equal(total([...d.entries, ...live(d, now)]), stored + n);
  }
  toggle(d, t0 + HOUR);
  for (const now of [t0 + HOUR, t0 + 3 * HOUR]) {
    assert.equal(d.timer.from, 0);
    assert.equal(elapsed(d.timer, now), 55 * MIN);
    assert.equal(
      total([...d.entries, ...live(d, now)]),
      stored + elapsed(d.timer, now),
    );
  }
  assert.equal(total(d.entries), stored);
});
forAll("generated entry sets are valid", 150, (r) => {
  const d = storedEntries(r);
  verify(d, Date.parse("2100-01-01"));
  schema.parse(d);
  assert.ok(count(d.entries) <= d.entries.length);
});
test("generators reach the edge cases", () => {
  const seen = new Set();
  for (let seed = 1; seed <= 300; seed++) {
    const r = lcg(seed),
      { d, runs } = timerRuns(r);
    for (const x of runs) {
      const gaps = [x.from, ...x.toggles]
        .slice(1)
        .map((t, i) => t - [x.from, ...x.toggles][i]);
      if (gaps.includes(0)) seen.add("same-millisecond toggle");
      if (x.toggles.length > 1) seen.add("paused and resumed");
      if (x.limit && x.n === x.limit) seen.add("countdown limit");
      if (x.n === 0) seen.add("zero-length run");
    }
    if (d.timer) seen.add("open timer");
    const e = storedEntries(r);
    const day = (t) => new Date(t).toDateString();
    if (e.entries.some((x) => day(x.start) !== day(x.end - 1)))
      seen.add("midnight crossing");
    const groups = Object.groupBy(e.entries, (x) => x.group);
    for (const g of Object.values(groups)) {
      if (g.length > 1) seen.add("multi-piece group");
      if (new Set(g.map((x) => x.subject)).size > 1)
        seen.add("mixed subjects in a group");
    }
    if (new Set(e.entries.map((x) => x.kind)).size > 1) seen.add("mixed kinds");
    if (e.entries.some((x) => x.subject === "")) seen.add("General subject");
    if (e.entries.some((x) => x.subject !== "")) seen.add("named subject");
  }
  assert.deepEqual([...seen].sort(), [
    "General subject",
    "countdown limit",
    "midnight crossing",
    "mixed kinds",
    "mixed subjects in a group",
    "multi-piece group",
    "named subject",
    "open timer",
    "paused and resumed",
    "same-millisecond toggle",
    "zero-length run",
  ]);
});
