import pkg from "../package.json" with { type: "json" };
import { applyPlan, dayPlan } from "./planning.ts";
import { syncKnowledge } from "./revision.ts";
import { openDB } from "idb";
import { z } from "zod";
import {
  inverse,
  changed,
  replay,
  depth,
  emptyHistory,
  cursor,
  type Direction,
  type Edit,
  type History,
} from "./edits.ts";
const histories = new WeakMap<Data, History>();
const pointer = z.object({
  key: z.string().startsWith("edit:"),
  label: z.string(),
  at: z.number(),
  group: z.string().optional(),
});
const historySchema = z
  .object({
    revision: z.number().int().nonnegative(),
    past: z.array(pointer).max(depth),
    future: z.array(pointer).max(depth),
  })
  .refine(
    ({ past, future }) =>
      past.length + future.length <= depth &&
      new Set([...past, ...future].map((x) => x.key)).size ===
        past.length + future.length,
  );
export const historyFor = (data: Data) =>
  histories.get(data) ?? emptyHistory(data.rev);
function attach(data: Data, raw?: unknown) {
  const index = historySchema.safeParse(raw).data;
  histories.set(
    data,
    index?.revision === data.rev ? index : emptyHistory(data.rev),
  );
  return data;
}
import {
  initial,
  restoreData,
  verify,
  syncLabels,
  schema,
  type Data,
} from "./model.ts";
import { validateExtras, type Reset } from "./management.ts";
const database = () =>
  openDB("the-stoic", 2, {
    upgrade(db, v) {
      if (v < 1) {
        db.createObjectStore("state");
        db.createObjectStore("backups");
      }
      if (v < 2) db.createObjectStore("media");
    },
  });
let db: ReturnType<typeof database>;
const connect = () => (db ??= database());
export type EnvironmentFiles = { art?: File; song?: File };
type Media = [string, File | EnvironmentFiles][];
export type Snapshot = {
  data: Data;
  media?: Media;
  layout?: string | null;
  missing?: string[];
  createdAt?: number;
  appVersion?: string;
  sourceVersion?: number;
};
export type WriteOptions = {
  backup?: boolean;
  reset?: Reset;
  media?: Media;
  restore?: Snapshot;
  irreversible?: boolean;
  direction?: Direction;
  label?: string;
  group?: string;
  passive?: boolean;
};
function checked(value: unknown) {
  const d = restoreData(value);
  validateExtras(d);
  return d;
}
export async function load(created?: () => void): Promise<Data> {
  const base = await connect(),
    tx = base.transaction(["state", "media"], "readwrite");
  const state = tx.objectStore("state"),
    media = tx.objectStore("media");
  let data = await state.get("main");
  if (!data) {
    data = initial();
    created?.();
    await state.put(data, "main");
  }
  // Expose pre-library imports without replacing the original file or workspace.
  if (!("photos" in Object(data))) {
    const art = await media.get("scene");
    if (art instanceof File) {
      const id = "legacy-photo";
      data = {
        ...data,
        photos: [{ id, name: art.name, files: id }],
        wallpapers: { ...data.wallpapers, photo: id },
      };
      await media.put({ art }, "environment:" + id);
    }
  }
  const index = await state.get("edits");
  const pending = await state.get("cleanup");
  const clearWalls = !(await state.get("wallpaper-cleaned"));
  await tx.done;
  if (pending || clearWalls)
    await cleanup(clearWalls).catch(() => {
      cleanupDeferred = true;
    });
  const workspace = attach(checked(data), index);
  if (!Object.hasOwn(data, "quotes") || !Object.hasOwn(data, "revision")) {
    // Competing windows must adopt the seed committed by the first writer.
    try {
      return await change(workspace, () => {}, { passive: true });
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("Another tab"))
        return load();
      throw error;
    }
  }
  return workspace;
}
function placement() {
  try {
    return typeof window === "undefined"
      ? null
      : window.localStorage.getItem("stoic.youtube.layout");
  } catch {
    return null;
  }
}
function mediaKeys(d: Data) {
  const keys = new Set(["scene"]);
  for (const x of [
    ...d.presets,
    ...d.photos,
    ...d.playlists,
    ...d.wallpapers.saved,
    ...d.trash.flatMap((b) => b.items.map((i) => i.value)),
  ]) {
    if ("files" in x && x.files) keys.add("environment:" + x.files);
    if ("local" in x && Array.isArray(x.local))
      for (const track of x.local) keys.add("environment:" + track.files);
  }
  return keys;
}
type Store = import("idb").IDBPObjectStore<
  unknown,
  ArrayLike<string>,
  "media",
  "readwrite" | "readonly"
