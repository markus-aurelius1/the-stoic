import { accentColors, contrast } from "./accent.ts";
import { themes, type Settings } from "./model.ts";

// Read the actual cascade once, including the production build's short hex values.
function palette(theme: string, black = false) {
  const sample = document.createElement("span");
  sample.dataset.theme = theme;
  if (black) sample.dataset.ground = "black";
  document.body.append(sample);
  const style = getComputedStyle(sample);
  function token(key: string) {
    const hex = style.getPropertyValue("--" + key).trim();
    return hex.length === 4 ? "#" + hex.slice(1).replace(/./g, "$&$&") : hex;
  }
  const colors = {
    bg: token("bg"),
    ink: token("ink"),
    ground: token("ground"),
    accent: token("accent"),
    onAccent: token("on-accent"),
    soft: token("soft"),
    tint: token("tint"),
  };
  sample.remove();
  return colors;
}
const palettes = new Map(themes.map((name) => [name, palette(name)]));
export const colorsFor = (theme: string) =>
  palettes.get(theme) ?? palettes.get("Light")!;

const blackPalettes = new Map(
  themes.map((name) => [name, palette(name, true)]),
);
export function focusColors({ theme, accent }: Settings, black: boolean) {
  const base = black
    ? (blackPalettes.get(theme) ?? blackPalettes.get("Light")!)
    : colorsFor(theme);
  if (!accent) return { accent: base.accent, onAccent: base.onAccent };
  const custom = accentColors(accent, base.ground, base.ink);
  return { accent: custom["--accent"], onAccent: custom["--on-accent"] };
}
export function customColors(
  { theme, accent }: Pick<Settings, "accent" | "theme">,
  black = false,
) {
  if (!accent) return;
  const { ground, ink, bg, soft, tint } =
    (black && blackPalettes.get(theme)) || colorsFor(theme);
  const colors = accentColors(accent, ground, ink);
  // The 3:1 control colour can still be too faint for small text.
  const color = colors["--accent"];
  return {
    ...colors,
    "--accent-text": [ground, bg, soft, tint].every(
      (surface) => contrast(color, surface) >= 4.5,
    )
      ? color
      : ink,
  };
}

export function recoveryTheme() {
  const hint = document.documentElement.style
    .getPropertyValue("--startup")
    .toLowerCase();
  return (
    themes.find((theme) => colorsFor(theme).bg.toLowerCase() === hint) ??
    "Light"
  );
}
export function rememberAppearance(theme: string) {
  const root = document.documentElement,
    bg = colorsFor(theme).bg;
  root.dataset.theme = palettes.has(theme) ? theme : "Light";
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", bg);
  try {
    localStorage.setItem("stoic.background", bg);
  } catch {
    // A blocked cache must not prevent opening the workspace.
  }
}
