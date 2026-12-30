import {
  type Data,
  type Collection,
  type RecordRow,
  type Entry,
  collectionRows,
  keyOf,
  uid,
  title,
  tagsOf,
  initial,
  projectOf,
  activeSubjects,
  live,
} from "./model.ts";
import { customStation } from "./library.ts";
export const labels: Record<Collection, string> = {
  projects: "Projects",
  subjects: "Subjects",
  tasks: "Tasks & events",
  entries: "Time entries",
  topics: "Topics",
  tags: "Tags",
  habits: "Habits",
  goals: "Goals & milestones",
  views: "Task views",
  presets: "Timer presets",
  photos: "Custom wallpapers",
  environments: "Environments",
  mixes: "Sound mixes",
  stations: "Radio stations",
  playlists: "Playlists",
  profiles: "Themes & preferences",
};
export const collections = Object.keys(labels) as Collection[];
export const rowName = (d: Data, x: RecordRow) =>
  "start" in x ? title(d, x) : x.name;
export function available(d: Data, t: Data["tasks"][number]) {
  if (t.archived) return false;
  if (!t.subject) return true;
  const subject = d.subjects.find((s) => s.id === t.subject);
  return (
    !!subject &&
    !subject.archived &&
    !d.projects.some((p) => p.id === subject.project && p.archived)
  );
}
export function requireRow(d: Data, k: Collection, id: string) {
  const x = collectionRows(d, k).find((x) => keyOf(x) === id);
  if (!x) throw Error("Record changed. Reopen it and try again.");
  return x;
}
export function reorder(d: Data, k: Collection, id: string, before: string) {
  const rows = collectionRows(d, k),
    a = rows.findIndex((x) => keyOf(x) === id),
    b = rows.findIndex((x) => keyOf(x) === before);
  if (a >= 0 && b >= 0) rows.splice(b, 0, ...rows.splice(a, 1));
}
export function audioKey(d: Data, old: string, next: string) {
  const swap = (x: string) => (x === old ? next : x);
  const list = (xs: string[]) => [...new Set(xs.map(swap).filter(Boolean))];
  d.studio.favourites = list(d.studio.favourites);
  d.studio.recent = list(d.studio.recent);
  d.studio.focus = swap(d.studio.focus);
  if (d.studio.resume?.key === old) {
    if (next) d.studio.resume.key = next;
    else delete d.studio.resume;
  }
  for (const a of d.wallpapers.saved) a.music = swap(a.music);
  for (const a of d.playlists) a.tracks = list(a.tracks);
}
export function editLabel(
  d: Data,
  k: "topics" | "tags",
  old: string,
  next: string,
) {
  if (k === "topics") {
    for (const t of d.tasks) if (t.topic.trim() === old) t.topic = next;
  } else
    for (const e of [
      ...d.tasks,
      ...d.views,
      ...d.entries,
      d.draft,
      ...(d.timer ? [d.timer] : []),
    ])
      if (tagsOf(e.tags).includes(old))
        e.tags = [
          ...new Set(
            tagsOf(e.tags)
              .map((x) => (x === old ? next : x))
              .filter(Boolean),
          ),
        ].join(", ");
}
export function duplicate(d: Data, k: Collection, id: string) {
  const original = requireRow(d, k, id),
    copy = structuredClone(original);
  if (!("name" in copy) || "url" in copy)
    throw Error("Choose a new time or station URL first.");
  const names = new Set(collectionRows(d, k).map((r) => rowName(d, r)));
  let n = 1;
  do {
    copy.name = rowName(d, original) + " copy" + (n === 1 ? "" : " " + n);
    n++;
  } while (names.has(copy.name));

  if ("id" in copy) copy.id = uid();
  copy.archived = false;
  if ("days" in copy) copy.days = [];
  if ("next" in copy) {
    Object.assign(copy, {
      starter: false,
      next: "",
      done: 0,
      progress: false,
      series: undefined,
      review: undefined,
    });
    delete copy.flex;
    delete copy.skipPlan;
  }
  collectionRows(d, k).push(copy);
  return copy;
}
export function duplicateSelection(d: Data, k: Collection, ids: string[]) {
  const tasks = new Map<string, Data["tasks"][number]>();
  for (const id of ids) {
    const row = duplicate(d, k, id);
    if ("parent" in row) tasks.set(id, row);
  }
  for (const t of tasks.values())
    t.parent = tasks.get(t.parent)?.id ?? t.parent;
}
type Bin = Data["trash"][number];
type Field = Bin["links"][number]["field"];
export function removeRows(
  d: Data,
  k: Collection,
  ids: string[],
  mode: "keep" | "cascade" | "transfer" = "keep",
  target = "",
) {
  const chosen = new Set(ids);
  const first = requireRow(d, k, ids[0]);
  if (
    mode === "transfer" &&
    (!target ||
      chosen.has(target) ||
      !activeSubjects(d).some((s) => s.id === target))
  )
    throw Error("Choose another active subject.");
  const subjects = k === "subjects" ? chosen : new Set<string>();
  const tasks = new Set(
    d.tasks
      .filter(
        (t) =>
          (k === "tasks" && chosen.has(t.id)) ||
          (mode === "cascade" && subjects.has(t.subject)),
      )
      .map((t) => t.id),
  );
  if (
    d.timer &&
    (subjects.has(d.timer.subject) ||
      tasks.has(d.timer.task) ||
      (k === "projects" && chosen.has(d.timer.project || "")))
  )
    throw Error(
      "Stop or switch the active timer before removing these records.",
    );
  const bin: Bin = {
    id: uid(),
    at: Date.now(),
    name:
      labels[k] +
      " / " +
      rowName(d, first) +
      (chosen.size > 1 ? " + " + (chosen.size - 1) : ""),
    items: [],
    links: [],
  };
  const deletedTasks = new Map(
    d.tasks.filter((x) => tasks.has(x.id)).map((t) => [t.id, t.name]),
  );
  const audio: string[] = [];
  for (const c of collections) {
    const rows = collectionRows(d, c);
    let write = 0;
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      if (
        (c === k && chosen.has(keyOf(r))) ||
        (c === "tasks" && tasks.has(keyOf(r))) ||
        (mode === "cascade" &&
          (c === "entries" || c === "goals") &&
          "subject" in r &&
          (subjects.has(r.subject) || ("task" in r && tasks.has(r.task))))
      ) {
        bin.items.push({ collection: c, index: i, value: r });
        if (c === "stations" || c === "mixes")
          audio.push((c === "stations" ? "url:" : "mix:") + keyOf(r));
      } else rows[write++] = r;
    }
    rows.length = write;
  }
  if (bin.items.filter((x) => x.collection === k).length !== chosen.size)
    throw Error("Selection changed. Select again.");
  const names = new Set(bin.items.map((i) => rowName(d, i.value)));
  const dest = mode === "transfer" ? target : "";
  for (const c of collections)
    for (const r of collectionRows(d, c)) {
      const link = (field: Field, after: string) => {
        const obj = r as unknown as Record<string, string>;
        bin.links.push({
          collection: c,
          key: keyOf(r),
          field,
          before: obj[field],
          after,
        });
        obj[field] = after;
      };
      if ("subject" in r && subjects.has(r.subject)) link("subject", dest);
      if (
        "project" in r &&
        r.project &&
        k === "projects" &&
        chosen.has(r.project)
      )
        link("project", "");
      if ("parent" in r) {
        if (tasks.has(r.parent)) link("parent", "");
        if (tasks.has(r.next)) link("next", "");
        if (k === "topics" && names.has(r.topic.trim())) link("topic", "");
      }
      if ("task" in r && tasks.has(r.task)) {
        if (!r.description) link("description", deletedTasks.get(r.task)!);
        link("task", "");
      }
      if (
        "tags" in r &&
        k === "tags" &&
        tagsOf(r.tags).some((x) => names.has(x))
      )
        link(
          "tags",
          tagsOf(r.tags)
            .filter((x) => !names.has(x))
            .join(", "),
        );
      if ("music" in r && audio.includes(r.music)) link("music", "");
    }
  if (k === "photos" && d.wallpapers.photo && chosen.has(d.wallpapers.photo)) {
    if (d.settings.scene === "custom") d.settings.scene = "snowfall";
    delete d.wallpapers.photo;
  }
  if (tasks.has(d.draft.task)) d.draft.task = "";
  if (subjects.has(d.draft.subject)) d.draft.subject = dest;
  if (k === "projects" && chosen.has(d.draft.project || ""))
    d.draft.project = "";
  if (k === "tags") for (const name of names) editLabel(d, k, name, "");
  if (audio.length) {
    bin.favourites = d.studio.favourites.filter((f) => audio.includes(f));
    if (audio.includes(d.studio.focus)) bin.focusKey = d.studio.focus;
    bin.playlistLinks = d.playlists
      .filter((p) => p.tracks.some((x) => audio.includes(x)))
      .map((p) => ({
        id: p.id,
        before: p.tracks,
        after: p.tracks.filter((x) => !audio.includes(x)),
      }));
    for (const key of audio) audioKey(d, key, "");
  }
  if (k === "playlists" && d.studio.resume && chosen.has(d.studio.resume.id))
    delete d.studio.resume;
  d.trash.unshift(bin);
}
export function restoreBins(d: Data, ids: string[]) {
  const chosen = new Set(ids),
    bins = d.trash.filter((x) => chosen.has(x.id));
  if (bins.length !== chosen.size)
    throw Error("Trash changed. Refresh your selection.");
  // Index remaining deleted records so links survive either restoration order.
  const pending = new Map<string, { bin: Bin; row: RecordRow }>();
  for (const bin of d.trash)
    if (!chosen.has(bin.id))
      for (const item of bin.items)
        pending.set(item.collection + ":" + keyOf(item.value), {
          bin,
          row: item.value,
        });
  for (const bin of bins) {
    for (const { collection: c, index, value } of bin.items) {
      const rows = collectionRows(d, c);
      rows.splice(index, 0, value);
    }
    if (bin.focusKey && !d.studio.focus) d.studio.focus = bin.focusKey;
    for (const change of bin.playlistLinks || []) {
      const p =
        d.playlists.find((p) => p.id === change.id) ??
        pending.get("playlists:" + change.id)?.row;
      if (
        p &&
        "tracks" in p &&
        JSON.stringify(p.tracks) === JSON.stringify(change.after)
      )
        p.tracks = change.before;
    }
    if (bin.favourites)
      d.studio.favourites = [
        ...new Set([...d.studio.favourites, ...bin.favourites]),
      ];
  }
  const indexes = new Map<Collection, Map<string, RecordRow>>();
  for (const bin of bins)
    for (const l of bin.links) {
      if (!indexes.has(l.collection))
        indexes.set(
          l.collection,
          new Map(collectionRows(d, l.collection).map((x) => [keyOf(x), x])),
        );
      const r =
        indexes.get(l.collection)!.get(l.key) ??
        pending.get(l.collection + ":" + l.key)?.row;
      if (r && Object.hasOwn(r, l.field)) {
        const obj = r as unknown as Record<string, string>;
        if (obj[l.field] === l.after) obj[l.field] = l.before;
      }
    }
  // A parent can have been permanently removed after a child was trashed.
  const sets = {
    project: new Set(d.projects.map((p) => p.id)),
    subject: new Set(d.subjects.map((s) => s.id)),
    task: new Set(d.tasks.map((t) => t.id)),
  };
  const parents = {
    project: "projects",
    subject: "subjects",
    task: "tasks",
    parent: "tasks",
    next: "tasks",
  } as const;
  for (const collection of [
    "subjects",
    "entries",
    "tasks",
    "views",
    "goals",
  ] as const)
    for (const row of d[collection]) {
      const obj = row as unknown as Record<string, string>;
      for (const field of Object.keys(parents) as (keyof typeof parents)[]) {
        const before = obj[field];
        if (
          !before ||
          sets[field === "parent" || field === "next" ? "task" : field].has(
            before,
          )
        )
          continue;
        const owner = pending.get(parents[field] + ":" + before);
        if (owner)
          owner.bin.links.push({
            collection,
            key: keyOf(row),
            field,
            before,
            after: "",
          });
        obj[field] = "";
      }
    }
  const stations = new Set(d.studio.stations.map((s) => "url:" + s.url));
  for (const p of d.playlists) {
    for (const key of p.tracks) {
      if (!key.startsWith("url:") || stations.has(key)) continue;
      const owner = pending.get("stations:" + key.slice(4));
      const before = p.tracks,
        after = before.filter((x) => x !== key);
      if (owner)
        (owner.bin.playlistLinks ??= []).push({ id: p.id, before, after });
      p.tracks = after;
    }
  }
  d.trash = d.trash.filter((x) => !chosen.has(x.id));
}
// Keep compound station and label edits together because they share array or string changes.
export const canSeparate = (bin: Bin) =>
  bin.items.length > 1 &&
  bin.items.every(
    (i) => !["stations", "mixes", "tags", "topics"].includes(i.collection),
  );
