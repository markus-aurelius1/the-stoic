import { useMemo, useState, useRef } from "react";
import { ArrowUpRight, ChevronRight, X, NotebookTabs } from "lucide-react";
import { groups, noPaper, studyHierarchy, workTime } from "./analysis";
import {
  count,
  daily,
  duration,
  format,
  HOUR,
  subjectName,
  taskName,
  type Entry,
} from "./model";
import { useApp } from "./ui";
import { navigate, subjectColor } from "./Charts";
import type { ReportState } from "./ReportControls";
import { DurationFigure } from "./ReportFigures";

export function StudyScope({ state }: { state: ReportState }) {
  const { d, rows, open } = useApp(),
    {
      view: { subject, project, paper },
      patch,
    } = state;
  const scope = useMemo(
    () => studyHierarchy(d, rows, project, paper),
    [d, rows, project, paper],
  );
  return (
    <div className="studyScope">
      <select
        aria-label="Report project"
        title="Exam or project"
        value={project}
        onChange={(e) =>
          patch({ project: e.target.value, paper: "", subject: "" })
        }
      >
        <option value="">All exams &amp; projects</option>
        {d.projects.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
      <ChevronRight />
      <select
        aria-label="Paper"
        value={paper}
        onChange={(e) => patch({ paper: e.target.value, subject: "" })}
      >
        <option value="">All papers</option>
        {scope.papers.filter(Boolean).map((p) => (
          <option key={p}>{p}</option>
        ))}
        {scope.papers.includes("") && <option value={noPaper}>No paper</option>}
        {paper && paper !== noPaper && !scope.papers.includes(paper) && (
          <option value={paper}>{paper} (unavailable)</option>
        )}
      </select>
      <ChevronRight />
      <select
        aria-label="Subject"
        value={subject}
        onChange={(e) => patch({ subject: e.target.value })}
      >
        <option value="">All subjects</option>
        {scope.subjects.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
            {s.archived ? " (archived)" : ""}
          </option>
        ))}
        {subject && !scope.subjects.some((s) => s.id === subject) && (
          <option value={subject}>
            {subjectName(d, subject)} (unavailable)
          </option>
        )}
      </select>
      <button
        className="icon"
        aria-label="Manage subjects and papers"
        data-tip="Assign papers in subject settings"
        onClick={() => open({ type: "library" })}
      >
        <NotebookTabs />
      </button>
    </div>
  );
}

function fraction(n: number, sum: number) {
  const p = (100 * n) / sum;
  return p < 0.1
    ? "<0.1%"
    : p > 99.9 && n < sum
      ? ">99.9%"
      : Number(p.toFixed(1)) + "%";
}

