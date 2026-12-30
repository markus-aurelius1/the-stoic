export const seasons = [
  "Winter",
  "Spring",
  "Summer",
  "Monsoon",
  "Autumn",
] as const;
export type Season = (typeof seasons)[number];
export const lights = [
  "Original",
  "Morning",
  "Afternoon",
  "Sunset",
  "Night",
] as const;
// The four components are the existing Morning, Afternoon, Sunset and Night grades.
export function lighting(
  light: (typeof lights)[number],
  cycle: readonly number[] | undefined,
  stamp: number,
  still = false,
) {
  const weights = [0, 0, 0, 0];
  if (!cycle) {
    if (light !== "Original") weights[lights.indexOf(light) - 1] = 1;
    return weights;
  }
  const date = new Date(stamp),
    hour = date.getHours() + date.getMinutes() / 60;
  const i = cycle.findLastIndex((h) => h <= hour);
  const phase = i < 0 ? 3 : i;
  const progress = still
    ? 1
    : Math.min(1, hour + (i < 0 ? 24 : 0) - cycle[phase]);
  const blend = progress * progress * (3 - 2 * progress);
  weights[phase] = blend;
  weights[(phase + 3) % 4] = 1 - blend;
  return weights;
}
type Rect = [number, number, number, number];
export type Landscape = {
  id: string;
  name: string;
  season: Season;
  kind:
    "Study" | "Woodland" | "Water" | "Hills" | "Meadow" | "Minimal" | "City";
  hour: Exclude<(typeof lights)[number], "Original">;
  sun: [number, number];
  trees?: Rect;
  water?: Rect;
  room?: number;
};
export const moods = [
  "Stillness",
  "Renewal",
  "Vitality",
  "Tranquillity",
  "Reflection",
];
const canopy: Rect = [-0.1, -0.1, 1.1, 0.48],
  meadow: Rect = [-0.1, 0.33, 1.1, 1.1];