>;
async function readMedia(store: Store, d: Data): Promise<Media> {
  const valid = mediaKeys(d);
  const keys = (await store.getAllKeys())
    .map(String)
    .filter((k) => valid.has(k));
  return Promise.all(
    keys.map(async (k) => [k, await store.get(k)] as Media[number]),
  );
}
export async function change(
  previous: Data,
  fn: (d: Data) => void,
  options: boolean | WriteOptions = false,
) {
  const opts = typeof options === "boolean" ? { backup: options } : options;
  if ((opts.reset || opts.restore) && previous.timer)
    throw Error("Finish or discard the current timer first.");
  // The materialized history is recomputed after validation. Avoid cloning it on every write.
  const next = structuredClone({
    ...(opts.restore?.data || previous),
    knowledge: [] as Data["knowledge"],
  });
  fn(next);
  const direction = opts.direction;
  const now = Date.now();
  const base = await connect(),
    tx = base.transaction(["state", "backups", "media"], "readwrite", {
      durability: "strict",
    });
  const state = tx.objectStore("state"),
    history = tx.objectStore("backups"),
    media = tx.objectStore("media");
  try {
    if (((await state.get("revision")) ?? 0) !== previous.rev)
      throw Error("Another tab made a change. Please try again.");
    const stored = await state.get("edits");
    const raw = historySchema.safeParse(stored).data;
    let index =
      raw?.revision === previous.rev ? raw : emptyHistory(previous.rev);
    const head = direction ? index[direction].at(-1) : undefined;
    let target: Edit | undefined;
    if (direction) {
      if (!head)
        throw Error(
          direction === "past" ? "No changes to undo." : "No changes to redo.",
        );
      target = await state.get(head.key);
      if (!target)
        throw Error(
          "Edit history unavailable. Clear it in Settings under Your data.",
        );
      replay(next, target);
    }
    syncLabels(next);
    const size = next.trash.length;
    if (next.retention && !opts.restore)
      next.trash = next.trash.filter(
        (b) => now - b.at < next.retention * 86400000,
      );
    const result = schema.safeParse(next);
    if (!result.success)
      throw Error(
        "Invalid value in " +
          result.error.issues[0].path.join(".") +
          ". Check your changes.",
      );
    const data = result.data;
    verify(data);
    validateExtras(data);
    syncKnowledge(data, opts.restore ? undefined : previous);
    if (
      data.revision.autoPlan &&
      !data.timer &&
      !direction &&
      !opts.restore &&
      !opts.reset &&
      !opts.passive
    ) {
      applyPlan(data, dayPlan(data, now));
    }
    const clear =
      opts.reset ||
      opts.restore ||
      opts.irreversible ||
      size !== data.trash.length;
    const timerChange =
      data.timer?.id !== previous.timer?.id ||
      data.timer?.from !== previous.timer?.from;
    if (clear || (stored && raw?.revision !== previous.rev)) {
      if (opts.reset !== "factory")
        for (const key of await state.getAllKeys())
          if (String(key).startsWith("edit:")) await state.delete(key);
      index = emptyHistory(previous.rev);
    } else if (!opts.passive && !timerChange) {
      const edit = inverse(previous, data);
      const modifiedKeys = new Set<string>(
        target?.media.map(([key]) => key) ||
          opts.media?.map(([key]) => key) ||
          [],
      );
      if (previous.wallpapers.photo !== data.wallpapers.photo)
        modifiedKeys.add("scene");
      const kept = mediaKeys(data);
      for (const key of mediaKeys(previous))
        if (!kept.has(key)) modifiedKeys.add(key);
      for (const key of modifiedKeys)
        edit.media.push([key, await media.get(key)]);
      if (changed(edit) || direction) {
        if (direction && head) {
          index[direction].pop();
          index[direction === "past" ? "future" : "past"].push({
            ...head,
            group: undefined,
          });
          await state.put(edit, head.key);
        } else {
          for (const x of index.future) await state.delete(x.key);
          index.future = [];
          const last = index.past.at(-1);
          if (
            opts.group &&
            last?.group === opts.group &&
            now >= last.at &&
            now - last.at < 1200 &&
            !edit.media.length
          ) {
            last.at = now;
          } else {
            const item = cursor(
              opts.label ||
                edit.tables[0]?.table ||
                edit.fields[0]?.section ||
                "Workspace edit",
              opts.group,
            );
            await state.put(edit, item.key);
            index.past.push(item);
            while (index.past.length > depth)
              await state.delete(index.past.shift()!.key);
          }
        }
      }
    }
    if (opts.reset === "factory") {
      await state.clear();
      await history.clear();
      await media.clear();
    } else {
      const last = Number(await state.get("saved")) || 0;
      if (
        opts.backup ||
        opts.reset ||
        opts.restore ||
        size !== data.trash.length ||
        now - last >= 3600000 ||
        last > now + 1000
      ) {
        const keys = (await history.getAllKeys()).map(Number);
        let key = now;
        while (keys.includes(key)) key++;
        await history.put(
          {
            appVersion: pkg.version,
            data: previous,
            media: await readMedia(media, previous),
            layout: placement(),
          },
          key,
        );
        for (const old of keys.slice(0, -11)) await history.delete(old);
        await state.put(now, "saved");
        await state.put(previous.rev, "savedRevision");
      }
      if (opts.restore?.media) await media.clear();
      // An environment can share its attachment with an archived or deleted copy.
      // Keep the unselected half of a ritual and leave shared Trash files intact.
      if (opts.reset === "sound" || opts.reset === "photos") {
        const sound = opts.reset === "sound";
        const stripped = new Map<string, string | undefined>();
        for (const a of [...data.wallpapers.saved, ...data.presets])
          if (a.files) {
            const file = a.files;
            if (!stripped.has(file)) {
              const files = (await media.get("environment:" + file)) as
                EnvironmentFiles | undefined;
              if (!files || !(sound ? files.song : files.art)) continue;
              const id = (sound ? files.art : files.song)
                ? crypto.randomUUID()
                : undefined;
              if (id)
                await media.put(
                  sound ? { art: files.art } : { song: files.song },
                  "environment:" + id,
                );
              stripped.set(file, id);
            }
            a.files = stripped.get(file);
          }
      }
      for (const [key, file] of target?.media || []) {
        if (file === undefined) await media.delete(key);
        else await media.put(file, key);
      }
      for (const [key, value] of opts.restore?.media || opts.media || [])
        await media.put(value, key);
      if (
        opts.reset === "photos" ||
        (previous.wallpapers.photo &&
          !data.wallpapers.photo &&
          !opts.restore &&
          !opts.media &&
          !target)
      )
        await media.delete("scene");
      if (
        data.wallpapers.photo &&
        previous.wallpapers.photo !== data.wallpapers.photo &&
        !opts.media &&
        !opts.restore &&
        !target
      ) {
        const selected = data.photos.find(
          (p) => p.id === data.wallpapers.photo,
        );
        const files =
          selected && (await media.get("environment:" + selected.files));
        if (files?.art) await media.put(files.art, "scene");
      }
      if (
        opts.reset ||
        opts.media ||
        target ||
        previous.playlists.some((p) => p.local?.length) ||
        data.trash.length < previous.trash.length ||
        size !== data.trash.length ||
        opts.irreversible
      ) {
        const keys = mediaKeys(data);
        for (const k of await media.getAllKeys())
          if (!keys.has(String(k))) await media.delete(k);
      }
    }
    data.rev = previous.rev + 1;
    index.revision = data.rev;
    if (opts.reset || opts.restore)
      await state.put(
        {
          revision: data.rev,
          reset: opts.reset,
          restore: !!opts.restore,
          layout: opts.restore?.layout,
        },
        "cleanup",
      );
    await state.put(index, "edits");
    await state.put(data.rev, "revision");
    await state.put(data, "main");
    await tx.done;
    return attach(data, index);
  } catch (error) {
    try {
      tx.abort();
    } catch {}
    await tx.done.catch(() => {});
    throw error;
  }
}
export async function backups() {
  return (await (await connect()).getAllKeys("backups")).map(Number).reverse();
}
export async function snapshot(key: number): Promise<Snapshot> {
  const copy = await (await connect()).get("backups", key);
  return copy?.data
    ? { ...copy, createdAt: key, data: checked(copy.data) }
    : { createdAt: key, data: checked(copy) };
}
export async function backupData(key: number) {
  return (await snapshot(key)).data;
}
export async function recover(value: unknown) {
  return recoverSnapshot(await decodeBackup(value));
}
export async function recoverSnapshot(
  copy: Snapshot & { expectedDamaged?: boolean },
) {
  const data = checked(copy.data),
    base = await connect(),
    tx = base.transaction(["state", "media"], "readwrite", {
      durability: "strict",
    }),
    state = tx.objectStore("state");
  try {
    for (const key of await state.getAllKeys())
      if (key === "edits" || String(key).startsWith("edit:"))
        await state.delete(key);
    const old = await state.get("main");
    if (old) {
      let healthy: Data | undefined;
      try {
        healthy = checked(old);
      } catch {
        /* Damaged state is preserved verbatim. */
      }
      if (healthy) {
        // A retry or another window may already have repaired the database.
        if (healthy.timer)
          throw Error("Finish or discard the current timer first.");
        if (copy.expectedDamaged)
          throw Error("Workspace changed. Reload before recovery.");
      }
      await state.put(old, "before-recovery");
    }
    if (copy.media) {
      const store = tx.objectStore("media");
      await state.put(
        [await store.getAllKeys(), await store.getAll()],
        "media-before-recovery",
      );
      await store.clear();
      for (const [key, value] of copy.media) await store.put(value, key);
    }
    data.rev = (Number(await state.get("revision")) || 0) + 1;
    await state.put(
      { revision: data.rev, restore: true, layout: copy.layout },
      "cleanup",
    );
    await state.put(data.rev, "revision");
    await state.put(data, "main");
    await tx.done;
  } catch (error) {
    try {
      tx.abort();
    } catch {}
    await tx.done.catch(() => {});
    throw error;
  }
  await cleanup().catch(() => {
    cleanupDeferred = true;
  });
}
export async function background() {
  return (await connect()).get("media", "scene") as Promise<File | undefined>;
}
export async function environmentFiles(id: string) {
  return (await connect()).get("media", "environment:" + id) as Promise<
    EnvironmentFiles | undefined
  >;
}
async function checksum(bytes: Uint8Array<ArrayBuffer>) {
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), (x) =>
    x.toString(16).padStart(2, "0"),
  ).join("");
}
async function encodeFile(file: File | undefined) {
  if (!file) return;
  const bytes = new Uint8Array(await file.arrayBuffer());
  let raw = "";
  for (let i = 0; i < bytes.length; i += 32768)
    raw += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return {
    name: file.name,
    type: file.type,
    modified: file.lastModified,
    size: file.size,
    base64: btoa(raw),
    sha256: await checksum(bytes),
  };
}
const fileSchema = z.object({
  sha256: z.string().optional(),
  name: z.string(),
  type: z.string(),
  modified: z.number(),
  size: z.number().int().nonnegative(),
  base64: z.string(),
});
const bundle = z.object({
  format: z.literal("the-stoic/1"),
  createdAt: z.int().positive().max(8640000000000000).optional(),
  appVersion: z
    .string()
    .regex(/^\d+\.\d+\.\d+$/)
    .optional(),
  manifestChecksum: z.string().length(64).optional(),
  stateChecksum: z.string().length(64).optional(),
  missing: z.array(z.string()).default([]),
  data: z.unknown(),
  layout: z.string().nullable().optional(),
  media: z.array(
    z.object({
      key: z.string(),
      art: fileSchema.optional(),
      song: fileSchema.optional(),
    }),
  ),
});
async function unpack(f: z.infer<typeof fileSchema> | undefined) {
  if (!f) return;
  const raw = atob(f.base64);
  if (raw.length !== f.size) throw Error("Incomplete media file.");
  const bytes = Uint8Array.from(raw, (c) => c.charCodeAt(0));
  if (f.sha256 && (await checksum(bytes)) !== f.sha256)
    throw Error("Media checksum mismatch.");
  return new File([bytes], f.name, { type: f.type, lastModified: f.modified });
}
async function exportParts(d: Data) {
  const base = await connect(),
    tx = base.transaction(["state", "media"]),
    state = tx.objectStore("state");
  if (((await state.get("revision")) ?? 0) !== d.rev)
    throw Error("Workspace changed. Retry the export.");
  const files = await readMedia(tx.objectStore("media"), d);
  const present = new Set(files.map(([key]) => key));
  const missing = [...mediaKeys(d)].filter(
    (k) => !present.has(k) && (k !== "scene" || d.settings.scene === "custom"),
  );
  return { files, missing, layout: placement() };
}
export async function exportBackup(d: Data) {
  const { files, missing, layout } = await exportParts(d);
  const media = [];
  for (const [key, value] of files) {
    const { art, song } =
      value instanceof File ? { art: value, song: undefined } : value;
    media.push({
      key,
      art: await encodeFile(art),
      song: await encodeFile(song),
    });
  }
  const envelope = {
    format: "the-stoic/1",
    createdAt: Date.now(),
    appVersion: pkg.version,
    stateChecksum: await checksum(
      encoder.encode(JSON.stringify({ data: d, layout })),
    ),
    data: d,
    media,
    missing,
    layout,
  };
  return JSON.stringify({
    ...envelope,
    manifestChecksum: await checksum(encoder.encode(JSON.stringify(envelope))),
  });
}
export async function decodeBackup(value: unknown): Promise<Snapshot> {
  if (!value || typeof value !== "object" || !("format" in value)) {
    const data = checked(value);
    // Old exports contained device-local references without the attached files.
    if (data.photos.length || data.playlists.some((p) => p.local?.length))
      throw Error("Use a full backup with media.");
    return { data, sourceVersion: (value as Data).version };
  }
  const copy = bundle.parse(value),
    data = checked(copy.data),
    media: Media = [];
  if (
    copy.stateChecksum &&
    copy.stateChecksum !==
      (await checksum(
        encoder.encode(
          JSON.stringify({ data: copy.data, layout: copy.layout }),
        ),
      ))
  )
    throw Error("Workspace checksum mismatch.");
  if (copy.manifestChecksum || copy.appVersion) {
    const { manifestChecksum, ...original } = value as Record<string, unknown>;
    if (
      manifestChecksum !==
      (await checksum(encoder.encode(JSON.stringify(original))))
    )
      throw Error("Backup checksum mismatch.");
  }
  for (const f of copy.media) {
    const art = await unpack(f.art),
      song = await unpack(f.song);
    if ((!art && !song) || (f.key === "scene" && (!art || song)))
      throw Error("Invalid media reference.");
    media.push([f.key, f.key === "scene" ? art! : { art, song }]);
  }
  return validateManifest(data, media, copy);
}
function validateManifest(
  data: Data,
  media: Media,
  copy: {
    missing: string[];
    layout?: string | null;
    createdAt?: number;
    appVersion?: string;
    data?: unknown;
  },
): Snapshot {
  const keys = mediaKeys(data);
  for (const [key] of media)
    if (!keys.delete(key)) throw Error("Invalid media reference.");
  for (const k of copy.missing)
    if (!keys.delete(k)) throw Error("Inconsistent media manifest.");
  if (data.settings.scene === "custom" && keys.has("scene"))
    throw Error("Custom wallpaper is missing.");
  keys.delete("scene");
  if (keys.size) throw Error("Backup is missing environment files.");
  const map = new Map(media);
  for (const p of data.photos) {
    const record = map.get("environment:" + p.files);
    if (record && (record instanceof File || !record.art))
      throw Error("Missing photo attachment.");
  }
  for (const p of data.playlists)
    for (const track of p.local ?? []) {
      const record = map.get("environment:" + track.files);
      if (record && (record instanceof File || !record.song))
        throw Error("Missing track attachment.");
    }
  return {
    data,
    media,
    layout: copy.layout,
    missing: copy.missing,
    createdAt: copy.createdAt,
    appVersion: copy.appVersion,
    sourceVersion: (copy.data as Data)?.version,
  };
}
export let cleanupDeferred = false;
export async function cleanup(clearWalls = false) {
  const db = await connect();
  const intent = await db.get("state", "cleanup");
  if (!intent && !clearWalls) return;
  const reset: Reset | undefined = intent?.reset,
    restore = intent?.restore ? { layout: intent.layout } : undefined;
  const all = reset === "factory";
  const stores = globalThis.caches;
  if (stores && (reset || clearWalls)) {
    const keys = await stores.keys();
    for (const k of keys)
      if (
        ((clearWalls || all || reset === "photos") &&
          k.startsWith("wallpaper-")) ||
        ((all || reset === "sound") && k.startsWith("field-recordings-"))
      )
        await stores.delete(k);
  }
  if (typeof window !== "undefined") {
    if (all || reset === "layout")
      for (const key of [
        "report",
        "history",
        "list",
        ...(all ? ["views"] : []),
      ])
        localStorage.removeItem("stoic.progress.v1." + key);
    if (all || restore || reset === "timer" || reset === "settings")
      localStorage.removeItem("stoic-check");
    if (
      all ||
      reset === "layout" ||
      reset === "settings" ||
      restore?.layout !== undefined
    ) {
      if (restore?.layout)
        localStorage.setItem("stoic.youtube.layout", restore.layout);
      else localStorage.removeItem("stoic.youtube.layout");
    }
  }
  const tx = db.transaction("state", "readwrite");
  if (clearWalls && stores) await tx.store.put(true, "wallpaper-cleaned");
  if (intent && (await tx.store.get("cleanup"))?.revision === intent.revision)
    await tx.store.delete("cleanup");
  await tx.done;
  cleanupDeferred = false;
}

