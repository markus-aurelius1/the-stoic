import { clock, endAt, limit, subjectName, total, type Data } from "./model.ts";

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
export function miniState(
  d: Data,
  colors: { accent: string; onAccent: string },
  prompt: "" | "return" | "finished" | "break" = "",
) {
  const t = d.timer,
    active = t ?? d.draft;
  return {
    rev: d.rev,
    theme: d.settings.theme,
    black: d.wallpapers.ground === "Black",
    accent: colors.accent,
    onAccent: colors.onAccent,
    end: t?.from && t.limit ? endAt(t) : 0,
    subject: subjectName(d, active.subject),
    mode: active.kind === "Focus" ? active.mode : active.kind,
    from: t?.from ?? 0,
    paused: !!t && !t.from,
    banked: t ? total(t.parts) : 0,
    target: t ? t.limit : limit(d.draft),
    motion: d.settings.motion,
    prompt,
  } as const;
}

export type MiniState = ReturnType<typeof miniState>;

export function reading(state: MiniState, now: number) {
  const { from, banked, target } = state;
  if (state.prompt === "finished" || state.prompt === "break")
    return { time: "00:00", progress: 1, expired: false };
  const used = banked + (from ? Math.max(0, now - from) : 0);
  return {
    time: clock(target ? target - used : used, !!target),
    progress: target ? Math.min(1, used / target) : (used % 60000) / 60000,
    expired: !!from && !!target && used >= target,
  };
}

export type Owner = "manual" | "automatic" | "closed";
export function follow(
  state: {
    owner: Owner;
    enabled: boolean;
    session?: string;
    dismissed?: string;
    radio: boolean;
  },
  event: "away" | "back" | "start",
) {
  if (state.owner === "manual") return "nothing";
  if (event === "back" || !state.enabled || (event === "away" && state.radio))
    return state.owner === "automatic" ? "hide" : "nothing";
  if (state.owner === "automatic") return "nothing";
  if (event === "start" || (state.session && state.dismissed !== state.session))
    return "show";
  return "nothing";
}
