import assets from "./acoustics.json";
import { entrance, equalPower, reversePower } from "./loop";
import { scores } from "./library";

let moduleReady: Promise<void> | undefined;
let bank:
  | Promise<{ instrument: string; root: number; samples: Float32Array }[]>
  | undefined;
async function samples(ctx: AudioContext) {
  // Small immutable bank, read two at a time. Only loaded on first play.
  const result = [];
  for (let i = 0; i < assets.notes.length; i += 2) {
    result.push(
      ...(await Promise.all(
        assets.notes.slice(i, i + 2).map(async ({ instrument, root, file }) => {
          const response = await fetch(file);
          if (!response.ok) throw Error("Missing " + instrument);
          const decoded = await ctx.decodeAudioData(
            await response.arrayBuffer(),
          );
          return { instrument, root, samples: decoded.getChannelData(0) };
        }),
      )),
    );
  }
  return result;
}
type Scene = {
  name: string;
  player: AudioWorkletNode;
  gain: GainNode;
  fade: GainNode;
  filter: BiquadFilterNode;
  dispose: () => void;
};
let current: Scene | undefined,
  retiring: Scene | undefined,
  request = 0,
  loading = "";
function retire(scene: Scene, seconds: number) {
  const at = scene.fade.context.currentTime;
  const gain = scene.fade.gain;
  gain.cancelAndHoldAtTime(at);
  // A second rapid selection must not keep old renderers alive.
  if (retiring) retiring.dispose();
  retiring = scene;
  const start = gain.value;
  for (let i = 1; i < reversePower.length; i++)
    gain.linearRampToValueAtTime(
      start * reversePower[i],
      at + (seconds * i) / (reversePower.length - 1),
    );
  setTimeout(
    () => {
      if (retiring === scene) {
        scene.dispose();
        retiring = undefined;
      }
    },
    seconds * 1000 + 80,
  );
}
export function stopScore() {
  request++;
  loading = "";
  if (current) retire(current, 0.38);
  current = undefined;
}
export function score(
  ctx: AudioContext,
  out: AudioNode,
  name: string,
  level: number,
  warmth: number,
  density: number,
  notify: (n: string, status: "loading" | "ready" | "error") => void,
) {
  if (!name) {
    if (current || loading) stopScore();
    return;
  }
  function adjust(scene: Scene) {
    scene.gain.gain.setTargetAtTime(level, ctx.currentTime, 0.065);
    scene.filter.frequency.setTargetAtTime(
      (name === "Afterglow" ? 6200 : 12800) * Math.pow(0.12, warmth),
      ctx.currentTime,
      0.16,
    );
    scene.player.port.postMessage(density);
  }
  if (current?.name === name) {
    if (loading) {
      request++;
      loading = "";
      notify(name, "ready");
    }
    adjust(current);
    return;
  }
  const id = ++request;
  if (loading !== name) notify(name, "loading");
  loading = name;
  moduleReady ??= ctx.audioWorklet.addModule("/ensemble.js").catch((e) => {
    moduleReady = undefined;
    throw e;
  });
  bank ??= samples(ctx).catch((e) => {
    bank = undefined;
    throw e;
  });
  void Promise.all([moduleReady, bank])
    .then(([, notes]) => {
      if (id !== request) return;
      loading = "";
      const player = new AudioWorkletNode(ctx, "stoic-ensemble", {
        numberOfInputs: 0,
        outputChannelCount: [2],
        processorOptions: {
          notes,
          mode: scores.indexOf(name),
          seed: crypto.getRandomValues(new Uint32Array(1))[0],
        },
      });
      const filter = ctx.createBiquadFilter(),
        gain = ctx.createGain(),
        fade = ctx.createGain();
      filter.type = "lowpass";
      filter.Q.value = -3;
      // A short, low-feedback stereo room keeps dry plucks distinct.
      const delay = ctx.createDelay(),
        feedback = ctx.createGain();
      delay.delayTime.value = 0.317;
      feedback.gain.value = 0.22;
      player.connect(filter).connect(gain).connect(fade).connect(out);
      filter.connect(delay).connect(feedback).connect(delay);
      feedback.connect(gain);
      gain.gain.value = level;
      const scene = {
        player,
        name,
        gain,
        fade,
        filter,
        dispose() {
          player.port.postMessage("stop");
          for (const n of [player, delay, feedback, filter, gain, fade])
            n.disconnect();
        },
      };
      player.onprocessorerror = () => {
        if (current === scene) {
          current = undefined;
          scene.dispose();
          notify(name, "error");
        }
      };
      adjust(scene);
      const curve = current ? equalPower : entrance;
      fade.gain.value = 0;
      const at = ctx.currentTime;
      // Individual ramps remain interruptible mid-transition.
      for (let i = 1; i < curve.length; i++)
        fade.gain.linearRampToValueAtTime(
          curve[i],
          at + (1.65 * i) / (curve.length - 1),
        );
      if (current) retire(current, 1.65);
      current = scene;
      notify(name, "ready");
    })
    .catch(() => {
      if (id === request) {
        loading = "";
        notify(name, "error");
      }
    });
}
