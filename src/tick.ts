// Watch and clock ticking, modelled rather than sampled: no files, no licences,
// identical on every machine. Each loop is a whole number of seconds long and
// its tails wrap round, so it can run as one looping AudioBufferSourceNode.
// That matters: a hidden window throttles JavaScript timers, but never the
// audio clock, so the beat stays even while other apps are in front.
import { random } from "./seed.ts";

export const ticks = {
  // 21,600 beats an hour, like most mechanical wristwatches.
  Wristwatch: {
    beats: 6,
    seconds: 4,
    gain: 0.5,
    error: 0.0011,
    hits: [
      [0, 0.5],
      [0.0031, 0.3],
      [0.0074, 1],
    ],
    modes: [
      [3180, 0.0024, 1],
      [4730, 0.0017, 0.7],
      [6900, 0.0011, 0.45],
      [9350, 0.0007, 0.25],
      [1240, 0.0038, 0.32],
    ],
    noise: 0.4,
    tock: 0.955,
    room: 0.1,
  },
  // 18,000 beats an hour, a heavier movement in a metal case.
  "Pocket watch": {
    beats: 5,
    seconds: 4,
    gain: 0.55,
    error: 0.0018,
    hits: [
      [0, 0.6],
      [0.0046, 0.35],
      [0.0112, 1],
    ],
    modes: [
      [2140, 0.0046, 1],
      [3390, 0.003, 0.65],
      [5080, 0.0018, 0.4],
      [7400, 0.001, 0.2],
      [780, 0.007, 0.4],
    ],
    noise: 0.32,
    tock: 0.93,
    room: 0.13,
  },
  // One beat a second in a wooden case: tick, then a lower tock.
  "Mantel clock": {
    beats: 1,
    seconds: 8,
    gain: 0.8,
    error: 0,
    hits: [
      [0, 0.35],
      [0.009, 1],
    ],
    modes: [
      [196, 0.034, 0.55],
      [612, 0.021, 1],
      [1475, 0.011, 0.55],
      [2660, 0.006, 0.3],
      [4180, 0.003, 0.14],
    ],
    noise: 0.22,
    tock: 0.84,
    room: 0.2,
  },
};

/** Two channels of samples. Pure, so it can be tested without a browser. */
export function renderTick(name: Movement, rate = 44100) {
  const t = ticks[name],
    n = t.seconds * rate,
    next = random(7919);
  const dry = new Float32Array(n),
    left = new Float32Array(n),
    right = new Float32Array(n);
  for (let b = 0; b < t.beats * t.seconds; b++) {
    const odd = b % 2,
      pitch = (odd ? t.tock : 1) * (1 + (next() - 0.5) * 0.008);
    const loud = (odd ? 0.86 : 1) * (0.93 + next() * 0.14);
    const at = Math.round((b / t.beats + (odd ? t.error : 0)) * rate);
    for (const [delay, weight] of t.hits) {
      const start = at + Math.round((delay + (next() - 0.5) * 0.0004) * rate);
      const phase = t.modes.map(() => next() * 0.6);
      const span = Math.round(rate * Math.max(...t.modes.map((m) => m[1])) * 9);
      let low = 0;
      for (let i = 0; i < span; i++) {
        const s = i / rate,
          rise = Math.min(1, i / (rate * 0.00012));
        let v = 0;
        t.modes.forEach(([f, decay, amp], k) => {
          v +=
            amp *
            Math.exp(-s / decay) *
            Math.sin(2 * Math.PI * f * pitch * s + phase[k]);
        });
        const white = next() * 2 - 1;
        low += (white - low) * 0.35;
        v += (white - low) * t.noise * Math.exp(-s / 0.0007);
        dry[(start + i) % n] += v * rise * weight * loud;
      }
    }
  }
  // Four quiet, darkened reflections give it a place to be in.
  const taps = [
    [0.0113, 0.9, 0.35],
    [0.0191, 0.4, 0.8],
    [0.0317, 0.6, 0.45],
    [0.0473, 0.3, 0.55],
  ];
  for (const [c, out] of [
    [0, left],
    [1, right],
  ] as const) {
    out.set(dry);
    for (const tap of taps) {
      const d = Math.round(tap[0] * rate);
      let low = 0;
      for (let i = -2000; i < n; i++) {
        low += (dry[(((i - d) % n) + n) % n] - low) * 0.3;
        if (i >= 0) out[i] += low * t.room * tap[c + 1];
      }
    }
  }
  let peak = 0;
  for (const c of [left, right])
    for (const v of c) peak = Math.max(peak, Math.abs(v));
  for (const c of [left, right])
    for (let i = 0; i < n; i++) c[i] *= t.gain / peak;
  return { rate, seconds: t.seconds, left, right };
}

export type Movement = keyof typeof ticks;
const buffers = new Map<Movement, AudioBuffer>();
export function prepareTick(ctx: AudioContext, name: Movement) {
  if (!buffers.has(name)) {
    const r = renderTick(name, ctx.sampleRate),
      b = ctx.createBuffer(2, r.left.length, r.rate);
    b.copyToChannel(r.left, 0);
    b.copyToChannel(r.right, 1);
    buffers.set(name, b);
  }
}
/**
 * Start ticking in step with the clock on screen. `intoSecond` is how many
 * milliseconds the displayed second has already run. Returns stop().
 */
export function startTick(
  ctx: AudioContext,
  name: Movement,
  destination: AudioNode,
  intoSecond: number,
  level = 1,
) {
  prepareTick(ctx, name);
  const source = ctx.createBufferSource(),
    gain = ctx.createGain(),
    when = ctx.currentTime + 0.02;
  source.buffer = buffers.get(name)!;
  source.loop = true;
  gain.gain.setValueAtTime(0, when);
  gain.gain.linearRampToValueAtTime(level, when + 0.4);
  source.connect(gain).connect(destination);
  source.start(when, ((((intoSecond + 20) % 1000) + 1000) % 1000) / 1000);
  return {
    level: (v: number) => gain.gain.setTargetAtTime(v, ctx.currentTime, 0.05),
    stop() {
      gain.gain.cancelScheduledValues(ctx.currentTime);
      gain.gain.setTargetAtTime(0, ctx.currentTime, 0.06);
      source.stop(ctx.currentTime + 0.4);
    },
  };
}
