import { FolderSchedule } from "./FolderSchedule";
import { useEffect, useState } from "react";
import {
  ArchiveRestore,
  Download,
  Database,
  Trash2,
  FileSpreadsheet,
  RotateCcw,
  ChevronRight,
  ShieldCheck,
} from "lucide-react";
import { Dialog, Field, Empty, useApp } from "./ui";
import {
  backups,
  historyFor,
  snapshot,
  exportBackup,
  readBackup,
  exportArchive,
  type Snapshot,
} from "./store";
import {
  focus,
  keyOf,
  total,
  count,
  daily,
  day,
  kinds,
  type Data,
} from "./model";
import {
  resetData,
  resetLabels,
  restoreBins,
  restoreItem,
  canSeparate,
  rowName,
  labels,
  type Reset,
} from "./management";
import { csv, download } from "./export.ts";
import { sendDesktop } from "./desktopRadio";
export function statistics(d: Data) {
  return [
    "Local date,Focus sessions," + kinds.map((k) => k + " seconds").join(","),
    ...Object.entries(daily(d.entries))
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, list]) =>
        [
          date,
          count(focus(list)),
          ...kinds.map((k) => total(list.filter((x) => x.kind === k)) / 1000),
        ].join(","),
      ),
  ].join("\r\n");
}
export function BackupPreview({ copy }: { copy: Snapshot }) {
  const d = copy.data;
  const files = copy.media?.reduce(
    (n, [, value]) =>
      n +
      (value instanceof File ? 1 : Number(!!value.song) + Number(!!value.art)),
    0,
  );
  return (
    <div className="stack">
      <small>
        {copy.createdAt
          ? new Date(copy.createdAt).toLocaleString()
          : "Date unavailable"}{" "}
        · {copy.appVersion ? "The Stoic " + copy.appVersion : "Earlier backup"}{" "}
        · Schema {copy.sourceVersion ?? d.version}
      </small>
      <b>
        {d.entries.length} time entries, {count(d.entries)} sessions,{" "}
        {d.tasks.length} tasks, {d.subjects.length} subjects, {d.trash.length}{" "}
        in Trash
      </b>
      <span>
        {d.knowledge.reduce((n, k) => n + k.events.length, 0)} reviews ·{" "}
        {d.tasks.filter((t) => t.event).length} events ·{" "}
        {Object.keys(d.journal).length} journal entries ·{" "}
        {Object.keys(d.thoughts).length} thoughts ·{" "}
        {d.presets.filter((p) => p.ritual).length} rituals
      </span>
      <span>
        {files === undefined
          ? "Legacy copy. Imported files are not included."
          : files + " media attachments included."}{" "}
        {d.timer ? "The saved timer will also be restored." : ""}
      </span>
      {!!copy.missing?.length && (
        <strong>
          {copy.missing.length} missing media records cannot be recovered.
        </strong>
      )}
    </div>
  );
}
export function Storage() {
  const { d, radio, modal, open, save, toast, undo } = useApp();
  const edits = historyFor(d);
  const [keys, setKeys] = useState<number[]>([]),
    [busy, setBusy] = useState(""),
    [reset, pick] = useState<Reset | undefined>(modal?.reset),
    [word, type] = useState(""),
    [copy, preview] = useState<Snapshot>();
  useEffect(() => {
    backups()
      .then(setKeys)
      .catch(() => toast("Unable to read snapshots."));
  }, [d.rev]);
  async function work(label: string, fn: () => Promise<void>) {
    if (busy) return;
    setBusy(label);
    try {
      await fn();
    } catch {
      toast(
        "Unable to " +
          label.toLowerCase() +
          ". Check the file, version and device storage. No changes made.",
      );
    } finally {
      setBusy("");
    }
  }
  function backup() {
    return work("Export backup", async () =>
      download("the-stoic-" + day() + ".json", await exportBackup(d)),
    );
  }
  function archive() {
    return work("Export archive", async () =>
      download(
        "the-stoic-" + day() + ".stoic",
        await exportArchive(d),
        "application/octet-stream",
      ),
    );
  }
  const confirm = !!copy || !!reset;
  const resetName =
    reset === undefined
      ? ""
      : reset === "factory"
        ? "Reset The Stoic"
        : "Reset " + resetLabels[reset][0].toLowerCase();
  useEffect(() => {
    if (confirm)
      document
        .querySelector<HTMLButtonElement>("dialog .dialoghead button")
        ?.focus();
    else if (modal?.id)
      document
        .querySelector<HTMLElement>('dialog [data-storage="' + modal.id + '"]')
        ?.focus();
  }, [confirm, modal?.id]);
  return (
    <Dialog
      name={
        reset
          ? resetName + "?"
          : copy
            ? "Restore workspace"
            : "Data and storage"
      }
      wide
    >
      <fieldset className="dataPane stack" disabled={!!busy}>
        {confirm ? (
          <>
            <div className="warningBox stack">
              <h3>
                {copy
                  ? "Backup validated"
                  : reset === "factory"
                    ? "This cannot be undone"
                    : "Reset this section?"}
              </h3>
              {copy ? (
                <>
                  <BackupPreview copy={copy} />
                  <p>This replaces your entire workspace.</p>
                </>
              ) : (
                <p>{resetLabels[reset!][1]}</p>
              )}
              {reset !== "factory" && (
                <small>
                  A local snapshot is saved before this change. You can also
                  download a separate copy.
                </small>
              )}
              {d.timer && (
                <strong>Finish or discard the current timer first.</strong>
              )}
              <button onClick={backup}>
                <Download />
                Download full backup
              </button>
              <button onClick={archive}>Download media archive</button>
              {reset === "factory" && (
                <Field name="Type RESET to confirm" value={word} on={type} />
              )}
            </div>
            <footer className="row wrap">
              <button
                onClick={() => {
                  pick(undefined);
                  preview(undefined);
                  type("");
                }}
              >
                Cancel
              </button>
              <button
                className="destructive"
                disabled={
                  !!d.timer || (reset === "factory" && word !== "RESET")
                }
                onClick={() =>
                  work("Save changes", async () => {
                    if (
                      await save(
                        (v) => {
                          if (reset) resetData(v, reset);
                        },
                        copy ? "Workspace restored" : "Reset complete",
                        {
                          reset,
                          restore: copy,
                          backup: true,
                          irreversible: true,
                        },
                      )
                    )
                      open(null);
                  })
                }
              >
                {copy ? "Restore backup" : resetName}
              </button>
            </footer>
          </>
        ) : (
          <>
            <div className="row wrap summaryBox">
              <Database />
              <div className="spacer">
                <b>{d.settings.workspace || "Personal"}</b>
                <small>
                  {d.entries.length}{" "}
                  {d.entries.length === 1 ? "entry" : "entries"},{" "}
                  {d.tasks.length} {d.tasks.length === 1 ? "task" : "tasks"},{" "}
                  {d.subjects.length}{" "}
                  {d.subjects.length === 1 ? "subject" : "subjects"}
                </small>
              </div>
              <button onClick={() => open({ type: "trash" })}>
                <Trash2 />
                Trash ({d.trash.length})
              </button>
            </div>
            <section className="stack">
              <h3>
                <ShieldCheck /> Backup and recovery
              </h3>
              <small>
                Saved in {radio.pin ? "the Windows app" : "this browser"} on
                this device. Backups are unencrypted. Full JSON includes
                imported media, settings and Trash. Keep this private file
                somewhere safe. Offline sound packs can be downloaded again. For
                large libraries, choose the .stoic archive. It contains the full
                workspace and checks media in small chunks.
              </small>
              <div className="row wrap">
                <button
                  className="primary"
                  data-storage="backup"
                  onClick={backup}
                >
                  <Download />
                  Download full backup
                </button>
                <button onClick={archive}>Download media archive</button>
                {radio.pin && (
                  <button onClick={() => sendDesktop("browser-backup")}>
                    Get browser backup
                  </button>
                )}
              </div>
              <FolderSchedule />
              <label>
                Restore JSON backup or .stoic archive
                <input
                  type="file"
                  data-storage="restore"
                  accept=".json,.stoic"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (f)
                      void work("Read backup", async () =>
                        preview(await readBackup(f)),
                      );
                  }}
                />
              </label>
              <details open={modal?.id === "snapshots"}>
                <summary data-storage="snapshots">
                  Automatic snapshots ({keys.length})
                </summary>
                <p>
                  Up to 12 local copies, saved hourly on changes and before
                  destructive actions. Reset The Stoic removes these copies.
                </p>
                {!keys.length && (
                  <p>No snapshots yet. Download a backup to keep a copy now.</p>
                )}
                {keys.map((k) => (
                  <button
                    className="row line"
                    key={k}
                    onClick={() =>
                      work("Read snapshot", async () =>
                        preview(await snapshot(k)),
                      )
                    }
                  >
                    <ArchiveRestore />
                    {new Date(k).toLocaleString()}
                  </button>
                ))}
              </details>
              <div className="row wrap">
                <button
                  onClick={() =>
                    download(
                      "sessions-" + day() + ".csv",
                      csv(d.entries, d),
                      "text/csv",
                    )
                  }
                >
                  <FileSpreadsheet />
                  Sessions CSV
                </button>
                <button
                  onClick={() =>
                    download(
                      "statistics-" + day() + ".csv",
                      statistics(d),
                      "text/csv",
                    )
                  }
                >
                  <FileSpreadsheet />
                  Daily statistics CSV
                </button>
              </div>
              <small>
                {Intl.DateTimeFormat().resolvedOptions().timeZone}, All saved
                entries, including archived time. Dates follow your device.
                Timestamps stay fixed.
              </small>
            </section>
            <details className="editHistory" open={modal?.id === "edits"}>
              <summary data-storage="edits">
                Edit history, {edits.past.length} undo, {edits.future.length}{" "}
                redo
              </summary>
              <p>
                Up to 100 edits are kept on this device across restarts. Timer
                transitions and automatic playback are separate. Reset, restore
                and permanent deletion clear history.
              </p>
              <div className="row wrap">
                <button disabled={!edits.past.length} onClick={() => undo()}>
                  Undo {edits.past.at(-1)?.label}
                </button>
                <button
                  disabled={!edits.future.length}
                  onClick={() => undo(true)}
                >
                  Redo {edits.future.at(-1)?.label}
                </button>
                <button
                  className="danger"
                  disabled={!edits.past.length && !edits.future.length}
                  onClick={() =>
                    open({
                      type: "confirm",
                      id: "Clear edit history",
                      text: "Permanently clear undo and redo history on this device? Your records and backups stay unchanged.",
                      action: () =>
                        save(() => {}, "History cleared", {
                          irreversible: true,
                        }),
                    })
                  }
                >
                  Clear edit history
                </button>
              </div>
              {edits.past
                .slice(-10)
                .reverse()
                .map((item) => (
                  <div className="row line" key={item.key}>
                    <span className="spacer">{item.label}</span>
                    <small>{new Date(item.at).toLocaleString()}</small>
                  </div>
                ))}
            </details>
            <section>
              <h3>
                <RotateCcw /> Reset individual sections
              </h3>
              {!!d.analyticsSince && (
                <button
                  onClick={() =>
                    save((v) => {
                      v.analyticsSince = 0;
                    }, "Report history restored")
                  }
                >
                  Show complete analytics history
                </button>
              )}
              <div className="resetGrid">
                {(Object.keys(resetLabels) as Reset[]).map((k) => (
                  <button
                    key={k}
                    className={k === "factory" ? "danger" : ""}
                    onClick={() => pick(k)}
                  >
                    {resetLabels[k][0]}
                    <ChevronRight />
                  </button>
                ))}
              </div>
            </section>
          </>
        )}
        {busy && <strong role="status">{busy}…</strong>}
      </fieldset>
    </Dialog>
  );
}
export function Trash() {
  const { d, open, save } = useApp(),
    [q, filter] = useState(""),
    [ids, select] = useState<string[]>([]),
    [purge, ask] = useState<string[]>([]),
    [expanded, expand] = useState(""),
    [limit, more] = useState(50);
  const items = d.trash.filter(
      (x) =>
        x.name.toLowerCase().includes(q.toLowerCase()) ||
        x.items.some((i) =>
          rowName(d, i.value).toLowerCase().includes(q.toLowerCase()),
        ),
    ),
    set = new Set(ids),
    valid = items.filter((x) => set.has(x.id)).map((x) => x.id);
  useEffect(() => {
    if (purge.length)
      document
        .querySelector<HTMLButtonElement>("dialog .warningBox button")
        ?.focus();
  }, [purge]);
  async function restore(ids: string[]) {
    if (await save((v) => restoreBins(v, ids), "Restored from Trash", true))
      select([]);
  }
  return (
    <Dialog name="Trash" wide>
      <div className="stack dataPane">
        {purge.length ? (
          <div className="stack warningBox">
            <h3>
              Delete{" "}
              {purge.length === 1
                ? "‘" + d.trash.find((b) => b.id === purge[0])?.name + "’"
                : purge.length + " groups"}{" "}
              permanently?
            </h3>
            <p>
              This removes the selected records and their attached files from
              Trash. You can’t undo this. Rolling backups may still contain
              these records.
            </p>
            <div className="row wrap">
              <button onClick={() => ask([])}>Cancel</button>
              <button
                className="destructive"
                onClick={async () => {
                  const set = new Set(purge);
                  if (
                    await save(
                      (v) => {
                        v.trash = v.trash.filter((b) => !set.has(b.id));
                      },
                      "Trash updated",
                      { irreversible: true, backup: true },
                    )
                  ) {
                    ask([]);
                    select([]);
                  }
                }}
              >
                Delete permanently
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="row wrap">
              <button onClick={() => open({ type: "storage" })}>
                Data and storage
              </button>
              <span className="spacer" />
              <label>
                Automatic cleanup
                <select
                  value={d.retention}
                  onChange={(e) => {
                    const n = Number(e.target.value) as Data["retention"];
                    const act = () =>
                      save(
                        (v) => {
                          v.retention = n;
                        },
                        "Cleanup preference saved",
                        true,
                      );
                    if (n)
                      open({
                        type: "confirm",
                        id: "Enable automatic cleanup",
                        text:
                          "Permanently remove items older than " +
                          n +
                          " days now and automatically in future?",
                        action: act,
                      });
                    else void act();
                  }}
                >
                  <option value={0}>Never</option>
                  {[7, 30, 90].map((x) => (
                    <option key={x} value={x}>
                      After {x} days
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <small>
              Related records stay together. Restore reconnects unchanged links.
              If restored time overlaps another entry, edit the conflict in Time
              log first.
            </small>
            <div className="row wrap">
              <input
                className="spacer"
                placeholder="Search Trash"
                value={q}
                onChange={(e) => filter(e.target.value)}
              />
              <button
                disabled={!items.length}
                onClick={() =>
                  select(
                    valid.length === items.length ? [] : items.map((x) => x.id),
                  )
                }
              >
                {items.length && valid.length === items.length
                  ? "Clear"
                  : "Select all"}
              </button>
              <button
                className="danger"
                disabled={!d.trash.length}
                onClick={() => ask(d.trash.map((b) => b.id))}
              >
                Empty Trash
              </button>
            </div>
            {!!valid.length && (
              <div className="row wrap">
                <button onClick={() => restore(valid)}>
                  Restore selected ({valid.length})
                </button>
                <button className="danger" onClick={() => ask(valid)}>
                  Delete permanently
                </button>
              </div>
            )}
            <div>
              {items.map((b) => (
                <div className="row wrap line" key={b.id}>
                  <input
                    type="checkbox"
                    aria-label={"Select " + b.name}
                    checked={set.has(b.id)}
                    onChange={() =>
                      select(
                        set.has(b.id)
                          ? ids.filter((x) => x !== b.id)
                          : [...ids, b.id],
                      )
                    }
                  />
                  <div className="spacer">
                    <b>{b.name}</b>
                    <small>
                      {new Date(b.at).toLocaleString()}, {b.items.length}{" "}
                      records
                    </small>
                  </div>
                  {canSeparate(b) && (
                    <button
                      aria-expanded={expanded === b.id}
                      onClick={() => {
                        expand(expanded === b.id ? "" : b.id);
                        more(50);
                      }}
                    >
                      Review items
                    </button>
                  )}
                  <button onClick={() => restore([b.id])}>Restore</button>
                  <button className="danger plain" onClick={() => ask([b.id])}>
                    Delete
                  </button>
                  {expanded === b.id && canSeparate(b) && (
                    <div style={{ flexBasis: "100%" }}>
                      {b.items.slice(0, limit).map((i) => (
                        <div
                          className="row wrap line"
                          key={i.collection + ":" + keyOf(i.value)}
                        >
                          <div className="spacer">
                            {rowName(d, i.value)}
                            <small>
                              {labels[i.collection]}
                              {"start" in i.value
                                ? ", " +
                                  new Date(i.value.start).toLocaleString()
                                : ""}
                            </small>
                          </div>
                          <button
                            onClick={() =>
                              save(
                                (v) =>
                                  restoreItem(
                                    v,
                                    b.id,
                                    i.collection,
                                    keyOf(i.value),
                                  ),
                                "Item restored",
                                true,
                              )
                            }
                          >
                            Restore item
                          </button>
                        </div>
                      ))}
                      {limit < b.items.length && (
                        <button onClick={() => more(limit + 50)}>
                          Show more
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
              {!items.length && (
                <Empty
                  label={q ? "Clear search" : "Close"}
                  act={() => (q ? filter("") : open(null))}
                >
                  {q ? "No matches. Try another name." : "Trash is empty."}
                </Empty>
              )}
            </div>
          </>
        )}
      </div>
    </Dialog>
  );
}
