// Original landscape prints, rendered once at delivery size. Run from Source.
import sharp from "sharp";
import { random } from "../src/seed.ts";
const palettes = [
  ["ice", "111e42", "96bfda", "edfcff", "122444", 0.72, 0.26],
  ["dawn", "96b8be", "ffe5c6", "fff6df", "174847", 0.31, 0.36],
  ["tide", "507fa6", "ffe2b0", "fffbcd", "114959", 0.73, 0.5],
  ["veil", "1c3147", "91aaa9", "dee6e0", "0a212b", 0.25, 0.23],
  ["ochre", "753843", "ffbe78", "ffe1a1", "331925", 0.76, 0.38],
];
for (const [i, [id, sky, horizon, sun, ink, x, y]] of palettes.entries()) {
  const rng = random(7714 + i * 149);
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="3840" height="2160" viewBox="0 0 1920 1080"><defs>
<linearGradient id="air" x2="0" y2="1"><stop stop-color="#${sky}"/><stop offset=".67" stop-color="#${horizon}"/><stop offset="1" stop-color="#${ink}"/></linearGradient>
<radialGradient id="halo"><stop stop-color="#${sun}" stop-opacity=".43"/><stop offset="1" stop-color="#${sun}" stop-opacity="0"/></radialGradient>
</defs><rect width="1920" height="1080" fill="url(#air)"/><circle fill="url(#halo)" cx="${1920 * x}" cy="${1080 * y}" r="332"/><circle fill="#${sun}" cx="${1920 * x}" cy="${1080 * y}" r="${[54, 81, 89, 42, 126][i]}"/>`;
  if (i === 0)
    for (let k = 0; k < 370; k++)
      svg += `<circle cx="${rng() * 1920}" cy="${rng() * 440}" r="${rng() * 1.4}" fill="white" opacity="${rng() * 0.74}"/>`;
  for (let layer = 0; layer < 7; layer++) {
    const points = Array.from({ length: 10 }, (_, j) => ({
      phase: rng() * 6.28,
      amp:
        (i === 0 ? 105 : 69) *
        (0.48 + rng() * 0.62) *
        Math.pow([0.58, 0.41, 0.5, 0.52, 0.47][i], j),
      frequency: Math.pow(2, j) * (0.7 + rng() * 0.55),
    }));
    let line = "";
    for (let px = 0; px <= 1920; px++) {
      const edge = Math.abs(px / 960 - 1);
      const height = points.reduce(
        (v, p) => v + p.amp * Math.sin((px / 255) * p.frequency + p.phase),
        0,
      );
      const py =
        i === 2
          ? 673 + layer * 70 + height * (layer % 2 ? 0.07 : 0.22) * edge
          : 610 +
            layer * 88 -
            (i === 3 ? 318 : 167) * edge +
            height * (i === 3 ? 1.38 : 1);
      line += px + " " + py.toFixed(2) + " ";
    }
    svg += `<polygon points="0 1090 ${line}1920 1090" fill="#${ink}" opacity="${0.14 + layer * 0.084}"/>`;
    if (i === 2 && layer === 0) {
      for (let n = 0; n < 1450; n++) {
        const z = rng();
        svg += `<rect x="${1920 * x + (rng() - 0.5) * (160 + z * 370)}" y="${688 + z * 375}" width="${(1 + z * 5) * rng() * 11}" height="${0.4 + z * 1.8}" fill="#${sun}" opacity="${rng() * 0.76}"/>`;
      }
    }
  }
  const render = sharp(Buffer.from(svg + "</svg>"));
  await render
    .clone()
    .webp({ quality: 92 })
    .toFile("public/scenery/" + id + ".webp");
  await render
    .resize(520)
    .webp({ quality: 87 })
    .toFile("public/scenery/" + id + "-sm.webp");
}
