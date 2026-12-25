import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { createHash } from "node:crypto";

const ART =
  "C:/Users/hario/.gemini/antigravity/brain/bb4b3299-e551-4224-9104-f6adf5464f40";

// Map of painted wallpaper ID -> source image path + metadata source label
const painted = {
  twilight: {
    src: path.join(ART, "twilight_blue_hour_book_club_1798176253185.jpg"),
    source: "Built-in imagegen (storybook gouache)",
    creator: "The Stoic",
    license: "Original artwork",
  },
  meadow: {
    src: path.join(ART, "cloudberry_hill_meadow_1798176257587.jpg"),
    source: "Built-in imagegen (storybook gouache)",
    creator: "The Stoic",
    license: "Original artwork",
  },
  library: {
    src: path.join(ART, "rainy_library_1798176271672.jpg"),
    source: "Built-in imagegen (storybook gouache)",
    creator: "The Stoic",
    license: "Original artwork",
  },
  kyoto: {
    src: path.join(ART, "sakura_tea_house_kyoto_1798176282961.jpg"),
    source: "Built-in imagegen (storybook gouache)",
    creator: "The Stoic",
    license: "Original artwork",
  },
  cabin: {
    src: path.join(ART, ".user_uploaded", "media_1798175598879_14c05d7a.jpg"),
    source: "Gemini sample (user-provided)",
    creator: "The Stoic",
    license: "Original artwork",
  },
  forum: {
    src: path.join(ART, "olive_terrace_forum_1798176320804.jpg"),
    source: "Built-in imagegen (storybook gouache)",
    creator: "The Stoic",
    license: "Original artwork",
  },
  garden: {
    src: path.join(ART, "fernlight_hollow_garden_1798176335613.jpg"),
    source: "Built-in imagegen (storybook gouache)",
    creator: "The Stoic",
    license: "Original artwork",
  },
};

const outDir = "public/walls";
const mastersDir = "walls/masters";
fs.mkdirSync(mastersDir, { recursive: true });

const catalogPath = "src/wallpapers.json";
const catalog = JSON.parse(fs.readFileSync(catalogPath, "utf8"));

sharp.concurrency(3);

for (const item of catalog.items) {
  const entry = painted[item.id];
  if (!entry) continue;

  // Prefer local master copy in walls/masters for reproducibility.
  const masterPath = path.join(mastersDir, item.id + ".jpg");
  if (!fs.existsSync(masterPath) && fs.existsSync(entry.src)) {
    fs.copyFileSync(entry.src, masterPath);
  }
  if (!fs.existsSync(masterPath)) {
    throw new Error(`Missing master image for ${item.id}: ${masterPath}`);
  }

  const srcBuf = fs.readFileSync(masterPath);

  // Build crisp 4K UHD (3840 × 2160) WebP from 16:9 master using Lanczos3 + gentle sharpen.
  const base4k = await sharp(srcBuf)
    .resize(3840, 2160, { kernel: sharp.kernel.lanczos3, fit: "cover" })
    .sharpen({ sigma: 0.7, m1: 0.5, m2: 1.5 })
    .webp({ quality: 90, smartSubsample: true, effort: 5 })
    .toBuffer();

  const fullPath = path.join(outDir, item.id + ".webp");
  fs.writeFileSync(fullPath, base4k);

  const hash = createHash("sha256").update(base4k).digest("hex");

  // Medium tier: 2880 × 1620 (matches useMedium ratio in wallpaper.ts)
  const medium = await sharp(base4k)
    .resize(2880, 1620, { kernel: sharp.kernel.lanczos3, fit: "cover" })
    .webp({ quality: 88, smartSubsample: true, effort: 4 })
    .toBuffer();
  fs.writeFileSync(path.join(outDir, item.id + "-m.webp"), medium);

  // Thumbnail tier: 800 × 450 (character is already baked into the artwork)
  const thumb = await sharp(base4k)
    .resize(800, 450, { kernel: sharp.kernel.lanczos3, fit: "cover" })
    .webp({ quality: 86, effort: 4 })
    .toBuffer();
  fs.writeFileSync(path.join(outDir, item.id + "-t.webp"), thumb);

  // Update catalog metadata while preserving id, name, group, hue, tags, effect, sound, starter, and x/y/size bias.
  item.creator = entry.creator;
  item.source = entry.source;
  item.license = entry.license;
  item.w = 3840;
  item.h = 2160;
  item.bytes = base4k.length;
  item.medium = medium.length;
  item.hash = hash;
  item.painted = true;

  console.log(
    `${item.id}: 4K=${(base4k.length / 1e6).toFixed(2)}MB  2880=${(medium.length / 1e6).toFixed(2)}MB  thumb=${(thumb.length / 1e3).toFixed(0)}KB`,
  );
}

fs.writeFileSync(catalogPath, JSON.stringify(catalog, null, 2) + "\n");
console.log("Updated", catalogPath);
