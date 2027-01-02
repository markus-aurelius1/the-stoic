import { syncKnowledge, type Knowledge } from "./revision.ts";
import { palette } from "./tones.ts";
import { steps } from "./quotes.ts";
import { scenes as backdrops } from "./snow.ts";
import { landscapes, lights } from "./seasons.ts";
import { z } from "zod";
export const MIN = 60000,
  HOUR = 60 * MIN;
export const uid = () => crypto.randomUUID();
export const pad = (n: number) => String(n).padStart(2, "0");
export function day(t = Date.now()) {
  const d = new Date(t);
  return [
    String(d.getFullYear()).padStart(4, "0"),
    pad(d.getMonth() + 1),
    pad(d.getDate()),
  ].join("-");
}
export const midnight = (d: string) => new Date(d + "T00:00").getTime();
export function add(d: string, n: number) {
  const x = new Date(d + "T12:00");
  x.setDate(x.getDate() + n);
  return day(+x);
}
export function dates(a: string, b: string) {
  const result = [];
  for (let d = a; d <= b && d.length === 10; d = add(d, 1)) result.push(d);
  return result;
}
export const weekday = (d: string) => (new Date(midnight(d)).getDay() + 6) % 7;
export const week = (d: string) => add(d, -weekday(d));
const formats = new Map<string, Intl.DateTimeFormat>();
export function format(
  d: string,
  opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" },
) {
  const key = JSON.stringify(opts);
  let formatter = formats.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", opts);
    formats.set(key, formatter);
  }
  return formatter.format(midnight(d));
}
export const time = (t: number) => new Date(t).toTimeString().slice(0, 5);
export const local = (t: number) =>
  day(t) +
  "T" +
  new Date(t).toTimeString().slice(0, 8) +
  "." +
  String(t % 1000).padStart(3, "0");
export function duration(ms: number) {
  let m = Math.floor(ms / MIN);
  return m >= 60
    ? Math.floor(m / 60) + "h" + (m % 60 ? " " + (m % 60) + "m" : "")
    : m
      ? m + "m"
      : ms > 0
        ? ms < 1000
          ? "<1s"
          : Math.floor(ms / 1000) + "s"
        : "0m";
}
export function clock(ms: number, ceil = false) {
  const s = Math.max(0, (ceil ? Math.ceil : Math.floor)(ms / 1000));
  return (
    (s >= 3600 ? pad(Math.floor(s / 3600)) + ":" : "") +
    pad(Math.floor(s / 60) % 60) +
    ":" +
    pad(s % 60)
  );
}
export const share = (n: number, total: number) =>
  n > 0 && n * 100 < total
    ? "<1"
    : n < total && n * 100 > total * 99
      ? ">99"
      : percent(n, total);
export const percent = (n: number, total: number) =>
  total ? Math.round((n / total) * 100) : 0;
export const modes = [
  "Pomodoro",
  "Stopwatch",
  "Countdown",
  "Deep work",
  "Flowtime",
  "Exam",
] as const;
export const kinds = ["Focus", "Break", "Distraction", "Personal"] as const;
export const themes = ["Light", "Dark", "OLED", "Pastel", "Cozy", "Minimal"];
export const scenes: Record<string, string> = {
  ...Object.fromEntries(
    Object.entries(backdrops).map(([id, s]) => [id, s.name]),
  ),
  ...Object.fromEntries(landscapes.map((s) => [s.id, s.name])),
  custom: "Your image",
};
const str = z.string(),
  num = z.number().nonnegative(),
  bool = z.boolean(),
  id = str.min(1),
  date = z.union([z.iso.date(), z.literal("")]);
