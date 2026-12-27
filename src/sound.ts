import { prepareTick, startTick, type Movement } from "./tick.ts";
import { endAt, intoSecond, type Timer } from "./model.ts";
import recordings from "./recordings.json";
import { readTrack, sounds, type Levels, type Recording } from "./library";
import { blendSeam, equalPower, reversePower } from "./loop";

let ctx: AudioContext | undefined,
  tickBus: GainNode,
  bus: GainNode,
  master: GainNode,
  noiseModule: Promise<void> | undefined;
const voices = new Map<string, Voice>();
export function unlock() {
  if (!window.AudioContext) return;
  if (!ctx) {
    try {
      ctx = new AudioContext({ sampleRate: 44100, latencyHint: "playback" });
    } catch {
      return;
    }
    // The compressor's lookahead shifts the short watch attacks.
    tickBus = ctx.createGain();
    tickBus.connect(ctx.destination);
    bus = ctx.createGain();
    master = ctx.createGain();
    master.gain.value = 0.72;
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -12;
    compressor.ratio.value = 12;
    compressor.knee.value = 6;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.28;
    const safety = ctx.createWaveShaper();
    safety.curve = Float32Array.from({ length: 4097 }, (_, i) => {
      const x = i / 2048 - 1;
      return Math.abs(x) < 0.65
        ? x
        : Math.sign(x) * (0.65 + 0.23 * Math.tanh((Math.abs(x) - 0.65) / 0.23));
    });
    bus
      .connect(master)
      .connect(compressor)
      .connect(safety)
      .connect(ctx.destination);
  }
  if (ctx.state === "suspended") void ctx.resume().catch(() => {});
}
export function chime(bell = "Glass") {
  const a = ctx;
  if (!a || a.state !== "running") return;
  const notes =
    bell === "Dawn"
      ? [392, 493.88, 587.33]
      : bell === "Wood"
        ? [349.23, 523.25]
        : [659.25, 987.77];
  const duration = bell === "Wood" ? 0.68 : 2.7;
  notes.forEach((hz, i) => {
    const o = a.createOscillator(),
      g = a.createGain(),
      t = a.currentTime + i * 0.26;
    o.frequency.value = hz;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.065, t + 0.026);
    g.gain.exponentialRampToValueAtTime(0.00001, t + duration);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + duration + 0.03);
  });
}
type Status = "loading" | "ready" | "error";
type Notify = (name: string, state: Status) => void;
// Limit concurrent decoding during scene changes. No decoded library is retained.
let pending = 0;
const queue: (() => void)[] = [];
async function decode(a: AudioContext, track: Recording, signal: AbortSignal) {
  if (pending >= 2) await new Promise<void>((r) => queue.push(r));
  pending++;
  try {
    signal.throwIfAborted();
    const raw = await (await readTrack(track, signal)).arrayBuffer();
    signal.throwIfAborted();
    if (raw.byteLength !== track.bytes) throw Error("Incomplete recording");
    const buffer = await a.decodeAudioData(raw);
    signal.throwIfAborted();
    const overlap = Math.floor(
      Math.min(4, buffer.duration * 0.1) * buffer.sampleRate,
    );
    for (let c = 0; c < buffer.numberOfChannels; c++)
      blendSeam(buffer.getChannelData(c), overlap);
    return { buffer, offset: overlap / buffer.sampleRate };
  } finally {
    pending--;
    queue.shift()?.();
  }
}

