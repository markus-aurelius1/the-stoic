import {
  activeSubjects,
  newTask,
  scenes,
  uid,
  type Data,
  type Draft,
} from "./model.ts";
import { select } from "./wallpaper.ts";

export type Preset = Data["presets"][number];
type Mix = Pick<
  NonNullable<Preset["ritual"]>,
  "levels" | "listening" | "tick" | "master" | "music" | "musicVolume"
>;
export function configuration({
  mode,
  minutes,
  short,
  long,
  rounds,
}: Draft | Preset) {
  return { mode, minutes, short, long, rounds, round: 1 };
}
export function snapshotRitual(
  d: Data,
  name: string,
  mix: Mix,
  subject: boolean,
  files?: string,
): Preset {
  const w = d.wallpapers,
    draft = d.timer ?? d.draft;
  return {
    name,
    ...configuration(draft),
    ...(files ? { files } : {}),
    ritual: {
      kind: draft.kind,
      ...(subject ? { subject: draft.subject } : {}),
      scene: d.settings.scene,
      look: w.look,
      amount: w.amount,
      ground: w.ground,
      snow: w.snow,
      atmosphere: w.atmosphere,
      ...mix,
    },
  };
}

export function applyRitual(d: Data, p: Preset, hasArt = false) {
  if (d.timer)
    throw Error("Finish the current timer before applying a ritual.");
  Object.assign(d.draft, configuration(p));
  const r = p.ritual;
  if (!r) return;
  d.draft.kind = r.kind;
  if (r.subject !== undefined) {
    const subject = activeSubjects(d).find((s) => s.id === r.subject)?.id ?? "";
    if (subject !== d.draft.subject) {
      Object.assign(d.draft, { subject, task: "" });
      delete d.draft.project;
    }
  }
  if (Object.hasOwn(scenes, r.scene) && (r.scene !== "custom" || hasArt)) {
    if (r.scene === "custom") delete d.wallpapers.photo;
    select(d, r.scene);
    Object.assign(d.wallpapers, {
      rotation: "Off",
      look: r.look,
      ground: r.ground,
      snow: r.snow,
    });
    if (r.atmosphere) d.wallpapers.atmosphere = r.atmosphere;
    if (r.amount) d.wallpapers.amount = r.amount;
  }
  const s = d.studio;
  // A zero master, channel mute or zero tick stays silent until explicitly changed.
  if (s.master !== 0) s.master = r.master;
  if (s.musicVolume !== 0) s.musicVolume = r.musicVolume;
  if (r.tick)
    s.tick = { ...r.tick, volume: s.tick.volume === 0 ? 0 : r.tick.volume };
  if (r.listening) {
    const muted = [
      ...new Set([...(s.listening?.muted ?? []), ...r.listening.muted]),
    ];
    s.listening = {
      ...r.listening,
      muted,
      solo: muted.includes(r.listening.solo) ? "" : r.listening.solo,
      ambience: s.listening?.ambience === 0 ? 0 : r.listening.ambience,
    };
  }
}
export function captureThought(
  d: Data,
  text: string,
  at: number,
  task = false,
) {
  const value = text.trim();
  if (!value) return;
  const subject = (d.timer ?? d.draft).subject;
  if (task) d.tasks.push({ ...newTask("", subject), name: value });
  else
    d.thoughts[uid()] = { text: value, at, group: d.timer?.id ?? "", subject };
}
export function convertThought(d: Data, id: string) {
  const note = d.thoughts[id];
  if (!note) throw Error("This thought was already changed.");
  const subject =
    activeSubjects(d).find((s) => s.id === note.subject)?.id ?? "";
  d.tasks.push({ ...newTask("", subject), name: note.text });
  delete d.thoughts[id];
}
