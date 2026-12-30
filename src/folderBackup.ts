import { desktopBridge } from "./miniState.ts";
import {
  folderSettings,
  saveFolderSettings,
  exportArchive,
  readBackup,
} from "./store.ts";
import { type Data, HOUR } from "./model.ts";

type Directory = FileSystemDirectoryHandle & {
  queryPermission(options: { mode: "readwrite" }): Promise<PermissionState>;
  requestPermission(options: { mode: "readwrite" }): Promise<PermissionState>;
};
type Receipt = { name: string; header: string };
export type Schedule = {
  id: string;
  label: string;
  handle?: Directory;
  native?: string;
  hours: number;
  keep: number;
  last: number;
  warning: string;
  retry?: number;
  files: Receipt[];
};
const picker = (
  globalThis as typeof globalThis & {
    showDirectoryPicker?: (options: {
      mode: "readwrite";
    }) => Promise<Directory>;
  }
).showDirectoryPicker;
export const supported = () =>
  !!(globalThis.navigator?.locks && (desktopBridge || picker));
export const nextDue = (s: Schedule) => (s.last ? s.last + s.hours * HOUR : 0);
export const due = (s: Schedule, now: number) =>
  !s.last || now >= nextDue(s) || now < s.last;
export const settings = async (): Promise<Schedule | undefined> =>
  folderSettings();
const access = { mode: "readwrite" } as const;
const permission =
  "Folder access expired. Use Back up now to grant access again.";
function native(command: string) {
  return new Promise<string>((resolve, reject) => {
    const prefix = "backup " + crypto.randomUUID() + " ";
    function stop() {
      clearTimeout(timeout);
      desktopBridge!.removeEventListener("message", receive);
    }
    function receive({ data }: MessageEvent) {
      if (typeof data !== "string" || !data.startsWith(prefix)) return;
      stop();
      const reply = data.slice(prefix.length);
      if (reply.startsWith("ok ")) resolve(reply.slice(3));
      else reject(Error(reply.slice(6)));
    }
    const timeout = setTimeout(
      () => {
        stop();
        reject(Error("Folder did not respond. Check the drive and try again."));
      },
      command === "choose" ? 600000 : 180000,
    );
    desktopBridge!.addEventListener("message", receive);
    desktopBridge!.postMessage(prefix + command);
  });
}
async function windowsCopy(s: Schedule, blob: Blob) {
  try {
    await native("begin " + s.native + " " + s.keep + " " + blob.size);
    const chunk = 524288;
    for (let i = 0; i < blob.size; i += chunk) {
      const data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(",")[1]);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob.slice(i, i + chunk));
      });
      await native("part " + data);
    }
    return await native("finish");
  } catch (error) {
    await native("cancel").catch(() => {});
    throw error;
  }
}
async function writeNew(
  folder: FileSystemDirectoryHandle,
  name: string,
  source: Blob,
  header: string,
) {
  try {
    await folder.getFileHandle(name);
    throw Error("Backup name already exists. Try again.");
  } catch (error) {
    if (!(error instanceof DOMException && error.name === "NotFoundError"))
      throw error;
  }
  const handle = await folder.getFileHandle(name, { create: true });
  // createWritable uses a browser-managed temporary file until close.
  const output = await handle.createWritable();
  try {
    await output.write(source);
    await output.close();
  } catch (error) {
    await output.abort().catch(() => {});
    throw error;
  }
  const saved = await handle.getFile();
  if ((await saved.slice(0, 80).text()) !== header)
    throw Error("The saved file failed verification.");
  await readBackup(saved);
  return saved;
}
export async function webCopy(s: Schedule, blob: Blob) {
  const dir = s.handle!;
  if ((await dir.queryPermission(access)) !== "granted")
    throw Error(permission);
  const header = await blob.slice(0, 80).text();
  const name =
    "Stoic-" +
    new Date().toISOString().slice(0, 19).replaceAll(":", "-") +
    "-" +
    crypto.randomUUID() +
    ".stoic";
  const temp = name + ".partial";
  const checked = await writeNew(dir, temp, blob, header);
  await writeNew(dir, name, checked, header);
  s.files.unshift({ name, header });
  let warning = "";
  try {
    await dir.removeEntry(temp);
  } catch {
    warning = "cleanup";
  }
  // Only a recorded, still intact archive in this folder is eligible for removal.
  for (const old of s.files.slice(s.keep)) {
    if (
      !/^Stoic-\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d-[\da-f-]{36}\.stoic$/.test(
        old.name,
      )
    )
      continue;
    try {
      const file = await (await dir.getFileHandle(old.name)).getFile();
      if ((await file.slice(0, 80).text()) === old.header) {
        await readBackup(file);
        await dir.removeEntry(old.name);
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "NotFoundError")) {
        warning = "rotation";
        continue;
      }
    }
    s.files = s.files.filter((f) => f !== old);
  }
  return warning;
}

