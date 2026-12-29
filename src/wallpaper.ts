import { scenes, type Data } from "./model.ts";
import { isScene, scenes as drawn } from "./snow.ts";
import { landscapes, seasonOf } from "./seasons.ts";

export const backdrops = Object.keys(drawn).filter(isScene);
export const catalogue = [...backdrops, ...landscapes.map((x) => x.id)];
export const sceneName = (id: string) => scenes[id];

export function select(d: Data, id: string) {
  d.settings.scene = id;
  const w = d.wallpapers;
  if (id === "custom") {
    if (!w.photo) return;
    id = "import:" + w.photo;
  }
  w.recent = [id, ...w.recent.filter((x) => x !== id)];
}
export function nextBackdrop(d: Data) {
  const { pool, liked } = d.wallpapers;
  const list =
    pool === "Favourites"
      ? catalogue.filter((id) => liked.includes(id))
      : pool === "Current season"
        ? catalogue.filter((id) => seasonOf(id) === seasonOf(d.settings.scene))
        : catalogue;
  const index = list.findIndex((id) => id === d.settings.scene);
  return list[index + 1] ?? list[0];
}
