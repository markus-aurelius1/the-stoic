import {
  collectionRows,
  keyOf,
  migrateScenes,
  uid,
  type Collection,
  type Data,
  type RecordRow,
} from "./model.ts";
import { collections } from "./management.ts";
import type { EnvironmentFiles } from "./store.ts";

type Table = Collection | "trash" | "answers" | "mocks";
type Row = RecordRow | Data["trash" | "answers" | "mocks"][number];
type Section =
  | "mockGoal"
  | "writingGoal"
  | "revision"
  | "quotes"
  | "settings"
  | "wallpapers"
  | "studio"
  | "draft"
  | "thoughts"
  | "journal"
  | "timer";
type Fields = Record<string, unknown>;
type RowDelta = {
  table: Table;
  drop: string[];
  put: {
    index: number;
    row: Row;
    keepProgress?: boolean;
    keepStarter?: boolean;
  }[];
  order?: string[];
};
type Property = {
  section: Section;
  key: string;
  value: unknown;
  present: boolean;
};
export type Edit = {
  tables: RowDelta[];
  fields: Property[];
  timerId?: string;
  media: [string, File | EnvironmentFiles | undefined][];
  analyticsSince?: number;
  streakSince?: number;
  retention?: Data["retention"];
};
export type Direction = "past" | "future";
type Cursor = { key: string; label: string; at: number; group?: string };
export type History = { past: Cursor[]; future: Cursor[]; revision: number };
export const emptyHistory = (revision: number): History => ({
  revision,
  past: [],
  future: [],
});
export const cursor = (label: string, group?: string): Cursor => ({
  key: "edit:" + uid(),
  label,
  at: Date.now(),
  group,
});
export const depth = 100;
const tables: Table[] = [...collections, "trash", "answers", "mocks"];
const sections: Section[] = [
  "mockGoal",
  "writingGoal",
  "revision",
  "settings",
  "quotes",
  "wallpapers",
  "studio",
  "draft",
  "thoughts",
  "journal",
  "timer",
];
const rows = (d: Data, k: Table): Row[] =>
  k === "trash" || k === "answers" || k === "mocks"
    ? d[k]
    : collectionRows(d, k);
const id = (r: Row) => ("id" in r ? r.id : keyOf(r));
function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  const x = a as Fields,
    y = b as Fields;
  const keys = Object.keys(x);
  return (
    keys.length === Object.keys(y).length &&
    keys.every((k) => Object.hasOwn(y, k) && same(x[k], y[k]))
  );
}
// A frame restores only touched records. An unrelated session logged later must survive.
export function inverse(before: Data, after: Data): Edit {
  const edit: Edit = { tables: [], fields: [], media: [] };
  for (const table of tables) {
    const a = rows(before, table),
      b = rows(after, table);
    if (a.length === b.length && a.every((x, i) => same(x, b[i]))) continue;
    const oldIds = new Set(a.map(id)),
      latest = new Map(b.map((r) => [id(r), r]));
    const delta: RowDelta = {
      table,
      drop: b.map(id).filter((k) => !oldIds.has(k)),
      put: [],
    };
    a.forEach((row, index) => {
      const other = latest.get(id(row));
      if (same(row, other)) return;
      // Starting focus can change these two flags outside the edit history.
      if (other && "starter" in other && "starter" in row)
        delta.put.push({
          row,
          index,
          keepProgress: other.progress === row.progress,
          keepStarter: other.starter === row.starter,
        });
      else delta.put.push({ row, index });
    });
    const common = b.map(id).filter((k) => oldIds.has(k));
    if (
      a
        .map(id)
        .filter((k) => latest.has(k))
        .some((k, i) => common[i] !== k)
    )
      delta.order = a.map(id);
    edit.tables.push(delta);
  }
  for (const section of sections) {
    const a = before[section] as Fields | null,
      b = after[section] as Fields | null;
    if (!a || !b) continue;
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (
        (section === "quotes" && (key === "at" || key === "seed")) ||
        (section === "wallpapers" && key === "saved") ||
        (section === "studio" && key === "stations")
      )
        continue;
      if (section === "timer" && ["id", "from", "limit", "parts"].includes(key))
        continue;
      if (same(a[key], b[key])) continue;
      if (section === "timer") edit.timerId = before.timer?.id;
      edit.fields.push({
        section,
        key,
        value: a[key],
        present: Object.hasOwn(a, key),
      });
    }
  }
  for (const k of ["analyticsSince", "streakSince", "retention"] as const)
    if (before[k] !== after[k]) Object.assign(edit, { [k]: before[k] });
  return edit;
}
export const changed = (e: Edit) =>
  !!(
    e.fields.length ||
    e.tables.length ||
    e.media.length ||
    e.analyticsSince !== undefined ||
    e.streakSince !== undefined ||
    e.retention !== undefined
  );