const optionalArchive = { archived: bool.optional() };
const label = z.object({
  id,
  name: id,
  archived: bool,
  target: num,
  description: str.optional(),
});
const subject = label.extend({
  paper: str.trim().max(100).optional(),
  inactive: bool.optional(),
  icon: str,
  color: z.string().regex(/^#[a-f0-9]{6}$/i),
  project: str,
  fav: bool,
});
const project = label.extend({
  exam: date,
  color: str.regex(/^#[a-f0-9]{6}$/i).optional(),
  icon: str.optional(),
});
const task = z.object({
  ...optionalArchive,
  event: bool.optional(),
  project: str.optional(),
  series: id.optional(),
  skipPlan: date.optional(),
  flex: z
    .object({
      start: z.int().positive().max(253402214400000),
      minutes: z.int().min(1).max(1440),
      review: bool,
      locked: bool,
    })
    .optional(),
  review: z
    .object({
      archived: bool.optional(),
      dismissed: str.optional(),
      actions: z
        .array(
          z.object({
            id,
            at: z.int().positive().max(253402214400000),
            date: z.iso.date(),
            kind: z.enum(["Reviewed", "Again", "Restart"]),
          }),
        )
        .optional(),
      anchor: str.optional(),
      planned: date.optional(),
      defer: date.optional(),
      log: z
        .array(
          z.object({
            anchor: id,
            at: num,
            action: z.enum([
              "Scheduled",
              "Deferred",
              "Dismissed",
              "Archived",
              "Restored",
              "Reset",
            ]),
            date,
          }),
        )
        .optional(),
    })
    .optional(),
  id,
  name: id,
  subject: str,
  topic: str,
  tags: str.default(""),
  parent: str,
  due: date,
  at: str.regex(/^$|^(?:[01]\d|2[0-3]):[0-5]\d$/),
  estimate: num,
  priority: z.enum(["High", "Normal", "Low"]),
  repeat: z.enum(["Never", "Daily", "Weekdays", "Weekly", "Monthly"]),
  repeatUntil: date.optional(),
  monthDay: z.number().int().min(1).max(31).optional(),
  done: num,
  progress: bool,
  remind: str,
  starter: bool,
  next: str,
});
const meta = z.object({
  title: str.optional(),
  project: str.optional(),
  subject: str,
  task: str,
  description: str,
  notes: str,
  tags: str,
  kind: z.enum(kinds),
});
const times = z.object({ start: num, end: num });
const entry = meta.extend({
  // Original bounds distinguish a captured interval from manual time and later edits.
  trace: times
    .extend({ parts: z.int().positive(), limit: num, stopped: num })
    .optional(),
  study: z.enum(["auto", "revision", "study"]).optional(),
  again: bool.optional(),
  correction: z.enum(["learning", "revision", "auto"]).optional(),
  quality: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
  ...optionalArchive,
  id,
  group: id,
  ...times.shape,
});
const config = z.object({
  mode: z.enum(modes),
  minutes: num.min(1).max(1440),
  short: num.min(1).max(240),
  long: num.min(1).max(240),
  rounds: num.min(1),
  round: num,
});
const draft = meta.extend(config.shape);
const timer = draft.extend({
  revising: bool.optional(),
  id,
  from: num,
  parts: z.array(times),
  limit: num,
});
const mix = z.record(str, num.max(1));
const station = z.object({ name: id, url: id, ...optionalArchive });
export const movements = [
  "Off",
  "Wristwatch",
  "Pocket watch",
  "Mantel clock",
  "Wall clock",
  "Pendulum",
  "Desk clock",
  "Soft ticking",
] as const;
const tick = z.object({
  kind: z.enum(movements).default("Off"),
  volume: num.max(1).default(0.45),
  breaks: bool.default(false),
});
const listening = z.object({
  ambience: num.max(1),
  warmth: num.max(1),
  density: num.max(1),
  muted: z.array(str),
  solo: str,
});
const studio = z.object({
  listening: listening.optional(),
  last: z.object({ levels: mix, title: str, piano: str.optional() }).optional(),
  tick: tick.default(() => tick.parse({})),
  master: num.max(1).optional(),
  musicVolume: num.max(1).optional(),
  resume: z.object({ id, key: id }).optional(),
  favourites: z.array(str),
  recent: z.array(str),
  stations: z.array(station),
  focus: str,
  breakAmbience: z.enum(["Continue", "Quieter", "Pause"]),
  breakMusic: z.enum(["Continue", "Pause"]),
  bell: z.enum(["Glass", "Dawn", "Wood"]),
});
const studioDefaults: z.infer<typeof studio> = {
  tick: tick.parse({}),
  favourites: [],
  recent: [],
  stations: [],
  focus: "",
  breakAmbience: "Continue",
  breakMusic: "Continue",
  bell: "Glass",
};
export const lookSchema = z.object({
  fit: z.enum(["Fill", "Fit", "Stretch"]).default("Fill"),
  x: num.max(100).default(50),
  y: num.max(100).default(50),
  brightness: num.max(160).default(100),
  contrast: num.max(160).default(100),
  saturation: num.max(200).default(100),
  dim: num.max(90).default(12),
  blur: num.max(24).default(0),
  accent: bool.default(true),
});
export type Look = z.infer<typeof lookSchema>;
const hour = z.int().min(0).max(23);
export const atmosphereSchema = z.object({
  haze: num.max(100).default(100),
  paused: bool.default(false),
  speed: num.min(25).max(175).default(100),
  brightness: num.max(150).default(100),
  dim: num.max(90).default(0),
  cycle: z
    .tuple([hour, hour, hour, hour])
    .refine((xs) => xs.every((x, i) => !i || x > xs[i - 1]))
    .optional(),
  light: z.enum(lights).default("Original"),
  quality: z.enum(["Adaptive", "Battery saver", "High"]).default("Adaptive"),
  lightning: bool.default(false),
});
export type Atmosphere = z.infer<typeof atmosphereSchema>;
const wallpapers = z.object({
  atmosphere: atmosphereSchema.prefault({}),
  photo: str.optional(),
  snow: bool.default(true),
  look: lookSchema.prefault({}),
  amount: z.enum(["Light", "Medium", "Heavy"]).default("Medium"),
  ground: z.enum(["Appearance", "Black"]).default("Appearance"),
  liked: z.array(str).default([]),
  recent: z.array(str).default([]),
  rotation: z
    .enum(["Off", "Interval", "Time of day", "New session"])
    .default("Off"),
  minutes: num.min(1).default(30),
  pool: str.default("All"),
  saved: z
    .array(
      z.object({
        name: id,
        ...optionalArchive,
        scene: id,
        atmosphere: atmosphereSchema.optional(),
        amount: z.enum(["Light", "Medium", "Heavy"]).optional(),
        files: id.optional(),
        look: lookSchema,
        levels: mix,
        listening: listening.optional(),
        tick: tick.optional(),
        master: num.max(1),
        music: str,
        musicVolume: num.max(1),
        motion: bool,
      }),
    )
    .default([]),
});
const settings = z.object({
  accent: str.regex(/^#[a-f0-9]{6}$/i).optional(),
  name: str,
  workspace: str,
  theme: str,
  scene: str,
  flip: bool,
  quotes: bool,
  companion: bool,
  motion: bool,
  game: bool,
  collapsed: bool,
  goal: num,
  weekly: num,
  monthly: num,
  yearly: num,
  rest: z.array(num),
  away: z
    .array(
      z
        .object({ from: z.iso.date(), to: z.iso.date() })
        .refine((x) => x.from <= x.to),
    )
    .default([]),
  hidden: z.array(str),
  reminder: num,
  idle: num,
  fade: bool.default(true),
  follow: bool.default(true),
  chime: bool,
  challenge: num,
});
const named = z.object({ name: id, ...optionalArchive });
const identity = named.extend({ id });
const habit = identity.extend({ days: z.array(z.iso.date()) });
const preset = config.extend({
  ...named.shape,
  favourite: bool.optional(),
  files: id.optional(),
  ritual: wallpapers.shape.saved
    .unwrap()
    .element.omit({ name: true, archived: true, files: true, motion: true })
    .extend({
      subject: str.optional(),
      kind: z.enum(kinds),
      ground: wallpapers.shape.ground,
      snow: bool,
    })
    .optional(),
});
const savedMix = named.extend({
  levels: mix,
  listening: listening.optional(),
  tick: tick.optional(),
});
const view = named.extend({
  project: str.default(""),
  tags: str.default(""),
  subject: str,
  q: str,
  priority: str,
});
const goal = identity.extend({
  subject: str,
  target: num.positive(),
  from: date,
  due: date,
  milestone: bool,
});
const profile = identity.extend({ settings });
const playlist = identity.extend({
  tracks: z.array(id),
  repeat: bool.optional(),
  seconds: num.int().max(86400).optional(),
  local: z.array(z.object({ key: id, files: id, name: id })).optional(),
});
const photo = identity.extend({ files: id });
export const records = {
  projects: project,
  subjects: subject,
  tasks: task,
  entries: entry,
  habits: habit,
  presets: preset,
  mixes: savedMix,
  views: view,
  stations: station,
  environments: wallpapers.shape.saved.unwrap().element,
  topics: identity,
  tags: identity,
  goals: goal,
  profiles: profile,
  playlists: playlist,
  photos: photo,
};
export type Collection = keyof typeof records;
const collection = z.enum(
  Object.keys(records) as [Collection, ...Collection[]],
);
const removed = z
  .object({
    collection,
    index: num.int(),
    value: z.unknown(),
  })
  .transform((item, ctx) => {
    const result = records[item.collection].safeParse(item.value);
    if (result.success) return { ...item, value: result.data };
    ctx.addIssue({ code: "custom", message: "Invalid Trash item" });
    return z.NEVER;
  });
const link = z.object({
  collection,
  key: str,
  field: z.enum([
    "subject",
    "task",
    "parent",
    "next",
    "project",
    "tags",
    "topic",
    "description",
    "music",
  ]),
  before: str,
  after: str,
});
const bin = z.object({
  id,
  at: num,
  name: id,
  items: z.array(removed).min(1),
  links: z.array(link),
  favourites: z.array(str).optional(),
  playlistLinks: z
    .array(z.object({ id, before: z.array(id), after: z.array(id) }))
    .optional(),
  focusKey: str.optional(),
});

const position = z.int().nonnegative();
const quoteSettings = z.object({
  seed: z.string().min(1),
  at: z.object({
    begin: position,
    work: position,
    rest: position,
    done: position,
    full: position,
  }),
  every: z.literal([0, 5, 10, 20]),
  pool: z.enum(["Focus", "Full"]),
});
function newQuotes(): z.infer<typeof quoteSettings> {
  return {
    seed: uid(),
    at: { begin: 0, work: 0, rest: 0, done: 0, full: 0 },
    every: 10,
    pool: "Focus",
  };
}
const intervals = z
  .array(z.int().min(1).max(3650))
  .min(1)
  .max(32)
  .refine((xs) => xs.every((x, i) => !i || x > xs[i - 1]));
export const defaults = [1, 3, 7, 15, 30];
const revision = z.object({
  autoPlan: bool.default(false),
  planDate: date.optional(),
  days: intervals.default(() => [...defaults]),
  changes: z.array(z.object({ at: num, before: intervals })).default([]),
  reminder: str.regex(/^$|^(?:[01]\d|2[0-3]):[0-5]\d$/).default(""),
});
export const papers = [
  "Sociology Paper-1",
  "Sociology Paper-2",
  "GS-1",
  "GS-2",
  "GS-3",
  "GS-4",
  "Essay",
] as const;
export type Paper = (typeof papers)[number];
const writingGoal = z.object({
  target: z.int().positive().max(999999).default(500),
  essays: bool.default(false),
  deadline: date.default(""),
  started: date.default(""),
});
// The local study date stays stable across travel. For corrections, at is
// the time of recording, never a guessed time of writing.
const answer = z.object({
  id,
  paper: z.enum(papers),
  at: z.int().positive().max(8640000000000000),
  date: z.iso
    .date()
    .min(10)
    .refine((d) => d >= "1900-01-01"),
  retrospective: bool,
});
export function uniqueSubjects(values: string[]) {
  const seen = new Set<string>();
  return values
    .map((s) => s.trim())
    .filter((s) => {
      const key = s.toLowerCase();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}
export const mockSchema = z
  .object({
    id,
    at: answer.shape.at,
    name: str.trim().min(1),
    date: answer.shape.date,
    paper: z.enum(["GS", "CSAT"]),
    type: z.enum(["Sectional", "FLT/PYQ"]),
    subjects: z.array(str).transform(uniqueSubjects),
    total: z.int().min(1).max(300),
    attempted: position,
    correct: position,
  })
  .refine(
    (m) =>
      m.correct <= m.attempted &&
      m.attempted <= m.total &&
      (m.type === "Sectional" ? m.subjects.length > 0 : !m.subjects.length),
  );
export const schema = z.object({
  mocks: z.array(mockSchema).default([]),
  mockGoal: z.object({ gs: num.max(200).default(0) }).prefault({}),
  writingGoal: writingGoal.prefault({}),
  answers: z.array(answer).default([]),
  revision: revision.prefault({}),
  // Discard untrusted materialized views. Rebuild from validated source rows.
  knowledge: z
    .unknown()
    .optional()
    .transform((): Knowledge[] => []),
  quotes: quoteSettings.default(newQuotes),
  trash: z.array(bin).default([]),
  retention: z
    .union([z.literal(0), z.literal(7), z.literal(30), z.literal(90)])
    .default(0),
  analyticsSince: num.default(0),
  streakSince: num.default(0),
  topics: z.array(identity).default([]),
  tags: z.array(identity).default([]),
  goals: z.array(goal).default([]),
  profiles: z.array(profile).default([]),
  playlists: z.array(playlist).default([]),
  photos: z.array(photo).default([]),
  version: z.literal(2),
  rev: num,
  subjects: z.array(subject),
  projects: z.array(project),
  tasks: z.array(task),
  entries: z.array(entry),
  timer: timer.nullable(),
  draft,
  settings,
  habits: z.array(habit),
  presets: z.array(preset),
  mixes: z.array(savedMix),
  wallpapers: wallpapers.prefault({}),
  studio: studio.default(() => structuredClone(studioDefaults)),
  views: z.array(view),
  thoughts: z
    .record(
      id,
      z.object({ at: z.int().positive(), text: id, group: str, subject: str }),
    )
    .default({}),
  journal: z.record(str, str),
});
export type Data = z.infer<typeof schema>;
export type Subject = z.infer<typeof subject>;
export type Project = z.infer<typeof project>;
export type Task = z.infer<typeof task>;
export type Entry = z.infer<typeof entry>;
export type Draft = z.infer<typeof draft>;
export type Timer = z.infer<typeof timer>;
export type Settings = Data["settings"];
export type Meta = z.infer<typeof meta>;
export const blank: Meta = {
  subject: "",
  task: "",
  kind: "Focus",
  description: "",
  notes: "",
  tags: "",
};
export const newTask = (due = day(), subject = ""): Task => ({
  id: uid(),
  name: "",
  subject,
  topic: "",
  tags: "",
  parent: "",
  due,
  at: "",
  estimate: 25,
  priority: "Normal",
  repeat: "Never",
  done: 0,
  progress: false,
  remind: "",
  starter: false,
  next: "",
});
export function initial(): Data {
  const subjects = ["Mathematics", "Physics", "Literature", "Biology"].map(
    (name, i) => ({
      id: uid(),
      name,
      color: palette[i],
      icon: ["Calculator", "Atom", "Book", "Leaf"][i],
      project: "",
      fav: false,
      archived: false,
      target: 0,
    }),
  );
  return {
    mocks: [],
    mockGoal: { gs: 0 },
    writingGoal: writingGoal.parse({}),
    answers: [],
    knowledge: [],
    revision: revision.parse({}),
    trash: [],
    retention: 0,
    analyticsSince: 0,
    streakSince: 0,
    topics: [],
    tags: [],
    goals: [],
    profiles: [],
    playlists: [],
    photos: [],
    version: 2,
    rev: 0,
    quotes: newQuotes(),
    timer: null,
    draft: {
      ...blank,
      mode: "Pomodoro",
      minutes: 25,
      short: 5,
      long: 15,
      round: 1,
      rounds: 4,
    },
    entries: [],
    subjects,
    projects: [],
    habits: [],
    presets: [],
    mixes: [],
    wallpapers: wallpapers.parse({}),
    studio: structuredClone(studioDefaults),
    views: [],
    thoughts: {},
    journal: {},
    tasks: [
      "Practice integration problems",
      "Review thermodynamics notes",
      "Read Meditations, Book II",
      "Revise cell structure",
    ].map((name, i) => ({
      ...newTask(day(), subjects[i].id),
      name,
      estimate: [45, 30, 25, 20][i],
      starter: true,
    })),
    settings: {
      workspace: "Personal",
      name: "",
      theme: "Dark",
      scene: "snowfall",
      flip: true,
      quotes: true,
      companion: false,
      motion: true,
      game: true,
      collapsed: false,
      goal: 4,
      weekly: 24,
      monthly: 100,
      yearly: 1200,
      rest: [],
      away: [],
      hidden: [],
      reminder: 120,
      idle: 0,
      fade: true,
      follow: true,
      chime: true,
      challenge: 0,
    },
  };
}
export const total = (rows: { start: number; end: number }[]) =>
  rows.reduce((n, x) => n + x.end - x.start, 0);
export const focus = (rows: Entry[]) => rows.filter((x) => x.kind === "Focus");
export const count = (rows: Entry[]) => new Set(rows.map((x) => x.group)).size;
export const endAt = (t: Timer) =>
  t.limit ? t.from + t.limit - total(t.parts) : Infinity;
export function parts(t: Timer, now: number) {
  return t.from && now > t.from
    ? [...t.parts, { start: t.from, end: Math.min(now, endAt(t)) }]
    : t.parts;
}
export function elapsed(t: Timer, now: number) {
  return total(parts(t, now));
}
// Typed seconds can be repeating fractions of a minute. Keep timestamps integral.
export const limit = (d: Draft) =>
  ["Stopwatch", "Flowtime"].includes(d.mode) ? 0 : Math.round(d.minutes * MIN);
export function intoSecond(t: Timer, now: number) {
  return (((elapsed(t, now) - t.limit) % 1000) + 1000) % 1000;
}
export function display(d: Data, now: number) {
  const t = d.timer,
    l = t ? t.limit : limit(d.draft),
    used = t ? elapsed(t, now) : 0;
  return clock(l ? l - used : used, !!l);
}
export function live(d: Data, now: number): Entry[] {
  const t = d.timer;
  if (!t) return [];
  return parts(t, now).map((p, i) => ({
    ...metadata(t),
    ...p,
    id: t.id + "-" + i,
    group: t.id,
  }));
}
export function metadata(t: Meta): Meta {
  const { subject, task, kind, notes, description, tags } = t;
  return {
    subject,
    task,
    kind,
    notes,
    description,
    tags,
    ...(t.title ? { title: t.title } : {}),
    ...(t.project !== undefined ? { project: t.project } : {}),
  };
}
export function finish(d: Data, now: number) {
  if (d.timer) {
    if (d.settings.quotes) {
      const { at, every, pool } = d.quotes;
      const advance = 1 + steps(elapsed(d.timer, now), every);
      if (pool === "Full") at.full += advance;
      else {
        at.begin++;
        at.done++;
        if (d.timer.kind === "Break") at.rest += advance;
        else {
          at.work += advance;
          if (d.timer.parts.length) at.rest += advance;
        }
      }
    }
    const study = d.timer.revising ? "revision" : "study";
    const saved = live(d, now);
    const stopped = d.timer.from ? saved.at(-1)?.end : now;
    for (const part of saved)
      d.entries.push({
        ...part,
        study,
        trace: {
          start: part.start,
          end: part.end,
          parts: saved.length,
          limit: d.timer.limit,
          stopped: stopped ?? part.end,
        },
      });
    d.timer = null;
  }
}
export function begin(
  d: Data,
  now: number,
  change: Partial<Draft> = {},
  revising = false,
) {
  finish(d, now);
  d.draft = {
    ...d.draft,
    ...("subject" in change ? { project: undefined, title: "" } : {}),
    ...change,
  };
  if (d.draft.project === undefined) delete d.draft.project;
  const l = limit(d.draft);
  if (l === 0 && !["Stopwatch", "Flowtime"].includes(d.draft.mode))
    throw Error("Choose a positive duration.");
  d.timer = { ...d.draft, limit: l, id: uid(), parts: [], from: now };
  const task = d.tasks.find((x) => x.id === d.draft.task);
  if (task && task.project !== undefined && change.project === undefined)
    d.timer.project = task.project;
  if (revising) d.timer.revising = true;
  if (task && !task.done && !revising) {
    task.progress = true;
    task.starter = false;
  }
}
export function toggle(d: Data, now: number) {
  const t = d.timer;
  if (!t) return begin(d, now);
  if (t.from) {
    t.parts = parts(t, now);
    t.from = 0;
  } else t.from = now;
}
// Preserve a reminder's calendar offset across DST, weekends and variable month lengths.
export function reschedule(t: Task, due: string) {
  const offset =
    t.due && due ? (Date.parse(due) - Date.parse(t.due)) / 86400000 : 0;
  if (t.remind && due)
    t.remind =
      (t.due ? add(t.remind.slice(0, 10), offset) : due) + t.remind.slice(10);
  if (t.due !== due) delete t.monthDay;
  t.due = due;
}
export function complete(d: Data, id: string, now: number) {
  const t = d.tasks.find((x) => x.id === id);
  if (!t) return;
  t.starter = false;
  if (t.done) {
    t.done = 0;
    return;
  }
  t.done = now;
  t.progress = false;
  if (t.repeat !== "Never" && !d.tasks.some((x) => x.id === t.next)) {
    const origin = t.due || day(now);
    let due = add(origin, t.repeat === "Weekly" ? 7 : 1);
    if (t.repeat === "Weekdays") while (weekday(due) >= 5) due = add(due, 1);
    const anchor = t.monthDay || Number(origin.slice(-2));
    if (t.repeat === "Monthly") {
      const nextMonth = add(origin.slice(0, 8) + "01", 32).slice(0, 8) + "01";
      const last = add(add(nextMonth, 32).slice(0, 8) + "01", -1);
      due =
        nextMonth.slice(0, 8) + pad(Math.min(anchor, Number(last.slice(-2))));
    }
    if (t.repeatUntil && due > t.repeatUntil) return;
    t.next = uid();
    const next = {
      ...t,
      series: t.series || t.id,
      id: t.next,
      next: "",
      done: 0,
      due: origin,
    };
    delete next.flex;
    delete next.skipPlan;
    reschedule(next, due);
    if (t.repeat === "Monthly") next.monthDay = anchor;
    d.tasks.push(next);
  }
}
export const inRange = (rows: Entry[], a: string, b = a) =>
  clip(rows, midnight(a), midnight(add(b, 1)));
export function clip(rows: Entry[], start: number, end: number) {
  if (!(start < end)) return [];
  return rows
    .filter((x) => x.start < end && x.end > start)
    .map((x) => ({
      ...x,
      start: Math.max(x.start, start),
      end: Math.min(x.end, end),
    }));
}
export function daily(rows: Entry[]) {
  const map: Record<string, Entry[]> = {};
  let key = "",
    lower = 0,
    upper = 0;
  for (const e of rows) {
    if (
      !Number.isFinite(e.start) ||
      !Number.isFinite(e.end) ||
      e.end <= e.start
    )
      continue;
    for (let start = e.start; start < e.end;) {
      if (start < lower || start >= upper) {
        const date = new Date(start);
        key = day(start);
        lower = date.setHours(0, 0, 0, 0);
        upper = midnight(add(key, 1));
      }
      const end = Math.min(upper, e.end);
      (map[key] ??= []).push({ ...e, start, end });
      start = end;
    }
  }
  return map;
}
export const awayOn = (ranges: Settings["away"], date: string) =>
  ranges.some((x) => x.from <= date && x.to >= date);
export const off = (s: Settings, date: string) =>
  s.rest.includes(weekday(date)) || awayOn(s.away, date);
export function streak(
  map: Record<string, Entry[]>,
  d: string,
  rest: number[],
  away: Settings["away"] = [],
) {
  const keys = Object.keys(map)
    .filter((k) => total(map[k]) >= MIN && k <= d)
    .sort();
  let current = 0,
    best = 0;
  if (keys.length)
    for (const k of dates(keys[0], d)) {
      if (awayOn(away, k)) continue;
      if (total(map[k] || []) >= MIN) best = Math.max(best, ++current);
      else if (k !== d && !rest.includes(weekday(k))) current = 0;
    }
  return { current, best };
}
export const activeSubjects = (d: Data) =>
  d.subjects
    .filter(
      (s) =>
        !s.archived &&
        !d.projects.some((p) => p.archived && p.id === s.project),
    )
    .sort((a, b) => Number(b.fav) - Number(a.fav));
export const taskName = (d: Data, id: string) =>
  d.tasks.find((x) => x.id === id)?.name;
export const subjectName = (d: Data, id: string) =>
  d.subjects.find((x) => x.id === id)?.name || "General";
export const title = (d: Data, t: Meta) =>
  t.title ||
  t.description ||
  taskName(d, t.task) ||
  subjectName(d, t.subject) + " · " + t.kind;
export type RecordRow = z.infer<(typeof records)[Collection]>;
export const keyOf = (x: RecordRow) =>
  "id" in x ? x.id : "url" in x ? x.url : x.name;
export function collectionRows(d: Data, k: Collection): RecordRow[] {
  return k === "stations"
    ? d.studio.stations
    : k === "environments"
      ? d.wallpapers.saved
      : d[k];
}
export const tagsOf = (s: string) => [
  ...new Set(
    s
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean),
  ),
];
export function syncLabels(d: Data) {
  for (const view of d.views) {
    view.project ??= "";
    view.tags ??= "";
  }
  for (const k of ["topics", "tags"] as const) {
    const seen = new Set(d[k].map((x) => x.name));
    const add = (name: string) => {
      if (name && !seen.has(name)) {
        seen.add(name);
        d[k].push({ id: uid(), name });
      }
    };
    if (k === "topics") for (const t of d.tasks) add(t.topic.trim());
    else
      for (const e of [
        ...d.tasks,
        ...d.entries,
        d.draft,
        ...(d.timer ? [d.timer] : []),
      ])
        for (const tag of tagsOf(e.tags)) add(tag);
  }
}
// A recorded assignment wins. Older rows inherit the task's exam, then the subject's.
export const projectOf = (d: Data, e: Meta) =>
  e.project ??
  (e.task ? d.tasks.find((t) => t.id === e.task)?.project : undefined) ??
  d.subjects.find((s) => s.id === e.subject)?.project ??
  "";
export function verify(d: Data, now = Date.now()) {
  if (new Set(d.mocks.map((x) => x.id)).size !== d.mocks.length)
    throw Error("Duplicate mock ID.");
  if (new Set(d.answers.map((x) => x.id)).size !== d.answers.length)
    throw Error("Duplicate writing event.");
  for (const k of Object.keys(records) as Collection[]) {
    const items = collectionRows(d, k);
    if (new Set(items.map(keyOf)).size !== items.length)
      throw Error("Duplicate IDs or names in " + k + ".");
  }
  const subjects = new Set(d.subjects.map((s) => s.id)),
    projects = new Set(d.projects.map((p) => p.id)),
    tasks = new Set(d.tasks.map((t) => t.id));
  for (const r of [
    ...d.entries,
    d.draft,
    ...(d.timer ? [d.timer] : []),
    ...d.tasks,
    ...d.views,
    ...d.goals,
  ]) {
    if (r.subject && !subjects.has(r.subject))
      throw Error("Missing subject. Refresh your selection.");
    if ("task" in r && r.task && !tasks.has(r.task))
      throw Error("Missing task. Refresh your selection.");
    if ("project" in r && r.project && !projects.has(r.project))
      throw Error("Missing project.");
  }
  for (const s of d.subjects)
    if (s.project && !projects.has(s.project))
      throw Error("Missing subject project.");
  for (const t of d.tasks)
    if ((t.parent && !tasks.has(t.parent)) || (t.next && !tasks.has(t.next)))
      throw Error("Missing linked task.");
  for (const t of d.tasks)
    if (t.repeat !== "Never" && t.repeatUntil && t.due > t.repeatUntil)
      throw Error("Repeat end must be on or after the due date.");
  for (const g of d.goals)
    if (g.due && g.from > g.due) throw Error("Goal ends before its start.");
  if (new Set(d.trash.map((x) => x.id)).size !== d.trash.length)
    throw Error("Duplicate Trash IDs.");
  for (const field of ["parent", "next"] as const) {
    const parents = new Map(d.tasks.map((t) => [t.id, t[field]]));
    const visited = new Set<string>();
    for (const task of d.tasks) {
      let id = task.id;
      const path = new Set<string>();
      while (id && !visited.has(id)) {
        if (path.has(id))
          throw Error(
            field === "parent"
              ? "A task cannot be its own ancestor."
              : "Recurring tasks cannot form a loop.",
          );
        path.add(id);
        id = parents.get(id) || "";
      }
      for (const id of path) visited.add(id);
    }
  }

  if (d.timer) {
    const t = d.timer;
    if (
      !Number.isSafeInteger(t.from) ||
      t.from > 253402214400000 ||
      t.parts.some(
        (p, i) => p.end <= p.start || (i > 0 && p.start < t.parts[i - 1].end),
      ) ||
      t.limit !== limit(t) ||
      !Number.isSafeInteger(t.limit) ||
      d.entries.some((e) => e.group === t.id) ||
      (t.limit > 0 && total(t.parts) > t.limit)
    )
      throw Error("Invalid timer data.");
  }
  const rows = [...d.entries, ...live(d, now)].sort(
    (a, b) => a.start - b.start,
  );
  let last = 0;
  for (const x of rows) {
    if (
      x.start >= x.end ||
      !Number.isSafeInteger(x.start) ||
      !Number.isSafeInteger(x.end) ||
      x.end > 253402214400000
    )
      throw Error("End time must be after the start.");
    if (x.start < last)
      throw Error(
        "That time overlaps another activity. Edit the existing entry first.",
      );
    last = x.end;
  }
  if (
    d.timer?.from &&
    (d.entries.some((x) => x.end > d.timer!.from) ||
      d.timer.parts.some((x) => x.end > d.timer!.from))
  )
    throw Error(
      "Clock or entry conflict. Check your system time before tracking.",
    );
  if (!Object.hasOwn(scenes, d.settings.scene))
    throw Error("Unknown environment.");
}
const oldScenes = new Map<string, string>([
  ["cabin", "lamp"],
  ["cafe", "lamp"],
  ["library", "lamp"],
  ["forum", "first"],
  ["garden", "first"],
  ["meadow", "first"],
  ["kyoto", "rain"],
  ["seneca", "snowfall"],
  ["twilight", "snowfall"],
  ["rome", "snowfall"],
  ["desk", "plain"],
  ["journal", "plain"],
  ["wall:stars", "stars"],
]);
const sceneId = (id: string) =>
  Object.hasOwn(scenes, id) ? id : (oldScenes.get(id) ?? "snowfall");
const soundId = (id: string) => (id === "kyoto" ? "rainy-cafe" : id);

export function migrateScenes(d: Data) {
  const { wallpapers: w, studio } = d;
  const update = (item: { scene: string }) => {
    item.scene = sceneId(item.scene);
  };
  update(d.settings);
  for (const profile of d.profiles) update(profile.settings);
  for (const saved of w.saved) update(saved);
  for (const bin of d.trash) {
    for (const { collection, value } of bin.items) {
      if (collection === "environments")
        update(value as Data["wallpapers"]["saved"][number]);
      if (collection === "profiles")
        update((value as Data["profiles"][number]).settings);
    }
    if (bin.focusKey) bin.focusKey = soundId(bin.focusKey);
    if (bin.favourites) bin.favourites = bin.favourites.map(soundId);
  }
  const reference = (key: string) =>
    key.startsWith("import:") ? key : sceneId(key);
  w.liked = [...new Set(w.liked.map(reference))];
  w.recent = [...new Set(w.recent.map(reference))];
  if (!["Favourites", "Current season"].includes(w.pool)) w.pool = "All";
  studio.focus = soundId(studio.focus);
  studio.favourites = studio.favourites.map(soundId);
  studio.recent = studio.recent.map(soundId);
}

export function restoreData(value: unknown) {
  if (
    value &&
    typeof value === "object" &&
    "version" in value &&
    value.version === 1
  )
    value = { ...value, version: 2, journal: {}, views: [] };
  // Schema defaults migrate missing mock history and goal for both versions.
  const d = schema.parse(value);

  if (
    value &&
    typeof value === "object" &&
    "settings" in value &&
    !Object.hasOwn(Object(value.settings), "follow")
  )
    d.settings.follow = true;
  if (
    value &&
    typeof value === "object" &&
    "settings" in value &&
    !Object.hasOwn(Object(value.settings), "fade")
  )
    d.settings.fade = true;
  if (!Object.hasOwn(Object(value), "quotes")) d.settings.quotes = true;
  if (
    value &&
    typeof value === "object" &&
    "studio" in value &&
    !Object.hasOwn(Object(value.studio), "tick")
  )
    d.studio.tick = tick.parse({});
  migrateScenes(d);
  // Older builds left recurrence pointers behind when the successor was deleted.
  const tasks = new Set(d.tasks.map((x) => x.id));
  for (const t of d.tasks) if (t.next && !tasks.has(t.next)) t.next = "";
  syncLabels(d);
  verify(d);
  syncKnowledge(d);
  return d;
}
