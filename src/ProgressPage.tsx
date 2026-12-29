import { useEffect, useRef } from "react";
import { useApp } from "./ui.tsx";
import { Achievements, Dashboard, Sections } from "./Progress.tsx";
import { useReport } from "./ReportControls.tsx";
import { lazy, Suspense } from "react";
const Reports = lazy(() => import("./reports.tsx"));
import { Log } from "./history.tsx";
import { Goals } from "./today.tsx";
import "./Journal.css";
import { ProgressRevision } from "./RevisionControls";

export function ProgressPage() {
  const { page } = useApp(),
    report = useReport();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = ref.current!;
    let pin: string | undefined;
    const subject = (e: Event) =>
      e.target instanceof Element
        ? e.target.closest<HTMLElement>("[data-subject]")?.dataset.subject
        : undefined;
    let active: string | undefined;
    function show(id?: string) {
      if (active === id) return;
      active = id;
      root.querySelectorAll<HTMLElement>("[data-subject]").forEach((el) => {
        el.toggleAttribute(
          "data-faded",
          id !== undefined && el.dataset.subject !== id,
        );
      });
    }
    function hover(e: Event) {
      if (pin === undefined) show(subject(e));
    }
    function clear() {
      show(pin);
    }
    function click(e: Event) {
      if (!(e.target instanceof Element && e.target.closest(".legend"))) return;
      const id = subject(e);
      if (id !== undefined) {
        pin = pin === id ? undefined : id;
        show(pin);
      }
    }
    function keys(e: KeyboardEvent) {
      if (e.key === "Escape") {
        pin = undefined;
        clear();
      }
      if (
        e.target instanceof HTMLElement &&
        e.target.closest(
          ".heat,.goaldays,.dotgrid,.legend,.habitdays,.slices",
        ) &&
        e.key.startsWith("Arrow")
      ) {
        const a = Array.from(
          e.target
            .closest(".heat,.goaldays,.dotgrid,.legend,.habitdays,.slices")!
            .querySelectorAll<HTMLButtonElement>("button:not(:disabled)"),
        );
        e.preventDefault();
        const vertical = ["ArrowUp", "ArrowDown"].includes(e.key),
          year = e.target.closest(".year"),
          hours = e.target.closest(".hours");
        const stride =
          year && !vertical
            ? 7
            : hours && vertical
              ? hours.firstElementChild!.querySelectorAll("button").length
              : 1;
        const next =
          a[
            a.indexOf(e.target as HTMLButtonElement) +
              stride * (["ArrowLeft", "ArrowUp"].includes(e.key) ? -1 : 1)
          ];
        if (next) {
          if (year || hours) {
            e.target.tabIndex = -1;
            next.tabIndex = 0;
          }
          next.focus();
        }
      }
    }
    root.addEventListener("pointerover", hover);
    root.addEventListener("focusin", hover);
    root.addEventListener("pointerleave", clear);
    root.addEventListener("focusout", clear);
    root.addEventListener("click", click);
    window.addEventListener("keydown", keys);
    return () => {
      pin = undefined;
      clear();
      root.removeEventListener("pointerover", hover);
      root.removeEventListener("focusin", hover);
      root.removeEventListener("pointerleave", clear);
      root.removeEventListener("focusout", clear);
      root.removeEventListener("click", click);
      window.removeEventListener("keydown", keys);
    };
  }, [page]);
  return (
    <div ref={ref} className="stack progresspage">
      <Sections />
      {page === "Reports" ? (
        <Suspense
          fallback={
            <section role="status" className="reportLoading">
              <h1>Analytics</h1>
              <p>Preparing your study history…</p>
            </section>
          }
        >
          <Reports state={report} />
        </Suspense>
      ) : page === "Time log" ? (
        <Log />
      ) : page === "Goals" ? (
        <Goals />
      ) : page === "Achievements" ? (
        <Achievements />
      ) : (
        <>
          <ProgressRevision />
          <Dashboard />
        </>
      )}
    </div>
  );
}
