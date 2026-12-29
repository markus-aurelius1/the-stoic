import assets from "./acoustics.json" with { type: "json" };
import type { movements } from "./model.ts";
export type Movement = Exclude<(typeof movements)[number], "Off">;

// Keep only the last requested take. A playing node retains its own buffer.
let cached: { name: Movement; buffer: Promise<AudioBuffer> } | undefined;
export function prepareTick(ctx: AudioContext, name: Movement) {
  if (cached?.name === name) return cached.buffer;
  const item = assets.clocks.find((c) => c.name === name)!;
  const buffer = fetch(item.file)
    .then(async (response) => {
      if (!response.ok) throw Error("Missing clock recording");
      return ctx.decodeAudioData(await response.arrayBuffer());
    })
    .catch((error) => {
      if (cached?.buffer === buffer) cached = undefined;
      throw error;
    });
  cached = { name, buffer };
  return buffer;
}

export function startTick(
  ctx: AudioContext,
  buffer: AudioBuffer,
  destination: AudioNode,
  intoSecond: number,
  level = 1,
  head = ctx.currentTime,
) {
  const source = ctx.createBufferSource(),
    gain = ctx.createGain(),
    when = head + 0.02;
  source.buffer = buffer;
  source.loop = true;
  gain.gain.value = 0;
  gain.gain.setTargetAtTime(level, when, 0.09);
  source.connect(gain).connect(destination);
  // Downbeats are a quarter second into the edited second. Vary the
  // starting pair while retaining the original alternating tick and tock.
  const pair = 2 * Math.floor(Math.random() * Math.floor(buffer.duration / 2));
  source.start(
    when,
    pair + 0.25 + ((((intoSecond + 20) % 1000) + 1000) % 1000) / 1000,
  );
  source.onended = () => {
    source.disconnect();
    gain.disconnect();
  };
  return () => {
    gain.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
    source.stop(ctx.currentTime + 0.32);
  };
}
