import { createRoot } from "react-dom/client";
import { desktopBridge, type MiniState } from "./miniState.ts";
import { TimerFace } from "./TimerFace.tsx";
const root = createRoot(document.getElementById("root")!);
const send = (command: string) => desktopBridge?.postMessage(command);
let prefs: string[] = [];
desktopBridge?.addEventListener("message", ({ data }: MessageEvent<string>) => {
  if (data.startsWith("prefs ")) prefs = data.split(" ").slice(1);
  else if (data.startsWith("state ")) {
    const state: MiniState = JSON.parse(data.slice(6));
    root.render(<TimerFace state={state} send={send} prefs={prefs} />);
  } else if (data === "wake") window.dispatchEvent(new Event("mini-wake"));
});
