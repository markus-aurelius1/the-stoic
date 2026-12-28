import {
  type KeyboardEvent,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { styles } from "./useStudyWindow";

export function sendDesktop(message: string) {
  (
    window as Window & {
      chrome?: { webview?: { postMessage: (m: string) => void } };
    }
  ).chrome?.webview?.postMessage(message);
}

export function windowHandle(action: "move" | "size") {
  return {
    onPointerDown: () => sendDesktop(action),
    onKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
      if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key))
        return;
      e.preventDefault();
      sendDesktop([action, e.key, e.shiftKey ? 48 : 12].join(" "));
    },
  };
}

// The WebView keeps the same document, iframe and user activation in both
// modes. Only the bounds and the stacking order of its Windows form change.
export function useDesktopRadio(
  enabled: boolean,
  pinned: boolean,
  close: () => void,
) {
  const [child, setChild] = useState<Window | null>(null);
  const [failed, setFailed] = useState(false);
  const slot = useRef<HTMLDivElement>(null);
  const stop = useRef(close);
  stop.current = close;
  useEffect(() => {
    if (!enabled) return;
    const w = window.open(
      "/radio-window.html",
      "_blank",
      "popup,width=480,height=348",
    );
    if (!w) {
      setFailed(true);
      return;
    }
    let disposed = false;
    const poll = setInterval(() => {
      if (w.closed) {
        clearInterval(poll);
        setFailed(true);
        return;
      }
      if (w.location.pathname !== "/radio-window.html" || !w.document.body)
        return;
      clearInterval(poll);
      clearTimeout(timeout);
      styles(w.document);
      w.document.body.className = "radio-window desktop-radio";
      w.addEventListener("pagehide", () => {
        if (!disposed) stop.current();
      });
      setChild(w);
    }, 35);
    const timeout = setTimeout(() => {
      clearInterval(poll);
      setFailed(true);
      w.close();
    }, 8000);
    return () => {
      disposed = true;
      clearTimeout(timeout);
      clearInterval(poll);
      if (!w.closed) w.close();
    };
  }, [enabled]);
  useLayoutEffect(() => {
    if (!child) return;
    if (pinned) {
      sendDesktop("pin 0");
      return;
    }
    const update = () => {
      const r = slot.current?.getBoundingClientRect();
      if (!r) return;
      sendDesktop(
        "dock " +
          [r.x, r.y, r.width, r.height]
            .map((n) => Math.round(n * devicePixelRatio))
            .join(" "),
      );
    };
    update();
    const observer = new ResizeObserver(update);
    if (slot.current) observer.observe(slot.current);
    return () => observer.disconnect();
  });
  return { child, slot, failed };
}
