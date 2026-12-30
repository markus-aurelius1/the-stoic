import { useEffect, useEffectEvent, useMemo, useState } from "react";
import { type Data, type Entry, type Task, themes, time } from "./model.ts";
import { desktopBridge } from "./miniState.ts";
import { dayPlan } from "./planning.ts";
import { widgetSummary } from "./progress.ts";

export function useAgenda(
  d: Data,
  rows: Entry[],
  today: string,
  now: number,
  navigate: (action: string, task?: Task) => void,
) {
  const [mode, setMode] = useState("");
  const next = useMemo(
    () => (mode ? dayPlan(d, now).next : undefined),
    [!!mode, d, Math.floor(now / 60000)],
  );
  const receive = useEffectEvent(({ data }: MessageEvent) => {
    if (typeof data !== "string" || !data.startsWith("agenda:")) return;
    const action = data.slice(7);
    if (action === "off") setMode("");
    else if (action === "private" || action === "names") setMode(action);
    else if (mode && ["today", "task", "reviews", "session"].includes(action))
      navigate(action, next?.task);
  });
  useEffect(() => {
    const listen = (event: MessageEvent) => receive(event);
    desktopBridge?.addEventListener("message", listen);
    desktopBridge?.postMessage("agenda-connect");
    return () => desktopBridge?.removeEventListener("message", listen);
  }, []);
  useEffect(() => {
    if (!mode) return;
    const { activeMs, goalMs, dueReviews } = widgetSummary(d, rows, today);
    desktopBridge?.postMessage(
      "agenda-state " +
        JSON.stringify({
          theme: themes.includes(d.settings.theme) ? d.settings.theme : "Dark",
          activeMs,
          goalMs,
          dueReviews,
          session: !!d.timer,
          start: next ? time(next.start!) : "",
          name: mode === "names" && next ? next.task.name.slice(0, 100) : "",
          private: mode === "private",
        }),
    );
  }, [mode, d, rows, today, next]);
}
