import { useState } from "react";
import { z } from "zod";
import { ArrowDown, ArrowUp, Bookmark, Trash2 } from "lucide-react";
import { useApp, Field } from "./ui.tsx";
import { add, week, kinds } from "./model.ts";
import { usePreference } from "./usePreference.ts";

export const modules = [
  "Study history",
  "Goals & calendar",
  "Allocation",
  "Study patterns",
  "Session length",
] as const;
const measures = [
  "Days studied",
  "Daily goals",
  "Sessions",
  "Average session",
  "Daily average",
  "Longest session",
  "Total tracked",
  "Break time",
] as const;
const setting = z.object({
  range: z.enum([
    "Today",
    "Yesterday",
    "Last 7 days",
    "Last 30 days",
    "Last 90 days",
    "Week",
    "Last week",
    "Month",
    "Quarter",
    "Year",
    "All time",
    "Custom",
  ]),
  a: z.string(),
  b: z.string(),
  subject: z.string(),
  project: z.string(),
  task: z.string(),
  tag: z.string(),
  kind: z.enum(["", ...kinds]),
  style: z.enum(["Bars", "Line", "Area", "Growth"]),
  unit: z.enum(["Day", "Week", "Month", "Year"]),
  year: z.string(),
  compare: z.enum(["Previous", "Custom", "Off"]),
  priorFrom: z.string(),
  priorTo: z.string(),
  by: z.enum(["Subject", "Project", "Task"]),
  scale: z.enum(["Time", "Share", "Daily average"]),
  order: z
    .array(z.enum(modules))
    .refine(
      (x) => new Set(x).size === modules.length && x.length === modules.length,
    ),
  hidden: z.array(z.enum(modules)),
  metrics: z.array(z.enum(measures)),
  height: z.enum(["Compact", "Standard", "Tall"]),
});
export type Settings = z.infer<typeof setting>;
const saved = z.array(z.object({ name: z.string(), value: setting }));
export function useReport() {
  const { today } = useApp();
  const defaults: Settings = {
    range: "Last 30 days",
    a: week(today),
    b: today,
    subject: "",
    project: "",
    task: "",
    tag: "",
    kind: "",
    style: "Bars",
    unit: "Day",
    year: "",
    compare: "Previous",
    priorFrom: add(today, -59),
    priorTo: add(today, -30),
    by: "Subject",
    scale: "Time",
    order: [...modules],
    hidden: [],
    metrics: measures.slice(0, 4),
    height: "Standard",
  };
  const [view, set, temporary] = usePreference("report", setting, defaults);
  const [views, save, volatile] = usePreference("views", saved, []);
  const patch = (change: Partial<Settings>) =>
    set((old) => ({ ...old, ...change }));
  return {
    view,
    patch,
    views,
    save,
    defaults,
    temporary: temporary || volatile,
  };
}
export type ReportState = ReturnType<typeof useReport>;
export function Views({ state }: { state: ReportState }) {
  const { view, patch, views, save, defaults } = state,
    [name, setName] = useState(""),
    clean = name.trim(),
    [status, announce] = useState("");
  const move = (i: number, j: number) => {
    const order = view.order.slice();
    [order[i], order[j]] = [order[j], order[i]];
    patch({ order });
  };
  return (
    <section className="viewEditor screen">
      <div>
        <h2>Saved views</h2>
        <form
          className="row wrap"
          onSubmit={(e) => {
            e.preventDefault();
            if (!clean || views.some((x) => x.name === clean)) return;
            save([...views, { name: clean, value: view }]);
            announce("Saved " + clean);
            setName("");
          }}
        >
          <input
            placeholder="Name this view"
            aria-label="View name"
            maxLength={60}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button disabled={!clean || views.some((x) => x.name === clean)}>
            <Bookmark />
            Save view
          </button>
        </form>
        {views.some((x) => x.name === clean) && (
          <small>Choose another name.</small>
        )}
        {views.map((x) => (
          <div className="row between" key={x.name}>
            <button
              className="plain"
              onClick={() => {
                patch(x.value);
                announce("Opened " + x.name);
              }}
            >
              {x.name}
            </button>
            <button
              aria-label={"Remove " + x.name}
              onClick={() => {
                save(views.filter((v) => v !== x));
                announce("Removed " + x.name);
              }}
            >
              <Trash2 />
            </button>
          </div>
        ))}
        <p role="status">{status}</p>
        <button onClick={() => patch(defaults)}>
          Reset layout and filters
        </button>
        <p>
          Views and display preferences stay on this device. Relative dates roll
          forward.
        </p>
      </div>
      <div>
        <h2>Overview figures</h2>
        {measures.map((m) => (
          <label key={m}>
            <input
              type="checkbox"
              checked={view.metrics.includes(m)}
              onChange={(e) =>
                patch({
                  metrics: e.target.checked
                    ? [...view.metrics, m]
                    : view.metrics.filter((x) => x !== m),
                })
              }
            />
            {m}
          </label>
        ))}
      </div>
      <div>
        <h2>Sections</h2>
        {view.order.map((m, i) => (
          <div className="row" key={m}>
            <label className="spacer">
              <input
                type="checkbox"
                checked={!view.hidden.includes(m)}
                onChange={(e) =>
                  patch({
                    hidden: e.target.checked
                      ? view.hidden.filter((x) => x !== m)
                      : [...view.hidden, m],
                  })
                }
              />
              {m}
            </label>
            <button
              aria-label={"Move " + m + " up"}
              disabled={!i}
              onClick={() => move(i, i - 1)}
            >
              <ArrowUp />
            </button>
            <button
              aria-label={"Move " + m + " down"}
              disabled={i === view.order.length - 1}
              onClick={() => move(i, i + 1)}
            >
              <ArrowDown />
            </button>
          </div>
        ))}
        <label>
          Chart height{" "}
          <select
            value={view.height}
            onChange={(e) =>
              patch({ height: setting.shape.height.parse(e.target.value) })
            }
          >
            {setting.shape.height.options.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
      </div>
    </section>
  );
}
export function CompareControls({ state }: { state: ReportState }) {
  const { view: v, patch } = state,
    { today } = useApp();
  return (
    <div className="workpanel screen">
      <label>
        Compare with{" "}
        <select
          aria-label="Comparison period"
          value={v.compare}
          onChange={(e) =>
            patch({ compare: setting.shape.compare.parse(e.target.value) })
          }
        >
          <option value="Previous">
            {v.range === "Week"
              ? "Same weekdays last week"
              : "Previous equal span"}
          </option>
          <option>Custom</option>
          <option>Off</option>
        </select>
      </label>
      {v.compare === "Custom" && (
        <>
          <Field
            name="Compare from"
            value={v.priorFrom}
            type="date"
            max={today}
            on={(priorFrom) => patch({ priorFrom })}
          />
          <Field
            name="Compare through"
            value={v.priorTo}
            type="date"
            max={today}
            on={(priorTo) => patch({ priorTo })}
          />
        </>
      )}
    </div>
  );
}
