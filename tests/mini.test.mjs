import test from "node:test";
import assert from "node:assert/strict";
import {
  initial,
  begin,
  toggle,
  display,
  MIN,
  finish,
  count,
} from "../src/model.ts";
import { miniState, reading } from "../src/miniState.ts";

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
        const snapshot = miniState(d);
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
      assert.equal(reading(miniState(d), deadline).expired, !!d.timer.limit);
      finish(d, at + 3 * 60 * MIN);
      assert.equal(count(d.entries), 1);
      check(at + 3 * 60 * MIN);
    },
  );
}
