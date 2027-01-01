import { test } from "node:test";
import assert from "node:assert/strict";
import {
  add,
  initial,
  blank,
  HOUR,
  midnight,
  mockSchema,
} from "../src/model.ts";
import {
  analysis,
  bands,
  calculate,
  contour,
  fit,
  fixed,
  form,
  insights,
  movement,
  ordered,
  pct,
  plotData,
  pool,
  revise,
  routes,
  scenarios,
  scored,
  subjects,
  suggestions,
  sweetSpot,
} from "../src/mocks.ts";

const today = "2026-06-30";
let id = 0;
const mock = (attempted, correct, extra = {}) => ({
  id: String(++id),
  at: id,
  name: "Vision FLT " + id,
  date: today,
  paper: "GS",
  type: "FLT/PYQ",
  subjects: [],
  total: 100,
  attempted,
  correct,
  ...extra,
});
const point = (a, c, o) => scored(mock(a, c, o));
const section = (name, a, c, extra = {}) =>
  point(a, c, { type: "Sectional", subjects: [name], ...extra });
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + " ≠ " + b);
const stats = (mocks, paper = "GS") =>
  analysis({ ...initial(), mocks }, paper, today, 0);
const ids = (mocks, paper) => insights(stats(mocks, paper)).map((x) => x.id);

