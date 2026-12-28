import { initial, day, MIN, blank, newTask } from "../src/model.ts";
import { resetLabels, removeRows } from "../src/management.ts";

const seed = initial();
const subject = seed.subjects[0];
subject.name = "M".repeat(60);
const project = {
  name: "Research",
  id: "p",
  archived: false,
  exam: "",
  target: 0,
};
seed.projects.push(project);
subject.project = project.id;
const entries = [1, 2].map((i) => ({
  ...blank,
  id: "e" + i,
  group: "g",
  subject: subject.id,
  start: Date.now() - i * 3 * MIN,
  end: Date.now() - (i * 3 - 1) * MIN,
}));
seed.entries = entries;
removeRows(seed, "tasks", [seed.tasks.at(-1).id]);
const backup = {
  name: "example.json",
  mimeType: "application/json",
  buffer: Buffer.from(JSON.stringify(seed)),
};
const cases = [
  ..."more settings command shortcuts welcome library task subject project entry sessions timer notes quick scene chooseTask chooseSubject targets widgets alerts reset review storage trash manage sounds"
    .split(" ")
    .map((type) => ({ type })),
  { type: "complete", text: "25 minutes saved" },
  { type: "complete", id: "break", text: "5 minutes saved" },
  { type: "task", task: { ...newTask(day()), at: "09:00", event: true } },
  { type: "subjectDetail", subject },
  { type: "projectDetail", project },
  { type: "entry", entry: entries[0] },
  { type: "session", ids: entries.map((e) => e.id) },
  { type: "actions", collection: "subjects", id: subject.id },
  { type: "delete", collection: "subjects", ids: [subject.id] },
  { type: "delete", collection: "subjects", ids: [subject.id], transfer: true },
  {
    type: "confirm",
    id: "Clear edit history",
    text: "Remove undo and redo history?",
  },
  ...Object.keys(resetLabels).map((reset) => ({ type: "storage", reset })),
  ...[
    "topics",
    "tags",
    "habits",
    "goals",
    "views",
    "presets",
    "photos",
    "mixes",
    "stations",
    "playlists",
    "profiles",
  ].map((collection) => ({ type: "record", collection })),
  { type: "scene", text: "Adjust" },
  { type: "scene", text: "Environments" },
  ...["Radio", "Your music", "Ticking", "Alarm"].map((text) => ({
    type: "sounds",
    text,
  })),
  { type: "sounds", text: "Settings" },
  { type: "storage", id: "restore" },
  { type: "trash", id: "purge" },
  { type: "actions", collection: "tasks", id: "gone" },
  { type: "task", task: seed.tasks[0] },
  { type: "project", project },
  { type: "subject", subject },
  { type: "task", task: { ...newTask(day()), parent: seed.tasks[0].id } },
];
export { seed, backup, cases };
