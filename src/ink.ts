export type Tone = "light" | "dark";

/** Greys, 0 to 1, that the picture behind light or dark ink may not pass. */
const limits = {
  text: { light: 0.36, dark: 0.68 },
  large: { light: 0.56, dark: 0.4 },
};

/**
 * `low` and `high` are the darker and brighter ends of the picture behind a
 * block. The appearance's own tone wins unless the other needs less shade.
 */
export function ink(
  low: number,
  high: number,
  home: Tone,
  size: keyof typeof limits = "text",
) {
  const limit = limits[size],
    light = Math.max(0, (high - limit.light) / Math.max(0.01, high - 0.03)),
    dark = Math.max(0, (limit.dark - low) / Math.max(0.01, 0.97 - low));
  const need = { light, dark },
    other: Tone = home === "light" ? "dark" : "light";
  const tone = need[other] < need[home] - 0.08 ? other : home;
  // Steps of 0.05 keep a moving picture from making the shade shimmer.
  return { tone, shade: Math.min(0.85, Math.ceil(need[tone] * 20) / 20) };
}
