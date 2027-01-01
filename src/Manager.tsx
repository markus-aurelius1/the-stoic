import { colorsFor } from "./appearance.ts";
import { useState, useRef, type MouseEvent } from "react";
import {
  Ellipsis,
  ListChecks,
  Merge,
  ListPlus,
  LayoutGrid,
  Check as DoneIcon,
  RotateCcw,
  X,
  GripVertical,
  Archive,
  ArchiveRestore,
  Trash2,
  Copy,
  PenLine,
  Plus,
  Undo2,
  Redo2,
  ArrowUp,
  ArrowDown,
  Play,
} from "lucide-react";
import {
  Dialog,
  Field,
  Subjects,
  Choice,
  Footer,
  Empty,
  Check,
  Icon,
  useApp,
  type Modal,
} from "./ui";
import {
  activeSubjects,
  complete,
  reschedule,
  collectionRows,
  keyOf,
  day,
  uid,
  count,
  focus,
  total,
  duration,
  themes,
  modes,
  metadata,
  type Collection,
  type Data,
  type RecordRow,
  type Task,
  type Entry,
} from "./model";
import {
  labels,
  collections,
  requireRow,
  removeRows,
  duplicate,
  duplicateSelection,
  rowName,
  reorder,
  audioKey,
  editLabel,
  freeSlot,
} from "./management";
import { environmentFiles } from "./store";
import { stations, customStation, piano, sounds } from "./library";
export function actions(collection: Collection, id: string): Modal {
  return { type: "actions", collection, id };
}
export function context(
  e: MouseEvent,
  open: (m: Modal) => void,
  k: Collection,
  id: string,
) {
  e.preventDefault();
  e.stopPropagation();
  open(actions(k, id));
}
export function More({ k, id }: { k: Collection; id: string }) {
  const { open } = useApp();
  return (
    <Icon
      i={Ellipsis}
      label={labels[k] + " actions"}
      cls="plain moreButton"
      act={() => open(actions(k, id))}
    />
  );
}
function editor(k: Collection, r?: RecordRow): Modal {
  if (k === "tasks") return { type: "task", task: r as Task };
  if (k === "entries") return { type: "entry", entry: r as Entry };
  if (k === "subjects")
    return { type: "subject", subject: r as Data["subjects"][number] };
  if (k === "projects")
    return { type: "project", project: r as Data["projects"][number] };
  if (!r && k === "photos") return { type: "scene" };
  if (!r && k === "environments")
    return { type: "scene", text: "Environments" };
  if (!r && k === "mixes") return { type: "sounds", text: "Mixer" };
  if (!r && k === "views") return { type: "record", collection: k };
  return { type: "record", collection: k, id: r && keyOf(r) };
}
export function RecordActions({
  collection: k,
  id,
}: {
  collection: Collection;
  id: string;
}) {
  const { open, d, save, start, rows, toast } = useApp(),
    r = collectionRows(d, k).find((r) => keyOf(r) === id);
  if (!r)
    return (
      <Dialog name="Record unavailable">
        <Empty
          act={() => open({ type: "manage", collection: k })}
          label="Manage records"
        >
          This item changed. Choose another record.
        </Empty>
      </Dialog>
    );
  const moveTask = (by: number) =>
    save((v) => {
      const i = v.tasks.findIndex((t) => t.id === id);
      if (i >= 0)
        v.tasks.splice(Math.max(i + by, 0), 0, ...v.tasks.splice(i, 1));
    }, "Task moved").then((ok) => {
      if (ok) open(null);
    });
  const copy = () => {
    if ("start" in r) {
      const now = Date.now(),
        entry = {
          ...r,
          id: uid(),
          group: uid(),
          archived: false,
          start: now - (r.end - r.start),
          end: now,
        };
      try {
        open({ type: "entry", entry: { ...entry, ...freeSlot(rows, entry) } });
      } catch {
        toast("Choose another duration.");
      }
    } else if ("url" in r)
      open({ type: "record", collection: k, text: r.name + " copy" });
    else
      void save((v) => duplicate(v, k, id), "Copy created").then((ok) => {
        if (ok) open(null);
      });
  };
  return (
    <Dialog name={rowName(d, r)}>
      <div className="actionGrid">
        <button onClick={() => open(editor(k, r))}>
          <PenLine />
          Edit
        </button>
        <button onClick={copy}>
          <Copy />
          Duplicate
        </button>
        {k === "subjects" && (
          <>
            <button
              onClick={() =>
                open({
                  type: "subjectDetail",
                  subject: r as Data["subjects"][number],
                })
              }
            >
              <ListChecks /> Tasks &amp; time
            </button>
            <button
              onClick={() =>
                open({
                  type: "delete",
                  collection: k,
                  ids: [id],
                  transfer: true,
                })
              }
            >
              <Merge /> Merge into…
            </button>
          </>
        )}
        {"start" in r && (
          <button onClick={() => start({ ...metadata(r), mode: "Stopwatch" })}>
            <Play />
            Resume
          </button>
        )}
        {k === "tasks" && (
          <>
            {" "}
            <button
              onClick={() => moveTask(-1)}
              disabled={d.tasks[0]?.id === id}
            >
              <ArrowUp />
              Move up
            </button>
            <button
              onClick={() => moveTask(1)}
              disabled={d.tasks.at(-1)?.id === id}
            >
              <ArrowDown />
              Move down
            </button>
            <button
              onClick={() =>
                open({
                  type: "task",
                  task: {
                    ...(r as Task),
                    id: uid(),
                    name: "",
                    done: 0,
                    progress: false,
                    next: "",
                    parent: id,
                    repeat: "Never",
                    remind: "",
                    archived: false,
                  },
                })
              }
            >
              <ListPlus />
              Add subtask
            </button>
          </>
        )}
        {k === "projects" && (
          <button
            onClick={() =>
              open({
                type: "projectDetail",
                project: r as Data["projects"][number],
              })
            }
          >
            <ListChecks /> Tasks &amp; time
          </button>
        )}
        <button
          onClick={async () => {
            if (
              await save(
                (v) => {
                  requireRow(v, k, id).archived = !r.archived;
                },
                r.archived ? "Restored" : "Archived",
              )
            )
              open(null);
          }}
        >
          {r.archived ? (
            <>
              <ArchiveRestore />
              Restore
            </>
          ) : (
            <>
              <Archive />
              Archive
            </>
          )}
        </button>
        <button onClick={() => open({ type: "manage", collection: k })}>
          <LayoutGrid />
          Manage all
        </button>
        <button
          className="danger"
          onClick={() => open({ type: "delete", collection: k, ids: [id] })}
        >
          <Trash2 />
          Delete
        </button>
      </div>
    </Dialog>
  );
}
const singular: Record<Collection, string> = {
  projects: "project",
  subjects: "subject",
  tasks: "task",
  entries: "time entry",
  topics: "topic",
  tags: "tag",
  habits: "habit",
  goals: "goal",
  views: "task view",
  presets: "timer preset",
  photos: "wallpaper",
  environments: "environment",
  mixes: "sound mix",
  stations: "radio station",
  playlists: "playlist",
  profiles: "profile",
};
export function DeleteDialog({
  collection: k,
  ids,
  transfer,
}: {
  collection: Collection;
  ids: string[];
  transfer?: boolean;
}) {
  const { d, open, save } = useApp(),
    [mode, set] = useState<"keep" | "cascade" | "transfer">(
      transfer ? "transfer" : "keep",
    ),
    [target, pick] = useState("");
  const selected = new Set(ids),
    subject = k === "subjects",
    linkedTasks = d.tasks.filter((t) => selected.has(t.subject)),
    tasks = new Set(linkedTasks.map((t) => t.id));
  const linked = d.entries.filter(
    (e) => selected.has(e.subject) || tasks.has(e.task),
  );
  const first = collectionRows(d, k).find((r) => keyOf(r) === ids[0]);
  const noun =
    k === "tasks" && first && "event" in first && first.event
      ? "event"
      : singular[k];
  const what =
    ids.length === 1 && first
      ? "‘" + rowName(d, first) + "’"
      : ids.length + " " + labels[k].toLowerCase();
  const n = count(linked.filter((e) => selected.has(e.subject)));
  return (
    <Dialog name={(mode === "transfer" ? "Merge " : "Delete ") + what + "?"}>
      <div className="stack">
        {subject ? (
          <>
            <p>
              {mode === "keep"
                ? (n === 1 ? "One session moves" : n + " sessions move") +
                  " to General. Tasks and goals move there too."
                : mode === "transfer"
                  ? "Linked records move to the destination subject."
                  : "Linked tasks, goals and entries move to Trash too."}
            </p>
            <small>
              {linkedTasks.length} tasks, {linked.length} entries,{" "}
              {duration(total(focus(linked)))} focus
            </small>
            {(["keep", "transfer", "cascade"] as const).map((x, i) => (
              <button
                className={mode === x ? "selected" : ""}
                aria-pressed={mode === x}
                key={x}
                onClick={() => set(x)}
              >
                {
                  [
                    "Keep tasks, goals and history as General",
                    "Transfer records and merge into another subject",
                    "Delete linked tasks, goals and time entries too",
                  ][i]
                }
              </button>
            ))}
            {mode === "transfer" && (
              <label>
                Destination subject
                <select value={target} onChange={(e) => pick(e.target.value)}>
                  <option value="">Choose a subject</option>
                  {activeSubjects(d)
                    .filter((s) => !selected.has(s.id))
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                </select>
                <small>
                  The destination keeps its own name, target and appearance.
                </small>
              </label>
            )}
          </>
        ) : k === "projects" ? (
          <p>
            Subjects will become independent. All tasks and logged time stay in
            place.
          </p>
        ) : k === "tasks" ? (
          <p>Logged time stays. Remaining subtasks become independent.</p>
        ) : k === "entries" ? (
          <p>These entries will no longer count toward reports or goals.</p>
        ) : null}
        <small>
          Deleted records move to Trash. You can restore them together.{" "}
          {d.retention
            ? "Automatic cleanup after " + d.retention + " days."
            : "Automatic cleanup is off."}
        </small>
        <footer className="row">
          <button onClick={() => open(null)}>Cancel</button>
          <button
            className="destructive"
            disabled={mode === "transfer" && !target}
            onClick={async () => {
              if (
                await save(
                  (v) => removeRows(v, k, ids, mode, target),
                  mode === "transfer" ? "Subjects merged" : "Moved to Trash",
                  true,
                )
              )
                open(null);
            }}
          >
            {mode === "transfer"
              ? "Merge subjects"
              : "Delete " +
                (ids.length === 1
                  ? noun
                  : k === "tasks"
                    ? "tasks"
                    : labels[k].toLowerCase())}
          </button>
        </footer>
      </div>
    </Dialog>
  );
}
export function Bulk({
  k,
  ids,
  clear,
}: {
  k: Collection;
  ids: string[];
  clear: () => void;
}) {
  const { d, save, open } = useApp(),
    [dest, pick] = useState("*"),
    [date, move] = useState(""),
    [priority, setPriority] = useState("");
  const selected = new Set(ids);
  async function act(
    op: "edit" | "archive" | "restore" | "complete" | "reopen" | "duplicate",
  ) {
    if (
      await save(
        (v) => {
          if (op === "duplicate") return duplicateSelection(v, k, ids);
          if (op === "complete" || op === "reopen") {
            const now = Date.now();
            for (const t of v.tasks.filter(
              (t) => selected.has(t.id) && !!t.done === (op === "reopen"),
            ))
              complete(v, t.id, now);
            return;
          }
          for (const x of collectionRows(v, k))
            if (selected.has(keyOf(x))) {
              if (op !== "edit") x.archived = op === "archive";
              else if ("parent" in x) {
                if (date) {
                  reschedule(x, date);
                }
                if (priority) x.priority = priority as Task["priority"];
                if (dest !== "*") {
                  x.subject = dest;
                  for (const active of [v.draft, v.timer])
                    if (active?.task === x.id) {
                      active.subject = dest;
                      delete active.project;
                    }
                }
                x.starter = false;
              } else if ("fav" in x && dest !== "*") x.project = dest;
              else if ("subject" in x && dest !== "*") {
                x.subject = dest;
                if ("task" in x) {
                  x.task = "";
                  delete x.project;
                }
              }
            }
        },
        ids.length +
          (op === "duplicate" ? " records duplicated" : " records updated"),
        true,
      )
    )
      clear();
  }
  return (
    <div className="row wrap bulkbar">
      <strong>{ids.length} selected</strong>
      {["subjects", "tasks", "goals", "entries"].includes(k) && (
        <>
          <select
            aria-label="Reassign selection"
            value={dest}
            onChange={(e) => pick(e.target.value)}
          >
            <option value="*">Keep assignment</option>
            <option value="">
              {k === "subjects" ? "Independent" : "General"}
            </option>
            {(k === "subjects" ? d.projects : d.subjects).map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
          {k === "tasks" && (
            <>
              <input
                type="date"
                aria-label="New due date"
                value={date}
                onChange={(e) => move(e.target.value)}
              />
              <select
                aria-label="Change priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
              >
                <option value="">Keep priority</option>
                {["High", "Normal", "Low"].map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </>
          )}
          <button
            disabled={dest === "*" && !date && !priority}
            onClick={() => act("edit")}
          >
            Apply
          </button>
        </>
      )}
      {k === "tasks" && (
        <>
          <button onClick={() => act("complete")}>
            <DoneIcon />
            Complete
          </button>
          <button onClick={() => act("reopen")}>
            <RotateCcw />
            Reopen
          </button>
        </>
      )}
      {k !== "entries" && k !== "stations" && (
        <button onClick={() => act("duplicate")}>
          <Copy />
          Duplicate
        </button>
      )}
      <button onClick={() => act("archive")}>
        <Archive />
        Archive
      </button>
      <button onClick={() => act("restore")}>
        <ArchiveRestore />
        Restore
      </button>
      <button
        className="danger"
        onClick={() => open({ type: "delete", collection: k, ids })}
      >
        <Trash2 />
        Delete
      </button>
      <button className="plain" onClick={clear}>
        <X />
        Clear
      </button>
    </div>
  );
}
export function Manager({ initial = "subjects" }: { initial?: Collection }) {
  const { d, save, open, undo, canUndo, canRedo, toast } = useApp(),
    [k, pick] = useState(initial),
    [ids, select] = useState<string[]>([]),
    [q, search] = useState(""),
    [sort, order] = useState("Manual"),
    [filter, show] = useState("All"),
    [n, more] = useState(80);
  const anchor = useRef("");
  const [inline, editInline] = useState(""),
    [text, input] = useState("");
  const selected = new Set(ids),
    list = collectionRows(d, k).filter(
      (x) =>
        (filter === "All" || !!x.archived === (filter === "Archived")) &&
        (!q || rowName(d, x).toLowerCase().includes(q.toLowerCase())),
    );
  if (sort === "A–Z")
    list.sort((a, b) => rowName(d, a).localeCompare(rowName(d, b)));
  if (sort === "Reverse") list.reverse();
  const keys = list.map(keyOf),
    valid = keys.filter((key) => selected.has(key));
  async function apply(r: RecordRow) {
    if ("settings" in r)
      await save(
        (v) => {
          v.settings = { ...r.settings, scene: v.settings.scene };
        },
        "Preferences applied",
        true,
      );
    if ("files" in r && r.files && k === "photos") {
      try {
        const file = (await environmentFiles(r.files))?.art;
        if (!file) throw Error();
        if (
          await save(
            (v) => {
              v.settings.scene = "custom";
              v.wallpapers.photo = keyOf(r);
            },
            "Wallpaper applied",
            { backup: true, media: [["scene", file]] },
          )
        )
          open(null);
      } catch {
        toast("The original file is missing. Import the wallpaper again.");
      }
    }
  }
  return (
    <Dialog name="Manage records" wide>
      <div className="stack dataPane">
        <div className="row wrap">
          <select
            className="spacer"
            aria-label="Record type"
            value={k}
            onChange={(e) => {
              pick(e.target.value as Collection);
              editInline("");
              search("");
              show("All");
              select([]);
              more(80);
            }}
          >
            {collections.map((c) => (
              <option key={c} value={c}>
                {labels[c]}
              </option>
            ))}
          </select>
          <button className="primary" onClick={() => open(editor(k))}>
            <Plus />
            New
          </button>
          <button onClick={() => open({ type: "trash" })}>Trash</button>
          <Icon i={Undo2} disabled={!canUndo} act={() => undo()} label="Undo" />
          <Icon
            i={Redo2}
            disabled={!canRedo}
            act={() => undo(true)}
            label="Redo"
          />
        </div>
        <div className="row wrap">
          <input
            placeholder={"Search " + labels[k].toLowerCase()}
            aria-label="Search records"
            className="spacer"
            value={q}
            onChange={(e) => search(e.target.value)}
          />
          <select
            aria-label="Record status"
            value={filter}
            onChange={(e) => show(e.target.value)}
          >
            {["All", "Active", "Archived"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <select
            aria-label="Order"
            value={sort}
            onChange={(e) => order(e.target.value)}
          >
            {["Manual", "A–Z", "Reverse"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <button
            disabled={!keys.length}
            onClick={() => select(valid.length === keys.length ? [] : keys)}
          >
            {keys.length && valid.length === keys.length
              ? "Deselect all"
              : "Select all"}{" "}
            ({keys.length})
          </button>
        </div>
        {!!valid.length && (
          <Bulk key={k} k={k} ids={valid} clear={() => select([])} />
        )}
        <div>
          {list.slice(0, n).map((r) => {
            const id = keyOf(r),
              name = rowName(d, r);
            return (
              <div
                key={id}
                className="line row recordRow"
                onContextMenu={(e) => context(e, open, k, id)}
                draggable={sort === "Manual"}
                onDragStart={(e) => e.dataTransfer.setData("stoic-record", id)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const source = e.dataTransfer.getData("stoic-record");
                  if (source && sort === "Manual")
                    save((v) => reorder(v, k, source, id), "Order saved");
                }}
              >
                {sort === "Manual" && <GripVertical size={14} />}
                <input
                  aria-label={"Select " + name}
                  checked={selected.has(id)}
                  type="checkbox"
                  onChange={(e) => {
                    const a = keys.indexOf(anchor.current),
                      b = keys.indexOf(id);
                    const range =
                      a >= 0 &&
                      (e.nativeEvent as globalThis.MouseEvent).shiftKey
                        ? keys.slice(Math.min(a, b), Math.max(a, b) + 1)
                        : [id];
                    const next = new Set(ids);
                    for (const key of range)
                      if (e.target.checked) next.add(key);
                      else next.delete(key);
                    select([...next]);
                    anchor.current = id;
                  }}
                />
                {inline === id ? (
                  <form
                    className="inlineRename spacer"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const next = text.trim();
                      if (!next) return toast("Enter a name.");
                      if (
                        await save(
                          (v) => {
                            const row = requireRow(v, k, id);
                            if ("start" in row) row.title = next;
                            else {
                              if (k === "tags" || k === "topics")
                                editLabel(v, k, row.name, next);
                              if (k === "mixes")
                                audioKey(v, "mix:" + row.name, "mix:" + next);
                              if ("starter" in row) row.starter = false;
                              row.name = next;
                            }
                          },
                          "Name updated",
                          true,
                        )
                      )
                        editInline("");
                    }}
                  >
                    <input
                      aria-label="Rename"
                      autoFocus
                      required
                      value={text}
                      onChange={(e) => input(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Escape") {
                          e.preventDefault();
                          editInline("");
                        }
                      }}
                    />
                    <button>Save</button>
                    <button type="button" onClick={() => editInline("")}>
                      Cancel
                    </button>
                  </form>
                ) : (
                  <>
                    <button
                      className="plain taskname"
                      onKeyDown={(e) => {
                        if (e.key === "F2") {
                          e.preventDefault();
                          editInline(id);
                          input(name);
                        }
                      }}
                      onClick={() => open(editor(k, r))}
                    >
                      <span
                        className={k === "subjects" ? "truncate" : undefined}
                        title={name}
                      >
                        {name}
                      </span>
                      <small>
                        {r.archived ? "Archived, " : ""}
                        {"start" in r
                          ? day(r.start) + ", " + duration(r.end - r.start)
                          : "due" in r
                            ? r.due
                            : "minutes" in r
                              ? r.mode + ", " + r.minutes + "m"
                              : "tracks" in r
                                ? r.tracks.length + " tracks"
                                : "days" in r
                                  ? r.days.length + " days"
                                  : ""}
                      </small>
                    </button>
                    {!r.archived && (k === "profiles" || k === "photos") && (
                      <button onClick={() => apply(r)}>Apply</button>
                    )}
                    <Icon
                      i={PenLine}
                      cls="plain"
                      label={"Rename " + name}
                      act={() => {
                        editInline(id);
                        input(name);
                      }}
                    />
                    <More k={k} id={id} />
                  </>
                )}
              </div>
            );
          })}
          {!keys.length && (
            <Empty
              act={() => (q ? search("") : open(editor(k)))}
              label={q ? "Clear search" : "New " + singular[k]}
            >
              {q ? "No matches. Try another name." : "No records in this view."}
            </Empty>
          )}
          {list.length > n && (
            <button onClick={() => more(n + 80)}>Show more</button>
          )}
        </div>
      </div>
    </Dialog>
  );
}
export function RecordEditor({
  collection: k,
  id,
}: {
  collection: Collection;
  id?: string;
}) {
  const { d, open, save, modal, toast } = useApp();
  const r = id ? collectionRows(d, k).find((x) => keyOf(x) === id) : undefined;
  const oldName = r ? rowName(d, r) : "";
  const [name, rename] = useState(oldName || modal?.text || ""),
    [url, setUrl] = useState(r && "url" in r ? r.url : ""),
    [goal, setGoal] = useState(
      d.goals.find((x) => x.id === id) || {
        id: uid(),
        name: "",
        subject: "",
        target: 10,
        from: day(),
        due: "",
        milestone: false,
      },
    ),
    [prefs, pref] = useState(
      d.profiles.find((x) => x.id === id)?.settings || d.settings,
    ),
    [config, configure] = useState(
      d.presets.find((p) => p.name === id) || {
        mode: d.draft.mode,
        minutes: d.draft.minutes,
        round: 1,
        rounds: d.draft.rounds,
        long: d.draft.long,
        short: d.draft.short,
        name: "",
      },
    ),
    [queue] = useState(
      () =>
        modal?.files?.map((file) => {
          const files = uid();
          return { key: "file:" + files, files, name: file.name };
        }) ?? [],
    ),
    [locals, setLocals] = useState(
      d.playlists.find((p) => p.id === id)?.local || queue,
    ),
    [uploaded, upload] = useState<Map<string, File>>(
      () => new Map(queue.map((x, i) => [x.key, modal!.files![i]])),
    ),
    [photo, setPhoto] = useState<File>(),
    [seconds, interval] = useState(
      d.playlists.find((p) => p.id === id)?.seconds ?? 1500,
    ),
    [repeat, loop] = useState(
      d.playlists.find((p) => p.id === id)?.repeat ?? false,
    ),
    [tracks, track] = useState(
      d.playlists.find((p) => p.id === id)?.tracks || queue.map((x) => x.key),
    ),
    [view, edit] = useState(
      d.views.find((x) => x.name === id) || {
        subject: "",
        priority: "Any priority",
        tags: "",
        project: "",
        q: "",
        name: "",
      },
    ),
    [levels, mix] = useState(r && "levels" in r ? r.levels : {}),
    [scene, editScene] = useState(
      k === "environments"
        ? d.wallpapers.saved.find((a) => a.name === id)
        : undefined,
    );
  const choices = [
    ...stations.filter((s) => !s.external),
    ...d.studio.stations
      .filter((s) => !s.archived)
      .map((x) => customStation(x.name, x.url)!),
    ...piano.map((r) => ({ key: r.file, name: r.name })),
    ...locals,
  ];
  const back = () =>
    open(
      modal?.files
        ? { type: "sounds", text: "Saved" }
        : { type: "manage", collection: k },
    );
  function moveTrack(i: number, to: number) {
    const copy = [...tracks];
    copy.splice(to, 0, ...copy.splice(i, 1));
    track(copy);
  }
  return (
    <Dialog name={(id ? "Edit " : "New ") + singular[k]}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const n = name.trim();
          if (!n) return toast("Enter a name.");
          if (
            k === "playlists" &&
            !tracks.some((t) => choices.some((x) => x.key === t))
          )
            return toast("Select a playable track or station.");
          const selectedFiles = locals.filter((x) => tracks.includes(x.key));
          const media: NonNullable<import("./store").WriteOptions["media"]> =
            [];
          for (const item of selectedFiles) {
            const song = uploaded.get(item.key);
            if (song) media.push(["environment:" + item.files, { song }]);
          }
          const photoId = uid();
          if (photo) {
            if (!/^(image|video)\//.test(photo.type))
              return toast("Choose an image or video.");
            if (photo.type.startsWith("image/"))
              try {
                (await createImageBitmap(photo)).close();
              } catch {
                return toast("This picture could not be read.");
              }
            media.push(["environment:" + photoId, { art: photo }]);
            if (d.wallpapers.photo === id) media.push(["scene", photo]);
          }
          if (
            await save(
              (v) => {
                const prior = id ? requireRow(v, k, id) : undefined;
                const update = { ...prior, name: n };
                if (k === "goals") Object.assign(update, goal, { name: n });
                if (k === "profiles")
                  Object.assign(update, { settings: prefs });
                if (k === "playlists")
                  Object.assign(update, {
                    tracks,
                    repeat,
                    seconds,
                    local: selectedFiles,
                  });
                if (k === "photos" && photo)
                  Object.assign(update, { files: photoId });
                if (k === "views") Object.assign(update, view, { name: n });
                if (k === "presets") Object.assign(update, config, { name: n });
                if (k === "mixes" || k === "environments") {
                  const audible = Object.fromEntries(
                    Object.entries(levels).filter(([, level]) => level > 0),
                  );
                  if (k === "mixes" && !Object.keys(audible).length)
                    throw Error("Choose at least one audible layer.");
                  Object.assign(update, scene, { name: n, levels: audible });
                }
                if (k === "stations") {
                  const station = customStation(n, url.trim());
                  if (!station)
                    throw Error("Choose a valid HTTPS stream or YouTube link.");
                  Object.assign(update, { url: station.url });
                  if (id) audioKey(v, "url:" + id, "url:" + station.url);
                }
                if (k === "mixes" && id) audioKey(v, "mix:" + id, "mix:" + n);
                if ((k === "topics" || k === "tags") && id)
                  editLabel(v, k, oldName, n);
                if (prior) Object.assign(prior, update);
                else
                  collectionRows(v, k).push({
                    id: uid(),
                    ...update,
                  } as RecordRow);
              },
              "Record saved",
              { backup: !!id, media: media.length ? media : undefined },
            )
          )
            back();
        }}
      >
        <Field name="Name" autoFocus required value={name} on={rename} />
        {k === "stations" && (
          <Field
            name="Stream or YouTube URL"
            type="url"
            required
            value={url}
            on={setUrl}
          />
        )}
        {k === "photos" && (
          <label>
            Replace image or video
            <input
              type="file"
              accept="image/*,video/*"
              onChange={(e) => setPhoto(e.target.files?.[0])}
            />
          </label>
        )}
        {k === "playlists" && (
          <>
            <Check name="Repeat playlist" value={repeat} on={loop} />
            <Field
              name="Station limit (seconds)"
              type="number"
              min={0}
              max={86400}
              value={seconds}
              on={(v) => interval(+v)}
            />
            <small>
              Tracks advance automatically. This limit also rotates live radio
              and YouTube stations. Zero waits for them to end. Playback may
              require pressing Play in the video.
            </small>
            <label>
              Add local music
              <input
                type="file"
                multiple
                accept="audio/*"
                onChange={(e) => {
                  const next = new Map(uploaded),
                    added = [];
                  for (const f of Array.from(e.target.files || [])) {
                    if (!f.type.startsWith("audio/")) {
                      toast("Choose an audio file.");
                      continue;
                    }
                    const files = uid(),
                      key = "file:" + files;
                    added.push({ key, name: f.name, files });
                    next.set(key, f);
                  }
                  upload(next);
                  setLocals([...locals, ...added]);
                  track([...tracks, ...added.map((a) => a.key)]);
                  e.target.value = "";
                }}
              />
            </label>
            <div>
              {tracks.map((key, i) => (
                <div
                  className="row line"
                  draggable
                  key={key}
                  onDragStart={(e) =>
                    e.dataTransfer.setData("playlist-track", key)
                  }
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const pos = tracks.indexOf(
                      e.dataTransfer.getData("playlist-track"),
                    );
                    if (pos >= 0) moveTrack(pos, i);
                  }}
                >
                  <GripVertical size={15} />
                  <b className="spacer">
                    {i + 1}.{" "}
                    {choices.find((x) => x.key === key)?.name ||
                      "Unavailable station"}
                  </b>
                  <Icon
                    i={ArrowUp}
                    label="Move track up"
                    disabled={!i}
                    act={() => moveTrack(i, i - 1)}
                  />
                  <Icon
                    i={ArrowDown}
                    label="Move track down"
                    disabled={i === tracks.length - 1}
                    act={() => moveTrack(i, i + 1)}
                  />
                  <Icon
                    i={Trash2}
                    label="Remove track"
                    act={() => track(tracks.filter((t) => t !== key))}
                  />
                </div>
              ))}
            </div>
            <h3>Stations &amp; music</h3>
            {choices.map((x) => (
              <Check
                key={x.key}
                name={
                  (tracks.includes(x.key)
                    ? tracks.indexOf(x.key) + 1 + ", "
                    : "") + x.name
                }
                value={tracks.includes(x.key)}
                on={(v) =>
                  track(
                    v ? [...tracks, x.key] : tracks.filter((a) => a !== x.key),
                  )
                }
              />
            ))}
          </>
        )}
        {k === "profiles" && (
          <>
            <small>
              Capture current preferences and layout. Applying a profile keeps
              the current backdrop.
            </small>
            <Choice
              name="Base theme"
              items={themes}
              value={prefs.theme}
              on={(theme) => pref({ ...prefs, theme })}
            />
            <Field
              name="Accent"
              type="color"
              value={prefs.accent || colorsFor(prefs.theme).accent}
              on={(accent) => pref({ ...prefs, accent })}
            />
            <Check
              name="Motion"
              value={prefs.motion}
              on={(motion) => pref({ ...prefs, motion })}
            />
            <button type="button" onClick={() => pref(d.settings)}>
              Capture current settings
            </button>
          </>
        )}
        {k === "goals" && (
          <>
            <Check
              name="Milestone"
              value={goal.milestone}
              on={(milestone) => setGoal({ ...goal, milestone })}
            />
            <label>
              Subject
              <Subjects
                value={goal.subject}
                label="All subjects"
                pick={(subject) => setGoal({ ...goal, subject })}
              />
            </label>
            <Field
              name="Focus hours"
              type="number"
              required
              min={0.01}
              step="any"
              value={goal.target || ""}
              on={(n) => setGoal({ ...goal, target: +n })}
            />
            <div className="two">
              <Field
                name="From"
                type="date"
                value={goal.from}
                on={(from) => setGoal({ ...goal, from })}
              />
              <Field
                name="Through"
                type="date"
                value={goal.due}
                on={(due) => setGoal({ ...goal, due })}
              />
            </div>
          </>
        )}
        {k === "views" && (
          <>
            <Field
              name="Search"
              value={view.q}
              on={(q) => edit({ ...view, q })}
            />
            <label>
              Project
              <select
                value={view.project || ""}
                onChange={(e) => edit({ ...view, project: e.target.value })}
              >
                <option value="">All projects</option>
                {d.projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Tag
              <select
                value={view.tags}
                onChange={(e) => edit({ ...view, tags: e.target.value })}
              >
                <option value="">All tags</option>
                {d.tags.map((p) => (
                  <option key={p.id}>{p.name}</option>
                ))}
              </select>
            </label>
            <Subjects
              value={view.subject}
              pick={(subject) => edit({ ...view, subject })}
              label="All subjects"
            />
            <Choice
              name="Priority"
              items={["Any priority", "High", "Normal", "Low"]}
              value={view.priority}
              on={(priority) => edit({ ...view, priority })}
            />
          </>
        )}
        {k === "presets" && (
          <>
            <Choice
              name="Mode"
              value={config.mode}
              items={modes}
              on={(mode) =>
                configure({ ...config, mode: mode as typeof config.mode })
              }
            />
            <div className="two">
              {(["minutes", "short", "long", "rounds"] as const).map(
                (key, i) => (
                  <Field
                    key={key}
                    name={["Minutes", "Short break", "Long break", "Rounds"][i]}
                    type="number"
                    min={1}
                    max={[1440, 240, 240, 50][i]}
                    required
                    value={config[key] || ""}
                    on={(n) => configure({ ...config, [key]: +n })}
                  />
                ),
              )}
            </div>
          </>
        )}
        {scene && (
          <>
            <Check
              name="Motion"
              value={scene.motion}
              on={(motion) => editScene({ ...scene, motion })}
            />
            <div className="two">
              {(["master", "musicVolume"] as const).map((key, i) => (
                <Field
                  key={key}
                  name={i ? "Music level" : "Master level"}
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={scene[key]}
                  on={(v) => editScene({ ...scene, [key]: +v })}
                />
              ))}
            </div>
            {scene.scene === "custom" && (
              <Field
                name="Dim image"
                type="range"
                min={0}
                max={90}
                value={scene.look.dim}
                on={(v) =>
                  editScene({ ...scene, look: { ...scene.look, dim: +v } })
                }
              />
            )}
          </>
        )}
        {(k === "mixes" || k === "environments") && (
          <label>
            Add a layer
            <select
              value=""
              onChange={(e) => {
                if (e.target.value) mix({ ...levels, [e.target.value]: 0.4 });
              }}
            >
              <option value="">Choose a sound</option>
              {sounds
                .filter((n) => !(n in levels))
                .map((n) => (
                  <option key={n}>{n}</option>
                ))}
            </select>
            <small>Set a layer to zero to remove it.</small>
          </label>
        )}
        {(k === "mixes" || k === "environments") &&
          Object.entries(levels).map(([key, value]) => (
            <Field
              key={key}
              name={key + ", " + Math.round(value * 100) + "%"}
              type="range"
              value={value}
              min={0}
              max={1}
              step={0.01}
              on={(v) => mix({ ...levels, [key]: +v })}
            />
          ))}
        <Footer
          remove={
            id
              ? () => open({ type: "delete", collection: k, ids: [id] })
              : undefined
          }
        />
      </form>
    </Dialog>
  );
}