// Binary archives keep media out of JSON strings. Hash each 4 MiB slice independently.
const chunkSize = 4 * 1024 * 1024;
const binaryFile = fileSchema
  .omit({ base64: true, sha256: true })
  .extend({ chunks: z.array(z.string().length(64)) });
const archiveManifest = bundle.extend({
  format: z.literal("the-stoic/archive-1"),
  media: z.array(
    z.object({
      key: z.string(),
      art: binaryFile.optional(),
      song: binaryFile.optional(),
    }),
  ),
});
const signature = "STOIC01\n";
const encoder = new TextEncoder();
async function hashes(file: Blob) {
  const result: string[] = [];
  for (let i = 0; i < file.size; i += chunkSize)
    result.push(
      await checksum(
        new Uint8Array(await file.slice(i, i + chunkSize).arrayBuffer()),
      ),
    );
  return result;
}
export async function exportArchive(d: Data) {
  const { files, missing, layout } = await exportParts(d);
  const media = [],
    parts: Blob[] = [];
  async function include(f?: File) {
    if (!f) return;
    parts.push(f);
    return {
      name: f.name,
      type: f.type,
      modified: f.lastModified,
      size: f.size,
      chunks: await hashes(f),
    };
  }
  for (const [key, value] of files) {
    const { art, song } =
      value instanceof File ? { art: value, song: undefined } : value;
    media.push({ key, art: await include(art), song: await include(song) });
  }
  const manifest = encoder.encode(
    JSON.stringify({
      format: "the-stoic/archive-1",
      createdAt: Date.now(),
      appVersion: pkg.version,
      data: d,
      layout,
      missing,
      media,
    }),
  );
  const header =
    signature +
    manifest.length.toString(16).padStart(8, "0") +
    (await checksum(manifest));
  return new Blob([header, manifest, ...parts], {
    type: "application/octet-stream",
  });
}
export async function readBackup(file: Blob): Promise<Snapshot> {
  const head = await file.slice(0, 80).text();
  if (!head.startsWith(signature))
    return decodeBackup(JSON.parse(await file.text()));
  if (!/^[a-f0-9]{72}$/.test(head.slice(8)))
    throw Error("Invalid archive header.");
  const size = parseInt(head.slice(8, 16), 16);
  let offset = 80 + size;
  if (offset > file.size) throw Error("Truncated archive.");
  const raw = new Uint8Array(await file.slice(80, offset).arrayBuffer());
  if ((await checksum(raw)) !== head.slice(16))
    throw Error("Invalid archive checksum.");
  const manifest = archiveManifest.parse(
    JSON.parse(new TextDecoder().decode(raw)),
  );
  const data = checked(manifest.data),
    media: Media = [];
  async function extract(f?: z.infer<typeof binaryFile>) {
    if (!f) return;
    if (
      f.size > file.size - offset ||
      Math.ceil(f.size / chunkSize) !== f.chunks.length
    )
      throw Error("Incomplete file.");
    const slice = file.slice(offset, offset + f.size);
    offset += f.size;
    if ((await hashes(slice)).some((x, i) => x !== f.chunks[i]))
      throw Error("Media checksum mismatch.");
    return new File([slice], f.name, {
      type: f.type,
      lastModified: f.modified,
    });
  }
  for (const record of manifest.media) {
    const art = await extract(record.art),
      song = await extract(record.song);
    if ((!art && !song) || (record.key === "scene" && (!art || song)))
      throw Error("Invalid media reference.");
    media.push([record.key, record.key === "scene" ? art! : { art, song }]);
  }
  if (offset !== file.size) throw Error("Unexpected trailing data.");
  return validateManifest(data, media, manifest);
}