export function restoreItem(
  d: Data,
  binId: string,
  collection: Collection,
  key: string,
) {
  const bin = d.trash.find((b) => b.id === binId);
  const item = bin?.items.find(
    (i) => i.collection === collection && keyOf(i.value) === key,
  );
  if (!item || !bin || !canSeparate(bin))
    throw Error("Trash changed. Review this group again.");
  const links = bin.links.filter(
    (l) =>
      l.before === key &&
      ((collection === "tasks" &&
        ["task", "parent", "next"].includes(l.field)) ||
        (collection === "subjects" && l.field === "subject") ||
        (collection === "projects" && l.field === "project")),
  );
  for (const l of bin.links)
    if (
      l.field === "description" &&
      links.some(
        (x) =>
          x.field === "task" &&
          x.key === l.key &&
          x.collection === l.collection,
      )
    )
      links.push(l);
  bin.items = bin.items.filter((x) => x !== item);
  bin.links = bin.links.filter((l) => !links.includes(l));
  const first = bin.items[0];
  bin.name =
    labels[first.collection] +
    " / " +
    rowName(d, first.value) +
    (bin.items.length > 1 ? " + " + (bin.items.length - 1) : "");
  const id = uid();
  d.trash.unshift({
    id,
    at: bin.at,
    name: rowName(d, item.value),
    items: [item],
    links,
  });
  restoreBins(d, [id]);
}
export function discard(d: Data, now: number) {
  if (!d.timer) return;
  const rows = live(d, now);
  d.timer = null;
  if (rows.length)
    d.trash.unshift({
      id: uid(),
      name: "Discarded timer / " + title(d, rows[0]),
      at: now,
      links: [],
      items: rows.map((value, i) => ({
        collection: "entries",
        value,
        index: d.entries.length + i,
      })),
    });
}
export function conflicts(rows: Entry[], x: Entry) {
  return rows
    .filter((e) => e.id !== x.id && e.start < x.end && x.start < e.end)
    .sort((a, b) => a.start - b.start);
}
export function freeSlot(rows: Entry[], x: Entry, now = Date.now()) {
  const length = x.end - x.start;
  let end = Math.min(now, x.end);
  for (const e of rows
    .filter((e) => e.id !== x.id)
    .sort((a, b) => b.end - a.end)) {
    if (e.end <= end - length) break;
    if (e.start < end) end = e.start;
  }
  if (end < length || length <= 0) throw Error("Choose a valid duration.");
  return { start: end - length, end };
}
export function merge(d: Data, ids: string[]) {
  const selected = new Set(ids);
  const items = d.entries
      .filter((x) => selected.has(x.id))
      .sort((a, b) => a.start - b.start),
    a = items[0];
  if (
    items.length < 2 ||
    items.length !== selected.size ||
    items.some(
      (x, i) =>
        x.kind !== a.kind ||
        x.subject !== a.subject ||
        projectOf(d, x) !== projectOf(d, a) ||
        x.task !== a.task ||
        (i && x.start !== items[i - 1].end),
    )
  )
    throw Error(
      "Select adjacent entries with the same project, category, subject and task. Gaps cannot count as work.",
    );
  const rated = items.filter((x) => x.quality);
  if (rated.length) {
    const weight = rated.reduce((n, x) => n + x.end - x.start, 0);
    const quality = Math.round(
      rated.reduce((n, x) => n + x.quality! * (x.end - x.start), 0) / weight,
    ) as Entry["quality"];
    for (const x of d.entries) if (x.group === a.group) x.quality = quality;
  }
  a.end = items.at(-1)!.end;
  for (const key of ["title", "notes", "description"] as const)
    a[key] = [...new Set(items.map((x) => x[key]).filter(Boolean))].join(", ");
  a.tags = tagsOf(items.map((x) => x.tags).join(",")).join(", ");
  d.entries = d.entries.filter((x) => x.id === a.id || !selected.has(x.id));
}
export const resetLabels = {
  history: [
    "Study history",
    "Remove all recorded activities including breaks and archived time. Reports and streaks recalculate.",
  ],
  subjects: [
    "Projects & subjects",
    "Remove projects, subjects and topics. Keep sessions, tasks and goals under General.",
  ],
  tasks: [
    "Tasks & schedules",
    "Remove tasks, events, subtasks, reminders and saved filters. Logged time keeps its descriptions.",
  ],
  goals: [
    "Goals, habits & streaks",
    "Remove goals, milestones, targets, habit history and reflections. Restart streaks now.",
  ],
  analytics: [
    "Analytics history",
    "Start reports from now. Earlier sessions remain in Sessions, Calendar and goals.",
  ],
  timer: [
    "Timer configurations",
    "Clear presets, selected task and timer details. Restore default intervals and checks.",
  ],
  photos: [
    "Wallpapers & environments",
    "Remove imported media, saved environments and wallpaper preferences.",
  ],
  sound: [
    "Sounds & radio",
    "Remove custom stations, playlists, mixes, favourites, listening history, saved environment audio and downloaded recording packs.",
  ],
  layout: [
    "Appearance & layout",
    "Reset themes, preference profiles, widgets and player placement.",
  ],
  settings: [
    "All application settings",
    "Restore preferences, goal settings, player placement, timer and wallpaper controls. Keep records, presets and saved profiles.",
  ],
  factory: [
    "Reset The Stoic",
    "Erase this workspace, Trash, local backups, media, downloads and settings. Recreate the original starter plan. Only an exported backup can recover your data.",
  ],
};
export type Reset = keyof typeof resetLabels;
export function resetData(d: Data, k: Reset, now = Date.now()) {
  if (d.timer) throw Error("Finish or discard the active timer first.");
  const base = initial(),
    s = d.settings;
  switch (k) {
    case "factory":
      Object.assign(d, base);
      break;
    case "history":
      d.entries = [];
      for (const task of d.tasks) delete task.review;
      break;
    case "subjects":
      d.subjects = [];
      d.projects = [];
      d.topics = [];
      for (const r of [
        ...d.entries,
        ...d.tasks,
        ...d.views,
        ...d.goals,
        d.draft,
      ]) {
        r.subject = "";
        if ("q" in r) r.project = "";
        else if ("project" in r) delete r.project;
        if ("topic" in r) r.topic = "";
      }
      break;
    case "tasks": {
      const names = new Map(d.tasks.map((t) => [t.id, t.name]));
      for (const r of [...d.entries, d.draft]) {
        r.description ||= names.get(r.task) || "";
        r.task = "";
      }
      d.tasks = [];
      d.views = [];
      break;
    }
    case "goals":
      d.goals = [];
      d.habits = [];
      d.journal = {};
      d.streakSince = now;
      for (const x of [...d.projects, ...d.subjects]) x.target = 0;
      for (const k of [
        "goal",
        "weekly",
        "monthly",
        "yearly",
        "challenge",
        "rest",
        "away",
      ] as const)
        Object.assign(s, { [k]: base.settings[k] });
      break;
    case "analytics":
      d.analyticsSince = now;
      break;
    case "timer":
      d.draft = base.draft;
      d.presets = [];
      Object.assign(s, {
        reminder: base.settings.reminder,
        idle: 0,
        chime: true,
      });
      break;
    case "photos":
      for (const p of d.presets)
        if (p.ritual) {
          const { look, ground, amount, atmosphere, snow } = base.wallpapers;
          Object.assign(p.ritual, {
            scene: base.settings.scene,
            look,
            ground,
            amount,
            atmosphere,
            snow,
          });
        }
      d.photos = [];
      d.wallpapers = base.wallpapers;
      s.scene = base.settings.scene;
      break;
    case "sound":
      d.studio = base.studio;
      d.mixes = [];
      d.playlists = [];
      for (const p of d.presets)
        if (p.ritual) {
          p.ritual.music = "";
          p.ritual.levels = {};
          delete p.ritual.tick;
          delete p.ritual.listening;
        }
      for (const a of d.wallpapers.saved) {
        a.music = "";
        a.levels = {};
        delete a.listening;
        delete a.tick;
      }
      break;
    case "layout":
      d.profiles = [];
      delete s.accent;
      for (const key of [
        "theme",
        "flip",
        "fade",
        "quotes",
        "motion",
        "collapsed",
        "hidden",
      ] as const)
        Object.assign(s, { [key]: base.settings[key] });
      break;
    case "settings":
      d.revision.reminder = "";
      d.settings = base.settings;
      d.draft = base.draft;
      d.retention = 0;
      d.wallpapers = {
        ...base.wallpapers,
        liked: d.wallpapers.liked,
        saved: d.wallpapers.saved,
      };
      d.studio = {
        ...base.studio,
        stations: d.studio.stations,
        favourites: d.studio.favourites,
      };
      break;
  }
}
export const since = (rows: Entry[], ms: number) =>
  !ms
    ? rows
    : rows
        .filter((x) => x.end > ms)
        .map((x) => (x.start < ms ? { ...x, start: ms } : x));
export function validateExtras(d: Data) {
  for (const p of d.playlists) {
    const files = new Set(p.local?.map((x) => x.key));
    if (
      new Set(p.tracks).size !== p.tracks.length ||
      files.size !== (p.local?.length ?? 0) ||
      p.tracks.some((t) => t.startsWith("file:") && !files.has(t)) ||
      [...files].some((t) => !t.startsWith("file:") || !p.tracks.includes(t))
    )
      throw Error("Invalid or duplicate playlist tracks.");
  }
  for (const s of d.studio.stations)
    if (!customStation(s.name, s.url))
      throw Error("Invalid radio station URL.");
  for (const k of ["tags", "topics"] as const) {
    const names = new Set<string>();
    for (const r of d[k]) {
      if (
        !r.name.trim() ||
        names.has(r.name) ||
        (k === "tags" && r.name.includes(","))
      )
        throw Error("Choose a unique label without commas.");
      names.add(r.name);
    }
  }
}
