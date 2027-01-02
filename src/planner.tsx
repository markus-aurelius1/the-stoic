import { indexFor } from "./revision.ts";
import { SubjectSwitch } from "./RevisionControls";
import { quickAdd } from "./pace.ts";
import { tone } from "./tones.ts";
import { activeSubjects } from "./model.ts";
import { ChevronRight, ChevronDown } from "lucide-react";
import { availableColors, subjectTone, darkTheme } from "./tones.ts";
import { useState } from "react";
import {
  Plus,
  Play,
  Check,
  Star,
  Archive,
  ArchiveRestore,
  Folder,
  BookOpen,
  Flag,
  CornerDownLeft,
  List,
  Columns3,
  CalendarDays,
} from "lucide-react";
import {
  uid,
  local,
  tagsOf,
  day,
  complete,
  reschedule,
  add,
  focus,
  format,
  duration,
  MIN,
  total,
  newTask,
  projectOf,
  taskName,
  week,
  type Task,
  type Subject,
  type Project,
} from "./model";
import {
  useApp,
  usePanels,
  WorkLinks,
  Dialog,
  Icon,
  Field,
  Subjects,
  Choice,
  Footer,
  Tag,
  Empty,
  icons,
  emojis,
  SubjectIcon,
  Pager,
  Check as Toggle,
} from "./ui";
import { available, removeRows, reorder } from "./management";
import { Bulk, More, context } from "./Manager";
export { available };
export const dueToday = (tasks: Task[], today: string) =>
  tasks.filter((t) =>
    t.done ? day(t.done) === today : t.due && t.due <= today,
  );
// Rows are immutable between application revisions. Build totals once per frame.
const timeByTask = new WeakMap<
  import("./model").Entry[],
  Map<string, number>