type Take = Awaited<ReturnType<typeof decode>>;
class Voice {
  a: AudioContext;
  name: string;
  gain: GainNode;
  stopToken = new AbortController();
  timer = 0;
  sources = new Set<AudioBufferSourceNode>();
  worklet?: AudioWorkletNode;
  tracks: Recording[];
  index: number;
  status: Status = "loading";
  notify: Notify;
  constructor(a: AudioContext, name: string, notify: Notify) {
    this.a = a;
    this.name = name;
    this.notify = notify;
    this.gain = a.createGain();
    this.gain.gain.value = 0;
    this.gain.connect(bus);
    this.tracks = recordings.filter((t) => t.layer === name);
    this.index = Math.floor(Math.random() * this.tracks.length);
  }
  async start() {
    const {
      a,
      tracks,
      stopToken: { signal },
    } = this;
    this.notify(this.name, "loading");
    try {
      if (tracks.length) {
        let take: Take | undefined;
        for (let n = 0; n < tracks.length && !take; n++) {
          try {
            take = await decode(a, tracks[this.index], signal);
          } catch {
            signal.throwIfAborted();
            this.index = (this.index + 1) % tracks.length;
          }
        }
        if (!take) throw Error("No recording");
        signal.throwIfAborted();
        this.play(take);
      } else {
        noiseModule ??= a.audioWorklet.addModule("/noise.js").catch((e) => {
          noiseModule = undefined;
          throw e;
        });
        await noiseModule;
        signal.throwIfAborted();
        this.worklet = new AudioWorkletNode(a, "colour-noise", {
          numberOfInputs: 0,
          outputChannelCount: [2],
          processorOptions: { kind: this.name },
        });
        if (this.name === "Green noise") {
          const filter = a.createBiquadFilter();
          filter.type = "bandpass";
          filter.frequency.value = 500;
          filter.Q.value = 0.8;
          this.worklet.connect(filter).connect(this.gain);
        } else this.worklet.connect(this.gain);
      }
      this.status = "ready";
      this.notify(this.name, this.status);
    } catch (error) {
      if (!signal.aborted) {
        console.warn("Audio layer failed", this.name, error);
        this.status = "error";
        this.notify(this.name, this.status);
      }
    }
  }
  play(take: Take, previous?: { node: AudioBufferSourceNode; fade: GainNode }) {
    const {
      a,
      stopToken: { signal },
    } = this;
    if (signal.aborted) return;
    const node = a.createBufferSource(),
      fade = a.createGain(),
      at = a.currentTime + 0.035;
    const length = take.buffer.duration - take.offset;
    node.buffer = take.buffer;
    node.loop = true;
    node.loopStart = take.offset;
    node.loopEnd = take.buffer.duration;
    node.playbackRate.value = 0.992 + Math.random() * 0.016;
    const seconds = previous ? 5 : 1.4;
    fade.gain.setValueCurveAtTime(equalPower, at, seconds);
    node.connect(fade).connect(this.gain);
    this.sources.add(node);
    node.onended = () => {
      this.sources.delete(node);
      node.disconnect();
      fade.disconnect();
    };
    node.start(at, take.offset + Math.random() * length);
    if (previous) {
      previous.fade.gain.setValueCurveAtTime(reversePower, at, seconds);
      previous.node.stop(at + seconds + 0.05);
    }
    // A missed refresh merely repeats a native crossfaded loop. Failed
    // variant downloads leave the current ambience running, even offline.
    this.timer = window.setTimeout(
      async () => {
        let next = take;
        if (this.tracks.length > 1) {
          const i = (this.index + 1) % this.tracks.length;
          try {
            next = await decode(a, this.tracks[i], signal);
            this.index = i;
          } catch {}
        }
        if (!signal.aborted) this.play(next, { node, fade });
      },
      length * (740 + Math.random() * 220),
    );
  }
  stop() {
    clearTimeout(this.timer);
    this.stopToken.abort();
    const t = this.a.currentTime;
    this.gain.gain.setTargetAtTime(0, t, 0.105);
    for (const node of this.sources) node.stop(t + 0.85);
    window.setTimeout(() => {
      this.worklet?.port.postMessage("stop");
      this.worklet?.disconnect();
      this.gain.disconnect();
    }, 950);
  }
}
export function mix(
  levels: Levels,
  level: number,
  attenuation: number,
  notify: Notify,
) {
  if (!ctx) return;
  const t = ctx.currentTime;
  let energy = 0;
  for (const name of sounds) {
    const value = levels[name] || 0;
    let voice = voices.get(name);
    if (!value) {
      voice?.stop();
      voices.delete(name);
      continue;
    }
    if (!voice) {
      voice = new Voice(ctx, name, notify);
      voices.set(name, voice);
      void voice.start();
    }
    energy += value * value;
    voice.gain.gain.setTargetAtTime(value, t, 0.045);
  }
  bus.gain.setTargetAtTime(
    attenuation / Math.sqrt(Math.max(1, energy)),
    t,
    0.15,
  );
  master.gain.setTargetAtTime(level, t, 0.06);
}
export function stopLayers() {
  for (const v of voices.values()) v.stop();
  voices.clear();
}

