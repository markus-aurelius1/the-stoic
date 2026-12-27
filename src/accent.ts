function rgb(hex: string) {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
}

function luminance(hex: string) {
  const [r, g, b] = rgb(hex).map((n) => {
    const c = n / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string) {
  const x = luminance(a) + 0.05,
    y = luminance(b) + 0.05;
  return Math.max(x / y, y / x);
}

export function accentColors(accent: string, ground: string, ink: string) {
  const base = rgb(accent),
    target = rgb(ink);
  let color = accent;
  for (let step = 1; step <= 10 && contrast(color, ground) < 3; step++) {
    color =
      "#" +
      base
        .map((n, i) =>
          Math.round((n * (10 - step) + target[i] * step) / 10)
            .toString(16)
            .padStart(2, "0"),
        )
        .join("");
  }
  return {
    "--accent": color,
    "--on-accent":
      contrast(color, "#000000") >= contrast(color, "#ffffff")
        ? "#000000"
        : "#ffffff",
  };
}
