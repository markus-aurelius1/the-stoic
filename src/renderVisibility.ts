// WebView2 can keep its document visible while the host is minimised.
// Only the visual layers subscribe; playback and timer reconciliation continue.
export const renderHidden = () =>
  document.hidden || document.documentElement.hasAttribute("data-minimized");
export function windowVisibility({ data }: MessageEvent) {
  if (data !== "app:minimized" && data !== "app:restored") return;
  document.documentElement.toggleAttribute(
    "data-minimized",
    data === "app:minimized",
  );
  document.dispatchEvent(new Event("stoic-visibility"));
}
