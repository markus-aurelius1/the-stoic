import { useApp } from "./ui.tsx";
import { Achievements, Dashboard, Sections } from "./Progress.tsx";
import { Reports, useReport } from "./reports.tsx";
import { Log } from "./history.tsx";
import { Goals } from "./today.tsx";

export function ProgressPage() {
  const { page } = useApp(),
    report = useReport();
  return (
    <div className="stack progresspage">
      <Sections />
      {page === "Reports" ? (
        <Reports state={report} />
      ) : page === "Time log" ? (
        <Log />
      ) : page === "Goals" ? (
        <Goals />
      ) : page === "Achievements" ? (
        <Achievements />
      ) : (
        <Dashboard />
      )}
    </div>
  );
}
