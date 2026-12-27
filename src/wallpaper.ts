import { scenes, type Data } from "./model.ts";
import { isScene, scenes as drawn } from "./snow.ts";

export const backdrops = Object.keys(drawn).filter(isScene);
export const sceneName = (id: string) => scenes[id];

export function select(d: Data, id: string) {
  d.settings.scene = id;
  if (id === "custom") return;
  const w = d.wallpapers;
  w.recent = [id, ...w.recent.filter((x) => x !== id)];
}
export function nextBackdrop(d: Data) {
  const { pool, liked } = d.wallpapers;
  const list =
    pool === "Favourites"
      ? backdrops.filter((id) => liked.includes(id))
      : backdrops;
  const index = list.findIndex((id) => id === d.settings.scene);
  return list[index + 1] ?? list[0];
}
