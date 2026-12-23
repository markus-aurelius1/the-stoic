// Fold the opening seconds into the tail, then wrap to the sample
// immediately following the opening. Native loops survive JS timer throttling.
export function blendSeam(samples: Float32Array, overlap: number) {
  if (overlap < 2 || overlap * 2 > samples.length)
    throw RangeError("Invalid overlap");
  const tail = samples.length - overlap;
  for (let i = 0; i < overlap; i++) {
    const angle = ((i / (overlap - 1)) * Math.PI) / 2;
    samples[tail + i] =
      samples[tail + i] * Math.cos(angle) + samples[i] * Math.sin(angle);
  }
}
export const equalPower = Float32Array.from({ length: 129 }, (_, i) =>
  Math.sin(((i / 128) * Math.PI) / 2),
);
export const reversePower = equalPower.slice().reverse();
