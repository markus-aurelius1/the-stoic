import { lazy, Suspense, useMemo, useState, useDeferredValue } from "react";
import {
  BookOpenCheck,
  GraduationCap,
  ChevronRight,
  LibraryBig,
  ListFilter,
  Settings2,
  Search,
  ChartNoAxesCombined,
  Layers,
  Info,
} from "lucide-react";
import {
  activeSubjects,
  add,
  day,
  duration,
  format,
  subjectName,
  tagsOf,
  type Data,
} from "./model";
import {
  age,
  indexFor,
  coverage,
  neglected,
  rank,
  queueDate,
  type Knowledge,
} from "./revision";
import { Preparation } from "./Preparation";
import { StartReview } from "./RevisionControls";
import { Icon, useApp } from "./ui";
import { tone } from "./tones";
const Insights = lazy(() => import("./LearningAnalytics"));
const tabs = ["Queue", "Library", "Learning analytics", "Exam prep"];
const modes = [
  "Recommended",
  "Due today",
  "Overdue",
  "Upcoming",
  "Recently revised",
  "All topics",
];
const blank = { subject: "", exam: "", tag: "", parent: "" };
function directory(d: Data) {
  const exams = new Map(d.projects.map((p) => [p.id, p.name])),
    subjects = new Map(d.subjects.map((s) => [s.id, s.name])),
    tasks = new Map(d.tasks.map((t) => [t.id, t.name]));
  const names = (k: Knowledge) => [
    exams.get(k.project) || "No exam",
    subjects.get(k.subject) || "General",
    tasks.get(k.parent) || "Independent topics",
  ];
  const data = d.knowledge.map((k) => ({
    k,
    tags: tagsOf(k.tags),
    text: [k.name, k.tags, ...names(k)].join(" ").toLowerCase(),
  }));
  const parents = [...new Set(data.map((x) => x.k.parent).filter(Boolean))].map(
    (id) => [id, tasks.get(id)!],
  );
  const tags = [...new Set(data.flatMap((x) => x.tags))]
    .sort()
    .map((x) => [x, x]);
  return {
    names,
    data,
    options: {
      subject: [...subjects],
      exam: [...exams],
      tag: tags,
      parent: parents,
    },
  };
}
function byDate(a: Knowledge, b: Knowledge) {
  return (a.next || "z").localeCompare(b.next || "z") || a.last - b.last;
}
export default function Revision() {
  const { d, today, open, go } = useApp();
  const [tab, pick] = useState(0),
    [mode, choose] = useState(0),
    [q, query] = useState(""),
    [filters, set] = useState(blank),
    [show, toggle] = useState(false),
    [sort, order] = useState("Recent");
  const input = useDeferredValue(q.toLowerCase().trim());
  const dir = useMemo(() => directory(d), [d]);
  const filtered = useMemo(
    () =>
      dir.data
        .filter(
          ({ k, tags, text }) =>
            (!input || text.includes(input)) &&
            (!filters.subject || filters.subject === k.subject) &&
            (!filters.exam || filters.exam === k.project) &&
            (!filters.parent || filters.parent === k.parent) &&
            (!filters.tag || tags.includes(filters.tag)),
        )
        .map((x) => x.k),
    [dir, input, filters],
  );
  const { ready } = indexFor(d, today);
  const stats = useMemo(() => {
    const enrolled = activeSubjects(d).filter((x) => !x.inactive).length;
    const list = filtered.filter((k) => k.active),
      queue = list.filter((k) => k.next),
      recent = list
        .filter((k) => k.revised)
        .sort((a, b) => b.revised - a.revised);
    const due = queue.filter((k) => queueDate(k, today) === today),
      late = queue.filter((k) => queueDate(k, today) < today),
      next = queue.filter((k) => k.next > today).sort(byDate);
    const suggested = [...due, ...late].sort((a, b) => rank(a, b, today));
    return {
      enrolled,
      recent,
      coverage: coverage(list, today),
      lists: [
        suggested,
        due,
        late.sort(byDate),
        next,
        recent.filter((k) => day(k.revised - 1) >= add(today, -29)),
        list.sort(byDate),
      ],
    };
  }, [filtered, d, today]);
  const choices = stats.lists[mode];
  const count = Object.values(filters).filter(Boolean).length;
  const key = [tab, input, ...Object.values(filters), sort, mode].join("/");
  function reset() {
    set(blank);
    query("");
  }
  return (
    <div className="revision">
      <header className="row between wrap">
        <h1>Revision</h1>
        <div className="row">
          <button
            className="plain"
            onClick={() => open({ type: "revision-subjects" })}
          >
            <Layers />
            {stats.enrolled} active subjects
          </button>
          <Icon
            label="Revision settings"
            i={Settings2}
            act={() => open({ type: "revision-settings" })}
          />
        </div>
      </header>
      <div className="rev-tools">
        <div role="group" aria-label="Revision sections" className="rev-tabs">
          {tabs.map((name, i) => {
            const I = [
              BookOpenCheck,
              LibraryBig,
              ChartNoAxesCombined,
              GraduationCap,
            ][i];
            return (
              <button
                key={name}
                aria-pressed={tab === i}
                onClick={() => pick(i)}
              >
                <I />
                {name}
              </button>
            );
          })}
        </div>
        {tab !== 3 && (
          <div className="rev-search">
            <Search size={16} />
            <input
              aria-label="Search knowledge"
              placeholder="Find a topic…"
              type="search"
              value={q}
              onChange={(e) => query(e.target.value)}
            />
            <button aria-expanded={show} onClick={() => toggle(!show)}>
              <ListFilter />
              Filters{count ? " · " + count : ""}
            </button>
          </div>
        )}
      </div>
      {show && tab !== 3 && (
        <div className="rev-filters">
          {(Object.keys(blank) as (keyof typeof blank)[]).map((name, i) => (
            <select
              key={name}
              value={filters[name]}
              aria-label={"Filter by " + name}
              onChange={(e) => set({ ...filters, [name]: e.target.value })}
            >
              <option value="">
                All {["subjects", "exams", "tags", "parent tasks"][i]}
              </option>
              {dir.options[name].map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          ))}
          <button onClick={reset}>Clear</button>
        </div>
      )}
      {tab === 3 ? (
        <Preparation />
      ) : !d.knowledge.length ? (
        <section className="rev-empty">
          <LibraryBig size={36} />
          <h2>Your library starts with a focus session</h2>
          <p>
            Focus on a task for at least a minute. Its first revision is due in{" "}
            {d.revision.days[0]} {d.revision.days[0] === 1 ? "day" : "days"}.
          </p>
          <button className="primary" onClick={() => go("Tasks")}>
            Choose a task
          </button>
        </section>
      ) : !filtered.length ? (
        <section className="rev-empty">
          <h2>No matching topics</h2>
          <button onClick={reset}>Clear filters</button>
        </section>
      ) : tab === 0 ? (
        <>
          <section className="rev-overview">
            <div className="rev-headline">
              <div>
                <h2>
                  {choices.length
                    ? mode === 0
                      ? "Ready to revisit"
                      : modes[mode]
                    : "Looking ahead"}
                </h2>
                <small>
                  {format(today, {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                  })}
                </small>
              </div>
              <div className="rev-ledger">
                <div>
                  <b>{stats.lists[5].length}</b>
                  <small>Studied</small>
                </div>
                <div>
                  <b>{stats.recent.length}</b>
                  <small>Revised</small>
                </div>
                <button className="plain" onClick={() => pick(2)}>
                  <b>{stats.coverage.label}</b>
                  <small>Coverage</small>
                </button>
              </div>
            </div>
            <div className="rev-modes" role="group" aria-label="Queue filters">
              {modes.map((name, i) => (
                <button
                  key={name}
                  aria-pressed={mode === i}
                  onClick={() => choose(i)}
                >
                  {name} <span>{stats.lists[i].length}</span>
                </button>
              ))}
            </div>
            {choices.length ? (
              <WindowList key={key} list={choices} featured={mode === 0} />
            ) : (
              <div className="rev-empty">
                <h3>
                  {!ready.length && mode === 0
                    ? "Nothing due right now"
                    : "No topics in this view"}
                </h3>
                {stats.lists[3].length > 0 ? (
                  <button onClick={() => choose(3)}>
                    Next up · {format(stats.lists[3][0].next)}
                  </button>
                ) : (
                  <button onClick={() => pick(1)}>Browse library</button>
                )}
              </div>
            )}
          </section>
          <details className="rev-method">
            <summary>
              <Info size={15} />
              How recommendations work
            </summary>
            <p>
              Scheduled dates come first, then topics with an hour of study and
              30 days away. Earlier suggestions, longer absences, fewer
              revisions and more study time break ties. Estimates use the median
              of at least two revisions. Recent means the last 30 days.
            </p>
            <button onClick={() => open({ type: "revision-settings" })}>
              View recognition rules
            </button>
          </details>
          {!!stats.recent.length && (
            <section className="rev-recent">
              <h3>Last revised</h3>
              {stats.recent.slice(0, 3).map((k) => (
                <button
                  key={k.id}
                  className="plain"
                  onClick={() => open({ type: "knowledge", id: k.id })}
                >
                  {k.name} <small>{format(day(k.revised - 1))}</small>
                </button>
              ))}
            </section>
          )}
        </>
      ) : tab === 1 ? (
        <section className="rev-book">
          <div className="row between wrap">
            <h2>
              {filtered.length} {filtered.length === 1 ? "topic" : "topics"}
            </h2>
            <select
              aria-label="Library order"
              value={sort}
              onChange={(e) => order(e.target.value)}
            >
              {["Recent", "Name", "Most studied", "Next revision"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </div>
          <Tree
            key={key}
            list={filtered}
            names={dir.names}
            sort={sort}
            depth={0}
            expand={!!input || !!count}
          />
        </section>
      ) : (
        <Suspense fallback={<p>Reading session history…</p>}>
          <Insights list={filtered} />
        </Suspense>
      )}
    </div>
  );
}
function WindowList({
  list,
  featured = false,
}: {
  list: Knowledge[];
  featured?: boolean;
}) {
  const [offset, move] = useState(0),
    size = featured ? 8 : 20;
  const start = offset >= list.length ? 0 : offset;
  return (
    <>
      <div className="rev-list">
        {list.slice(start, start + size).map((k, i) => (
          <TopicRow key={k.id} k={k} primary={featured && i === 0} />
        ))}
      </div>
      {list.length > size && (
        <div className="row between">
          <button disabled={!start} onClick={() => move(start - size)}>
            Previous
          </button>
          <small>
            {start + 1}–{Math.min(list.length, start + size)} of {list.length}
          </small>
          <button
            disabled={start + size >= list.length}
            onClick={() => move(start + size)}
          >
            Next
          </button>
        </div>
      )}
    </>
  );
}
function TopicRow({ k, primary }: { k: Knowledge; primary: boolean }) {
  const { d, today, open } = useApp(),
    days = age(k, today),
    due = queueDate(k, today),
    exam = d.projects.find((p) => p.id === k.project);
  return (
    <div className="rev-row" data-primary={primary}>
      <button
        className="rev-info"
        onClick={() => open({ type: "knowledge", id: k.id })}
      >
        <span className="rev-name">
          <b>{k.name}</b>
          <small>
            <i style={{ background: tone(d, k.subject) }} />
            {subjectName(d, k.subject)}
            {exam && " / " + exam.name}
          </small>
        </span>
        <span>
          {duration(k.total)} studied{k.estimated && " · Estimated schedule"}
          <small>
            {format(k.lastDate)} · {days ? days + "d ago" : "Today"}
          </small>
        </span>
        <span
          className="rev-stage"
          style={{ "--stages": d.revision.days.length } as React.CSSProperties}
        >
          {k.stage < d.revision.days.length
            ? "Revision " + (k.stage + 1)
            : "Complete"}
          <span>
            {d.revision.days.map((x, i) => (
              <i key={x} data-done={i < k.stage} data-current={i === k.stage} />
            ))}
          </span>
        </span>
        <span>
          {k.archived
            ? "Archived"
            : !k.active
              ? "Inactive"
              : k.dismissed
                ? "Dismissed"
                : !k.next
                  ? "Cycle complete"
                  : (k.planned ? "Planned " : "") +
                    (due === today ? "Today" : format(due))}
          <small>
            {k.estimate ? (
              "~" + duration(k.estimate)
            ) : (
              <span title="An estimate appears after two revisions">—</span>
            )}
          </small>
        </span>
        <ChevronRight size={16} />
      </button>
      <StartReview topic={k} primary={primary} />
      {primary && neglected(k, today) && (
        <small className="rev-note">
          {duration(k.total)} of study · {days} days since your last session
        </small>
      )}
    </div>
  );
}
type TreeProps = {
  list: Knowledge[];
  names: (k: Knowledge) => string[];
  sort: string;
  depth: number;
  expand: boolean;
};
function Tree(props: TreeProps) {
  const { list, names, depth, sort } = props;
  const [limit, more] = useState(25);
  const groups = useMemo(() => {
    const map = new Map<string, Knowledge[]>();
    for (const k of list) {
      const id = [k.project, k.subject, k.parent][depth];
      const a = map.get(id) ?? [];
      a.push(k);
      map.set(id, a);
    }
    return Array.from(map, ([id, items]) => ({
      id,
      items,
      label: names(items[0])[depth],
      total: items.reduce((n, k) => n + k.total, 0),
    })).sort((a, b) => a.label.localeCompare(b.label));
  }, [list, names, depth]);
  return (
    <>
      {groups.slice(0, limit).map((group, i) => (
        <Branch
          key={group.id}
          {...props}
          expand={props.expand && i === 0}
          list={group.items}
          title={group.label}
          total={group.total}
          sort={sort}
        />
      ))}
      {limit < groups.length && (
        <button onClick={() => more(limit + 25)}>More groups</button>
      )}
    </>
  );
}
function Branch({
  title,
  total,
  ...props
}: TreeProps & { title: string; total: number }) {
  const [open, toggle] = useState(props.expand);
  const { list, depth, sort } = props;
  const sorted = useMemo(
    () =>
      depth !== 2
        ? list
        : [...list].sort((a, b) =>
            sort === "Recent"
              ? b.last - a.last
              : sort === "Most studied"
                ? b.total - a.total
                : sort === "Name"
                  ? a.name.localeCompare(b.name)
                  : byDate(a, b),
          ),
    [list, depth, sort],
  );
  return (
    <div className={"rev-branch level" + depth}>
      <button aria-expanded={open} onClick={() => toggle(!open)}>
        <ChevronRight />
        <b>{title}</b>
        <span>{list.length}</span>
        <small>{duration(total)}</small>
      </button>
      {open &&
        (depth < 2 ? (
          <Tree {...props} depth={depth + 1} />
        ) : (
          <WindowList list={sorted} />
        ))}
    </div>
  );
}
