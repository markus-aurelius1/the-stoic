// The SVG is the editable master. Raster and ICO resources share the same artwork.
import sharp from "sharp";
import { readFile, writeFile, mkdir } from "node:fs/promises";
await mkdir("assets/identity", { recursive: true });
const svg = await readFile("public/icon.svg");
await writeFile("assets/identity/hourglass-master.svg", svg);
for (const size of [192, 512])
  await sharp(svg).resize(size, size).png().toFile(`public/icon-${size}.png`);
await sharp(svg)
  .resize(2048, 2048)
  .png()
  .toFile("assets/identity/hourglass-master-2048.png");
const sizes = [16, 20, 24, 32, 40, 48, 64, 128, 256];
const images = await Promise.all(
  sizes.map((size) => sharp(svg).resize(size, size).png().toBuffer()),
);
const header = Buffer.alloc(6 + 16 * sizes.length);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
images.forEach((image, i) => {
  const at = 6 + 16 * i,
    size = sizes[i];
  header[at] = size === 256 ? 0 : size;
  header[at + 1] = header[at];
  header.writeUInt16LE(1, at + 4);
  header.writeUInt16LE(32, at + 6);
  header.writeUInt32LE(image.length, at + 8);
  header.writeUInt32LE(offset, at + 12);
  offset += image.length;
});
await writeFile("public/stoic.ico", Buffer.concat([header, ...images]));
console.log("Created SVG, 2048px master, PWA icons and nine-size Windows ICO.");