const lock = "stoic-folder-backup";
const listeners = new Set<() => void>();
const channel =
  typeof window !== "undefined" && typeof BroadcastChannel !== "undefined"
    ? new BroadcastChannel(lock)
    : null;
function refresh() {
  listeners.forEach((fn) => fn());
}
if (channel) channel.onmessage = refresh;
export function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
async function persist(s?: Schedule, expected?: string) {
  if (!(await saveFolderSettings(s, expected)))
    throw Error("Folder settings changed. Reopen Data and storage.");
  channel?.postMessage("update");
  refresh();
}
export async function configure(
  current: Schedule | undefined,
  action: "choose" | "stop" | "update",
) {
  let dest: Partial<Schedule> = {};
  if (action === "choose") {
    if (desktopBridge) {
      const answer = await native("choose");
      if (!answer) return false;
      dest = { native: answer.slice(0, 32), label: answer.slice(33) };
    } else {
      const handle = await picker!(access);
      dest = { handle, label: handle.name };
    }
  }
  await navigator.locks.request(lock, async () => {
    const s = await settings();
    if (s?.id !== current?.id)
      throw Error("Another window changed the schedule. Try again.");
    if (action === "choose") {
      const same =
        s?.handle && dest.handle && (await s.handle.isSameEntry(dest.handle));
      await persist({
        id: crypto.randomUUID(),
        label: "",
        hours: s?.hours ?? 24,
        keep: s?.keep ?? 7,
        last: 0,
        files: same ? s!.files : [],
        warning: "",
        ...dest,
      });
    } else if (s)
      await persist(
        action === "stop"
          ? undefined
          : { ...s, hours: current!.hours, keep: current!.keep },
        s.id,
      );
  });
  return true;
}
export function failure(error: unknown) {
  if (error instanceof DOMException) {
    if (error.name === "NotAllowedError" || error.name === "SecurityError")
      return permission;
    if (error.name === "NotFoundError")
      return "Folder unavailable. Reconnect it or choose another folder.";
    if (error.name === "QuotaExceededError")
      return "Not enough free space. Free space and retry.";
    return "Could not write the backup. Check drive space and folder permissions.";
  }
  return error instanceof Error && error.name === "Error"
    ? error.message
    : "Backup failed validation. Check media and free space.";
}
export async function runBackup(data: () => Data, manual?: Schedule) {
  if (!supported()) return;
  // A permission request needs a fresh user gesture. Automatic checks never prompt.
  if (
    manual?.handle &&
    (await manual.handle.requestPermission(access)) !== "granted"
  )
    throw Error(permission);
  return navigator.locks.request(lock, { ifAvailable: true }, async (held) => {
    if (!held) {
      if (manual) throw Error("A backup is already in progress.");
      return;
    }
    const s = await settings(),
      now = Date.now();
    if (!s || (manual && manual.id !== s.id)) return;
    if (
      !manual &&
      (!due(s, now) || (s.retry && now < s.retry && s.retry - now <= HOUR))
    )
      return;
    try {
      const archive = await exportArchive(data());
      const copy = await readBackup(archive);
      if (copy.missing?.length)
        throw Error(
          "Some linked media are missing. Recover the files or download a manual archive.",
        );
      const result = s.native
        ? await windowsCopy(s, archive)
        : await webCopy(s, archive);
      s.last = Date.now();
      s.retry = 0;
      s.warning = result
        ? "Backup saved. Some old or temporary files could not be removed."
        : "";
    } catch (error) {
      s.warning = failure(error);
      s.retry = Date.now() + HOUR;
    }
    await persist(s, s.id);
    return s.warning;
  });
}
