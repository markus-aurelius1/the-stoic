import recordings from "./recordings.json" with { type: "json" };
import sources from "./stations.json" with { type: "json" };

export const groups = {
  Weather: ["Light rain", "Heavy rain", "Window rain", "Thunderstorm", "Wind"],
  Nature: ["Forest", "Birds", "River", "Waterfall", "Ocean", "Crickets"],
  Cozy: ["Fireplace", "Library", "Café", "Writing", "Pages"],
  Noise: ["White noise", "Pink noise", "Brown noise", "Green noise"],
};
export const scores = [
  "Still Hours",
  "Driftwood",
  "Blue Silence",
  "Afterglow",
  "First Light",
];
export const sounds = [...Object.values(groups).flat(), ...scores];
export type Levels = Record<string, number>;
export const scapes: {
  id: string;
  name: string;
  levels: Levels;
  pair: string;
}[] = [
  {
    id: "library",
    name: "The Rainy Library",
    levels: {
      "Window rain": 0.74,
      Thunderstorm: 0.16,
      Library: 0.24,
      Pages: 0.16,
      Fireplace: 0.21,
    },
    pair: "N0snMcR6aaA",
  },
  {
    id: "rainy-cafe",
    name: "Rainy café",
    levels: { Café: 0.51, "Light rain": 0.34, Writing: 0.17 },
    pair: "cWJRvYR5YrI",
  },
  {
    id: "retreat",
    name: "Mountain Retreat",
    levels: { Fireplace: 0.65, Wind: 0.28, Forest: 0.31 },
    pair: "qH3fETPsqXU",
  },
  {
    id: "garden",
    name: "The Stoic Garden",
    levels: { Birds: 0.38, River: 0.48, Forest: 0.26 },
    pair: "jXAEIWcGXwE",
  },
  {
    id: "midnight",
    name: "Midnight Scholar",
    levels: {
      Crickets: 0.24,
      Writing: 0.32,
      Thunderstorm: 0.29,
      Fireplace: 0.23,
    },
    pair: "EGt2aHYidqs",
  },
  {
    id: "himalaya",
    name: "Himalayan Solitude",
    levels: { Wind: 0.56, Waterfall: 0.24, River: 0.21 },
    pair: "RJYe0nmoSWo",
  },
  {
    id: "ocean",
    name: "Ocean Hideaway",
    levels: { Ocean: 0.71, Wind: 0.18, Birds: 0.12 },
    pair: "w9S5ID3nfOc",
  },
  {
    id: "athenaeum",
    name: "The Athenaeum",
    levels: { Library: 0.42, Pages: 0.23, Writing: 0.17, Fireplace: 0.39 },
    pair: "Gke8g8JI2S4",
  },
  {
    id: "winter-air",
    name: "Winter · Stillness",
    levels: { Fireplace: 0.46, Wind: 0.19, Pages: 0.08 },
    pair: "qH3fETPsqXU",
  },
  {
    id: "spring-air",
    name: "Spring · Renewal",
    levels: { Birds: 0.31, River: 0.44, Forest: 0.28 },
    pair: "jXAEIWcGXwE",
  },
  {
    id: "summer-air",
    name: "Summer · Vitality",
    levels: { Ocean: 0.53, Wind: 0.15, Crickets: 0.1 },
    pair: "w9S5ID3nfOc",
  },
  {
    id: "monsoon-air",
    name: "Monsoon · Tranquillity",
    levels: { "Window rain": 0.47, "Light rain": 0.28, River: 0.22 },
    pair: "cWJRvYR5YrI",
  },
  {
    id: "autumn-air",
    name: "Autumn · Reflection",
    levels: { Forest: 0.43, Wind: 0.25, Writing: 0.12 },
    pair: "Gke8g8JI2S4",
  },
];
export const piano = recordings.filter((r) => r.layer === "Piano");
export const packs = Object.entries({ ...groups, Piano: ["Piano"] })
  .filter(([name]) => name !== "Noise")
  .map(([name, layers]) => ({
    name,
    tracks: recordings.filter((r) => layers.includes(r.layer)),
  }));
export type Recording = (typeof recordings)[number];
// Audio lives in a separate, versioned cache so shell updates leave downloads intact.
const cacheName = "field-recordings-v1";
export async function readTrack(
  track: Recording,
  signal?: AbortSignal,
  download = false,
) {
  const cache = await globalThis.caches?.open(cacheName).catch(() => null);
  const stored = await cache?.match(track.file).catch(() => undefined);
  if (stored) return stored;
  const r = await fetch(track.file, { signal });
  if (!r.ok || !r.headers.get("Content-Type")?.startsWith("audio/"))
    throw Error("Recording unavailable");
  if (download) {
    if (!cache) throw Error("Browser storage unavailable");
    const blob = await r.blob();
    if (blob.size !== track.bytes) throw Error("Incomplete download");
    await cache.put(track.file, new Response(blob));
  }
  return r;
}
export async function downloaded() {
  const keys = await (await caches.open(cacheName)).keys();
  return new Set(keys.map((k) => new URL(k.url).pathname));
}
export async function removePack(tracks: Recording[]) {
  const cache = await caches.open(cacheName);
  await Promise.all(tracks.map((r) => cache.delete(r.file)));
}

export interface Station {
  key: string;
  name: string;
  genre: string;
  mood: string;
  activity: string;
  video?: string;
  playlist?: string;
  alternates?: string[];
  channel?: string;
  stream?: string;
  live?: boolean;
  external?: boolean;
  url: string;
}
const videoUrl = (id: string) => "https://www.youtube.com/watch?v=" + id;
export const stations: Station[] = sources.map((s) => {
  const { genre, mood, activity } = s;
  return {
    key: s.id,
    name:
      s.id === "N0snMcR6aaA"
        ? "Lofi Girl Piano"
        : s.id === "jXAEIWcGXwE"
          ? "Lofi Girl Classical"
          : s.author,
    external: !s.embed,
    genre,
    mood,
    activity,
    video: s.id,
    playlist: s.playlist,
    alternates: s.alternates,
    live: s.live,
    channel: s.channelURL,
    url: videoUrl(s.id),
  };
});
export function customStation(name: string, url: string): Station | undefined {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" || u.username || u.password || !name.trim())
      return;
    const host = u.hostname.toLowerCase().replace(/^(www\.|m\.|music\.)/, "");
    const station = {
      name: name.trim(),
      key: "url:" + url,
      genre: "Custom",
      activity: "",
      mood: "",
      url,
    };
    if (["youtube.com", "youtube-nocookie.com", "youtu.be"].includes(host)) {
      const path = u.pathname.split("/");
      const id =
        host === "youtu.be"
          ? path[1]
          : ["live", "embed", "shorts"].includes(path[1])
            ? path[2]
            : u.searchParams.get("v");
      const list = u.searchParams.get("list");
      const video = id && /^[\w-]{11}$/.test(id) ? id : undefined;
      const playlist = list && /^[\w-]{10,80}$/.test(list) ? list : undefined;
      if (video || playlist) return { ...station, video, playlist };
      return;
    }
    if (
      /(^|\.)(youtube\.com|youtu\.be|youtube-nocookie\.com|googlevideo\.com)$/.test(
        host,
      )
    )
      return;
    return { ...station, stream: url };
  } catch {
    return;
  }
}