test("exact UPSC marks, zero attempts, penalties and negative chart domain", () => {
  for (const [a, c, paper, expected] of [
    [80, 50, "GS", "80.00"],
    [70, 42, "GS", "65.33"],
    [10, 2, "GS", "-1.33"],
    [50, 35, "CSAT", "75.00"],
  ]) {
    const m = point(a, c, { paper });
    assert.equal(fixed(m.marks), expected);
    close(contour(m.scaled, m.x), m.accuracy);
  }
  const zero = point(0, 0),
    m = point(80, 50);
  assert.equal(pct(zero.accuracy), "—");
  assert.equal(pool([zero]).accuracy, null);
  assert.equal(movement(zero, m).split, null);
  assert.equal(movement(m, zero).change, -80);
  assert.equal(m.penalty, 20);
  assert.equal(fixed(m.skip), "0.67");
  assert.equal(fixed(m.fix), "2.67");
  assert.equal(plotData(stats([point(90, 0)]), "trend").yticks[0], -60);
  assert.equal(scenarios(zero)[0].gains[2], null);
  assert.deepEqual(
    scenarios(point(98, 50)).map((x) => x.n),
    [2],
  );
  assert.deepEqual(scenarios(point(100, 50)), []);
  close(scenarios(m)[1].gains[0], 20 / 9);
  close(scenarios(m)[0].gains[1], 10 / 3);
});
test("change components, comparable sizes, pooled counts and routes", () => {
  const a = point(70, 42),
    b = point(80, 50);
  const { change, split } = movement(a, b);
  assert.deepEqual([change, split.attempts, split.accuracy].map(fixed), [
    "14.67",
    "9.67",
    "5.00",
  ]);
  close(split.attempts + split.accuracy, change);
  const c = point(40, 25, { total: 50 });
  close(movement(b, c).change, 0);
  assert.equal(movement(a, point(70, 42, { paper: "CSAT" })), null);
  assert.equal(pool([a, c]).accuracy, 67 / 110);
  assert.deepEqual(routes(100, [b]), {
    attempts: 100,
    same: 80,
    correct: 58,
    accuracy: 0.625,
  });
  assert.deepEqual(routes(100, [c]), routes(100, [b]));
  assert.equal(routes(101, [b]).attempts, null);
  assert.equal(routes(200, [b]).correct, null);
  assert.equal(routes(1, [point(80, 20)]).attempts, null);
  assert.equal(routes(1, [point(80, 21)]).attempts, 30);
  assert.equal(routes(100, [point(0, 0)]).attempts, null);
});
test("entry constraints, source of truth, name and paper defaults", () => {
  for (const attempt of ["70", "80"]) {
    const a = calculate("GS", "100", attempt, "correct", "42"),
      b = calculate("GS", "100", attempt, "incorrect", "28");
    assert.equal(+a.incorrect, +attempt - 42);
    assert.equal(+b.correct, +attempt - 28);
  }
  for (const s of ["0", "301", "3.5", "-1", "1e2", " "])
    assert.equal(calculate("GS", s, "0", "correct", "0").live, null);
  for (const n of ["1", "300"])
    assert.equal(calculate("GS", n, "0", "incorrect", "0").live.marks, 0);
  assert.ok(calculate("GS", "100", "80", "incorrect", "81").errors.incorrect);
  const a = mock(80, 50, { name: " Vision FLT 12 " }),
    b = mock(40, 21, {
      total: 50,
      type: "Sectional",
      subjects: [" Economy ", "Polity", "POLITY"],
    });
  const rows = revise(revise([], today, undefined, a), today, undefined, b);
  assert.deepEqual(rows[1].subjects, ["Economy", "Polity"]);
  assert.equal(
    suggestions(rows, "GS", "Sectional", ["polity", "Economy"]).total,
    "50",
  );
  assert.equal(suggestions(rows, "GS", "Sectional", ["Economy"]).total, "");
  assert.equal(suggestions(rows, "GS", "FLT/PYQ", []).name, "Vision FLT 13");
  assert.equal(suggestions(rows, "CSAT", "FLT/PYQ", []).total, "80");
  for (const bad of [
    { name: " " },
    { total: 301 },
    { correct: 81 },
    { correct: -1 },
    { attempted: 101 },
    { attempted: 50.5 },
    { type: "Sectional" },
    { subjects: ["Polity"] },
    { date: "2026-02-29" },
    { date: add(today, 1) },
  ])
    assert.throws(() => revise(rows, today, undefined, { ...a, ...bad }));
  assert.throws(() => revise(rows, today, a));
  assert.deepEqual(
    Object.keys(mockSchema.parse(scored(a))).sort(),
    Object.keys(a).sort(),
  );
});
test("backdating, form, history limits and paper isolation", () => {
  const a = mock(90, 68),
    b = mock(70, 42, { date: add(today, -1) }),
    c = mock(80, 50);
  const rows = [a, b, mock(80, 80, { paper: "CSAT" }), c];
  assert.deepEqual(ordered(rows, "GS"), [b, a, c]);
  const s = stats(rows);
  assert.equal(s.previous.id, a.id);
  assert.equal(s.fullForm.median, 80);
  assert.equal(s.fullForm.rolling[1], null);
  close(s.fullForm.rolling[2], s.full.reduce((n, m) => n + m.scaled, 0) / 3);
  const f = form([
    point(10, 0),
    ...Array.from({ length: 5 }, () => point(80, 50)),
  ]);
  assert.equal(f.low, 80);
  assert.equal(f.cleared, 5);
  assert.equal(
    analysis(
      { ...initial(), mocks: [mock(1, 1, { date: add(today, -30) })] },
      "GS",
      today,
      30,
    ),
    null,
  );
});
test("adjusted rank, sampling limits, direction, combined tests and matching Focus", () => {
  const a = section("Polity", 60, 45),
    b = section("Economy", 60, 33),
    c = section("Environment", 20, 18),
    d = section("X", 90, 0, { subjects: ["Economy", "Polity"] });
  const ranked = subjects([a, b, c, d], today);
  assert.equal(ranked.strongest.name, "Polity");
  assert.equal(ranked.weakest.name, "Economy");
  assert.equal(ranked.list[2].ranked, false);
  assert.deepEqual(ranked.combined, [d]);
  close(ranked.strongest.adjusted, (45 + (20 * 96) / 140) / 80);
  assert.ok(!subjects([a, section("X", 29, 0)], today).enough);
  assert.ok(subjects([a, section("X", 30, 0)], today).enough);
  assert.equal(subjects([a, section("X", 60, 42)], today).weakest, null);
  assert.equal(subjects([a, section("X", 60, 41)], today).weakest.name, "X");
  const data = initial();
  data.subjects[0].name = "Po-lit.y";
  data.mocks = [a, section("polity", 20, 10)];
  const start = midnight(add(today, -29));
  data.entries = [
    {
      ...blank,
      subject: data.subjects[0].id,
      start: start - HOUR,
      end: start + 2 * HOUR,
    },
  ];
  const row = analysis(data, "GS", today, 0).bySubject.list[0];
  assert.equal(row.direction, -0.25);
  assert.equal(row.hours, 2);
});
test("best attempt band only with two supported groups", () => {
  const list = [
    point(70, 45),
    point(79, 52),
    point(35, 23, { total: 50 }),
    point(80, 39),
    point(85, 43),
  ];
  assert.equal(bands(list).best, null);
  assert.equal(bands([...list, point(88, 43), point(100, 100)]).best.lo, 70);
});
const curve = [45, 56, 65, 72, 77, 80, 81, 80].map((c, i) =>
  point(60 + 20 * i, c, { total: 200 }),
);
test("weighted, bounded sweet spot, eight mocks, 12 points of spread, latest twenty only", () => {
  const f = fit(curve),
    s = sweetSpot(curve);
  close(f.b1, 0.9);
  close(f.b2, -0.5);
  close(s.optimum, 130);
  assert.deepEqual(s.range, [128, 132]);
  assert.equal(sweetSpot(curve.slice(1)).kind, "more");
  const spread = (n) =>
    Array.from({ length: 8 }, (_, i) => point(i ? 60 : 60 + n, 40));
  assert.equal(sweetSpot(spread(11)).kind, "span");
  assert.notEqual(sweetSpot(spread(12)).kind, "span");
  assert.equal(sweetSpot([curve[7], ...Array(20).fill(curve[0])]).kind, "span");
  const up = sweetSpot(
    curve.map((m) => point(m.attempted, m.attempted * 0.8, { total: 200 })),
  );
  assert.equal(up.kind, "rising");
  assert.equal(up.optimum, undefined);
  const unstable = sweetSpot([
    ...curve.slice(0, 7),
    point(200, 110, { total: 200 }),
  ]);
  assert.equal(unstable.kind, "early");
  assert.equal(unstable.range, undefined);
  const uniform = fit([...curve, point(60, 36)]);
  const weighted = fit([...curve, point(120, 72, { total: 200 })]);
  close(
    uniform.b2,
    fit([...curve, point(30, 18, { total: 50 }), point(30, 18, { total: 50 })])
      .b2,
  );
  assert.notEqual(weighted.b2, uniform.b2);
});
test("insights require an eight-point gap, 100 attempts per side and 30 days away", () => {
  const gap = (a, c) =>
    ids([section("A", 100, 70), point(a, c)]).includes("gap");
  assert.ok(!gap(99, 50));
  assert.ok(!gap(100, 63));
  assert.ok(gap(100, 62));
  assert.ok(!ids([point(100, 50), section("A", 99, 70)]).includes("gap"));
  const stale = (n) =>
    ids([section("A", 30, 20, { date: add(today, -n) })]).includes("stale");
  assert.ok(!stale(29));
  assert.ok(stale(30));
  assert.ok(ids([point(75, 60), point(80, 50)]).includes("over"));
  assert.ok(ids([point(60, 50)]).includes("under"));
  const csat = (c) => ids([point(80, c, { paper: "CSAT", total: 80 })], "CSAT");
  assert.ok(csat(42).includes("margin"));
  assert.ok(!csat(43).includes("margin"));
  const items = insights(stats([point(70, 42), point(80, 50)]));
  assert.equal(new Set(items.map((x) => x.id)).size, items.length);
  assert.ok(items.every((x) => /\d/.test(x.title + x.detail + x.evidence)));
  assert.ok(items.some((x) => x.id === "change" && x.title.includes("best")));
});

