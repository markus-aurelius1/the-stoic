import { Component, useLayoutEffect, useRef, type ReactNode } from "react";
import { renderHidden } from "./renderVisibility";

// Keep the actual buttons in normal flow. Only the paint behind the current
// label travels, including when a wrapped group changes rows or fonts load.
export function useSelection<T extends HTMLElement>(value: string) {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    const buttons = Array.from(root.children).filter(
      (b): b is HTMLElement => b instanceof HTMLButtonElement,
    );
    function place() {
      if (!root) return;
      const active = buttons.find(
        (b) =>
          b.offsetWidth &&
          b.matches(
            "[aria-current=page],[aria-pressed=true],[data-current=true]",
          ),
      );
      root.toggleAttribute("data-slider", !!active);
      if (!active) return;
      const {
        offsetLeft: x,
        offsetTop: y,
        offsetWidth: w,
        offsetHeight: h,
      } = active;
      root.style.setProperty("--tab-x", x + "px");
      root.style.setProperty("--tab-y", y + "px");
      root.style.setProperty("--tab-width", w + "px");
      root.style.setProperty("--tab-height", h + "px");
    }
    const watch = new ResizeObserver(place);
    watch.observe(root);
    buttons.forEach((b) => watch.observe(b));
    place();
    return () => watch.disconnect();
  }, [value]);
  return ref;
}

type Layout = Map<string, { node: HTMLElement; box: DOMRect }>;
function positions(root: HTMLElement): Layout {
  const boxes: Layout = new Map();
  const viewport = innerHeight;
  for (const node of root.querySelectorAll<HTMLElement>("[data-motion-id]")) {
    const box = node.getBoundingClientRect();
    if (box.width && box.bottom >= 0 && box.top <= viewport)
      boxes.set(node.dataset.motionId!, { node, box });
  }
  return boxes;
}

type Props = { revision: number; children: ReactNode; motion: boolean };
// Read on a data edit only. No observers or measurements on clock ticks,
// scrolling, or drag previews. A removed record leaves no interactive clone.
export class MovingRows extends Component<Props, object, Layout | null> {
  private root: HTMLElement | null = null;
  getSnapshotBeforeUpdate(prev: Props) {
    if (
      !this.root ||
      prev.revision === this.props.revision ||
      !this.props.motion ||
      renderHidden() ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return null;
    return positions(this.root);
  }
  componentDidUpdate(_: Props, __: object, before: Layout | null) {
    if (!before || !this.root) return;
    const after = positions(this.root);
    for (const [id, { node, box }] of after) {
      const old = before.get(id)?.box;
      const x = old ? old.left - box.left : 0,
        y = old ? old.top - box.top : 8;
      if (old && Math.abs(x) + Math.abs(y) < 1) continue;
      node
        .getAnimations()
        .filter((a) => a.id === "place-row")
        .forEach((a) => a.cancel());
      node.animate(
        [
          { translate: x + "px " + y + "px", opacity: old ? 1 : 0 },
          { translate: "0 0", opacity: 1 },
        ],
        {
          id: "place-row",
          duration: 310,
          easing: "cubic-bezier(.18,.78,.22,1)",
        },
      );
    }
    for (const [id, { node, box }] of before) {
      if (after.has(id) || node.isConnected || !id.startsWith("task:"))
        continue;
      const mark = document.createElement("i");
      mark.className = "departing-row";
      mark.setAttribute("aria-hidden", "true");
      Object.assign(mark.style, {
        left: box.x + "px",
        top: box.y + "px",
        width: box.width + "px",
        height: box.height + "px",
        backgroundColor:
          node.style.getPropertyValue("--spine") || "var(--accent)",
      });
      this.root.append(mark);
      const exit = mark.animate(
        [
          { opacity: 0.13, scale: "1 1" },
          { opacity: 0, scale: ".92 .1" },
        ],
        { duration: 170, easing: "ease-out" },
      );
      exit.onfinish = exit.oncancel = () => mark.remove();
    }
  }
  render() {
    return (
      <main
        id="content"
        tabIndex={-1}
        ref={(el) => {
          this.root = el;
        }}
      >
        {this.props.children}
      </main>
    );
  }
}
