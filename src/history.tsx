import { calendarBlocks, calendarTasks, planInterval } from "./calendar.ts";
import { Schedule } from "./Schedule.tsx";
import { DayRibbon } from "./DayRibbon.tsx";

import { ratings } from "./Recap.tsx";
import { csv, download } from "./export.ts";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { z } from "zod";
import { usePreference } from "./usePreference.ts";
import {
  Play,
  ChevronLeft,
  Info,
  Plus,
  CalendarPlus,
  Clock3,
  Copy,
  Scissors,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
} from "lucide-react";
import {
  add,
  off,
  count,
  day,
  midnight,
  time,
  local,
  format,
  week,
  weekday,
  dates,
  daily,
  kinds,
  blank,
  uid,
  title,
  metadata,
  total,
  focus,
  inRange,
  duration,
  MIN,
  HOUR,
  subjectName,
  type Entry,
  projectOf,
  newTask,
  reschedule,
  clip,
  tagsOf,
} from "./model";
import {
  Dialog,
  Footer,
  Field,
  Choice,
  Subjects,
  Tag,
  Tabs,
  Pager,
  Icon,
  Empty,
  useApp,
  usePanels,
  WorkLinks,
  Check as Toggle,
} from "./ui";
export function newEntry(date = day()): Entry {
  const end =
    date === day()
      ? Math.floor(Date.now() / MIN) * MIN
      : midnight(date) + 12 * HOUR;
  return { ...blank, start: end - 25 * MIN, end, id: uid(), group: uid() };
}
import { available, merge, conflicts, freeSlot } from "./management";
import {
  sessions,
  order,
  completed,
  historyTree,
  type Branch,
  intensity,
  type Session,
} from "./analysis";
import { context, More } from "./Manager";
import { segments, subjectColor } from "./Charts";
export function EntryEditor({ entry }: { entry: Entry }) {
  const { d, save, open, toast } = useApp(),
    [x, set] = useState(entry),
    [split, cut] = useState(false),
    [point, at] = useState(Math.floor((entry.start + entry.end) / 2)),
    edit = d.entries.some((a) => a.id === x.id);
  const patch = (p: Partial<Entry>) => set({ ...x, ...p });
  const { rows } = useApp(),
    overlap = conflicts(rows, x);
  const moveTo = (date: string) => {
    if (!date || !Number.isFinite(x.start)) return;
    const start = Date.parse(date + local(x.start).slice(10));
    if (Number.isFinite(start))
      patch({ start, end: start + (x.end - x.start) });
  };
  const dateInput = (name: string, t: number, on: (n: number) => void) => (
    <Field
      name={name}
      type="datetime-local"
      value={Number.isFinite(t) ? local(t) : ""}
      step="0.001"
      required
      on={(v) => on(Date.parse(v))}
    />
  );
  return (
    <Dialog name={edit ? "Edit entry" : "Add time entry"} wide>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!(x.start < x.end))
            return toast("End time must be after the start.");
          if (overlap.length)
            return toast("Resolve the overlap before saving.");
          if (x.end > Date.now())
            return toast(
              "Only elapsed time can be logged. Schedule future work in Tasks.",
            );
          if (split && !(point > x.start && point < x.end))
            return toast("Choose a time inside this entry.");
          if (
            await save(
              (v) => {
                if (x.quality !== entry.quality)
                  for (const row of v.entries)
                    if (row.group === x.group) row.quality = x.quality;
                v.entries = v.entries.filter((a) => a.id !== x.id);
                v.entries.push({
                  ...x,
                  trace:
                    edit &&
                    !split &&
                    x.start === entry.start &&
                    x.end === entry.end
                      ? x.trace
                      : undefined,
                  study: edit ? x.study : "study",
                  end: split ? point : x.end,
                });
                if (split)
                  v.entries.push({
                    ...x,
                    start: point,
                    trace: undefined,
                    id: uid(),
                    group: uid(),
                  });
              },
              split ? "Entry split" : "Time saved",
              true,
            )
          )
            open(null);
        }}
      >
        <div className="two">
          <Field
            name="Title"
            value={x.title || ""}
            on={(title) => patch({ title })}
            placeholder="Session title"
          />
          <label>
            Project
            <select
              value={projectOf(d, x)}
              onChange={(e) => patch({ project: e.target.value })}
            >
              <option value="">No project</option>
              {d.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        {x.kind === "Focus" && (
          <label>
            How was your focus?
            <select
              value={x.quality ?? ""}
              onChange={(e) =>
                patch({
                  quality: (Number(e.target.value) ||
                    undefined) as Entry["quality"],
                })
              }
            >
              <option value="">Unrated</option>
              {ratings.map((name, i) => (
                <option key={name} value={i + 1}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        )}
        <Field
          name="Description"
          value={x.description}
          on={(description) => patch({ description })}
          placeholder="What did you work on?"
        />
        <div className="two">
          <label>
            Subject
            <Subjects
              all
              value={x.subject}
              pick={(subject) =>
                patch({ subject, task: "", project: undefined })
              }
            />
          </label>
          <Choice
            name="Category"
            value={x.kind}
            items={kinds}
            on={(kind) => patch({ kind: kind as Entry["kind"] })}
          />
        </div>
        <label>
          Task
          <select
            value={x.task}
            onChange={(e) => {
              let t = d.tasks.find((t) => t.id === e.target.value);
              patch({
                task: t?.id || "",
                subject: t?.subject ?? x.subject,
                project: t?.project,
              });
            }}
          >
            <option value="">No task</option>
            {d.tasks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <div className="two">
          <Field
            name="Move to date"
            type="date"
            value={Number.isFinite(x.start) ? day(x.start) : ""}
            on={moveTo}
          />
          <Field
            name="Duration (minutes)"
            type="number"
            step="any"
            min="0.00001"
            value={
              x.end > x.start
                ? Number(((x.end - x.start) / MIN).toFixed(6))
                : ""
            }
            on={(v) => patch({ end: x.start + Math.round(+v * MIN) })}
          />
          {dateInput("Start", x.start, (start) => patch({ start }))}
          {dateInput("End", x.end, (end) => patch({ end }))}
        </div>
        {!!overlap.length && (
          <div className="warningBox stack">
            <strong>
              Overlaps {title(d, overlap[0])}, {time(overlap[0].start)} –{" "}
              {time(overlap[0].end)}
              {overlap.length > 1
                ? " and " + (overlap.length - 1) + " more"
                : ""}
            </strong>
            <button
              type="button"
              onClick={() => {
                try {
                  patch(freeSlot(rows, x));
                } catch {
                  toast("No earlier slot for this duration.");
                }
              }}
            >
              Fit in previous free time
            </button>
          </div>
        )}
        <small>
          {Intl.DateTimeFormat().resolvedOptions().timeZone},{" "}
          {x.end > x.start ? duration(x.end - x.start) : "Check times"}
        </small>
        <Field
          name="Tags"
          value={x.tags}
          placeholder="Separate with commas"
          on={(tags) => patch({ tags })}
        />
        <div className="row wrap">
          {d.tags
            .filter((t) => !t.archived)
            .map((t) => (
              <button
                key={t.id}
                type="button"
                className={tagsOf(x.tags).includes(t.name) ? "selected" : ""}
                onClick={() =>
                  patch({
                    tags: (tagsOf(x.tags).includes(t.name)
                      ? tagsOf(x.tags).filter((a) => a !== t.name)
                      : [...tagsOf(x.tags), t.name]
                    ).join(", "),
                  })
                }
              >
                {t.name}
              </button>
            ))}
        </div>
        <label>
          Notes
          <textarea
            value={x.notes}
            onChange={(e) => patch({ notes: e.target.value })}
          />
        </label>
        {edit && (
          <div className="row wrap">
            <button
              type="button"
              onClick={() => {
                if (!split) at(Math.floor((x.start + x.end) / 2));
                cut(!split);
              }}
            >
              <Scissors />
              {split ? "Cancel split" : "Split"}
            </button>
            <button
              type="button"
              onClick={() => {
                const end = Date.now();
                open({
                  type: "entry",
                  entry: {
                    ...x,
                    id: uid(),
                    group: uid(),
                    start: end - (x.end - x.start),
                    end,
                    archived: false,
                  },
                });
              }}
            >
              <Copy />
              Duplicate
            </button>
          </div>
        )}
        {split && dateInput("Split at", point, at)}
        <Footer
          label={split ? "Save split" : "Save entry"}
          remove={
            edit
              ? () =>
                  open({ type: "delete", collection: "entries", ids: [x.id] })
              : undefined
          }
        />
      </form>
    </Dialog>
  );
}
const historySettings = z.object({
  by: z.enum(["Calendar", "Day", "Week", "Subject", "Project", "Task"]),
  sort: z.enum(["Newest", "Oldest", "Longest"]),
  base: z.enum(["Recent", "Open", "Closed"]),
  exceptions: z.record(z.string(), z.boolean()),
});
export function EntryList({
  rows,
  bulk = false,
  grouped = false,
  tools = false,
  clear,
}: {
  rows: Entry[];
  bulk?: boolean;
  grouped?: boolean;
  tools?: boolean;
  clear?: () => void;
}) {
  const { d, open, save, start } = useApp(),
    [n, more] = useState(60),
    [ids, select] = useState<string[]>([]),
    [kind, category] = useState(""),
    [subject, pick] = useState("*"),
    [hot, highlight] = useState(""),
    [prefs, setPrefs, temporary] = usePreference(
      grouped ? "history" : "list",
      historySettings,
      { by: "Calendar", sort: "Newest", base: "Closed", exceptions: {} },
    ),
    { by, sort } = prefs,
    byDay = ["Calendar", "Day", "Week"].includes(by),
    [tags, tag] = useState(""),
    [tagMode, setTagMode] = useState("Add"),
    anchor = useRef(""),
    [days, shift] = useState(0),
    [task, assign] = useState("*"),
    [project, group] = useState("*");
  const list = useMemo(
      () =>
        order(
          sessions(grouped ? rows : completed(rows, d), grouped && byDay),
          sort,
        ),
      [d, rows, grouped, sort, byDay],
    ),
    full = useMemo(() => new Map(list.map((s) => [s.key, s.ids])), [list]),
    originals = useMemo(
      () => new Map(d.entries.map((e) => [e.id, e])),
      [d.entries],
    ),
    keys = useMemo(() => [...new Set(list.flatMap((s) => s.ids))], [list]),
    checked = new Set(ids),
    valid = ids.length ? keys.filter((x) => checked.has(x)) : [],
    selected = new Set(valid),
    picked = !valid.length
      ? 0
      : list.filter((s) => s.ids.every((x) => selected.has(x))).length,
    tree = useMemo(
      () => (grouped ? historyTree(d, rows, by, sort) : []),
      [d, rows, by, sort, grouped],
    ),
    recent = tree.reduce((max, x) => Math.max(max, x.latest), 0),
    shown: Session[] = [];
  const expanded = (g: Branch) =>
    prefs.exceptions[g.id] ??
    (prefs.base === "Open" ||
      (prefs.base === "Recent" &&
        g.children.length > 0 &&
        g.latest === recent));
  function toggleBranch(g: Branch) {
    setPrefs((p) => ({
      ...p,
      exceptions: { ...p.exceptions, [g.id]: !expanded(g) },
    }));
  }
  function reset(base: typeof prefs.base) {
    setPrefs((p) => ({ ...p, base, exceptions: {} }));
    more(60);
  }
  const row = (s: Session) => {
    const x = s.first,
      single = s.ids.length === 1 ? originals.get(s.ids[0]) : undefined;
    return (
      <div
        key={s.key}
        className="row line entry"
        data-subject={x.subject}
        data-hot={hot === s.group || undefined}
        onPointerEnter={() => highlight(s.group)}
        onPointerLeave={() => highlight("")}
        onFocus={() => highlight(s.group)}
        onBlur={() => highlight("")}
        style={{ "--spine": subjectColor(d, x.subject) } as React.CSSProperties}
        onContextMenu={(e) => single && context(e, open, "entries", single.id)}
      >
        {bulk && (
          <input
            aria-label="Select session"
            type="checkbox"
            checked={s.ids.every((id) => checked.has(id))}
            onChange={(e) => {
              const a = shown.findIndex((y) => y.key === anchor.current),
                b = shown.indexOf(s);
              const range =
                a >= 0 && (e.nativeEvent as MouseEvent).shiftKey
                  ? shown.slice(Math.min(a, b), Math.max(a, b) + 1)
                  : [s];
              const next = new Set(valid);
              for (const id of range.flatMap((y) => y.ids))
                if (e.target.checked) next.add(id);
                else next.delete(id);
              select([...next]);
              anchor.current = s.key;
            }}
          />
        )}
        <button
          title={title(d, x)}
          className="taskname"
          onClick={() =>
            open(
              single
                ? { type: "entry", entry: single }
                : { type: "session", ids: s.ids },
            )
          }
        >
          <span>{title(d, x)}</span>
          <small>
            {(!grouped || !byDay) && format(day(s.start)) + ", "}
            {time(s.start)} –{" "}
            {day(s.start) !== day(s.end) && !byDay
              ? format(day(s.end)) + " "
              : ""}
            {time(s.end)},{" "}
            {d.projects.find((p) => p.id === projectOf(d, x))?.name} {x.kind}
            {s.pauses && s.rows.every((e) => e.trace?.parts === s.rows.length)
              ? `, ${s.pauses} ${s.pauses === 1 ? "pause" : "pauses"}`
              : ""}
            {grouped &&
            byDay &&
            s.ids.some((id) => {
              const e = originals.get(id);
              return (
                e &&
                (day(e.start) !== day(s.start) ||
                  day(e.end - 1) !== day(s.start))
              );
            })
              ? ", day portion"
              : ""}
            {s.rows.every((y) => y.archived) ? ", archived" : ""} {x.tags}{" "}
            {x.quality ? ratings[x.quality - 1] : ""}
          </small>
        </button>
        <Tag id={s.subject} />
        {single && <More k="entries" id={single.id} />}
        <b>{duration(s.n)}</b>
        <Icon
          i={Play}
          label="Resume activity"
          act={() => {
            open(null);
            start({ ...metadata(x), mode: "Stopwatch" });
          }}
        />
      </div>
    );
  };
  // Charge headings as well as entries against the page budget. Collapsed
  // subtrees don't build session objects, ribbons or DOM nodes.
  let budget = n,
    moreRows = false;
  function renderTree(nodes: Branch[]): React.ReactNode[] {
    const rendered: React.ReactNode[] = [];
    for (const g of nodes) {
      if (budget <= 0) {
        moreRows = true;
        break;
      }
      budget--;
      const on = expanded(g);
      let content: React.ReactNode;
      if (on) {
        if (g.children.length) content = renderTree(g.children);
        else {
          const items = order(sessions(g.rows, byDay), sort);
          if (items.length > budget) moreRows = true;
          const page = items.slice(0, budget).map((s) => ({
            ...s,
            key: g.id + s.key,
            ids: g.date ? (full.get(s.key) ?? s.ids) : s.ids,
          }));
          budget -= page.length;
          shown.push(...page);
          content = (
            <>
              {g.date && (
                <DayRibbon
                  date={g.date}
                  rows={g.rows}
                  hot={hot}
                  highlight={highlight}
                />
              )}
              {page.map(row)}
            </>
          );
        }
      }
      rendered.push(
        <section
          className={"ledgerBranch " + (g.date ? "logday" : "sessionGroup")}
          key={g.id}
          data-level={
            g.date
              ? "day"
              : g.children.length && g.key.length === 7
                ? "month"
                : "root"
          }
        >
          <h2>
            <button
              type="button"
              aria-expanded={on}
              onClick={() => toggleBranch(g)}
              data-tip={
                g.label +
                ", " +
                duration(g.n) +
                " focus, " +
                duration(g.tracked) +
                " tracked"
              }
            >
              <ChevronRight aria-hidden />
              <span className="truncate">{g.label}</span>
              <small>
                {g.count} {g.count === 1 ? "session" : "sessions"}
              </small>
              <span className="ledgerInk" aria-hidden>
                {segments(d, g.rows).map((p) => (
                  <i
                    key={p.key}
                    style={{
                      width: (p.n / g.tracked) * 100 + "%",
                      background: p.color,
                    }}
                  />
                ))}
              </span>
              <b>{duration(g.n)}</b>
              {g.n !== g.tracked && (
                <small className="otherTime">
                  {duration(g.tracked)} tracked
                </small>
              )}
            </button>
          </h2>
          {on && <div className="ledgerBody">{content}</div>}
        </section>,
      );
    }
    return rendered;
  }
  const branches = grouped ? renderTree(tree) : null;
  if (!grouped) shown.push(...list.slice(0, n));
  return (
    <div className="entries">
      {bulk && tools && (
        <div className="workpanel">
          <WorkLinks />
          <button onClick={() => open({ type: "storage" })}>
            Import backup
          </button>
          <button
            disabled={!rows.length}
            onClick={() =>
              download("sessions-" + day() + ".csv", csv(rows, d), "text/csv")
            }
          >
            Export CSV
          </button>
          <button
            disabled={!rows.length}
            onClick={() =>
              download(
                "sessions-" + day() + ".json",
                JSON.stringify({ entries: rows }, null, 2),
              )
            }
          >
            Export JSON
          </button>
          <button
            disabled={!keys.length}
            onClick={() => select(keys.length === valid.length ? [] : keys)}
          >
            {keys.length && keys.length === valid.length
              ? "Deselect all"
              : "Select all"}
          </button>
          <button
            className="plain"
            onClick={() => open({ type: "manage", collection: "tags" })}
          >
            Manage tags
          </button>
        </div>
      )}
      {bulk && !!valid.length && (
        <div className="row wrap bulkbar">
          <strong>{picked} selected</strong>
          <select
            aria-label="Bulk subject"
            value={subject}
            onChange={(e) => pick(e.target.value)}
          >
            <option value="*">Keep subjects</option>
            <option value="">General</option>
            {d.subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Bulk category"
            value={kind}
            onChange={(e) => category(e.target.value)}
          >
            <option value="">Keep categories</option>
            {kinds.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
          <select
            aria-label="Bulk project"
            value={project}
            onChange={(e) => group(e.target.value)}
          >
            <option value="*">Keep project</option>
            <option value="">No project</option>
            {d.projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Bulk task"
            value={task}
            onChange={(e) => assign(e.target.value)}
          >
            <option value="*">Keep task</option>
            <option value="">No task</option>
            {d.tasks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Bulk tag action"
            value={tagMode}
            onChange={(e) => setTagMode(e.target.value)}
          >
            {["Add", "Remove", "Replace", "Clear"].map((x) => (
              <option key={x} value={x}>
                {x} tags
              </option>
            ))}
          </select>
          {tagMode !== "Clear" && (
            <input
              placeholder={tagMode + " tags"}
              value={tags}
              onChange={(e) => tag(e.target.value)}
            />
          )}
          <Field
            name="Shift days"
            type="number"
            value={days || ""}
            on={(v) => shift(Math.trunc(+v))}
          />
          <button
            disabled={
              !kind &&
              subject === "*" &&
              !days &&
              !tags.trim() &&
              tagMode !== "Clear" &&
              task === "*" &&
              project === "*"
            }
            onClick={async () => {
              if (
                await save(
                  (v) =>
                    v.entries.forEach((x) => {
                      if (selected.has(x.id)) {
                        if (kind) x.kind = kind as Entry["kind"];
                        if (subject !== "*") {
                          x.subject = subject;
                          x.task = "";
                        }
                        if (subject !== "*") delete x.project;
                        if (task !== "*") {
                          x.task = task;
                          if (task) {
                            x.subject = v.tasks.find(
                              (t) => t.id === task,
                            )!.subject;
                            delete x.project;
                          }
                        }
                        if (project !== "*") x.project = project;
                        if (tagMode === "Clear") x.tags = "";
                        else if (tags.trim()) {
                          const names = new Set(tagsOf(tags));
                          x.tags = (
                            tagMode === "Replace"
                              ? [...names]
                              : tagMode === "Remove"
                                ? tagsOf(x.tags).filter((t) => !names.has(t))
                                : tagsOf(x.tags + "," + tags)
                          ).join(", ");
                        }
                        if (days) {
                          const date = new Date(x.start);
                          date.setDate(date.getDate() + days);
                          x.end += +date - x.start;
                          x.start = +date;
                          if (x.end > Date.now())
                            throw Error(
                              "Cannot move tracked time into the future.",
                            );
                        }
                      }
                    }),
                  "Entries updated",
                  true,
                )
              ) {
                select([]);
                tag("");
                setTagMode("Add");
                shift(0);
                pick("*");
                assign("*");
                group("*");
                category("");
              }
            }}
          >
            Apply
          </button>
          <button
            disabled={valid.length < 2}
            onClick={async () => {
              if (await save((v) => merge(v, valid), "Entries merged", true))
                select([]);
            }}
          >
            Merge
          </button>
          <button
            onClick={async () => {
              const archive = !valid.every((id) => originals.get(id)?.archived);
              if (
                await save(
                  (v) => {
                    for (const x of v.entries)
                      if (selected.has(x.id)) x.archived = archive;
                  },
                  archive
                    ? "Archived, Time still counts in reports"
                    : "Entries restored",
                  true,
                )
              )
                select([]);
            }}
          >
            {valid.every((id) => originals.get(id)?.archived)
              ? "Restore"
              : "Archive"}
          </button>
          <button
            className="danger"
            onClick={() =>
              open({ type: "delete", collection: "entries", ids: valid })
            }
          >
            Delete
          </button>
          <button onClick={() => select([])}>Clear</button>
        </div>
      )}
      {grouped ? (
        <>
          <div className="row wrap ledgerTools">
            <select
              aria-label="Group sessions"
              value={by}
              onChange={(e) => {
                setPrefs((p) => ({
                  ...p,
                  by: historySettings.shape.by.parse(e.target.value),
                }));
                more(60);
              }}
            >
              {historySettings.shape.by.options.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
            <select
              aria-label="Sort entries"
              value={sort}
              onChange={(e) =>
                setPrefs((p) => ({
                  ...p,
                  sort: historySettings.shape.sort.parse(e.target.value),
                }))
              }
            >
              {historySettings.shape.sort.options.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
            <span className="spacer" />
            <button className="plain" onClick={() => reset("Open")}>
              <ChevronsUpDown />
              Expand all
            </button>
            <button className="plain" onClick={() => reset("Closed")}>
              <ChevronsDownUp />
              Collapse all
            </button>
          </div>
          {temporary && (
            <small>History preferences are temporary in this window.</small>
          )}
          {tree.length > 0 && (
            <div className="ledger">
              <small>
                {new Set(rows.map((e) => e.group)).size} sessions · Focus time
                in bold · Colours show tracked time by subject
              </small>
              {branches}
            </div>
          )}
        </>
      ) : (
        list.length > 0 && (
          <div className={bulk ? "card" : ""}>{list.slice(0, n).map(row)}</div>
        )
      )}
      {!list.length &&
        (clear ? (
          <p>
            No sessions match.{" "}
            <button className="plain" onClick={clear}>
              Clear filters
            </button>
          </p>
        ) : (
          <p>No sessions yet. Start focus or add time.</p>
        ))}
      {(grouped ? moreRows : list.length > n) && (
        <button onClick={() => more(n + 60)}>Show more</button>
      )}
    </div>
  );
}
export function SessionDetails({ ids }: { ids: string[] }) {
  const { d, open, start } = useApp(),
    keep = new Set(ids),
    r = d.entries
      .filter((e) => keep.has(e.id))
      .sort((a, b) => a.start - b.start),
    first = r[0],
    // One summary even if a segment was later moved to another subject or session.
    s = sessions(r.map((x) => ({ ...x, group: "", subject: "" })))[0];
  return (
    <Dialog name="Session" wide>
      {!s ? (
        <Empty label="Close" act={() => open(null)}>
          This session changed. Reopen it from Sessions.
        </Empty>
      ) : (
        <div className="stack">
          <div className="row wrap">
            <strong>{title(d, first)}</strong>
            <Tag id={first.subject} />
          </div>
          <small>
            {format(day(s.start))}, {time(s.start)} – {time(s.end)},{" "}
            {first.kind},{" "}
            {r.every((e) => e.trace && e.trace.parts === r.length)
              ? s.pauses + (s.pauses === 1 ? " pause" : " pauses")
              : "pause detail unavailable"}
          </small>
          <b>{duration(s.n)} active</b>
          <div className="entries">
            {r.map((x) => (
              <div
                key={x.id}
                className="row line entry"
                onContextMenu={(e) => context(e, open, "entries", x.id)}
              >
                <button
                  className="taskname"
                  onClick={() => open({ type: "entry", entry: x })}
                >
                  <span>
                    {time(x.start)} – {time(x.end)}
                  </span>
                  <small>
                    {format(day(x.start))}
                    {x.archived ? ", Archived" : ""}
                  </small>
                </button>
                {x.subject !== first.subject && <Tag id={x.subject} />}
                <More k="entries" id={x.id} />
                <b>{duration(x.end - x.start)}</b>
              </div>
            ))}
          </div>
          <div className="row wrap">
            <button
              onClick={() => {
                open(null);
                start({ ...metadata(first), mode: "Stopwatch" });
              }}
            >
              <Play />
              Resume activity
            </button>
            <button
              className="danger"
              onClick={() =>
                open({
                  type: "delete",
                  collection: "entries",
                  ids: r.map((x) => x.id),
                })
              }
            >
              Delete session
            </button>
          </div>
        </div>
      )}
    </Dialog>
  );
}
export function Log() {
  const { d, open, today } = useApp(),
    { panel, trigger } = usePanels(),
    [q, query] = useState(""),
    [subject, pick] = useState(""),
    [kind, category] = useState(""),
    [project, pickProject] = useState(""),
    [task, pickTask] = useState(""),
    [tag, pickTag] = useState(""),
    [from, setFrom] = useState(""),
    [to, setTo] = useState(""),
    [status, show] = useState("Active");
  const tasks = useMemo(
    () => new Map(d.tasks.map((t) => [t.id, t])),
    [d.tasks],
  );
  const text = q.trim().toLowerCase();
  const ranged = useMemo(() => {
    const items = d.entries.filter(
      (e) =>
        (status === "All" || !!e.archived === (status === "Archived")) &&
        (!subject || subject === e.subject) &&
        (!kind || kind === e.kind) &&
        (!project || project === projectOf(d, e)) &&
        (!task || task === e.task) &&
        (!tag || tagsOf(e.tags).includes(tag)) &&
        (!from || e.end > midnight(from)) &&
        (!to || e.start < midnight(add(to, 1))) &&
        (!text ||
          [
            e.title,
            e.description,
            e.notes,
            e.tags,
            subjectName(d, e.subject),
            tasks.get(e.task)?.topic,
            tasks.get(e.task)?.name,
            d.projects.find((p) => p.id === projectOf(d, e))?.name,
          ]
            .join(" ")
            .toLowerCase()
            .includes(text)),
    );
    return !from && !to
      ? items
      : clip(
          items,
          from ? midnight(from) : 0,
          to ? midnight(add(to, 1)) : Infinity,
        );
  }, [d, status, subject, kind, project, task, tag, from, to, text]);
  const filters = [
    subject,
    kind,
    project,
    task,
    tag,
    status !== "Active",
  ].filter(Boolean).length;
  function clear() {
    pick("");
    category("");
    pickProject("");
    pickTask("");
    pickTag("");
    show("Active");
    setFrom("");
    setTo("");
    query("");
  }
  const periodName =
    from || to
      ? (from ? format(from) : "Start") + " – " + (to ? format(to) : "Now")
      : "All time";
  const studied = useMemo(() => focus(ranged), [ranged]),
    n = total(studied),
    // The last days with something in them, so a long history stays readable.
    recent = useMemo(
      () =>
        Object.entries(daily(ranged))
          .sort(([a], [b]) => (a < b ? -1 : 1))
          .slice(-14),
      [ranged],
    );
  return (
    <div className="stack log">
      <header className="pagehead">
        <div>
          <h1>
            Session history{" "}
            <Info
              className="hint"
              tabIndex={0}
              aria-label="Overnight sessions split at local midnight"
              data-tip="Overnight sessions split at local midnight"
            />
          </h1>
        </div>
        <button className="primary" onClick={() => open({ type: "entry" })}>
          <Plus />
          Add time
        </button>
      </header>
      <div className="workbar">
        {from && from === to && (
          <button
            className="icon"
            aria-label="Previous day"
            onClick={() => {
              setFrom(add(from, -1));
              setTo(add(from, -1));
            }}
          >
            <ChevronLeft />
          </button>
        )}
        {trigger(
          from && from === to
            ? format(from, {
                weekday: "short",
                day: "numeric",
                month: "short",
                year: "numeric",
              })
            : periodName,
          0,
          "Period",
        )}
        {from && from === to && (
          <button
            className="icon"
            aria-label="Next day"
            disabled={from >= today}
            onClick={() => {
              setFrom(add(from, 1));
              setTo(add(from, 1));
            }}
          >
            <ChevronRight />
          </button>
        )}
        <input
          className="search"
          placeholder="Search notes, tasks, tags…"
          aria-label="Search time entries"
          value={q}
          onChange={(e) => query(e.target.value)}
        />

        {trigger("Filter", filters)}
        {trigger("More")}
      </div>
      {panel === "Period" && (
        <div className="workpanel">
          <Field name="From" type="date" value={from} on={setFrom} />
          <Field name="Through" type="date" value={to} on={setTo} />
          {["Today", "This week", "This month", "All time"].map((v, i) => (
            <button
              key={v}
              className="plain"
              onClick={() => {
                setFrom([day(), week(day()), day().slice(0, 7) + "-01", ""][i]);
                setTo(i === 3 ? "" : day());
              }}
            >
              {v}
            </button>
          ))}
        </div>
      )}
      {panel === "Filter" && (
        <div className="workpanel">
          <Subjects value={subject} pick={pick} all label="All subjects" />
          <select
            aria-label="Category"
            value={kind}
            onChange={(e) => category(e.target.value)}
          >
            <option value="">All activities</option>
            {kinds.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
          <select
            aria-label="Session project"
            value={project}
            onChange={(e) => pickProject(e.target.value)}
          >
            <option value="">All projects</option>
            {d.projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Session task"
            value={task}
            onChange={(e) => pickTask(e.target.value)}
          >
            <option value="">All tasks</option>
            {d.tasks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Session tag"
            value={tag}
            onChange={(e) => pickTag(e.target.value)}
          >
            <option value="">All tags</option>
            {d.tags.map((t) => (
              <option key={t.id}>{t.name}</option>
            ))}
          </select>
          <select
            aria-label="Entry status"
            value={status}
            onChange={(e) => show(e.target.value)}
          >
            {["Active", "Archived", "All"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <button onClick={clear}>Clear</button>
        </div>
      )}
      {from && to && from > to ? (
        <p>Choose an end date on or after the start.</p>
      ) : (
        <>
          {ranged.length > 0 && (
            <section className="card logsummary" aria-label="Summary">
              <div>
                <strong>{duration(n)}</strong>
                <small>
                  focused in {count(studied)}{" "}
                  {count(studied) === 1 ? "session" : "sessions"},{" "}
                  {duration(total(ranged))} tracked
                </small>
              </div>
              <div className="logbars" role="group" aria-label="Recent days">
                {recent.map(([k, r]) => {
                  const tip =
                    format(k, {
                      weekday: "short",
                      day: "numeric",
                      month: "short",
                    }) +
                    ", " +
                    duration(total(r));
                  return (
                    <button
                      key={k}
                      type="button"
                      aria-label={tip}
                      data-tip={tip}
                      onClick={() => {
                        setFrom(k);
                        setTo(k);
                      }}
                    >
                      <DayMeter
                        rows={r}
                        max={Math.max(...recent.map(([, r]) => total(r)))}
                      />
                    </button>
                  );
                })}
              </div>
              {from && from === to && (
                <Timeline
                  date={from}
                  rows={ranged}
                  subject={subject}
                  planned={from >= today}
                />
              )}
            </section>
          )}
          <EntryList
            rows={ranged}
            bulk
            grouped
            tools={panel === "More"}
            clear={filters || from || to || text ? clear : undefined}
          />
        </>
      )}
    </div>
  );
}
/** A day as one stack of subject colours. */
function DayMeter({ rows, max }: { rows: Entry[]; max: number }) {
  const { d } = useApp();
  return (
    <i style={{ height: (total(rows) / max) * 100 + "%" }}>
      {segments(d, rows).map((s) => (
        <i key={s.key} style={{ flexGrow: s.n, background: s.color }} />
      ))}
    </i>
  );
}
export function Timeline({
  date,
  rows,
  planned = true,
  subject = "",
}: {
  date: string;
  rows: Entry[];
  planned?: boolean;
  subject?: string;
}) {
  const { d, open, now } = useApp(),
    a = midnight(date),
    b = midnight(add(date, 1)),
    span = b - a;
  const blocks = planned
    ? calendarTasks(d, day(now)).filter(
        (t) =>
          available(d, t) &&
          (!subject || t.subject === subject) &&
          !!planInterval(t) &&
          planInterval(t)!.start < b &&
          planInterval(t)!.end > a,
      )
    : [];
  const style = (start: number, end: number) => ({
    left: ((Math.max(start, a) - a) / span) * 100 + "%",
    width:
      (Math.max(0, Math.min(b, end) - Math.max(a, start)) / span) * 100 + "%",
  });
  return (
    <div className="timeline">
      <div className="tracks">
        {now >= a && now < b && (
          <i
            className="nowline"
            title={"Now " + time(now)}
            style={{ left: ((now - a) / span) * 100 + "%" }}
          />
        )}
        {planned && (
          <div className="track plan">
            {blocks.map((t) => {
              let start = planInterval(t)!.start;
              return (
                <button
                  key={t.id}
                  style={style(start, start + t.estimate * MIN)}
                  draggable
                  onDragStart={(e) =>
                    e.dataTransfer.setData("stoic-plan", t.id)
                  }
                  title={t.name + ", " + t.at}
                  aria-label={"Planned, " + t.name + " " + t.at}
                  onClick={() => open({ type: "task", task: t })}
                />
              );
            })}
          </div>
        )}
        <div className="track">
          {rows.map((x) => (
            <button
              key={x.id}
              title={title(d, x) + ", " + time(x.start) + " – " + time(x.end)}

              aria-label={
                title(d, x) + ", " + time(x.start) + " – " + time(x.end)
              }
              style={{
                ...style(x.start, x.end),
                background:
                  x.kind === "Focus"
                    ? subjectColor(d, x.subject)
                    : "var(--muted)",
              }}
              onClick={() => {
                const entry = d.entries.find((e) => e.id === x.id);
                open(entry ? { type: "entry", entry } : { type: "notes" });
              }}
            />
          ))}
        </div>
      </div>
      <div className="row between">
        {Array.from({ length: 5 }, (_, i) => (
          <small key={i}>{i === 4 ? "24:00" : time(a + (span * i) / 4)}</small>
        ))}
      </div>
    </div>
  );
}
export const heatColor = (level: number) =>
  level ? "var(--ice" + Math.min(4, Math.ceil(level * 4)) + ")" : "var(--well)";
const step = (level: number) => (level ? Math.ceil(level * 4) / 4 : 0);
export function YearGrid({
  year,
  rows,
  from,
  to,
}: {
  year: string;
  rows: Entry[];
  from?: string;
  to?: string;
}) {
  const [mode, pick] = useState("Total"),
    [hover, set] = useState(""),
    { d, open, today } = useApp(),
    { map, start, days, max } = useMemo(
      () => intensity(rows, year),
      [rows, year],
    ),
    offset = weekday(start),
    scroller = useRef<HTMLDivElement>(null);
  // On a phone the year is wider than the screen. Open it on today.
  useLayoutEffect(() => {
    if (innerWidth >= 1024) return;
    const box = scroller.current!,
      cell = box.querySelector<HTMLElement>('button[tabindex="0"]');
    if (cell && box.scrollWidth > box.clientWidth)
      box.scrollLeft = cell.offsetLeft - box.clientWidth * 0.8;
  }, [year, to]);
  return (
    <>
      <div className="row between wrap">
        <Tabs options={["Total", "Subjects"]} value={mode} pick={pick} />
        {hover && (
          <div className="yearDetail">
            <small>
              {format(hover)} {duration(total(map[hover] || []))}
            </small>
            <DayRibbon
              size="hair"
              rows={map[hover] || []}
              date={hover}
              passive
            />
          </div>
        )}
      </div>
      <div className="scroll" ref={scroller}>
        <div className="heatmonths">
          {Array.from({ length: 12 }, (_, i) => (
            <small key={i}>
              {format(year + "-" + String(i + 1).padStart(2, "0") + "-01", {
                month: "short",
              })}
            </small>
          ))}
        </div>
        <div className="heat year">
          {days.map((k, i) => {
            const r = map[k] || [],
              n = total(r),
              leader =
                mode === "Subjects"
                  ? segments(d, r).sort((a, b) => b.n - a.n)[0]
                  : undefined;
            return (
              <button
                key={k}
                className={k === today ? "today" : undefined}
                tabIndex={
                  k ===
                  (to?.startsWith(year)
                    ? to
                    : today.startsWith(year)
                      ? today
                      : start)
                    ? 0
                    : -1
                }
                data-tip={
                  format(k, {
                    weekday: "long",
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  }) +
                  " · " +
                  duration(n) +
                  (off(d.settings, k) ? " · Rest day" : "") +
                  (leader ? " · " + subjectName(d, leader.key) : "")
                }
                data-subject={leader?.key}
                data-range={(from && to && k >= from && k <= to) || undefined}
                onPointerEnter={() => set(k)}
                onFocus={() => set(k)}
                style={{
                  gridColumn: Math.floor((i + offset) / 7) + 1,
                  gridRow: ((i + offset) % 7) + 1,
                  backgroundColor: leader
                    ? "color-mix(in srgb," +
                      leader.color +
                      " " +
                      step(n / max) * 100 +
                      "%,var(--bg))"
                    : heatColor(step(n / max)),
                }}
                aria-label={format(k) + ", " + duration(n)}
                onClick={() =>
                  open({ type: "sessions", date: k, rows: r, text: format(k) })
                }
              />
            );
          })}
        </div>
      </div>
      <div className="heatkey">
        {mode === "Subjects" && <small>Colour shows the leading subject</small>}
        <small>Less</small>
        {[0, 0.25, 0.5, 0.75, 1].map((n) => (
          <i key={n} style={{ backgroundColor: heatColor(n) }} />
        ))}
        <small>More · {duration(max)} maximum</small>
      </div>
    </>
  );
}
import { CalendarReviews } from "./RevisionControls";
export function Calendar() {
  const [outlook, toggleOutlook] = useState(false);
  const [wide, setWide] = useState(innerWidth >= 760);
  useLayoutEffect(() => {
    const update = () => setWide(innerWidth >= 760);
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  const { d, rows, today, open, now, save } = useApp(),
    { trigger, panel, close } = usePanels(),
    [view, change] = useState("Week"),
    [date, pick] = useState(today),
    [subject, filter] = useState(""),
    [plan, show] = useState(true);
  const month = date.slice(0, 7) + "-01",
    year = date.slice(0, 4),
    a =
      view === "Month"
        ? week(month)
        : view === "Year"
          ? year + "-01-01"
          : view === "Day"
            ? date
            : week(date),
    b =
      view === "Year"
        ? year + "-12-31"
        : view === "Month"
          ? add(week(add(add(month, 32).slice(0, 7) + "-01", -1)), 6)
          : view === "Day"
            ? a
            : add(a, 6);
  const days = useMemo(() => dates(a, b), [a, b]),
    selected = useMemo(
      () =>
        inRange(
          rows.filter((x) => !subject || x.subject === subject),
          a,
          b,
        ),
      [rows, subject, a, b],
    ),
    map = useMemo(() => daily(selected), [selected]);
  const move = (n: number) => {
    const x = new Date(midnight(month));
    x.setMonth(x.getMonth() + n * (view === "Year" ? 12 : 1));
    pick(
      ["Month", "Year"].includes(view) ? day(+x) : add(date, n * days.length),
    );
  };
  const moveBlock = (e: React.DragEvent, date: string) => {
    e.preventDefault();
    const task = e.dataTransfer.getData("stoic-plan");
    if (!task) return;
    void save(
      (v) => {
        const plan = v.tasks.find((t) => t.id === task);
        if (!plan) throw Error("Plan already changed.");
        if (plan.flex && !plan.at) {
          plan.flex = {
            ...plan.flex,
            start: Date.parse(date + "T" + time(plan.flex.start)),
            locked: true,
          };
          return;
        }
        reschedule(plan, date);
        plan.starter = false;
      },
      "Plan moved",
      true,
    );
  };
  const openDay = (k: string) => {
    pick(k);
    change("Day");
  };
  const gaps = () => {
    let pos = midnight(date),
      end = Math.min(now, midnight(add(date, 1))),
      ans = [];
    for (const e of [
      ...inRange(rows, date).sort((x, y) => x.start - y.start),
      { start: end, end },
    ]) {
      if (e.start - pos >= MIN) ans.push({ start: pos, end: e.start });
      pos = Math.max(pos, e.end);
    }
    return ans;
  };

  const count = Number(!!subject) + Number(!plan) + Number(outlook);
  const plans = useMemo(
    () =>
      plan
        ? calendarTasks(d, today).filter(
            (t) =>
              available(d, t) &&
              (!subject || t.subject === subject) &&
              ((t.due >= a && t.due <= b) ||
                (!!planInterval(t) &&
                  planInterval(t)!.start < midnight(add(b, 1)) &&
                  planInterval(t)!.end > midnight(a))),
          )
        : [],
    [d, today, plan, subject, a, b],
  );
  function clear() {
    filter("");
    show(true);
    toggleOutlook(false);
  }
  function switchTo(next: string) {
    change(next);
    close();
  }
  return (
    <div
      className="stack cal"
      onKeyDown={(e) => {
        if (
          e.ctrlKey ||
          e.metaKey ||
          e.altKey ||
          (e.target as HTMLElement).closest(
            "input,textarea,select,dialog,[contenteditable=true]",
          )
        )
          return;
        if (e.key === "PageUp" || e.key === "PageDown") {
          e.preventDefault();
          move(e.key === "PageUp" ? -1 : 1);
        }
      }}
    >
      <header className="calendarHeading">
        <div>
          <h1>Calendar</h1>
        </div>
        <div className="calendarSummary">
          <span>
            <strong>
              {duration(
                total(
                  focus(
                    view === "Month"
                      ? inRange(
                          selected,
                          month,
                          add(add(month, 32).slice(0, 7) + "-01", -1),
                        )
                      : selected,
                  ),
                ),
              )}
            </strong>{" "}
            focus{" "}
            {view === "Day" ? "on this day" : "this " + view.toLowerCase()}
          </span>
          <span>
            <strong>{sessions(focus(selected)).length}</strong> sessions in view
          </span>
        </div>
      </header>
      <div className="workbar">
        {" "}
        <Pager
          date={date}
          pick={pick}
          move={move}
          label={
            view === "Year"
              ? year
              : view === "Month"
                ? format(date, { month: "long", year: "numeric" })
                : view === "Day"
                  ? undefined
                  : format(a) + " – " + format(b)
          }
        />
        <Tabs options={["Day", "Week", "Month"]} value={view} pick={switchTo} />
        {trigger("Filter", count)}
        {trigger("More")}
        {trigger("New")}
      </div>
      {panel === "New" && (
        <div className="workpanel">
          <button
            onClick={() => {
              close();
              open({
                type: "task",
                task: { ...newTask(date, subject), at: "09:00", event: true },
              });
            }}
          >
            <CalendarPlus />
            Add event
          </button>
          <button
            onClick={() => {
              close();
              open({ type: "entry", date: date > today ? today : date });
            }}
          >
            <Clock3 />
            Add time
          </button>
        </div>
      )}
      {panel === "More" && (
        <div className="workpanel">
          <Tabs options={["Year", "Timesheet"]} value={view} pick={switchTo} />
          <WorkLinks />
        </div>
      )}
      {panel === "Filter" && (
        <div className="workpanel">
          <Subjects all value={subject} pick={filter} label="All subjects" />
          <Toggle name="Revision forecast" value={outlook} on={toggleOutlook} />
          <Toggle name="Show planned blocks" value={plan} on={show} />
          <button onClick={clear}>Clear</button>
        </div>
      )}
      <CalendarReviews from={a} to={b} subject={subject} show={outlook} />
      <div className="calendarSurface" key={view + a}>
        {!selected.length &&
          (!plans.length || ["Year", "Timesheet"].includes(view)) &&
          (count ? (
            <p>
              No blocks match.{" "}
              <button className="plain" onClick={clear}>
                Clear filters
              </button>
            </p>
          ) : (
            <button
              className="plain plan-invite"
              onClick={() =>
                open({
                  type: "task",
                  task: { ...newTask(date, subject), at: "09:00", event: true },
                })
              }
            >
              <CalendarPlus />
              Plan an event
            </button>
          ))}
        {view === "Year" ? (
          <section className="card">
            <h2>Focus by day</h2>
            <YearGrid year={year} rows={focus(selected)} />
          </section>
        ) : view === "Month" ? (
          <div className="month">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((x) => (
              <small key={x}>{x}</small>
            ))}
            {days.map((k) => {
              let r = map[k] || [],
                n = total(focus(r)),
                blocks = calendarBlocks(k, plans, r);
              return (
                <button
                  className={
                    (k === today ? "selected " : "") +
                    (month.slice(0, 7) !== k.slice(0, 7) ? "muted" : "")
                  }
                  key={k}
                  aria-label={format(k) + ", " + duration(n)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => moveBlock(e, k)}
                  onClick={() => openDay(k)}
                  aria-current={k === today ? "date" : undefined}
                >
                  <span className="monthDay">
                    {Number(k.slice(-2))}
                    <small>{n ? duration(n) : ""}</small>
                  </span>
                  <span className="monthPreviews">
                    {blocks.slice(0, 2).map(({ task, entry, start }) => (
                      <span
                        className={
                          task ? "monthPreview planned" : "monthPreview"
                        }
                        key={(task?.id || entry!.id) + start}
                        style={
                          {
                            "--tone": subjectColor(d, (task || entry)!.subject),
                          } as React.CSSProperties
                        }
                      >
                        <i />
                        {task?.name || title(d, entry!)}
                      </span>
                    ))}
                    {blocks.length > 2 && (
                      <small>+{blocks.length - 2} more</small>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        ) : view === "Timesheet" ? (
          <div className="scroll card">
            <table>
              <caption>Timesheet</caption>
              <thead>
                <tr>
                  <th>Focus</th>
                  {days.map((k) => (
                    <th key={k}>{format(k)}</th>
                  ))}
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {["", ...d.subjects.map((s) => s.id), "*"]
                  .filter((id) => !subject || id === subject || id === "*")
                  .map((id) => (
                    <tr key={id}>
                      <th>{id === "*" ? "Total" : <Tag id={id} />}</th>
                      {[...days, ""].map((k) => {
                        const r = focus(k ? map[k] || [] : selected).filter(
                          (x) => id === "*" || x.subject === id,
                        );
                        return (
                          <td key={k}>
                            <button
                              className={total(r) ? "filled" : ""}
                              onClick={() =>
                                open({ type: "sessions", rows: r })
                              }
                            >
                              {duration(total(r))}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        ) : (
          <>
            {wide ? (
              <Schedule
                days={days}
                plans={plans}
                map={map}
                subject={subject}
                pick={openDay}
              />
            ) : (
              <div className="daylines">
                {days.map((k) => (
                  <section
                    className={"dayline " + (k === today ? "current" : "")}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => moveBlock(e, k)}
                    key={k}
                  >
                    <button
                      className="plain daypick"
                      onClick={() => openDay(k)}
                    >
                      <strong>{+k.slice(-2)}</strong>
                      <span>
                        {format(k, { weekday: "short" })},{" "}
                        {format(k, { month: "short" })}
                        <small>{duration(total(focus(map[k] || [])))}</small>
                      </span>
                    </button>
                    <Timeline
                      date={k}
                      rows={map[k] || []}
                      planned={plan}
                      subject={subject}
                    />
                  </section>
                ))}
              </div>
            )}
            <small>
              Outlines show plans. Filled blocks show recorded time.{" "}
              {wide
                ? "Drag to plan, move or resize. Open a block to edit it."
                : "Drag a plan to another day."}
            </small>
            {view === "Day" && (
              <div className="card dayentries">
                <h2>Entries</h2>
                <EntryList rows={selected} />
                <div className="row wrap line">
                  {plan &&
                    plans
                      .filter(
                        (t) =>
                          available(d, t) &&
                          (!subject || t.subject === subject) &&
                          t.due === date,
                      )
                      .map((t) => (
                        <button
                          key={t.id}
                          className="truncate"
                          title={t.name}
                          onClick={() => open({ type: "task", task: t })}
                        >
                          {t.at} {t.name}
                        </button>
                      ))}
                </div>
                <details>
                  <summary>Untracked time</summary>
                  <div className="row wrap line">
                    {gaps().map((x) => (
                      <button
                        key={x.start}
                        onClick={() =>
                          open({
                            type: "entry",
                            entry: { ...newEntry(), ...x },
                          })
                        }
                      >
                        {time(x.start)} – {time(x.end)}
                      </button>
                    ))}
                  </div>
                </details>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
