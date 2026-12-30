import { useMemo, useState } from "react";
import {
  activeSubjects,
  duration,
  format,
  MIN,
  subjectName,
  type Project,
} from "./model";
import { topicsFor, examSummary, outlineTasks, type Topic } from "./planning";
import { Subjects, useApp } from "./ui";
import { tone } from "./tones";

export function Preparation() {
  const { d, today, open } = useApp();
  const topics = useMemo(() => topicsFor(d, today), [d, today]);
  const exams = d.projects
    .filter((p) => !p.archived)
    .sort((a, b) => (a.exam || "z").localeCompare(b.exam || "z"));
  const [q, set] = useState("");
  const groups = useMemo(() => {
    const result = new Map<string, Topic[]>();
    for (const topic of topics) {
      const { task, exam } = topic;
      if (
        ![task.name, exam?.name, subjectName(d, task.subject)]
          .join(" ")
          .toLowerCase()
          .includes(q.trim().toLowerCase())
      )
        continue;
      const group = result.get(task.subject) ?? [];
      group.push(topic);
      result.set(task.subject, group);
    }
    return [...result];
  }, [topics, q, d]);
  return (
    <>
      <section className="rev-book">
        <div className="row between wrap">
          <h2>Exam preparation</h2>
          <button onClick={() => open({ type: "project" })}>Add exam</button>
        </div>
        {!exams.length && (
          <p>
            Add an exam to track syllabus coverage and the next reviews before
            the exam.
          </p>
        )}
        {exams.map((exam) => (
          <Exam key={exam.id} exam={exam} topics={topics} />
        ))}
      </section>
      <section className="rev-book">
        <div className="row between wrap">
          <h2>Topic heatmap</h2>
          <input
            type="search"
            aria-label="Find a topic or subject"
            placeholder="Topic, subject or exam"
            value={q}
            onChange={(e) => set(e.target.value)}
          />
        </div>
        <small>
          Colors show the current review stage. Deferring a reminder keeps the
          original due date.
        </small>
        {!groups.length && (
          <p>
            {q
              ? "No matching topics."
              : "No mapped tasks yet. Add tasks to see your subjects here."}
          </p>
        )}
        {groups.map(([subject, list]) => (
          <SubjectMap key={subject} subject={subject} list={list} />
        ))}
      </section>
    </>
  );
}
function SubjectMap({ subject, list }: { subject: string; list: Topic[] }) {
  const { d, open } = useApp();
  const [limit, more] = useState(48);
  const inactive = d.subjects.find((s) => s.id === subject)?.inactive;
  return (
    <div className="topic-group">
      <h3>
        <i style={{ background: tone(d, subject) }} />
        {subjectName(d, subject)}{" "}
        <small>
          {list.length} topics{inactive ? " · Revision off" : ""}
        </small>
      </h3>
      <div className="topic-grid">
        {list.slice(0, limit).map(({ task, k, state, exam }) => (
          <button
            key={task.id}
            data-state={state}
            onClick={() =>
              open(
                k ? { type: "knowledge", id: k.id } : { type: "unseen", task },
              )
            }
          >
            <b>{task.name}</b>
            <small>
              {state}
              {k?.active && k.suggested ? " · " + format(k.suggested) : ""}
            </small>
            {exam && <small>{exam.name}</small>}
          </button>
        ))}
      </div>
      {list.length > limit && (
        <button onClick={() => more(limit + 48)}>More topics</button>
      )}
    </div>
  );
}
function Exam({ exam, topics }: { exam: Project; topics: Topic[] }) {
  const { d, open, save, today } = useApp();
  const s = useMemo(
    () => examSummary(exam, topics, today),
    [exam, topics, today],
  );
  const [outline, write] = useState(""),
    [subject, pick] = useState(
      activeSubjects(d).find((x) => x.project === exam.id)?.id || "",
    );
  const rows = useMemo(
    () => outlineTasks(outline, subject, exam.id),
    [outline, subject, exam.id],
  );
  const [expanded, toggle] = useState(false);
  const countdown =
    s.days === null
      ? "Set date"
      : s.days < 0
        ? "Ended"
        : s.days === 0
          ? "Today"
          : s.days === 1
            ? "Tomorrow"
            : s.days + " days left";
  return (
    <article className="exam-line">
      <div className="row between wrap">
        <h3>{exam.name}</h3>
        <button
          className="plain"
          onClick={() => open({ type: "project", project: exam })}
        >
          {exam.exam && format(exam.exam) + " · "}
          {countdown}
        </button>
      </div>
      {s.count ? (
        <div className="rev-ledger">
          <div>
            <b>
              {s.studied} / {s.count}
            </b>
            <small>Studied</small>
          </div>
          <div>
            <b>
              {s.revised} / {s.count}
            </b>
            <small>Reviewed</small>
          </div>
          <div>
            <b>{s.overdue}</b>
            <small>Overdue</small>
          </div>
          <div>
            <b>~{duration(s.minutes * MIN)}</b>
            <small>Remaining{s.fallback ? " · fallback included" : ""}</small>
          </div>
        </div>
      ) : (
        <p>No mapped leaf topics. Coverage unavailable.</p>
      )}
      <small>
        {s.incomplete && "Mapping incomplete. "}
        {s.count > 0 && (
          <>
            Based on mapped leaf topics only. Work includes{" "}
            {s.count - s.studied} unseen and {s.reviews} next reviews
            {exam.exam ? " due by the exam" : ""}. Reviewed means at least one
            stage in this cycle.
          </>
        )}
      </small>
      <details onToggle={(e) => toggle(e.currentTarget.open)}>
        <summary>Map topics or paste syllabus</summary>
        {expanded && (
          <div className="rev-book">
            <label>
              Link an existing topic
              <select
                value=""
                onChange={(e) => {
                  const id = e.target.value;
                  if (id)
                    void save((v) => {
                      v.tasks.find((t) => t.id === id)!.project = exam.id;
                    }, "Topic mapped");
                }}
              >
                <option value="">Choose a task…</option>
                {topics
                  .filter((x) => x.leaf && !x.exam)
                  .map(({ task: t }) => (
                    <option key={t.id} value={t.id}>
                      {subjectName(d, t.subject)} / {t.name}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Subject for new tasks
              <Subjects value={subject} pick={pick} />
            </label>
            <label>
              Paste syllabus
              <textarea
                rows={5}
                placeholder={"Algebra\n  Linear equations\n  Matrices"}
                value={outline}
                onChange={(e) => write(e.target.value)}
              />
            </label>
            <small>
              Each line creates a new task. Indent to add children. Only leaves
              count toward coverage.
            </small>
            <button
              disabled={!rows.length}
              onClick={async () => {
                if (
                  await save((v) => {
                    const existing = new Set(v.tasks.map((x) => x.id));
                    if (rows.some((t) => existing.has(t.id)))
                      throw Error("Already added.");
                    v.tasks.push(...rows);
                  }, "Syllabus added")
                )
                  write("");
              }}
            >
              Add {rows.length} tasks
            </button>
          </div>
        )}
      </details>
    </article>
  );
}