export function tickVolume(master: number, volume: number) {
  if (ctx)
    tickBus.gain.setTargetAtTime(master * volume ** 2, ctx.currentTime, 0.05);
}

export function followTimer(timer: Timer | null, kind: Movement | "Off") {
  if (kind === "Off") return;
  unlock();
  if (!ctx) return;
  const audio = ctx;
  prepareTick(audio, kind);
  if (!timer?.from) return;
  const active = timer,
    movement = kind;
  let controller: AbortController | undefined,
    loop: ReturnType<typeof startTick> | undefined;
  let latency = audio.outputLatency,
    origin = 0,
    ready = 0,
    finish = 0;
  function stop() {
    clearTimeout(ready);
    clearTimeout(finish);
    loop?.stop();
    loop = undefined;
    controller?.abort();
    controller = undefined;
  }
  function align() {
    const now = Date.now(),
      left = endAt(active) - now;
    if (left <= 0) {
      stop();
      return;
    }
    loop?.stop();
    // currentTime is the rendering head. The listener hears a frame later.
    const stamp = audio.getOutputTimestamp();
    const ahead =
      stamp.contextTime && stamp.performanceTime
        ? (audio.currentTime - stamp.contextTime) * 1000 -
          (performance.now() - stamp.performanceTime)
        : (audio.baseLatency + audio.outputLatency) * 1000;
    latency = audio.outputLatency;
    origin = now + ahead - audio.currentTime * 1000;
    loop = startTick(audio, movement, tickBus, intoSecond(active, now) + ahead);
    clearTimeout(finish);
    if (Number.isFinite(left)) finish = window.setTimeout(stop, left);
  }
  function run() {
    if (audio.state !== "running") {
      stop();
      return;
    }
    if (controller) return;
    controller = new AbortController();
    const { signal } = controller;
    void navigator.locks
      .request(
        "stoic-ticking",
        { signal },
        () =>
          new Promise<void>((release) => {
            signal.addEventListener("abort", () => release(), { once: true });
            // After resume, the output timestamp can still refer to the suspended device.
            const delay = 1000 * (audio.baseLatency + audio.outputLatency);
            ready = window.setTimeout(align, Math.max(100, 2 * delay));
          }),
      )
      .catch((error) => {
        if (!signal.aborted) console.warn("Ticking unavailable", error);
      });
  }
  function check() {
    if (!loop) return;
    const stamp = audio.getOutputTimestamp();
    const delta = stamp.contextTime
      ? Date.now() -
        (performance.now() - (stamp.performanceTime ?? 0)) -
        (origin + stamp.contextTime * 1000)
      : Date.now() +
        (audio.baseLatency + audio.outputLatency) * 1000 -
        origin -
        audio.currentTime * 1000;
    if (Math.abs(delta) > 40) align();
  }
  function wake() {
    if (loop) align();
    else run();
  }
  const interval = setInterval(check, 30000);
  // An output device can change its buffer size without suspending the context.
  const device = setInterval(() => {
    if (loop && latency !== audio.outputLatency) {
      latency = audio.outputLatency;
      check();
    }
  }, 250);
  audio.addEventListener("statechange", run);
  document.addEventListener("visibilitychange", check);
  window.addEventListener("pageshow", wake);
  window.addEventListener("pagehide", stop);
  window.addEventListener("stoic-wake", wake);
  window.addEventListener("pointerdown", unlock);
  window.addEventListener("keydown", unlock);
  run();
  return () => {
    clearInterval(interval);
    clearInterval(device);
    audio.removeEventListener("statechange", run);
    document.removeEventListener("visibilitychange", check);
    window.removeEventListener("pageshow", wake);
    window.removeEventListener("pagehide", stop);
    window.removeEventListener("stoic-wake", wake);
    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("keydown", unlock);
    stop();
  };
}
