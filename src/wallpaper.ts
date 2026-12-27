import { scenes, isScene } from "./snow.ts";
import catalog from "./wallpapers.json" with { type: "json" };
import type { Look } from "./model";
export type Wall = {
  id: string;
  name: string;
  group: number;
  creator: string;
  source: string;
  license: string;
  x: number;
  y: number;
  size: number;
  effect: string;
  sound: string;
  tags: string;
  hue: number;
  w: number;
  h: number;
  bytes: number;
  medium: number;
  hash: string;
  starter: boolean;
  painted?: boolean;
};
export const walls: Wall[] = catalog.items;
export const groups = catalog.groups;
export const desktop = location.hostname === "app.thestoic.local";
export const byId = new Map(walls.map((w) => [w.id, w]));
export const resolve = (id: string) =>
  byId.get(id === "rome" ? "forum" : id === "wall:stars" ? "stars" : id) ||
  walls[0];
export function sceneName(id: string) {
  if (isScene(id)) return scenes[id].name;
  const title = id === "custom" ? "My background" : resolve(id).name;
  return title.length > 24 ? title.slice(0, 22) + "…" : title;
}
export function thumb(w: Wall) {
  return "/walls/" + w.id + "-t.webp";
}
const packs = "wallpaper-packs-v1",
  recent = "wallpaper-recent-v1";
function path(w: Wall, medium = false) {
  return "/walls/" + w.id + (medium ? "-m" : "") + ".webp";
}
function key(w: Wall, medium = false) {
  return path(w, medium) + "?v=" + w.hash;
}
async function cache(name: string) {
  try {
    return await caches.open(name);
  } catch {
    return null;
  }
}
async function read(c: Cache | null, k: string) {
  return c?.match(k).catch(() => undefined);
}
export async function installed() {
  const c = await cache(packs);
  if (!c) return new Set<string>();
  const files = await c.keys();
  const valid = new Set(walls.map((w) => key(w)));
  const result = new Set<string>();
  for (const f of files) {
    const u = new URL(f.url);
    if (!valid.has(u.pathname + u.search)) await c.delete(f);
    else result.add(u.pathname.split("/").pop()!.split(".")[0]);
  }
  return result;
}
async function retrieve(w: Wall, medium: boolean, signal?: AbortSignal) {
  const url = path(w, medium);
  const res = await fetch(url, { signal });
  if (!res.ok) throw Error("Wallpaper unavailable");
  const blob = await res.blob();
  if (blob.size !== (medium ? w.medium : w.bytes))
    throw Error("Incomplete file");
  if (!medium) {
    const hash = Array.from(
      new Uint8Array(
        await crypto.subtle.digest("SHA-256", await blob.arrayBuffer()),
      ),
    )
      .map((n) => n.toString(16).padStart(2, "0"))
      .join("");
    if (hash !== w.hash) throw Error("Wallpaper integrity check failed");
  }
  return blob;
}
export async function download(w: Wall, remove: boolean, signal: AbortSignal) {
  const c = await cache(packs);
  if (!c) throw Error("Storage unavailable");
  if (remove) {
    await c.delete(key(w));
    return;
  }
  const blob = await retrieve(w, false, signal);
  signal.throwIfAborted();
  await c.put(key(w), new Response(blob));
  await (await cache(recent))?.delete(key(w));
}
export async function clearRecent() {
  await caches.delete(recent);
}
export async function cacheSize() {
  const c = await cache(recent);
  const files = (await c?.keys()) || [];
  return (
    await Promise.all(
      files.map(async (f) => (await (await c?.match(f))?.blob())?.size || 0),
    )
  ).reduce((a, b) => a + b, 0);
}
export async function media(
  w: Wall,
  medium: boolean,
  signal: AbortSignal,
  remember: boolean,
) {
  const c = await cache(recent),
    p = await cache(packs);
  const full = (await read(p, key(w))) || (await read(c, key(w)));
  if (full) return full.blob();
  const k = key(w, medium),
    saved = await read(c, k);
  if (saved) return saved.blob();
  let blob: Blob;
  try {
    blob = await retrieve(w, medium, signal);
  } catch (e) {
    if (signal.aborted) throw e;
    if (medium) return retrieve(w, false, signal);
    throw e;
  }
  if (c && remember && !w.starter && !desktop) {
    try {
      await c.put(k, new Response(blob));
      for (const f of (await c.keys()).slice(0, -4)) await c.delete(f);
    } catch {
      /* Browser storage can be read-only. */
    }
  }
  return blob;
}
export function useMedium(w: Wall, width: number, height: number, look: Look) {
  const ratio = 2880 / w.w;
  const fit = look.fit === "Fit" ? Math.min : Math.max;
  return (
    !document.fullscreenElement &&
    fit(width / 2880, height / (w.h * ratio)) * devicePixelRatio <= 1
  );
}
export function choose(list: Wall[], current: string) {
  const choices = list.filter((w) => w.id !== current);
  return choices[Math.floor(Math.random() * choices.length)] || list[0];
}
export function pool(name: string, liked: string[]) {
  return walls.filter(
    (w) =>
      name === "All" ||
      (name === "Favourites" && liked.includes(w.id)) ||
      groups[w.group] === name,
  );
}
