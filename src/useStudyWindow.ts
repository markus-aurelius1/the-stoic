import { useState, useRef, useEffect, useLayoutEffect } from "react";
import { desktopBridge, follow, type Owner } from "./miniState.ts";

type PictureInPicture = {
  requestWindow(options: {
    width: number;
    height: number;
    preferInitialWindowPlacement: boolean;
  }): Promise<Window>;
};
export type RadioWindow = {
  host: Window | null;
  pin?: (w: Window | null) => void;
  open: () => Promise<boolean>;
  dock: () => void;
};

export function styles(doc: Document) {
  for (const sheet of document.querySelectorAll(
    'style,link[rel="stylesheet"]',
  )) {
    doc.head.append(sheet.cloneNode(true));
  }
}

// Chromium's top-level PiP document is about:blank. A same-origin child
// gives YouTube the real embedding origin for client identification.
async function mountRadio(pip: Window) {
  const frame = pip.document.createElement("iframe");
  frame.title = "The Stoic · Study radio";
  frame.src = new URL("/radio-window.html", location.origin).href;
  frame.allow = "autoplay; encrypted-media; fullscreen; picture-in-picture";
  frame.style.cssText = "width:100%;flex:1;min-height:0;border:0";
  try {
    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(
        () => reject(Error("Window timeout")),
        8000,
      );
      frame.onload = () => {
        clearTimeout(timeout);
        resolve();
      };
      frame.onerror = () => {
        clearTimeout(timeout);
        reject(Error("Window failed"));
      };
      pip.document.body.prepend(frame);
    });
    const host = frame.contentWindow;
    if (
      !host ||
      host.location.pathname !== "/radio-window.html" ||
      !host.document.body
    )
      throw Error("Window unavailable");
    styles(host.document);
    host.document.body.className = "radio-window";
    return { host, frame };
  } catch (error) {
    frame.remove();
    throw error;
  }
}

export function useStudyWindow(
  toast: (message: string) => void,
  enabled: boolean,
  session?: string,
) {
  const [owner, own] = useState<Owner>("closed");
  const [dismissed, dismiss] = useState<string>();
  const [away, setAway] = useState(false);
  const mini = owner !== "closed";
  const [pip, setPip] = useState<Window | null>(null);
  const [host, setHost] = useState<Window | null>(null);
  const native = useRef<Window | null>(null);
  const radioFrame = useRef<HTMLIFrameElement | null>(null);
  const opening = useRef(false);
  const desktop = !!desktopBridge;

  useEffect(() => () => native.current?.close(), []);

  const state = { owner, enabled, session, dismissed, radio: !!host };
  useLayoutEffect(() => {
    if (!desktopBridge) return;
    const action = follow(state, away ? "away" : "back");
    if (action === "show") own("automatic");
    if (action === "hide") own("closed");
  }, [away, owner, enabled, session, dismissed, host]);

  useLayoutEffect(() => {
    if (!desktopBridge) return;
    function receive({ data }: MessageEvent) {
      if (data === "app:away") setAway(true);
      if (data === "app:back" || data === "mini:restore") setAway(false);
      if (data === "mini:restore") own("closed");
      if (data === "mini:closed" || data === "mini:failed") {
        dismiss(session);
        own("closed");
        if (data === "mini:failed") toast("Could not open the mini timer.");
      }
    }
    desktopBridge.addEventListener("message", receive);
    return () => desktopBridge?.removeEventListener("message", receive);
  }, [session, toast]);
  useEffect(() => desktopBridge?.postMessage("app:ready"), []);

  function onStart(saved: Promise<boolean>) {
    if (!desktop && follow(state, "start") === "show") void pop(true, saved);
  }

  function resize(w: Window, radio: boolean, timer: boolean) {
    const width = radio ? Math.max(480, w.innerWidth) : 264;
    const height = radio ? Math.max(348 + (timer ? 72 : 0), w.innerHeight) : 72;
    try {
      w.resizeBy(width - w.innerWidth, height - w.innerHeight);
    } catch {
      // Some browsers only allow the user to resize the window.
    }
  }
  async function getWindow(radio: boolean) {
    const api = (
      window as Window & { documentPictureInPicture?: PictureInPicture }
    ).documentPictureInPicture;
    if (!api || document.fullscreenElement)
      throw Error("Picture-in-Picture unavailable");
    if (native.current && !native.current.closed) return native.current;
    const w = await api.requestWindow({
      width: radio ? 480 : 264,
      height: radio ? 348 + (mini ? 72 : 0) : 72,
      preferInitialWindowPlacement: true,
    });
    native.current = w;
    w.addEventListener(
      "pagehide",
      () => {
        if (native.current !== w) return;
        native.current = null;
        radioFrame.current = null;
        setHost(null);
        setPip(null);
        own("closed");
      },
      { once: true },
    );
    w.document.title = "The Stoic";
    w.document.body.style.cssText =
      "margin:0;height:100dvh;display:flex;flex-direction:column;background:var(--bg)";
    w.document.documentElement.dataset.theme =
      document.documentElement.dataset.theme;
    styles(w.document);
    setPip(w);
    return w;
  }

  async function pop(enabled: boolean, saved?: Promise<boolean>) {
    if (desktop) {
      if (!enabled) dismiss(session);
      own(enabled ? "manual" : "closed");
      return;
    }
    if (opening.current) return;
    if (!enabled) {
      if (!radioFrame.current) native.current?.close();
      own("closed");
      return;
    }
    opening.current = true;
    try {
      const w = await getWindow(false);
      if (saved && !(await saved)) {
        if (!radioFrame.current) w.close();
        return;
      }
      if (w.closed || w !== native.current) return;
      if (radioFrame.current) resize(w, true, true);
    } catch {
      if (!saved)
        toast(
          "Picture-in-Picture unavailable. Use Focus to return to the timer.",
        );
      return;
    } finally {
      opening.current = false;
    }
    own(saved ? "automatic" : "manual");
  }

  const radio: RadioWindow = {
    host,
    pin: desktop
      ? (w) => {
          if (w && native.current) {
            const old = native.current;
            native.current = null;
            setPip(null);
            old.close();
          }
          setHost(w);
        }
      : undefined,
    async open() {
      if (opening.current || host) return false;
      opening.current = true;
      try {
        const w = await getWindow(true);
        const result = await mountRadio(w);
        if (w.closed || w !== native.current) return false;
        radioFrame.current = result.frame;
        w.document.title = "The Stoic · Study radio";
        if (mini) resize(w, true, true);
        setHost(result.host);
        return true;
      } catch {
        if (!mini) native.current?.close();
        toast(
          document.fullscreenElement
            ? "Exit fullscreen to open Picture-in-Picture."
            : "Picture-in-Picture unavailable. Try a desktop Chrome or Edge window.",
        );
        return false;
      } finally {
        opening.current = false;
      }
    },
    dock() {
      if (desktop) {
        setHost(null);
        return;
      }
      const w = native.current;
      if (!radioFrame.current) return;
      radioFrame.current.remove();
      radioFrame.current = null;
      setHost(null);
      if (!w || w.closed) return;
      if (mini) {
        w.document.title = "The Stoic";
        resize(w, false, true);
      } else w.close();
    },
  };
  return {
    pip,
    mini,
    pop,
    onStart,
    radio,
    floating: desktop && mini,
  };
}