export const landscapes: Landscape[] = [
  {
    id: "hearth",
    name: "Fjord study",
    season: "Winter",
    kind: "Study",
    hour: "Night",
    sun: [0.86, 0.67],
    room: 1,
  },
  {
    id: "blossom",
    name: "Sakura veranda",
    season: "Spring",
    kind: "Study",
    hour: "Morning",
    sun: [0.77, 0.34],
    room: 2,
    water: [0.35, 0.63, 0.83, 0.8],
    trees: [0.18, 0.07, 0.71, 0.34],
  },
  {
    id: "loggia",
    name: "The lemon terrace",
    season: "Summer",
    kind: "Study",
    hour: "Afternoon",
    sun: [0.27, 0.12],
    room: 3,
    water: [0.24, 0.52, 0.66, 0.69],
    trees: [-0.1, -0.1, 0.43, 0.35],
  },
  {
    id: "downpour",
    name: "Midnight café",
    season: "Monsoon",
    kind: "Study",
    hour: "Night",
    sun: [0.92, 0.18],
    room: 4,
  },
  {
    id: "stacks",
    name: "The west library",
    season: "Autumn",
    kind: "Study",
    hour: "Sunset",
    sun: [0.12, 0.2],
    room: 5,
  },
  {
    id: "summit",
    name: "Vosges alpenglow",
    season: "Winter",
    kind: "Hills",
    hour: "Sunset",
    sun: [0.16, 0.36],
  },
  {
    id: "brook",
    name: "Thaw",
    season: "Winter",
    kind: "Water",
    hour: "Morning",
    sun: [0.45, 0.19],
    water: [-0.1, 0.79, 0.45, 0.96],
  },
  {
    id: "birch",
    name: "Hokkaido hush",
    season: "Winter",
    kind: "Woodland",
    hour: "Morning",
    sun: [0.76, 0.14],
  },
  {
    id: "firs",
    name: "Above the clouds",
    season: "Winter",
    kind: "Woodland",
    hour: "Afternoon",
    sun: [0.12, 0.17],
  },
  {
    id: "ice",
    name: "Polar moon",
    season: "Winter",
    kind: "Minimal",
    hour: "Night",
    sun: [0.72, 0.26],
  },
  {
    id: "park",
    name: "Chidorigafuchi",
    season: "Spring",
    kind: "City",
    hour: "Afternoon",
    sun: [0.76, 0.18],
    trees: canopy,
  },
  {
    id: "path",
    name: "The moss bridge",
    season: "Spring",
    kind: "Woodland",
    hour: "Morning",
    sun: [0.71, 0.12],
    trees: canopy,
  },
  {
    id: "field",
    name: "The long meadow",
    season: "Spring",
    kind: "Meadow",
    hour: "Sunset",
    sun: [0.06, 0.09],
    trees: meadow,
  },
  {
    id: "poppies",
    name: "Cornflower lane",
    season: "Spring",
    kind: "Meadow",
    hour: "Afternoon",
    sun: [0.72, 0.06],
    trees: [-0.1, 0.57, 1.1, 1.1],
  },
  {
    id: "dawn",
    name: "Apricot dawn",
    season: "Spring",
    kind: "Minimal",
    hour: "Morning",
    sun: [0.31, 0.36],
  },
  {
    id: "lake",
    name: "Moraine Lake",
    season: "Summer",
    kind: "Water",
    hour: "Morning",
    sun: [0.53, 0.14],
    water: [0.16, 0.63, 0.91, 0.92],
  },
  {
    id: "amalfi",
    name: "Amalfi after dark",
    season: "Summer",
    kind: "Water",
    hour: "Night",
    sun: [0.14, 0.17],
    water: [-0.1, 0.845, 1.1, 1.1],
  },
  {
    id: "cliffs",
    name: "Baikal in gold",
    season: "Summer",
    kind: "Hills",
    hour: "Sunset",
    sun: [0.27, 0.26],
    water: [-0.1, 0.42, 0.41, 0.59],
  },
  {
    id: "emerald",
    name: "Jade lagoon",
    season: "Summer",
    kind: "Water",
    hour: "Afternoon",
    sun: [0.34, 0.1],
    water: [0.56, 0.43, 1.1, 0.92],
    trees: canopy,
  },
  {
    id: "tide",
    name: "Solar tide",
    season: "Summer",
    kind: "Minimal",
    hour: "Sunset",
    sun: [0.73, 0.5],
    water: [-0.1, 0.65, 1.1, 1.1],
  },
  {
    id: "mist",
    name: "Canopy fog",
    season: "Monsoon",
    kind: "Woodland",
    hour: "Morning",
    sun: [0.57, 0.21],
    trees: canopy,
  },
  {
    id: "valley",
    name: "Cloud pass",
    season: "Monsoon",
    kind: "Hills",
    hour: "Afternoon",
    sun: [0.46, 0.37],
    trees: [-0.1, 0.8, 1.1, 1.1],
  },
  {
    id: "mirror",
    name: "Rain on Plitvice",
    season: "Monsoon",
    kind: "Water",
    hour: "Morning",
    sun: [0.48, 0.12],
    water: [0.21, 0.45, 0.79, 0.68],
    trees: canopy,
  },
  {
    id: "road",
    name: "Rangamati bend",
    season: "Monsoon",
    kind: "Woodland",
    hour: "Afternoon",
    sun: [0.43, 0.26],
    trees: [-0.1, 0.25, 0.37, 1.1],
  },
  {
    id: "veil",
    name: "Blue veils",
    season: "Monsoon",
    kind: "Minimal",
    hour: "Night",
    sun: [0.25, 0.23],
  },
  {
    id: "grove",
    name: "Last light",
    season: "Autumn",
    kind: "Woodland",
    hour: "Sunset",
    sun: [0.72, 0.48],
    trees: canopy,
  },
  {
    id: "rushes",
    name: "Copper shore",
    season: "Autumn",
    kind: "Water",
    hour: "Morning",
    sun: [0.25, 0.27],
    water: [-0.1, 0.66, 0.56, 1.1],
  },
  {
    id: "maple",
    name: "Tanzawa maples",
    season: "Autumn",
    kind: "Water",
    hour: "Afternoon",
    sun: [0.49, 0.17],
    trees: canopy,
    water: [0.29, 0.76, 0.71, 0.91],
  },
  {
    id: "meguro",
    name: "Meguro lights",
    season: "Autumn",
    kind: "City",
    hour: "Night",
    sun: [0.34, 0.31],
    trees: canopy,
  },
  {
    id: "ochre",
    name: "Ochre hills",
    season: "Autumn",
    kind: "Minimal",
    hour: "Sunset",
    sun: [0.76, 0.38],
  },
];
export const landscape = (id: string) => landscapes.find((s) => s.id === id);
export const seasonOf = (id: string): Season | undefined =>
  landscape(id)?.season ??
  (id === "rain"
    ? "Monsoon"
    : ["snowfall", "wind", "lamp", "first"].includes(id)
      ? "Winter"
      : undefined);
export const artURL = (scene: Landscape, small = false) =>
  "/scenery/" +
  scene.id +
  (small
    ? "-sm.webp"
    : scene.room || scene.kind === "Minimal"
      ? ".webp"
      : ".avif");
