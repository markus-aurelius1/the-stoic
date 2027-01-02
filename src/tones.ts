import type { Data } from "./model.ts";
// Earlier backups store these hex codes directly. Keep their hue assignments.
export const palette = [
  "#51b9ee",
  "#f6a358",
  "#aa96ff",
  "#53c9a0",
  "#fa6992",
  "#e5c351",
  "#4dd1d4",
  "#da80ca",
];
const original = [
  "#33a5f2",
  "#ac5a03",
  "#755cd6",
  "#2eb878",
  "#c83750",
  "#c39004",
  "#0ca5a6",
  "#b147a8",
];
const light = [
  "#005b9e",
  "#854a02",
  "#aa6be2",
  "#039972",
  "#b12665",
  "#8e8001",
  "#079f94",
  "#9d2b88",
];
const legacy = ["#537bc6", "#c87b44", "#9071c8", "#42896c"];
export const darkTheme = (theme: string) =>
  ["Dark", "OLED", "Cozy"].includes(theme);
export function subjectTone(hex: string, dark: boolean) {
  const key = hex.toLowerCase();
  const slot = Math.max(
    ...[palette, light, legacy, original].map((set) => set.indexOf(key)),
  );
  if (slot >= 0) return (dark ? palette : light)[slot];
  // Linear sRGB to OKLab. Scale the chromatic axes together to preserve hue.
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(key.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const l = Math.cbrt(0.41222147 * r + 0.536332536 * g + 0.051445993 * b),
    m = Math.cbrt(0.211903498 * r + 0.680699545 * g + 0.107396957 * b),
    s = Math.cbrt(0.088302462 * r + 0.281718838 * g + 0.629978701 * b);
  const L = Math.min(
    dark ? 0.7 : 0.66,
    Math.max(
      dark ? 0.55 : 0.45,
      0.210454255 * l + 0.793617785 * m - 0.004072047 * s,
    ),
  );
  const a = 1.977998495 * l - 2.428592205 * m + 0.45059371 * s,
    y = 0.025904037 * l + 0.782771766 * m - 0.808675766 * s;
  const c = Math.hypot(a, y);
  return (
    "oklch(" +
    L +
    " " +
    (c < 0.03 ? c : Math.max(0.1, c)) +
    " " +
    Math.atan2(y, a) +
    "rad)"
  );
}
export function tone(d: Data, id: string) {
  const s = d.subjects.find((x) => x.id === id);
  return s ? subjectTone(s.color, darkTheme(d.settings.theme)) : "var(--fill)";
}

export function availableColors(d: Data) {
  const used = new Set(
    [...d.projects, ...d.subjects].flatMap((x) =>
      x.color ? [subjectTone(x.color, true), subjectTone(x.color, false)] : [],
    ),
  );
  const choices: string[] = [];
  const assigned = [...d.projects, ...d.subjects].flatMap((item) =>
    item.color ? [item.color] : [],
  );
  function similar(a: string, b: string) {
    return (
      [1, 3, 5].reduce(
        (sum, i) =>
          sum +
          (parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)) **
            2,
        0,
      ) <
      65 ** 2
    );
  }
  function add(hex: string, compare = true) {
    if (compare && assigned.some((color) => similar(color, hex))) return;
    const dark = subjectTone(hex, true),
      day = subjectTone(hex, false);
    if (used.has(dark) || used.has(day)) return;
    choices.push(hex);
    assigned.push(hex);
    used.add(dark);
    used.add(day);
  }
  palette.forEach((color) => add(color));
  // Space additional hues by the golden angle.
  for (let i = 0; choices.length < 8; i++) {
    const hue = (14 + i * 137.508) % 360;
    function channel(offset: number) {
      const k = (offset + hue / 30) % 12;
      const value =
        (i % 2 ? 0.48 : 0.64) - 0.32 * Math.max(-1, Math.min(k - 3, 9 - k, 1));
      return Math.round(value * 255)
        .toString(16)
        .padStart(2, "0");
    }
    add("#" + channel(0) + channel(8) + channel(4), i < 120);
  }
  return choices;
}
