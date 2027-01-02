import { useState, useMemo } from "react";
import {
  daily,
  dates,
  format,
  total,
  subjectName,
  count,
  type Entry,
} from "./model";
import { groups, workTime } from "./analysis";
import { useApp, Tabs } from "./ui";

// Compact date lookup outside Calendar. Preserve day drill-downs and subject totals.
export function DateIndex({
  rows,
  year,
  from = year + "-01-01",
  to = year + "-12-31",
  ranked = false,
}: {
  rows: Entry[];
  year: string;
  from?: string;
  to?: string;
  ranked?: boolean;
}) {
  const { d, open, today } = useApp(),
    [mode, pick] = useState("Total");
  const days = useMemo(() => {
    const map = daily(rows);
    const samples = dates(
      from.startsWith(year) ? from : year + "-01-01",
      to.startsWith(year) ? to : year + "-12-31",
    )
      .filter((k) => k <= today)
      .map((k) => {
        const r = map[k] ?? [];
        return { k, r, n: total(r) };
      });
    if (ranked) samples.sort((a, b) => b.n - a.n || b.k.localeCompare(a.k));
    return samples;
  }, [rows, year, from, to, today, ranked]);
  return (
    <details className="dateIndex" key={year + from + to}>
      <summary>
        {days.filter((x) => x.n > 0).length} active dates
        {days.length && ranked ? " · Peak " + workTime(days[0].n) : ""}
      </summary>
      <Tabs options={["Total", "Subjects"]} value={mode} pick={pick} />
      <div>
        {days.map(({ k, n, r }) => (
          <button
            key={k}
            onClick={() =>
              open({ type: "sessions", date: k, rows: r, text: format(k) })
            }
          >
            <span>
              {format(k, { weekday: "short", month: "short", day: "numeric" })}
            </span>
            <small>
              {mode === "Total"
                ? count(r) + " sessions"
                : groups(r, (e) => e.subject)
                    .map((s) => subjectName(d, s.key) + " " + workTime(s.n))
                    .join(" · ")}
            </small>
            <b>{workTime(n)}</b>
          </button>
        ))}
      </div>
    </details>
  );
}