export function SubjectDistribution({
  rows,
  activity,
  state,
}: {
  rows: Entry[];
  activity: string;
  state: ReportState;
}) {
  const { d, open } = useApp();
  const lastTrigger = useRef<HTMLElement | SVGElement | null>(null);
  const [hover, inspect] = useState<string>(),
    [selected, select] = useState<string>();
  const { slices, sum } = useMemo(() => {
    const parts = groups(rows, (x) => x.subject).filter((x) => x.n > 0);
    const sum = parts.reduce((n, p) => n + p.n, 0);
    let offset = 0;
    const slices = parts.map((p) => {
      const name = subjectName(d, p.key),
        color = subjectColor(d, p.key);
      const size = (100 * p.n) / sum,
        start = offset;
      offset += size;
      const percent = fraction(p.n, sum),
        sessions = count(p.items);
      const paper = d.subjects.find((s) => s.id === p.key)?.paper;
      const label = [
        name,
        paper,
        workTime(p.n),
        (p.n / HOUR < 0.001 ? "<0.001" : Number((p.n / HOUR).toFixed(3))) +
          " h",
        percent,
        sessions + (sessions === 1 ? " session" : " sessions"),
      ]
        .filter(Boolean)
        .join(" · ");
      return {
        ...p,
        name,
        color,
        size,
        start,
        percent,
        sessions,
        label,
        paper,
      };
    });
    return { slices, sum };
  }, [d, rows]);
  const detail = slices.find((x) => x.key === selected);
  const active = slices.find((x) => x.key === hover) ?? detail;
  const stats = useMemo(() => {
    if (!detail) return;
    const tasks = groups(detail.items, (e) => e.task);
    const days = Object.keys(daily(detail.items)).sort();
    return {
      longest: groups(detail.items, (e) => e.group)[0].n,
      days,
      last: days.at(-1)!,
      tasks,
    };
  }, [detail]);
  function toggle(id: string, node: HTMLElement | SVGElement) {
    lastTrigger.current = node;
    select(selected === id ? undefined : id);
  }
  return (
    <section
      className="atlas"
      aria-labelledby="allocationTitle"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          inspect(undefined);
          select(undefined);
        }
      }}
    >
      <div className="row between wrap">
        <h2 id="allocationTitle">
          {activity === "Focus"
            ? "Subject time distribution"
            : activity + " by subject"}
        </h2>
        <small>
          {slices.length} {slices.length === 1 ? "subject" : "subjects"} ·{" "}
          {workTime(sum)}
        </small>
      </div>
      <div
        className="atlasBody"
        onPointerLeave={() => inspect(undefined)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) inspect(undefined);
        }}
      >
        <div className="wheel">
          <svg
            viewBox="-130 -130 260 260"
            role="group"
            aria-label="Time by subject"
            onKeyDown={navigate}
          >
            <circle
              r="121"
              fill="none"
              stroke="var(--fill)"
              strokeWidth="4"
              strokeDasharray=".65 5.685"
              opacity=".64"
            />
            <circle r="94" fill="none" stroke="var(--well)" strokeWidth="33" />
            {slices.map((p, i) => {
              const gap =
                slices.length === 1 ? 0 : Math.min(0.38, p.size * 0.09);
              return (
                <circle
                  className="hit sector"
                  key={p.key}
                  role="button"
                  aria-label={p.label}
                  data-tip={p.label}
                  aria-pressed={p === detail}
                  data-active={p === active || undefined}
                  tabIndex={i === 0 ? 0 : -1}
                  transform="rotate(-90)"
                  r="94"
                  fill="none"
                  stroke={p.color}
                  pathLength="100"
                  strokeDasharray={p.size - gap + " 100"}
                  strokeDashoffset={-p.start - gap / 2}
                  onFocus={() => inspect(p.key)}
                  onPointerEnter={() => inspect(p.key)}
                  onPointerLeave={() => inspect(undefined)}
                  onClick={(e) => toggle(p.key, e.currentTarget)}
                />
              );
            })}
          </svg>
          <div className="wheelReadout">
            <small className="truncate">{active?.name ?? activity}</small>
            <strong>
              <span hidden={!!active}>
                <DurationFigure value={sum} />
              </span>
              {active && duration(active.n)}
            </strong>
            <small>
              {active
                ? active.percent
                : sum
                  ? (sum / HOUR).toFixed(2) + " h"
                  : "No time"}
            </small>
          </div>
        </div>
        {slices.length ? (
          <div className="wheelIndex">
            {slices.map((p) => (
              <button
                key={p.key}
                data-active={p === active || undefined}
                aria-description={p.label}
                aria-pressed={p === detail}
                data-tip={p.label}
                onFocus={() => inspect(p.key)}
                onPointerEnter={() => inspect(p.key)}
                onPointerLeave={() => inspect(undefined)}
                onClick={(e) => toggle(p.key, e.currentTarget)}
              >
                <i style={{ background: p.color }} />
                <span className="truncate">{p.name}</span>
                <b>{duration(p.n)}</b>
                <small>{p.percent}</small>
                <ChevronRight />
              </button>
            ))}
          </div>
        ) : (
          <div>
            <h3>No matching time</h3>
            <p>Choose another period or filter.</p>
          </div>
        )}
      </div>
      {detail && stats && (
        <div className="atlasDetail" key={detail.key} aria-live="polite">
          <div className="row between wrap">
            <h3>
              {detail.name} {detail.paper && <small> · {detail.paper}</small>}
            </h3>
            <button
              className="icon"
              aria-label="Close subject statistics"
              onClick={() => {
                select(undefined);
                lastTrigger.current?.focus();
              }}
            >
              <X />
            </button>
          </div>
          <dl>
            {[
              ["Time", workTime(detail.n)],
              ["Sessions", detail.sessions],
              ["Active dates", stats.days.length],
              ["Average", duration(detail.n / detail.sessions)],
              ["Longest", duration(stats.longest)],
              [
                "Last studied",
                format(stats.last, {
                  year: "numeric",
                  month: "short",
                  day: "numeric",
                }),
              ],
            ].map(([name, value]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <div className="row wrap">
            <button
              onClick={() =>
                open({
                  type: "sessions",
                  rows: detail.items,
                  text: detail.name,
                })
              }
            >
              View sessions <ArrowUpRight />
            </button>
            {detail.key && detail.key !== state.view.subject && (
              <button onClick={() => state.patch({ subject: detail.key })}>
                Filter report
              </button>
            )}
            <details>
              <summary>Tasks ({stats.tasks.length})</summary>
              {stats.tasks.map((t) => (
                <button
                  key={t.key}
                  onClick={() =>
                    open({
                      type: "sessions",
                      rows: t.items,
                      text: taskName(d, t.key) || "Unassigned",
                    })
                  }
                >
                  {taskName(d, t.key) || "Unassigned"} · {duration(t.n)}
                </button>
              ))}
            </details>
          </div>
        </div>
      )}
    </section>
  );
}