test("leave-one-out uncertainty at 15%, non-concave refits and optima outside the sample", () => {
  const shifted = (j, change) =>
    curve.map((m, i) =>
      i === j ? scored({ ...m, correct: m.correct + change }) : m,
    );
  const stable = sweetSpot(shifted(0, -23));
  assert.equal(stable.range[1] - stable.range[0], 30);
  assert.equal(sweetSpot(shifted(1, -24)).kind, "early");
  const rows = Array.from({ length: 8 }, (_, i) =>
    point(30 + i * 10, 15 + i * 5),
  );
  const unstable = [...rows.slice(0, 7), point(100, 30)];
  assert.ok(fit(unstable).peak > 0);
  assert.equal(fit(unstable.slice(0, 7)).peak, null);
  assert.equal(sweetSpot(unstable).kind, "early");
  const rising = [...rows.slice(0, 7), point(100, 40)];
  assert.ok(fit(rising).peak > 1);
  assert.equal(sweetSpot(rising).kind, "rising");
  const low = [...curve.slice(4), ...curve.slice(4)];
  assert.equal(sweetSpot(low).kind, "fewer");
  assert.equal(sweetSpot(low).optimum, undefined);
});
test("CSAT margins include exactly 10 above qualifying, without GS results", () => {
  const row = (attempted, correct) =>
    point(attempted, correct, { paper: "CSAT" });
  const rows = [row(82, 45), row(81, 45), row(78, 48)];
  const s = stats([point(100, 100), ...rows], "CSAT");
  assert.equal(s.margin, 10);
  assert.equal(s.fullForm.cleared, 2);
  assert.ok(insights(s).some((x) => x.id === "margin"));
  assert.ok(!ids([row(77, 48)], "CSAT").includes("margin"));
  assert.ok(ids([row(82, 45)], "CSAT").includes("margin"));
  assert.equal(s.goal, 66);
  assert.equal(s.routes, null);
});
test("thresholds for high and low attempts and the first and last day in a period", () => {
  const over = (a) => ids([point(70, 60), point(a, 50)]).includes("over");
  assert.ok(!over(79));
  assert.ok(over(80));
  assert.ok(!ids([point(76, 60)]).includes("under"));
  assert.ok(ids([point(75, 60)]).includes("under"));
  assert.ok(!ids([point(60, 44)]).includes("under"));
  assert.ok(ids([point(60, 45)]).includes("under"));
  const before = point(60, 45, { date: add(today, -30) });
  const first = point(70, 51, { date: add(today, -29) });
  const d = { ...initial(), mocks: [first, before] };
  const a = analysis(d, "GS", today, 30);
  assert.equal(a.rows.length, 1);
  assert.equal(a.previous.id, before.id);
  assert.equal(a.newBest, true);
  assert.equal(analysis(d, "GS", today, 29), null);
});
test("empty, zero, mixed sizes and dense views keep chart coordinates finite", () => {
  assert.equal(stats([]), null);
  for (const rows of [
    [point(0, 0)],
    [point(10, 0), point(1, 1, { total: 1 })],
    Array.from({ length: 200 }, (_, i) =>
      point(i % 100, i % 11 > i % 100 ? 0 : i % 11),
    ),
  ]) {
    const s = stats(rows);
    for (const kind of ["map", "attempts", "trend"]) {
      const p = plotData(s, kind);
      assert.equal(p.points.length, rows.length);
      assert.ok(
        p.points.every(({ u, v }) => u >= 0 && u <= 1 && v >= 0 && v <= 1),
      );
      assert.ok(
        p.lines.every((l) => l.path.every(({ v }) => Number.isFinite(v))),
      );
    }
    assert.ok(
      insights(s).every(
        (i) => !/NaN|undefined|Infinity/.test(JSON.stringify(i)),
      ),
    );
  }
});