>();
function trackedByTask(rows: import("./model").Entry[], id: string) {
  let totals = timeByTask.get(rows);
  if (!totals) {
    totals = new Map();
    for (const e of rows)
      if (e.kind === "Focus" && e.task)
        totals.set(e.task, (totals.get(e.task) || 0) + e.end - e.start);
    timeByTask.set(rows, totals);
  }
  return totals.get(id) || 0;
}
export function TaskRow({
  t,
  compact = false,
  card = false,
  selected,
  select,
}: {
  t: Task;
  compact?: boolean;
  card?: boolean;
  selected?: boolean;
  select?: () => void;
}) {
  const { d, open, save, start, rows, today } = useApp(),
    [ticking, animate] = useState(false),
    tracked = trackedByTask(rows, t.id),
    parent = taskName(d, t.parent);
  return (
    <div
      style={{ "--spine": tone(d, t.subject) } as React.CSSProperties}
      draggable
      data-motion-id={"task:" + t.id}
      onDragEnter={(e) => e.currentTarget.setAttribute("data-target", "")}
      onDragLeave={(e) => {
        if (!(
          e.relatedTarget instanceof Node &&
          e.currentTarget.contains(e.relatedTarget)
        ))
          e.currentTarget.removeAttribute("data-target");
      }}
      onDragEnd={(e) => {
        e.currentTarget.removeAttribute("data-lifted");
        document
          .querySelectorAll(".task[data-target]")
          .forEach((el) => el.removeAttribute("data-target"));
      }}
      onContextMenu={(e) => context(e, open, "tasks", t.id)}
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", t.id);
        e.currentTarget.setAttribute("data-lifted", "");
      }}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.currentTarget.removeAttribute("data-target");
        if (card) return;
        e.preventDefault();
        e.stopPropagation();
        const id = e.dataTransfer.getData("text/plain");
        save((v) => {
          let i = v.tasks.findIndex((x) => x.id === id),
            j = v.tasks.findIndex((x) => x.id === t.id);
          if (i >= 0 && j >= 0) v.tasks.splice(j, 0, ...v.tasks.splice(i, 1));
        });
      }}
      className={
        "task row " +
        (ticking ? "done ticking " : t.done ? "done " : "") +
        (card ? "taskcard " : "") +
        (parent ? "child" : "")
      }
    >
      {select && (
        <input
          type="checkbox"
          checked={!!selected}
          aria-label={"Select " + t.name}
          onChange={select}
        />
      )}
      <button
        className="tick"
        aria-label={(t.done ? "Reopen " : "Complete ") + t.name}
        disabled={ticking}
        onClick={async () => {
          if (
            !t.done &&
            d.settings.motion &&
            !matchMedia("(prefers-reduced-motion: reduce)").matches
          ) {
            animate(true);
            await new Promise((resolve) => setTimeout(resolve, 240));
          }
          await save(
            (v) => {
              if (v.tasks.find((x) => x.id === t.id)?.done === t.done)
                complete(v, t.id, Date.now());
            },
            t.done ? "Task reopened" : "Task completed",
          );
          animate(false);
        }}
      >
        {(!!t.done || ticking) && <Check size={14} />}
      </button>
      <button
        className="taskname"
        title={t.name}
        onClick={() => open({ type: "task", task: t })}
      >
        <span>
          {t.priority === "High" && (
            <Flag
              size={13}
              aria-label="High priority"
              color="var(--accent-text)"
            />
          )}{" "}
          {t.name}
        </span>
        {!!tracked && (
          <span
            className="taskmeter"
            aria-label={duration(tracked) + " recorded"}
          >
            <i
              style={{
                width:
                  Math.min(100, (tracked / (t.estimate * MIN || 1)) * 100) +
                  "%",
              }}
            />
          </span>
        )}
        {(!compact || parent || t.due !== today || t.at) && (
          <small>
            {[
              parent,
              t.event ? "Event" : "",
              t.topic,
              t.done
                ? "Completed " + format(day(t.done))
                : t.due
                  ? (t.due === today ? "Today" : format(t.due)) + " " + t.at
                  : "Inbox",
              t.repeat !== "Never" ? t.repeat : "",
            ]
              .filter(Boolean)
              .join(", ")}
          </small>
        )}
      </button>

      {!compact && t.subject && <Tag id={t.subject} />}
      <small className="estimate">
        {!!tracked && duration(tracked) + " / "}
        {duration(t.estimate * MIN)}
      </small>
      <Icon
        i={Play}
        cls="taskplay"
        label={"Start " + t.name}
        size={15}
        act={() =>
          start({
            task: t.id,
            subject: t.subject,
            description: "",
            notes: "",
            tags: t.tags,
            kind: "Focus",
            round: 1,
          })
        }
      />
      {!compact && !card && <More k="tasks" id={t.id} />}
    </div>
  );
}
export function Starter() {
  const { d, save } = useApp();
  return d.tasks.some((t) => t.starter) ? (
    <div className="row starter">
      <span>Starter plan</span>
      <button
        onClick={() =>
          save((v) => v.tasks.forEach((t) => (t.starter = false)), "Plan kept")
        }
      >
        Keep
      </button>
      <button
        onClick={() =>
          save(
            (v) => {
              const ids = v.tasks
                .filter(
                  (t) =>
                    t.starter &&
                    t.id !== v.draft.task &&
                    t.id !== v.timer?.task &&
                    !v.tasks.some((a) => a.parent === t.id) &&
                    !v.entries.some((e) => e.task === t.id),
                )
                .map((t) => t.id);
              if (ids.length) removeRows(v, "tasks", ids);
            },
            "Unused starter tasks cleared",
            true,
          )
        }
      >
        Clear unused
      </button>
    </div>
  ) : null;
}
export function TaskEditor({
  task,
  selectOnSave,
}: {
  task: Task;
  selectOnSave?: boolean;
}) {
  const { d, save, open, toast } = useApp(),
    [t, update] = useState(task),
    knowledge = indexFor(d, day()).byTask.get(task.id),
    edit = d.tasks.some((x) => x.id === t.id);
  const field = (p: Partial<Task>) => update({ ...t, ...p });
  const children = new Map<string, string[]>();
  for (const x of d.tasks) {
    const list = children.get(x.parent) ?? [];
    list.push(x.id);
    children.set(x.parent, list);
  }
  const blocked = new Set([t.id]);
  for (const id of blocked)
    for (const child of children.get(id) ?? []) blocked.add(child);
  const inherited = d.subjects.find((x) => x.id === t.subject)?.project;
  return (
    <Dialog
      name={
        t.event
          ? edit
            ? "Edit event"
            : "New event"
          : edit
            ? "Edit task"
            : t.parent
              ? "New subtask"
              : "New task"
      }
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if ((t.event || t.at) && !t.due)
            return toast("Choose a date for scheduled work.");
          if (t.event && !t.at)
            return toast("Choose a start time for this event.");
          if (!t.name.trim()) return toast("Enter a task name.");
          if (
            await save(
              (v) => {
                const item = { ...t, name: t.name.trim(), starter: false };
                if (edit) {
                  v.tasks = v.tasks.map((x) =>
                    x.id === t.id
                      ? {
                          ...item,
                          next: x.next,
                          review: x.review,
                          series: x.series,
                        }
                      : x,
                  );
                  // The latest recurring instance supplies the topic label.
                  if (t.next) {
                    const series = t.series || t.id;
                    for (const x of v.tasks)
                      if (x.series === series && !x.next) {
                        for (const key of [
                          "name",
                          "subject",
                          "parent",
                          "tags",
                          "project",
                        ] as const)
                          if (
                            task[key] !== item[key] &&
                            x[key] === task[key] &&
                            (key !== "parent" || item.parent !== x.id)
                          )
                            Object.assign(x, { [key]: item[key] });
                      }
                  }
                } else v.tasks.push(item);
                if (selectOnSave && !v.timer) {
                  v.draft.task = t.id;
                  v.draft.title = "";
                  v.draft.description = "";
                }
                if (v.draft.task === t.id) {
                  v.draft.subject = t.subject;
                  v.draft.project = t.project;
                }
                if (v.timer?.task === t.id) {
                  v.timer.subject = t.subject;
                  v.timer.project = t.project;
                }
              },
              edit ? "Task updated" : "Task added",
            )
          )
            open(null);
        }}
      >
        <Field
          name={t.event ? "Event" : "Task name"}
          value={t.name}
          autoFocus
          required
          placeholder="What will you work on?"
          on={(name) => field({ name })}
        />
        <div className="two">
          <label>
            Subject
            <Subjects
              value={t.subject}
              pick={(subject) => field({ subject })}
            />
          </label>
          <label>
            Exam
            <select
              value={t.project ?? "*"}
              onChange={(e) =>
                field({
                  project: e.target.value === "*" ? undefined : e.target.value,
                })
              }
            >
              <option value="*">
                {d.projects.find((p) => p.id === inherited)?.name || "None"}{" "}
                (from subject)
              </option>
              <option value="">No exam</option>
              {d.projects
                .filter((p) => !p.archived || p.id === t.project)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
            </select>
          </label>
          {t.event && (
            <>
              <Field
                name="Start time"
                type="time"
                value={t.at}
                on={(at) => field({ at, due: t.due || day() })}
              />
              <Field
                name="Duration (minutes)"
                type="number"
                value={t.estimate || ""}
                min={1}
                max={1440}
                required
                on={(v) => field({ estimate: +v })}
              />
            </>
          )}
          <Field
            name="Due date"
            type="date"
            value={t.due}
            on={(due) => {
              const copy = { ...t };
              reschedule(copy, due);
              if (!due && !copy.event) copy.at = "";
              update(copy);
            }}
          />
          <Field
            name="Reminder"
            type="datetime-local"
            value={t.remind}
            on={(remind) => field({ remind })}
          />
        </div>
        <details
          className="task-options"
          open={!!(task.parent || task.tags || task.repeat !== "Never")}
        >
          <summary>Tags, repeat &amp; parent task</summary>
          <div className="two">
            <Field
              name="Tags"
              list="task-tags"
              value={t.tags}
              on={(tags) => field({ tags })}
            />
            <datalist id="task-tags">
              {d.tags
                .filter((t) => !t.archived)
                .map((t) => (
                  <option key={t.id}>{t.name}</option>
                ))}
            </datalist>
            <Choice
              name="Repeat"
              items={["Never", "Daily", "Weekdays", "Weekly", "Monthly"]}
              value={t.repeat}
              on={(repeat) =>
                field({
                  repeat: repeat as Task["repeat"],
                  flex: repeat === "Never" ? t.flex : undefined,
                  monthDay: undefined,
                  repeatUntil: repeat === "Never" ? undefined : t.repeatUntil,
                })
              }
            />
            {t.repeat !== "Never" && (
              <Field
                name="Repeat until (optional)"
                type="date"
                value={t.repeatUntil || ""}
                on={(repeatUntil) => field({ repeatUntil })}
              />
            )}
            <label>
              Parent task
              <select
                value={t.parent}
                onChange={(e) => field({ parent: e.target.value })}
              >
                <option value="">None</option>
                {d.tasks
                  .filter((a) => !blocked.has(a.id) && !a.archived && !a.event)
                  .map((a) => (
                    <option value={a.id} key={a.id}>
                      {a.name}
                    </option>
                  ))}
              </select>
            </label>
          </div>
        </details>
        {!t.event && (
          <details className="task-options">
            <summary>Advanced planning</summary>
            <div className="two">
              <Choice
                name="Priority"
                value={t.priority}
                items={["High", "Normal", "Low"]}
                on={(priority) =>
                  field({ priority: priority as Task["priority"] })
                }
              />
              <Field
                name="Estimate (minutes)"
                type="number"
                min={0}
                max={1440}
                value={t.estimate || ""}
                on={(v) => field({ estimate: +v })}
              />
              <Field
                name="Topic"
                value={t.topic}
                on={(topic) => field({ topic })}
              />
              <Field
                name="Fixed start"
                type="time"
                value={t.at}
                on={(at) =>
                  field({
                    at,
                    due: at ? t.due || day() : t.due,
                    flex: at ? undefined : t.flex,
                  })
                }
              />
            </div>
          </details>
        )}
        {t.flex && (
          <div className="rev-book">
            <b>{t.flex.review ? "Review block" : "Study block"}</b>
            <div className="two">
              <Field
                name="Planned start"
                type="datetime-local"
                required
                value={local(t.flex.start).slice(0, 16)}
                on={(v) => {
                  if (v)
                    field({
                      flex: { ...t.flex!, start: Date.parse(v), locked: true },
                    });
                }}
              />
              <Field
                name="Block minutes"
                type="number"
                min={1}
                max={1440}
                required
                value={t.flex.minutes || ""}
                on={(v) =>
                  field({ flex: { ...t.flex!, minutes: +v, locked: true } })
                }
              />
            </div>
            <Toggle
              name="Lock block"
              value={t.flex.locked}
              on={(locked) => field({ flex: { ...t.flex!, locked } })}
            />
            <button
              type="button"
              onClick={() => field({ flex: undefined, skipPlan: day() })}
            >
              Remove block for today
            </button>
          </div>
        )}
        {knowledge && (
          <button
            type="button"
            className="plain"
            onClick={() => open({ type: "knowledge", id: knowledge.id })}
          >
            <BookOpen />
            Learning history · {duration(knowledge.total)}
          </button>
        )}
        {edit && (
          <button
            type="button"
            className="plain"
            onClick={() =>
              open({
                type: "task",
                task: { ...newTask(t.due, t.subject), parent: t.id },
              })
            }
          >
            <Plus />
            Add subtask
          </button>
        )}
        <Footer
          label={edit ? "Save changes" : t.event ? "Add event" : "Add task"}
          remove={
            edit
              ? () => open({ type: "delete", collection: "tasks", ids: [t.id] })
              : undefined
          }
        />
      </form>
    </Dialog>
  );
}
import { papers } from "./model.ts";
export function LibraryEditor({ s, p }: { s?: Subject; p?: Project }) {
  const { d, open, save, toast } = useApp();
  const [showIcons, setShowIcons] = useState(false);
  const colors = availableColors(d);
  const savedColor = s?.color ?? p?.color;
  const [a, setA] = useState<Subject | Project>(
    s ||
      (p ? { ...p, color: p.color || colors[0] } : null) || {
        id: uid(),
        name: "",
        target: 0,
        archived: false,
        exam: "",
        project: "",
        icon: "Book",
        color: colors[0],
        description: "",
        fav: false,
      },
  );
  const sub = !!s || !p,
    kind = sub ? "subject" : "project",
    edit = (sub ? d.subjects : d.projects).some((x) => x.id === a.id);
  const put = (patch: Partial<Project & Subject>) => setA({ ...a, ...patch });
  return (
    <Dialog name={(edit ? "Edit " : "New ") + kind}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!a.name.trim()) return toast("A name is required.");
          if (
            await save((v) => {
              if (sub) {
                const i = v.subjects.findIndex((x) => x.id === a.id);
                const subject = a as Subject;
                v.subjects[i < 0 ? v.subjects.length : i] = {
                  ...subject,
                  paper: subject.paper?.trim() || undefined,
                };
              } else {
                const i = v.projects.findIndex((x) => x.id === a.id);
                v.projects[i < 0 ? v.projects.length : i] = a as Project;
              }
            }, "Saved")
          )
            open(null);
        }}
      >
        <Field
          name={sub ? "Subject name" : "Project or exam"}
          value={a.name}
          required
          autoFocus
          on={(name) => put({ name })}
        />
        <Field
          name="Description"
          value={a.description || ""}
          on={(description) => put({ description })}
        />
        {"project" in a && (
          <>
            <label>
              Project
              <select
                value={a.project}
                onChange={(e) => put({ project: e.target.value })}
              >
                <option value="">No project</option>
                {d.projects.map((x) => (
                  <option value={x.id} key={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Paper
              <input
                list="subject-papers"
                placeholder="Optional"
                maxLength={100}
                value={a.paper || ""}
                onChange={(e) => put({ paper: e.target.value })}
              />
              <datalist id="subject-papers">
                {[
                  ...new Set([
                    ...d.subjects
                      .filter((x) => x.project === a.project)
                      .map((x) => x.paper),
                    ...papers,
                    "GS",
                    "CSAT",
                  ]),
                ].map((v) => v && <option key={v} value={v} />)}
              </datalist>
            </label>
            <Toggle
              name="Favorite subject"
              value={a.fav}
              on={(fav) => put({ fav })}
            />
          </>
        )}
        <div className="row wrap">
          <button
            type="button"
            aria-expanded={showIcons}
            onClick={() => setShowIcons(!showIcons)}
          >
            {a.icon && emojis.includes(a.icon)
              ? a.icon
              : (() => {
                  const Preview =
                    a.icon && Object.hasOwn(icons, a.icon)
                      ? icons[a.icon]
                      : Folder;
                  return <Preview size={18} />;
                })()}{" "}
            Choose icon {showIcons ? "▴" : "▾"}
          </button>
          {showIcons && (
            <div
              className="row wrap"
              style={{
                width: "100%",
                maxHeight: 160,
                overflowY: "auto",
                gap: 4,
              }}
            >
              {Object.entries(icons).map(([k, I]) => (
                <Icon
                  key={k}
                  i={I}
                  label={k}
                  act={() => {
                    put({ icon: k });
                    setShowIcons(false);
                  }}
                  cls={a.icon === k ? "selected" : ""}
                />
              ))}
              {emojis.map((symbol) => (
                <button
                  type="button"
                  key={symbol}
                  aria-pressed={a.icon === symbol}
                  onClick={() => {
                    put({ icon: symbol });
                    setShowIcons(false);
                  }}
                  style={{ fontSize: 20, padding: 6 }}
                >
                  {symbol}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="row wrap">
          {(edit && savedColor
            ? [savedColor, ...colors.slice(0, 7)]
            : colors
          ).map((v) => (
            <button
              type="button"
              className="swatch"
              style={
                {
                  "--tone": subjectTone(v, darkTheme(d.settings.theme)),
                } as React.CSSProperties
              }
              aria-label={"Color " + v}
              key={v}
              aria-pressed={
                subjectTone(a.color || "#527c65", true) === subjectTone(v, true)
              }
              onClick={() => put({ color: v })}
            />
          ))}
          <label>
            Custom
            <input
              type="color"
              aria-label={sub ? "Subject color" : "Project color"}
              value={a.color || "#527c65"}
              onChange={(e) => put({ color: e.target.value })}
            />
          </label>
        </div>
        {!sub && "exam" in a && (
          <Field
            name="Exam or milestone date"
            type="date"
            value={a.exam}
            on={(exam) => put({ exam })}
          />
        )}
        <Field
          name="Study target in hours (0 disables)"
          type="number"
          value={a.target}
          min={0}
          step={0.25}
          on={(x) => put({ target: +x })}
        />
        {edit && (
          <Toggle
            name="Archived"
            value={a.archived}
            on={(archived) => put({ archived })}
          />
        )}
        {edit && (
          <div className="row wrap">
            <button
              type="button"
              onClick={() =>
                open({
                  type: "actions",
                  collection: sub ? "subjects" : "projects",
                  id: a.id,
                })
              }
            >
              More actions
            </button>
            {sub && (
              <button
                type="button"
                onClick={() =>
                  open({
                    type: "delete",
                    collection: "subjects",
                    ids: [a.id],
                    transfer: true,
                  })
                }
              >
                Merge into…
              </button>
            )}
          </div>
        )}
        <Footer
          remove={
            edit
              ? () =>
                  open({
                    type: "delete",
                    collection: sub ? "subjects" : "projects",
                    ids: [a.id],
                  })
              : undefined
          }
        />
      </form>
    </Dialog>
  );
}
export function Library() {
  const { d, open, save, today, rows, start } = useApp();
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  function drag(k: "projects" | "subjects", id: string) {
    return {
      draggable: !!id,
      onContextMenu: (e: React.MouseEvent) => {
        if (id) context(e, open, k, id);
      },
      onDragStart: (e: React.DragEvent) => e.dataTransfer.setData(k, id),
      onDragOver: (e: React.DragEvent) => e.preventDefault(),
      onDrop: (e: React.DragEvent) => {
        e.preventDefault();
        const subject = e.dataTransfer.getData("subjects"),
          project = e.dataTransfer.getData("projects");
        if (!subject && !project) return;
        save((v) => {
          const s = v.subjects.find((r) => r.id === subject);
          if (s) {
            s.project =
              k === "projects"
                ? id
                : v.subjects.find((r) => r.id === id)!.project;
            if (k === "subjects") reorder(v, k, s.id, id);
          } else if (project && k === "projects" && id)
            reorder(v, k, project, id);
        }, "Order saved");
      },
    };
  }
  return (
    <div className="library">
      <div className="row between wrap">
        <h2>{d.settings.workspace}</h2>
        <div className="row wrap">
          <button
            onClick={() => open({ type: "manage", collection: "subjects" })}
          >
            Manage &amp; select
          </button>
          <button onClick={() => open({ type: "project" })}>
            <Plus />
            Project or exam
          </button>
          <button onClick={() => open({ type: "subject" })}>
            <Plus />
            Subject
          </button>
        </div>
      </div>
      {[...d.projects, null].map((p) => {
        const id = p?.id || "general";
        const Disclosure = collapsed[id] ? ChevronRight : ChevronDown;
        return (
          <section key={p?.id || "general"}>
            <div className="row line wrap" {...drag("projects", p?.id || "")}>
              <button
                type="button"
                className="plain"
                aria-expanded={!collapsed[id]}
                aria-label={
                  (collapsed[id] ? "Expand " : "Collapse ") +
                  (p?.name || "Independent subjects")
                }
                onClick={() =>
                  setCollapsed((prev) => ({ ...prev, [id]: !prev[id] }))
                }
              >
                <Disclosure size={18} />
              </button>
              {p ? (
                <>
                  {p.icon && emojis.includes(p.icon) ? (
                    <span style={{ fontSize: 22 }}>{p.icon}</span>
                  ) : p.icon && Object.hasOwn(icons, p.icon) ? (
                    (() => {
                      const I = icons[p.icon];
                      return <I color={p.color} />;
                    })()
                  ) : (
                    <Folder color={p.color} />
                  )}
                  <More k="projects" id={p.id} />
                  <button
                    className="plain"
                    onClick={() => open({ type: "project", project: p })}
                  >
                    {p.name} {p.archived && "(archived)"}
                  </button>
                  <button
                    className="plain"
                    onClick={() => open({ type: "projectDetail", project: p })}
                  >
                    {duration(
                      total(
                        focus(rows).filter((e) => projectOf(d, e) === p.id),
                      ),
                    )}{" "}
                    focus
                  </button>
                  {p.exam && (
                    <small>
                      {format(p.exam)},{" "}
                      {Math.abs(
                        Math.round(
                          (Date.parse(p.exam) - Date.parse(today)) / 86400000,
                        ),
                      )}{" "}
                      days {p.exam < today ? "ago" : "left"}
                    </small>
                  )}
                </>
              ) : (
                <b>
                  <BookOpen size={17} /> Independent subjects
                </b>
              )}
            </div>
            {!collapsed[id] &&
              d.subjects
                .filter((x) => x.project === (p?.id || ""))
                .map((s) => (
                  <div
                    className="row line wrap"
                    style={{
                      marginInlineStart: "clamp(16px, 4vw, 44px)",
                      borderInlineStart: "2px solid var(--line)",
                    }}
                    key={s.id}
                    {...drag("subjects", s.id)}
                  >
                    <SubjectIcon s={s} size={22} />
                    <button
                      className="plain truncate"
                      title={s.name}
                      onClick={() => open({ type: "subject", subject: s })}
                    >
                      {s.name} {s.archived && "(archived)"}
                    </button>
                    <span className="spacer" />
                    <button
                      className="plain"
                      onClick={() =>
                        open({ type: "subjectDetail", subject: s })
                      }
                    >
                      {
                        d.tasks.filter((t) => t.subject === s.id && !t.done)
                          .length
                      }{" "}
                      open,{" "}
                      {duration(
                        total(focus(rows).filter((e) => e.subject === s.id)),
                      )}
                    </button>
                    {!s.archived && !p?.archived && (
                      <Icon
                        i={Play}
                        label={"Start focus on " + s.name}
                        act={() =>
                          start({
                            kind: "Focus",
                            subject: s.id,
                            task: "",
                            title: "",
                            description: "",
                            notes: "",
                            tags: "",
                            round: 1,
                          })
                        }
                      />
                    )}
                    {!s.archived && !p?.archived && (
                      <SubjectSwitch subject={s} />
                    )}
                    <More k="subjects" id={s.id} />
                    <Icon
                      i={Star}
                      cls={s.fav ? "selected" : ""}
                      label="Favorite"
                      act={() =>
                        save(
                          (v) =>
                            (v.subjects.find((x) => x.id === s.id)!.fav =
                              !s.fav),
                        )
                      }
                    />
                    <Icon
                      i={s.archived ? ArchiveRestore : Archive}
                      label={s.archived ? "Restore" : "Archive"}
                      act={() =>
                        save(
                          (v) =>
                            (v.subjects.find((x) => x.id === s.id)!.archived =
                              !s.archived),
                        )
                      }
                    />
                  </div>
                ))}
          </section>
        );
      })}
    </div>
  );
}
export function Planner() {
  const { d, open, today, save, toast } = useApp(),
    { panel, trigger, close } = usePanels(),
    [project, assign] = useState(""),
    [tag, tagged] = useState(""),
    [view, setView] = useState("List"),
    [filter, setFilter] = useState("All"),
    [date, setDate] = useState(today),
    [subject, pick] = useState(""),
    [q, setQ] = useState(""),
    [priority, prioritize] = useState("Any priority"),
    [name, setName] = useState(""),
    [selection, select] = useState<string[]>([]),
    [sort, order] = useState("Manual"),
    [line, type] = useState(""),
    parsed = quickAdd(line, activeSubjects(d), today);
  const bucket = (t: Task) =>
    !t.due
      ? "No date"
      : t.due < today
        ? "Overdue"
        : t.due === today
          ? "Today"
          : t.due <= add(today, 7)
            ? "Next 7 days"
            : "Later";
  const items = d.tasks
    .filter(
      (t) =>
        available(d, t) &&
        (!project ||
          (t.project ?? d.subjects.find((x) => x.id === t.subject)?.project) ===
            project) &&
        (!tag || tagsOf(t.tags).includes(tag)) &&
        (!subject || t.subject === subject) &&
        (priority === "Any priority" || t.priority === priority) &&
        (t.name + " " + t.topic).toLowerCase().includes(q.toLowerCase()),
    )
    .filter((t) =>
      filter === "Done"
        ? t.done
        : filter === "Today"
          ? dueToday([t], today).length
          : filter === "Inbox"
            ? !t.done && !t.due
            : filter === "Upcoming"
              ? !t.done && t.due > today
              : view === "Board" || !t.done,
    );
  if (sort === "Due date")
    items.sort((a, b) => (a.due || "z").localeCompare(b.due || "z"));
  if (sort === "A–Z") items.sort((a, b) => a.name.localeCompare(b.name));
  const selected = new Set(selection),
    valid = items.filter((x) => selected.has(x.id)).map((x) => x.id);
  const nested: Task[] = [];
  const ids = new Set(items.map((x) => x.id)),
    children = new Map<string, Task[]>();
  for (const t of items) {
    const key = ids.has(t.parent) ? t.parent : "";
    if (!children.has(key)) children.set(key, []);
    children.get(key)!.push(t);
  }
  const pending = [...(children.get("") || [])].reverse();
  while (pending.length) {
    const next = pending.pop()!;
    nested.push(next);
    pending.push(...(children.get(next.id) || []).slice().reverse());
  }
  const create = (
    due = filter === "Inbox"
      ? ""
      : filter === "Upcoming"
        ? add(today, 1)
        : today,
  ) => open({ type: "task", task: newTask(due, subject) });
  function drop(id: string, column: string) {
    save((v) => {
      const t = v.tasks.find((t) => t.id === id);
      if (!t) return;
      t.starter = false;
      if (view === "Calendar") {
        reschedule(t, column);
      } else {
        if (!!t.done !== (column === "Done")) complete(v, t.id, Date.now());
        t.progress = column === "In progress";
      }
    });
  }

  const filters = [subject, project, tag, priority !== "Any priority"].filter(
    Boolean,
  ).length;
  function clear() {
    pick("");
    assign("");
    tagged("");
    prioritize("Any priority");
    setQ("");
    setFilter("All");
  }
  const filtered = filters || q || filter !== "All";
  const empty = filtered ? (
    <Empty act={clear} label="Clear filters">
      No tasks match.
    </Empty>
  ) : (
    <Empty act={() => create()} label="New task">
      No tasks in this view.
    </Empty>
  );
  return (
    <div className="stack planner">
      <header className="row between wrap">
        <h1>Tasks</h1>
        <div className="tabs task-views" role="group" aria-label="Task layout">
          {["List", "Board", "Calendar", "Projects"].map((name, i) => {
            const Glyph = [List, Columns3, CalendarDays, Folder][i];
            return (
              <button
                type="button"
                key={name}
                className={view === name ? "selected" : ""}
                aria-pressed={view === name}
                onClick={() => {
                  setView(name);
                  setFilter("All");
                  select([]);
                  close();
                }}
              >
                <Glyph />
                {name}
              </button>
            );
          })}
        </div>
      </header>
      {view === "List" && valid.length ? (
        <Bulk k="tasks" ids={valid} clear={() => select([])} />
      ) : (
        <>
          <div className="workbar">
            {view !== "Projects" && (
              <>
                <input
                  className="search"
                  aria-label="Search tasks"
                  placeholder="Search tasks…"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                />
                <select
                  aria-label="Task view"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                >
                  {["Today", "Upcoming", "All", "Done", "Inbox"].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
                {trigger("Filter", filters)}
              </>
            )}
            {trigger("More")}
            <button className="primary" onClick={() => create()}>
              <Plus />
              New task
            </button>
          </div>
          {panel === "More" && (
            <div className="workpanel">
              <WorkLinks />{" "}
              <button
                onClick={() => open({ type: "manage", collection: "tasks" })}
              >
                Manage &amp; archive
              </button>
              <button
                onClick={() => open({ type: "manage", collection: "topics" })}
              >
                Topics
              </button>
              <select
                aria-label="Task order"
                value={sort}
                onChange={(e) => order(e.target.value)}
              >
                {["Manual", "Due date", "A–Z"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
              {view === "List" && (
                <button
                  disabled={!items.length}
                  onClick={() =>
                    select(
                      valid.length === items.length
                        ? []
                        : items.map((x) => x.id),
                    )
                  }
                >
                  {items.length && valid.length === items.length
                    ? "Deselect all"
                    : "Select all"}
                </button>
              )}
            </div>
          )}
          {panel === "Filter" && (
            <section className="workpanel">
              {" "}
              <Subjects value={subject} label="All subjects" pick={pick} />
              <select
                aria-label="Priority"
                value={priority}
                onChange={(e) => prioritize(e.target.value)}
              >
                {["Any priority", "High", "Normal", "Low"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
              <select
                aria-label="Project"
                value={project}
                onChange={(e) => assign(e.target.value)}
              >
                <option value="">All projects</option>
                {d.projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <select
                aria-label="Tag"
                value={tag}
                onChange={(e) => tagged(e.target.value)}
              >
                <option value="">All tags</option>
                {d.tags.map((t) => (
                  <option key={t.id}>{t.name}</option>
                ))}
              </select>
              <button onClick={clear}>Clear</button>
              <h2>Saved views</h2>{" "}
              <div className="row wrap line">
                <input
                  placeholder="Name these filters"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
                <button
                  onClick={() => {
                    if (!name.trim()) return toast("Name your view first.");
                    if (d.views.some((x) => x.name === name))
                      return toast(
                        "Choose another name or edit this view in Manage records.",
                      );
                    save(
                      (v) => {
                        v.views = v.views.filter((x) => x.name !== name);
                        v.views.push({
                          name,
                          subject,
                          q,
                          priority,
                          project,
                          tags: tag,
                        });
                      },
                      "Filters saved",
                      true,
                    );
                    setName("");
                  }}
                >
                  Save filters
                </button>
                {d.views
                  .filter((x) => !x.archived)
                  .map((x) => (
                    <div className="row" key={x.name}>
                      <button
                        onClick={() => {
                          pick(x.subject);
                          assign(x.project || "");
                          tagged(x.tags);
                          prioritize(x.priority);
                          setQ(x.q);
                        }}
                      >
                        {x.name}
                      </button>
                      <button
                        onClick={() =>
                          save(
                            (v) => removeRows(v, "views", [x.name]),
                            "Moved to Trash",
                            true,
                          )
                        }
                      >
                        Remove
                      </button>
                    </div>
                  ))}
              </div>
            </section>
          )}
        </>
      )}
      {view === "Projects" ? (
        <Library />
      ) : (
        <>
          {!items.length && view !== "List" && empty}
          {view === "List" ? (
            <div className="tasklist">
              <form
                className="quickAdd"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!parsed.name) return toast("Add a task name.");
                  const task = {
                    ...newTask(
                      filter === "Inbox"
                        ? ""
                        : filter === "Upcoming"
                          ? add(today, 1)
                          : today,
                      subject,
                    ),
                    ...parsed.patch,
                    name: parsed.name,
                  };
                  if (task.estimate > 1440)
                    return toast("Choose a duration of up to 1440 minutes.");
                  if (await save((v) => v.tasks.push(task), "Task added"))
                    type("");
                }}
              >
                <div className="quick-line">
                  <Plus />
                  <input
                    aria-label="Quick add"
                    placeholder="Quick add a task…"
                    value={line}
                    onChange={(e) => type(e.target.value)}
                  />
                  <button
                    type="submit"
                    disabled={!parsed.name}
                    aria-label="Add quick task"
                    data-tip="Add task · Enter"
                  >
                    <CornerDownLeft />
                  </button>
                </div>
                <div className="row wrap">
                  {parsed.tokens.map((x) => (
                    <button
                      key={x.index}
                      type="button"
                      aria-label={"Remove " + x.label}
                      onClick={() =>
                        type(
                          line.slice(0, x.index) +
                            line.slice(x.index + x.raw.length),
                        )
                      }
                    >
                      {x.label} ×
                    </button>
                  ))}
                </div>
              </form>
              {nested.length
                ? ["Overdue", "Today", "Next 7 days", "Later", "No date"].map(
                    (label) => {
                      const group = nested.filter((t) => bucket(t) === label);
                      return group.length ? (
                        <section
                          key={label}
                          data-overdue={label === "Overdue" || undefined}
                        >
                          <h2>
                            {label} <small>{group.length}</small>
                          </h2>
                          {group.map((t) => (
                            <TaskRow
                              key={t.id}
                              t={t}
                              selected={selected.has(t.id)}
                              select={() =>
                                select(
                                  selected.has(t.id)
                                    ? selection.filter((x) => x !== t.id)
                                    : [...selection, t.id],
                                )
                              }
                            />
                          ))}
                        </section>
                      ) : null;
                    },
                  )
                : empty}
              <Starter />
            </div>
          ) : (
            <>
              {view === "Calendar" && (
                <Pager
                  date={date}
                  pick={setDate}
                  move={(n) => setDate(add(date, n * 7))}
                  label={
                    format(week(date)) + " – " + format(add(week(date), 6))
                  }
                />
              )}
              <div
                className={"board " + (view === "Calendar" ? "schedule" : "")}
              >
                {(view === "Calendar"
                  ? Array.from({ length: 7 }, (_, i) => add(week(date), i))
                  : ["To do", "In progress", "Done"]
                ).map((c) => (
                  <div
                    className={"column " + (c === today ? "current" : "")}
                    key={c}
                    onDrop={(e) => {
                      e.preventDefault();
                      drop(e.dataTransfer.getData("text/plain"), c);
                    }}
                    onDragOver={(e) => e.preventDefault()}
                  >
                    <div className="row between">
                      <b>
                        {view === "Calendar"
                          ? format(c, { weekday: "short", day: "numeric" })
                          : c}
                      </b>
                      {view !== "Calendar" && (
                        <small>
                          {
                            items.filter(
                              (t) =>
                                (t.done
                                  ? "Done"
                                  : t.progress
                                    ? "In progress"
                                    : "To do") === c,
                            ).length
                          }
                        </small>
                      )}
                      {view === "Calendar" && (
                        <Icon
                          i={Plus}
                          label="Plan task"
                          act={() => create(c)}
                        />
                      )}
                    </div>
                    {items
                      .filter((t) =>
                        view === "Calendar"
                          ? t.due === c
                          : (t.done
                              ? "Done"
                              : t.progress
                                ? "In progress"
                                : "To do") === c,
                      )
                      .map((t) => (
                        <TaskRow key={t.id} t={t} card />
                      ))}
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