export function replay(d: Data, edit: Edit) {
  const oldTasks = new Map(d.tasks.map((t) => [t.id, t.name]));
  for (const delta of edit.tables) {
    if (!tables.includes(delta.table)) throw Error("Unknown edit type.");
    const items = rows(d, delta.table),
      remove = new Set([...delta.drop, ...delta.put.map((x) => id(x.row))]);
    if (delta.table === "tasks") {
      const current = new Map(d.tasks.map((t) => [t.id, t]));
      for (const x of delta.put) {
        if (!("starter" in x.row)) continue;
        const t = current.get(x.row.id);
        if (!t) continue;
        const row = { ...x.row };
        if (x.keepStarter) row.starter = t.starter;
        if (x.keepProgress) row.progress = t.progress;
        x.row = row;
      }
    }
    const rest = items.filter((x) => !remove.has(id(x)));
    items.length = 0;
    if (delta.order) {
      const byId = new Map(
        [...rest, ...delta.put.map((x) => x.row)].map((x) => [id(x), x]),
      );
      for (const key of delta.order) {
        const row = byId.get(key);
        if (row) items.push(row);
        byId.delete(key);
      }
      for (const row of byId.values()) items.push(row);
    } else {
      let index = 0;
      for (const { row, index: to } of delta.put) {
        while (items.length < to && index < rest.length)
          items.push(rest[index++]);
        items.push(row);
      }
      while (index < rest.length) items.push(rest[index++]);
    }
  }
  for (const p of edit.fields) {
    if (
      !sections.includes(p.section) ||
      ["__proto__", "constructor", "prototype"].includes(p.key)
    )
      throw Error("Invalid edit.");
    if (edit.timerId && d.timer?.id !== edit.timerId) {
      // Once the timer ends, its details belong to every recorded interval
      // in that session. Never restart it or overwrite a later timer's draft.
      if (p.section === "timer") {
        if (
          [
            "title",
            "description",
            "tags",
            "notes",
            "subject",
            "task",
            "project",
            "kind",
          ].includes(p.key)
        )
          for (const row of d.entries)
            if (row.group === edit.timerId) {
              const fields = row as Fields;
              if (p.present) fields[p.key] = p.value;
              else delete fields[p.key];
            }
        continue;
      }
      if (
        p.section === "draft" &&
        edit.fields.some((x) => x.section === "timer" && x.key === p.key)
      )
        continue;
    }
    const target = d[p.section] as Fields | null;
    if (!target) continue;
    if (p.present) target[p.key] = p.value;
    else delete target[p.key];
  }
  for (const k of ["analyticsSince", "streakSince", "retention"] as const)
    if (edit[k] !== undefined) Object.assign(d, { [k]: edit[k] });
  // Older undo and redo frames can restore both fields and entire Trash rows.
  migrateScenes(d);
  const tasks = new Set(d.tasks.map((t) => t.id)),
    subjects = new Set(d.subjects.map((s) => s.id)),
    projects = new Set(d.projects.map((p) => p.id));
  const timer = d.timer;
  if (
    timer &&
    ((timer.subject && !subjects.has(timer.subject)) ||
      (timer.task && !tasks.has(timer.task)) ||
      (timer.project && !projects.has(timer.project)))
  )
    throw Error("Stop or switch the timer before undoing its assignment.");
  // Work logged after the edit keeps its time even if its original category is undone.
  for (const x of [...d.entries, d.draft]) {
    if (x.task && !tasks.has(x.task)) {
      x.description ||= oldTasks.get(x.task) || "";
      x.task = "";
    }
    if (x.subject && !subjects.has(x.subject)) x.subject = "";
    if (x.project && !projects.has(x.project)) delete x.project;
  }
}
