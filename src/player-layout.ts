export type Placement = { x: number; y: number; width: number };
export type Viewport = { width: number; height: number };
export const chromeHeight = 78;
export const gutter = 8;
const bound = (v: number, min: number, max: number) =>
  Math.max(min, Math.min(max, v));
export const videoHeight = (w: number) =>
  Math.max(200, Math.round((w * 9) / 16));

export function fit(view: Viewport, p?: Placement) {
  const room = Math.max(200, view.width - gutter * 2);
  const max = Math.min(
    room,
    Math.max(
      280,
      Math.floor(((view.height - chromeHeight - 2 * gutter) * 16) / 9),
    ),
  );
  const phone = view.width < 760 && view.height >= 600;
  const width = bound(
    p?.width ?? (phone ? 350 : Math.min(400, Math.floor(view.width * 0.29))),
    Math.min(280, room),
    max,
  );
  const height = videoHeight(width) + chromeHeight;
  const x = bound(
    p?.x ??
      (phone ? Math.round((view.width - width) / 2) : view.width - width - 18),
    gutter,
    view.width - width - gutter,
  );
  // Begin above the focus dock on desktop. Reserve the top of the
  // focus screen for the player on narrow phones.
  const y = bound(
    p?.y ??
      (phone
        ? 70
        : Math.max(view.height > 610 ? 84 : 62, view.height - height - 112)),
    gutter,
    view.height - height - gutter,
  );
  return { x, y, width };
}
export function resize(
  view: Viewport,
  start: Placement,
  dx: number,
  dy: number,
) {
  // Grow towards the opposite screen edge if the handle is near a boundary.
  const delta = Math.abs(dx) >= Math.abs(dy) ? dx : (dy * 16) / 9;
  return fit(view, { ...start, width: Math.round(start.width + delta) });
}
export function readPlacement(): Placement | undefined {
  try {
    const value = JSON.parse(
      localStorage.getItem("stoic.youtube.layout") || "null",
    );
    if (value && [value.x, value.y, value.width].every(Number.isFinite))
      return value;
  } catch {}
}
export function rememberPlacement(p?: Placement) {
  try {
    if (p) localStorage.setItem("stoic.youtube.layout", JSON.stringify(p));
    else localStorage.removeItem("stoic.youtube.layout");
  } catch {}
}