// Claim once across tabs and restarts without changing the workspace revision.
export async function claimReminder(id: string, when: string) {
  const key = "reminder:" + id;
  const tx = (await connect()).transaction("state", "readwrite");
  if ((await tx.store.get(key)) === when) return false;
  await tx.store.put(when, key);
  await tx.done;
  return true;
}

// Device permissions and rotation receipts never travel in workspace exports.
export async function folderSettings() {
  return (await connect()).get("state", "backup-folder");
}
export async function saveFolderSettings(settings: unknown, expected?: string) {
  const tx = (await connect()).transaction("state", "readwrite");
  if (expected && (await tx.store.get("backup-folder"))?.id !== expected)
    return false;
  if (settings) await tx.store.put(settings, "backup-folder");
  else await tx.store.delete("backup-folder");
  await tx.done;
  return true;
}

// Use an independent transaction so the hourly checkpoint never changes a revision or invalidates an editor.
export async function checkpoint(now = Date.now()) {
  const db = await connect(),
    tx = db.transaction(["state", "backups", "media"], "readwrite", {
      durability: "strict",
    });
  const state = tx.objectStore("state"),
    history = tx.objectStore("backups");
  try {
    const last = Number(await state.get("saved")) || 0;
    if (now - last < 3600000 && last <= now + 1000) return false;
    const main = await state.get("main");
    if (!main || !main.rev || (await state.get("savedRevision")) === main.rev)
      return false;
    const data = checked(main);
    const keys = (await history.getAllKeys()).map(Number);
    let key = now;
    while (keys.includes(key)) key++;
    await history.put(
      {
        appVersion: pkg.version,
        data,
        media: await readMedia(tx.objectStore("media"), data),
        layout: placement(),
      },
      key,
    );
    for (const old of keys.slice(0, -11)) await history.delete(old);
    await state.put(now, "saved");
    await state.put(data.rev, "savedRevision");
    await tx.done;
    return true;
  } catch (error) {
    try {
      tx.abort();
    } catch {}
    await tx.done.catch(() => {});
    throw error;
  }
}
