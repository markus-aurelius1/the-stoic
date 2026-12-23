import { clock, limit, subjectName, total, type Data } from "./model.ts";

interface Bridge {
  postMessage(message: string): void;
  addEventListener(type: "message", handler: (e: MessageEvent) => void): void;
  removeEventListener(
    type: "message",
    handler: (e: MessageEvent) => void,
  ): void;
}

export const desktopBridge =
  typeof window !== "undefined" && location.hostname === "app.thestoic.local"
    ? (window as Window & { chrome?: { webview?: Bridge } }).chrome?.webview
    : undefined;

// A read-only projection. Never copy the workspace, session history or notes.
export function miniState(d: Data, prompt = "", radio = false) {
  const t = d.timer,
    active = t ?? d.draft;
  return {
    rev: d.rev,
    subject: subjectName(d, active.subject),
    mode: active.kind === "Focus" ? active.mode : active.kind,
    from: t?.from ?? 0,
    paused: !!t && !t.from,
    banked: t ? total(t.parts) : 0,
    target: t ? t.limit : limit(d.draft),
    motion: d.settings.motion,
    prompt,
    radio,
  };
}

export type MiniState = ReturnType<typeof miniState>;

export function reading(state: MiniState, now: number) {
  const { from, banked, target } = state;
  const used = banked + (from ? Math.max(0, now - from) : 0);
  return {
    time: clock(target ? target - used : used, !!target),
    progress: target ? Math.min(1, used / target) : (used % 60000) / 60000,
    expired: !!from && !!target && used >= target,
  };
}
