import {
  useEffect,
  useState,
  useRef,
  type PointerEvent,
  type KeyboardEvent,
  type CSSProperties,
} from "react";
import {
  fit,
  readPlacement,
  rememberPlacement,
  resize,
  type Placement,
} from "./player-layout";

function viewport() {
  return {
    width: document.documentElement.clientWidth,
    height: window.innerHeight,
  };
}

type Drag = { pointer: number; x: number; y: number; start: Placement };

export function usePlayerLayout(docked: boolean) {
  const [preferred, setPreferred] = useState(readPlacement);
  const [view, setView] = useState(viewport);
  const drag = useRef<Drag | null>(null);
  const rect = fit(view, preferred);

  useEffect(() => {
    function update() {
      const next = viewport();
      setView((prev) =>
        prev.width === next.width && prev.height === next.height ? prev : next,
      );
    }
    const observer = new ResizeObserver(update);
    observer.observe(document.documentElement);
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
  }, []);

  function save(p?: Placement) {
    setPreferred(p);
    rememberPlacement(p);
  }
  function handle(sizing: boolean) {
    function adjust(start: Placement, dx: number, dy: number) {
      return sizing
        ? resize(view, start, dx, dy)
        : fit(view, { ...start, x: start.x + dx, y: start.y + dy });
    }
    function toggle() {
      if (sizing)
        save(fit(view, { ...rect, width: rect.width > 410 ? 320 : 640 }));
      else save();
    }
    function track(e: PointerEvent<HTMLButtonElement>) {
      const d = drag.current;
      if (!d || d.pointer !== e.pointerId || docked) return;
      const next = adjust(d.start, e.screenX - d.x, e.screenY - d.y);
      if (e.type === "pointerup") {
        drag.current = null;
        save(next);
      } else setPreferred(next);
    }
    return {
      disabled: docked,
      onPointerDown(e: PointerEvent<HTMLButtonElement>) {
        if (e.button !== 0 || drag.current || docked) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = {
          pointer: e.pointerId,
          x: e.screenX,
          y: e.screenY,
          start: rect,
        };
      },
      onPointerMove: track,
      onPointerUp: track,
      onLostPointerCapture(e: PointerEvent<HTMLButtonElement>) {
        if (drag.current?.pointer === e.pointerId) {
          setPreferred(drag.current.start);
          drag.current = null;
        }
      },
      onDoubleClick: toggle,
      onKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
        if (e.key === "Home" || e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          if (!e.repeat) toggle();
          return;
        }
        const step = e.shiftKey ? 48 : 12;
        const dx =
          e.key === "ArrowRight" ? step : e.key === "ArrowLeft" ? -step : 0;
        const dy =
          e.key === "ArrowDown" ? step : e.key === "ArrowUp" ? -step : 0;
        if (dx || dy) {
          e.preventDefault();
          save(adjust(rect, dx, dy));
        }
      },
    };
  }
  const style = {
    "--player-x": rect.x + "px",
    "--player-y": rect.y + "px",
    "--player-width": rect.width + "px",
  } as CSSProperties;
  return { style, move: handle(false), size: handle(true) };
}
