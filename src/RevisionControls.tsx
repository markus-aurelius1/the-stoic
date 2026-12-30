import { useMemo, useState } from "react";
import { BookOpenCheck, Play, Undo2 } from "lucide-react";
import { Check, Dialog, Field, useApp } from "./ui";
import {
  activeSubjects,
  add,
  blank,
  day,
  defaults,
  duration,
  format,
  subjectName,
  time,
  type Subject,
} from "./model";
import {
  correct,
  recordReview,
  indexFor,
  schedule,
  setReview,
  type Knowledge,
} from "./revision";

const dateLabel = (date: string) =>
  date
    ? format(date, { year: "numeric", month: "short", day: "numeric" })
    : "—";

export function SubjectSwitch({ subject: s }: { subject: Subject }) {
  const { save } = useApp();
  return (
    <button
      type="button"
      className="rev-switch"
      role="switch"
      aria-checked={!s.inactive}
      aria-label={
        (s.inactive ? "Inactive" : "Active") + " for revision · " + s.name
      }
      onClick={() =>
        save((v) => {
          const row = v.subjects.find((x) => x.id === s.id)!;
          row.inactive = !row.inactive;
        }, "Revision subjects updated")
      }
    >
      <i />
      {s.inactive ? "Inactive" : "Active"}
    </button>
  );
}
export function RevisionSettings() {
  const { d, save, open, toast } = useApp();
  const [text, set] = useState(d.revision.days.join(", ")),
    [at, remind] = useState(d.revision.reminder);
  return (
    <Dialog name="Revision settings">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const days = text
            .trim()
            .split(/[\s,]+/)
            .map(Number);
          if (
            days.length > 32 ||
            days.some(
              (x, i) =>
                !Number.isInteger(x) ||
                x <= 0 ||
                x > 3650 ||
                (i > 0 && x <= days[i - 1]),
            )
          )
            return toast(
              "Enter up to 32 increasing whole days between 1 and 3650.",
            );
          if (
            await save((v) => {
              schedule(v, days);
              v.revision.reminder = at;
            }, "Revision settings saved")
          )
            open(null);
        }}
      >
        <Field
          name="Milestones in days from first study"
          value={text}
          on={set}
          required
        />
        <div className="row wrap">
          <button type="button" onClick={() => set(defaults.join(", "))}>
            Default
          </button>
          <button
            type="button"
            onClick={() => set([...defaults, 60, 90, 180].join(", "))}
          >
            Extend to 180 days
          </button>
        </div>
        <small>
          Late reviews shift the remaining dates by the delay. An early review
          keeps the original dates. Changes apply to the next suggestion.
        </small>
        <Check
          name="Daily summary while The Stoic is open"
          value={!!at}
          on={(on) => remind(on ? "09:00" : "")}
        />
        {at && <Field name="Summary time" value={at} type="time" on={remind} />}
        <details>
          <summary>How sessions count</summary>
          <p>
            One minute of saved task focus opens a topic. On a later local day,
            finish a revision timer or mark a review manually to advance once.
            Ordinary focus adds time only. Again keeps the same stage for
            tomorrow. Defer only hides the suggestion until the chosen day.
          </p>
        </details>
        <button className="primary">Save settings</button>
      </form>
    </Dialog>
  );
}
export function SubjectsDialog() {
  const { d, save, today } = useApp();
  const subjects = activeSubjects(d);
  const inactive = new Set(subjects.filter((s) => s.inactive).map((s) => s.id));
  const counts = new Map<
    string,
    { topics: number; sessions: number; due: number }
  >();
  for (const k of d.knowledge) {
    if (k.archived) continue;
    const c = counts.get(k.subject) ?? { topics: 0, sessions: 0, due: 0 };
    c.topics++;
    c.sessions += k.count;
    if (k.next && k.next <= today) c.due++;
    counts.set(k.subject, c);
  }
  const preview = Array.from(inactive, (id) => counts.get(id));
  return (
    <Dialog name="Revision subjects">
      <p>Inactive subjects stay in your library and historical reports.</p>
      {inactive.size > 0 && (
        <div className="rev-book">
          <p>
            Activating {inactive.size} subjects will include{" "}
            {preview.reduce((n, c) => n + (c?.topics ?? 0), 0)} studied topics
            and {preview.reduce((n, c) => n + (c?.due ?? 0), 0)} reviews due.
            Reminders use one daily summary.
          </p>
          <button
            onClick={() =>
              save((v) => {
                for (const s of v.subjects)
                  if (inactive.has(s.id)) s.inactive = false;
              }, "Revision subjects activated")
            }
          >
            Activate all
          </button>
        </div>
      )}
      {subjects.map((s) => (
        <div key={s.id} className="row between line">
          <div>
            <b>{s.name}</b>
            <br />
            <small>
              {counts.get(s.id)?.sessions ?? 0} linked sessions ·{" "}
              {counts.get(s.id)?.due ?? 0} due
            </small>
          </div>
          <SubjectSwitch subject={s} />
        </div>
      ))}
    </Dialog>
  );
}
export function StartReview({
  topic: k,
  primary = false,
}: {
  topic: Knowledge;
  primary?: boolean;
}) {
  const { d, start, toast, today } = useApp();
  if (!k.active || !k.suggested || k.anchorDate >= today) return null;
  return (
    <button
      className={primary ? "primary" : "rev-start"}
      aria-label={"Revise " + k.name}
      onClick={() => {
        if (d.timer)
          return toast("Finish the current timer before starting a revision.");
        start(
          {
            ...blank,
            task: k.task,
            subject: k.subject,
            project: k.project,
            tags: k.tags,
            round: 1,
          },
          true,
        );
      }}
    >
      <Play size={15} />
      Revise
    </button>
  );
}
export function TopicDialog({ id }: { id: string }) {
  const { d, open, today, save } = useApp();
  const { k, related, decisions, task } = useMemo(() => {
    const k = d.knowledge.find((x) => x.id === id);
    if (!k) return { k: null };
    const task = d.tasks.find((t) => t.id === k.task);
    const index = indexFor(d, today);
    const anchors = new Set(k.history.map((v) => v.group));
    return {
      k,
      task,
      decisions: task?.review?.log?.filter((x) => anchors.has(x.anchor)) ?? [],
      related: d.knowledge.filter(
        (x) =>
          x.id !== id &&
          (index.byTask.get(k.parent) === x ||
            index.byTask.get(x.parent) === k),
      ),
    };
  }, [d, id, today]);
  const [limit, more] = useState(30),
    [plan, choose] = useState(
      k?.planned || (k && k.anchorDate >= today ? add(k.anchorDate, 1) : today),
    );
  if (!k)
    return (
      <Dialog name="Learning history">No saved sessions remaining.</Dialog>
    );
  const index = indexFor(d, today);
  const set = (prefs: Parameters<typeof setReview>[2]) =>
    save((v) => setReview(v, k, prefs), "Revision updated");
  const action = (kind: Parameters<typeof recordReview>[2]) =>
    save(
      (v) => recordReview(v, k, kind),
      kind === "Restart"
        ? "Cycle restarted"
        : kind === "Again"
          ? "Try again tomorrow"
          : "Review saved without time",
    );
  const perWeek =
    k.count /
    Math.max(
      1,
      (Date.parse(today) - Date.parse(day(k.first)) + 86400000) / 604800000,
    );
  return (
    <Dialog wide name={k.name}>
      <div className="rev-detail">
        <div className="row between wrap">
          <span>
            {[
              subjectName(d, k.subject),
              d.projects.find((x) => x.id === k.project)?.name,
              k.tags,
            ]
              .filter(Boolean)
              .join(" / ")}
          </span>
          <StartReview topic={k} primary />
        </div>
        <div className="rev-ledger">
          {[
            [duration(k.total), "Total focus"],
            [duration(k.learning), "Learning"],
            [duration(k.revision), "Revising"],
            [k.count, "Sessions"],
            [perWeek.toFixed(1), "Per week"],
          ].map(([n, l]) => (
            <div key={l}>
              <b>{n}</b>
              <small>{l}</small>
            </div>
          ))}
        </div>
        <div className="rev-split">
          <i style={{ width: (100 * k.learning) / k.total + "%" }} />
        </div>
        <div className="row between wrap">
          <h3>
            {k.events.length} {k.events.length === 1 ? "revision" : "revisions"}
          </h3>
          <span>
            {k.dismissed
              ? "Dismissed"
              : k.next
                ? (k.planned ? "Scheduled · " : "Next suggestion · ") +
                  dateLabel(k.next)
                : "Schedule complete"}
          </span>
        </div>
        {k.estimated && (
          <small>
            Estimated from linked history. Only explicit reviews advance the
            cycle. Correct a session below or restart from today.
          </small>
        )}
        {k.active && (
          <div className="row wrap">
            {k.suggested && k.anchorDate < today && (
              <>
                <button disabled={!!d.timer} onClick={() => action("Reviewed")}>
                  Mark reviewed
                </button>
                <button disabled={!!d.timer} onClick={() => action("Again")}>
                  Again tomorrow
                </button>
                <small>Manual reviews add no time.</small>
              </>
            )}
            {(!k.suggested || k.estimated) && (
              <button disabled={!!d.timer} onClick={() => action("Restart")}>
                Restart cycle
              </button>
            )}
            {k.suggested && k.anchorDate >= today && (
              <small>
                One stage per day. Next review on {dateLabel(k.suggested)}.
              </small>
            )}
            {k.next && k.next !== k.suggested && (
              <small>Original due date · {dateLabel(k.suggested)}</small>
            )}
          </div>
        )}
        <div className="row wrap">
          {k.active && k.next && (
            <button
              onClick={() =>
                set({ defer: add(k.next > today ? k.next : today, 1) })
              }
            >
              Defer a day
            </button>
          )}
          {k.active && k.next && (
            <button onClick={() => set({ dismissed: k.anchor })}>
              Dismiss
            </button>
          )}
          {(k.dismissed || k.planned || (k.next && k.next !== k.suggested)) && (
            <button onClick={() => set({ archived: k.archived })}>
              <Undo2 />
              Reset suggestion
            </button>
          )}
          {task?.archived ? (
            <small>Task archived</small>
          ) : (
            <button onClick={() => set({ archived: !k.archived })}>
              {k.archived ? "Unarchive topic" : "Archive topic"}
            </button>
          )}
        </div>
        {k.active && k.suggested && (
          <details>
            <summary>
              {k.planned
                ? "Scheduled for " + dateLabel(k.planned)
                : "Schedule a revision"}
            </summary>
            <form
              className="rev-plan"
              onSubmit={(e) => {
                e.preventDefault();
                void set({ planned: plan });
              }}
            >
              <input
                aria-label="Revision date"
                type="date"
                min={k.anchorDate >= today ? add(k.anchorDate, 1) : today}
                value={plan}
                required
                onChange={(e) => choose(e.target.value)}
              />
              <button>Schedule</button>
            </form>
            <small>
              Shown in Revision and Calendar. This leaves task totals unchanged.
            </small>
          </details>
        )}
        {(k.parent || related.length > 0) && (
          <div className="row wrap">
            <small>Related topics</small>
            {k.parent && !index.byTask.has(k.parent) && (
              <span>{d.tasks.find((t) => t.id === k.parent)?.name}</span>
            )}
            {related.map((x) => (
              <button
                className="plain"
                key={x.id}
                onClick={() => open({ type: "knowledge", id: x.id })}
              >
                {index.byTask.get(k.parent) === x ? "Parent · " : "Child · "}
                {x.name}
              </button>
            ))}
          </div>
        )}
        {(decisions.length > 0 ||
          d.revision.changes.some((x) => x.at >= k.first)) && (
          <details>
            <summary>Schedule history</summary>
            {decisions.map((x, i) => (
              <p key={i}>
                {dateLabel(day(x.at))} · {x.action}
                {x.date && " to " + dateLabel(x.date)}
              </p>
            ))}
            {d.revision.changes.map(
              (x, i) =>
                x.at >= k.first && (
                  <p key={i}>
                    {dateLabel(day(x.at))} · Milestones changed from{" "}
                    {x.before.join(", ")} to{" "}
                    {(
                      d.revision.changes[i + 1]?.before ?? d.revision.days
                    ).join(", ")}{" "}
                    days
                  </p>
                ),
            )}
          </details>
        )}
        <div className="row wrap between">
          <h3>Study timeline</h3>
          <small>Initial learning · {duration(k.initial)}</small>
        </div>
        <div className="rev-trail">
          {k.next && (
            <div className="rev-future">
              <b>{dateLabel(k.next)}</b> {k.planned ? "Scheduled" : "Suggested"}{" "}
              revision
            </div>
          )}
          {k.history
            .slice(-limit)
            .reverse()
            .map((v) => (
              <details key={v.group} data-revised={v.revision}>
                <summary>
                  <span>{dateLabel(v.date)}</span>
                  <b>{v.kind}</b>{" "}
                  <span>{v.ms ? duration(v.ms) : "No time added"}</span>
                  <small>
                    {v.source}
                    {v.revision && " · " + v.gap + "d gap"}
                  </small>
                </summary>
                {v.ms > 0 && (
                  <p>
                    {dateLabel(day(v.start))} at {time(v.start)} – {time(v.end)}{" "}
                    · {v.ids.length}{" "}
                    {v.ids.length === 1 ? "segment" : "segments"}
                    {v.due && " · Suggested " + dateLabel(v.due)}
                    {v.next && " · Next " + dateLabel(v.next)}
                  </p>
                )}
                <div className="row wrap">
                  {v.source === "Manual" && (
                    <button
                      onClick={() =>
                        save((d) => {
                          for (const t of d.tasks)
                            if (k.members.includes(t.id) && t.review?.actions)
                              t.review.actions = t.review.actions.filter(
                                (x) => x.id !== v.group,
                              );
                        }, "Manual action removed")
                      }
                    >
                      Remove manual action
                    </button>
                  )}
                  {v.revision && v.ms > 0 && (
                    <button
                      onClick={() =>
                        save((d) => {
                          for (const e of d.entries)
                            if (v.ids.includes(e.id))
                              e.again = v.kind !== "Again";
                        }, "Recall updated")
                      }
                    >
                      {v.kind === "Again"
                        ? "Count as reviewed"
                        : "Again tomorrow"}
                    </button>
                  )}
                  {v !== k.history[0] && v.ms > 0 && (
                    <>
                      <button
                        onClick={() =>
                          save(
                            (d) =>
                              correct(
                                d,
                                v,
                                v.revision ? "learning" : "revision",
                              ),
                            "Session updated",
                          )
                        }
                        disabled={
                          !v.revision &&
                          (!v.gap ||
                            (day(v.start) !== v.date &&
                              day(v.start) <= add(v.date, -v.gap)))
                        }
                      >
                        {v.revision ? "Mark as learning" : "Mark as revision"}
                      </button>
                      {["Explicit", "Learning override"].includes(v.source) && (
                        <button
                          onClick={() =>
                            save(
                              (d) => correct(d, v, "auto"),
                              "Automatic classification restored",
                            )
                          }
                        >
                          Use automatic
                        </button>
                      )}
                    </>
                  )}
                  {v.ids.map((id, i) => (
                    <button
                      key={id}
                      onClick={() =>
                        open({
                          type: "entry",
                          entry: d.entries.find((e) => e.id === id),
                        })
                      }
                    >
                      Edit {v.ids.length > 1 ? "segment " + (i + 1) : "session"}
                    </button>
                  ))}
                </div>
              </details>
            ))}
        </div>
        {limit < k.history.length && (
          <button onClick={() => more(limit + 30)}>Earlier sessions</button>
        )}
      </div>
    </Dialog>
  );
}
export function ProgressRevision() {
  const { d, today, go } = useApp(),
    { active, ready, coverage, revised } = indexFor(d, today);
  if (!active.length) return null;
  return (
    <button className="rev-progress" onClick={() => go("Revision")}>
      <BookOpenCheck />
      <b>Revision</b>
      <span>
        {revised} of {active.length} topics revisited
      </span>
      {coverage.eligible > 0 && <span>{coverage.label} on time</span>}
      <b>{ready.length} ready</b>
    </button>
  );
}
export function CalendarReviews({
  from,
  to,
  show,
  subject,
}: {
  from: string;
  to: string;
  show: boolean;
  subject: string;
}) {
  const { d, today, open } = useApp();
  const list = useMemo(
    () =>
      indexFor(d, today)
        .queue.filter(
          (k) =>
            (show || k.planned) &&
            k.next >= from &&
            k.next <= to &&
            (!subject || k.subject === subject),
        )
        .sort((a, b) => a.next.localeCompare(b.next)),
    [d, today, show, from, to, subject],
  );
  const [limit, more] = useState(8);
  if (!list.length) return null;
  return (
    <section className="rev-calendar" aria-label="Revision outlook">
      <BookOpenCheck size={16} />
      Revision
      {list.slice(0, limit).map((k) => (
        <button
          key={k.id}
          data-plan={!!k.planned}
          onClick={() => open({ type: "knowledge", id: k.id })}
        >
          {format(k.next)} · {k.name} · {k.planned ? "Scheduled" : "Suggested"}
        </button>
      ))}
      {limit < list.length && (
        <button onClick={() => more(limit + 20)}>
          +{list.length - limit} more
        </button>
      )}
    </section>
  );
}
