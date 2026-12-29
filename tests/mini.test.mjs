import test from "node:test";
import assert from "node:assert/strict";
import {
  initial,
  themes,
  begin,
  toggle,
  display,
  MIN,
  finish,
  count,
} from "../src/model.ts";
import { follow, miniState, reading } from "../src/miniState.ts";

const colors = { accent: "#123456", onAccent: "#ffffff" };
const at = Date.parse("2026-12-22T12:00:00Z");

for (const mode of [
  "Pomodoro",
  "Countdown",
  "Exam",
  "Stopwatch",
  "Flowtime",
  "Deep work",
]) {
  test(
    "Native readout tracks " +
      mode +
      " across pauses, delayed ticks and clock changes",
    () => {
      const d = initial();
      d.draft.mode = mode;
      d.draft.subject = d.subjects[0].id;
      const check = (...times) => {
        const snapshot = miniState(d, colors);
        assert.equal(snapshot.subject, "Mathematics");
        for (const when of times)
          assert.equal(reading(snapshot, when).time, display(d, when));
      };
      check(at);
      begin(d, at);
      check(at - 5000, at, at + 999, at + 1000, at + 1001, at + 61621);
      toggle(d, at + 61621);
      check(at + 70000, at + 300000);
      toggle(d, at + 300000);
      const deadline = at + 300000 + 25 * MIN - 61621;
      check(deadline - 1, deadline, at + 3 * 60 * MIN);
      assert.equal(
        reading(miniState(d, colors), deadline).expired,
        !!d.timer.limit,
      );
      finish(d, at + 3 * 60 * MIN);
      assert.equal(count(d.entries), 1);
      check(at + 3 * 60 * MIN);
    },
  );
}

for (const theme of themes)
  test(theme + " mini summary, deadline, pause and completion", () => {
    const d = initial();
    d.settings.theme = theme;
    d.wallpapers.ground = "Black";
    d.draft.notes = "private";
    d.draft.subject = d.subjects[0].id;
    d.subjects[0].name = "M".repeat(60);
    begin(d, at);
    const state = miniState(d, colors);
    assert.equal(state.subject.length, 60);
    assert.deepEqual(
      Object.keys(state).sort(),
      "accent banked black end from mode motion next onAccent paused prompt rev round rounds subject target task theme".split(
        " ",
      ),
    );
    assert.equal(state.theme, theme);
    assert.equal(state.black, true);
    assert.equal(state.accent, colors.accent);
    assert.equal(state.onAccent, colors.onAccent);
    assert.equal(state.end, at + 25 * MIN);
    toggle(d, at + MIN);
    const paused = miniState(d, colors);
    assert.equal(paused.end, 0);
    assert.equal(paused.paused, true);
    assert.equal(reading(paused, at + MIN * 60).progress, 1 / 25);
    toggle(d, at + 3 * MIN);
    assert.equal(miniState(d, colors).end, at + 27 * MIN);
    for (const prompt of ["finished", "break"])
      assert.deepEqual(reading(miniState(d, colors, prompt), at), {
        time: "00:00",
        progress: 1,
        expired: false,
      });
  });
test("Stopwatch repeats the progress line every minute", () => {
  const d = initial();
  d.draft.mode = "Stopwatch";
  begin(d, at);
  const state = miniState(d, colors);
  assert.equal(state.end, 0);
  for (const m of [0, 1, 31])
    assert.equal(reading(state, at + m * MIN + 30000).progress, 0.5);
});

test("Follow uses the session identity even when paused and respects manual choices", () => {
  const active = {
    enabled: true,
    session: "one",
    radio: false,
    owner: "closed",
  };
  for (const [patch, event, expected] of [
    [{}, "away", "show"],
    [{ session: undefined }, "away", "nothing"],
    [{ owner: "automatic" }, "back", "hide"],
    [{ owner: "manual" }, "back", "nothing"],
    [{ owner: "manual" }, "away", "nothing"],
    [{ radio: true }, "away", "nothing"],
    [{ radio: true, owner: "automatic" }, "away", "hide"],
    [{ enabled: false }, "away", "nothing"],
    [{ dismissed: "one" }, "away", "nothing"],
    [{ dismissed: "one", session: "two" }, "away", "show"],
    [{ enabled: false }, "start", "nothing"],
    [{ owner: "manual" }, "start", "nothing"],
    [{ dismissed: "one" }, "start", "show"],
  ])
    assert.equal(follow({ ...active, ...patch }, event), expected);
  const d = initial();
  begin(d, at);
  toggle(d, at + 1000);
  assert.equal(follow({ ...active, session: d.timer.id }, "away"), "show");
});
test("Repeated foreground events and restore followed by back are idempotent", () => {
  const state = {
    enabled: true,
    session: "one",
    radio: false,
    owner: "closed",
  };
  const actions = ["back", "away", "away", "back", "back", "away", "back"].map(
    (event) => {
      const result = follow(state, event);
      if (result === "show") state.owner = "automatic";
      if (result === "hide") state.owner = "closed";
      return result;
    },
  );
  assert.deepEqual(actions, [
    "nothing",
    "show",
    "nothing",
    "hide",
    "nothing",
    "show",
    "hide",
  ]);
});
