// Lettering over a picture takes its colour from what is actually behind it.
// Each block picks light or dark ink, then adds only as much shade as the
// brightest (or darkest) part of the picture there still calls for.
import { useEffect } from "react";
import { ink, type Tone } from "./ink.ts";
import "./legible.css";

const blocks =
  ".topbar > *, .studio .digits:not(.flip), .studio .session-scale, " +
  ".studio .about, .studio .focus-line, .studio .controls, " +
  ".studio .focustoday, .studio .focus-quote, .studio .recap";

type Picture = HTMLImageElement | HTMLVideoElement;

/** The backdrop as the eye receives it, in small: greys over the screen. */
function develop(app: HTMLElement, env: HTMLElement, picture: Picture) {
  const box = env.getBoundingClientRect(),
    scale = 240 / Math.max(1, box.width),
    width = 240,
    height = Math.max(1, Math.round(box.height * scale));
  const natural =
    picture instanceof HTMLVideoElement
      ? [picture.videoWidth, picture.videoHeight]
      : [picture.naturalWidth, picture.naturalHeight];
  if (!natural[0] || !natural[1]) return;
  const style = getComputedStyle(picture),
    ground = getComputedStyle(env).backgroundColor,
    tint = picture.parentElement!.querySelector<HTMLElement>(".wall-tint"),
    dim = tint ? Number(tint.style.opacity) : 0,
    haze = app.dataset.landscape
      ? Number(env.style.getPropertyValue("--haze") || 1)
      : 0;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const c = canvas.getContext("2d", { willReadFrequently: true });
  if (!c) return;
  c.fillStyle = ground;
  c.fillRect(0, 0, width, height);
  const fit = style.objectFit,
    ratio =
      fit === "contain"
        ? Math.min(width / natural[0], height / natural[1])
        : Math.max(width / natural[0], height / natural[1]),
    w = fit === "fill" ? width : natural[0] * ratio,
    h = fit === "fill" ? height : natural[1] * ratio,
    [x, y] = style.objectPosition.split(" ").map((v) => parseFloat(v) / 100);
  c.filter = style.filter;
  c.drawImage(picture, (width - w) * x, (height - h) * y, w, h);
  c.filter = "none";
  const pixels = c.getImageData(0, 0, width, height).data;
  c.fillStyle = ground;
  c.fillRect(0, 0, 1, 1);
  const floor = grey(c.getImageData(0, 0, 1, 1).data, 0);
  // Mirrors the haze gradients in wallpapers.css.
  const rx = Math.min(740, Math.max(440, innerWidth * 0.47)) * scale,
    ry = height * 0.65;
  const greys = new Float32Array(width * height);
  for (let j = 0; j < height; j++)
    for (let i = 0; i < width; i++) {
      const n = j * width + i,
        v = (j + 0.5) / height,
        r = Math.hypot(
          (i + 0.5 - width / 2) / rx,
          (j + 0.5 - height * 0.56) / ry,
        ),
        oval =
          r < 0.57
            ? 0.83 - (r / 0.57) * 0.12
            : r < 1
              ? (0.71 * (1 - r)) / 0.43
              : 0,
        band =
          v < 0.18
            ? 0.86 * (1 - v / 0.18)
            : v > 0.78
              ? (0.84 * (v - 0.78)) / 0.22
              : 0,
        cover = haze * (1 - (1 - oval) * (1 - band));
      let g = grey(pixels, n * 4) * (1 - dim);
      g += (floor - g) * cover;
      greys[n] = g;
    }
  return { greys, width, height, scale, box };
}

function grey(data: Uint8ClampedArray, at: number) {
  return (
    (0.2126 * data[at] + 0.7152 * data[at + 1] + 0.0722 * data[at + 2]) / 255
  );
}

function read(map: NonNullable<ReturnType<typeof develop>>, rect: DOMRect) {
  const { greys, width, height, scale, box } = map,
    clamp = (v: number, most: number) => Math.min(most, Math.max(0, v)),
    left = clamp(Math.floor((rect.left - box.left) * scale), width - 1),
    right = clamp(Math.ceil((rect.right - box.left) * scale), width),
    top = clamp(Math.floor((rect.top - box.top) * scale), height - 1),
    bottom = clamp(Math.ceil((rect.bottom - box.top) * scale), height),
    found: number[] = [];
  for (let j = top; j < bottom; j++)
    for (let i = left; i < right; i++) found.push(greys[j * width + i]);
  if (!found.length) return;
  found.sort((a, b) => a - b);
  const at = (p: number) => found[Math.floor(p * (found.length - 1))];
  return [at(0.1), at(0.9)] as const;
}

function set(node: HTMLElement, tone?: Tone, shade?: number) {
  if (node.dataset.tone !== tone) {
    if (tone) node.dataset.tone = tone;
    else delete node.dataset.tone;
  }
  const value = tone ? Math.round(shade! * 100) + "%" : "";
  if (node.style.getPropertyValue("--shade") !== value)
    node.style.setProperty("--shade", value);
}

export function useLegible() {
  useEffect(() => {
    const app = document.querySelector<HTMLElement>(".app")!;
    let map: ReturnType<typeof develop>,
      key = "",
      wait = 0;
    function apply() {
      wait = 0;
      const env = app.querySelector<HTMLElement>(".environment"),
        layers = env?.querySelectorAll(".stage-layer[data-visible]"),
        picture = layers?.[layers.length - 1]?.querySelector<Picture>(
          ".vista > img, .wall-surface > img, .wall-surface > video",
        );
      if (!env || !picture) map = undefined;
      else {
        const next = [
          picture.src,
          picture.style.cssText.replace(/visibility:[^;]*;?/, ""),
          picture.parentElement!.querySelector<HTMLElement>(".wall-tint")?.style
            .opacity,
          env.style.cssText,
          app.dataset.theme,
          app.dataset.ground,
          env.clientWidth,
          env.clientHeight,
        ].join("|");
        if (next !== key || !map) {
          map = develop(app, env, picture);
          key = map ? next : "";
        }
      }
      const home: Tone = getComputedStyle(app).colorScheme.includes("dark")
        ? "light"
        : "dark";
      for (const node of app.querySelectorAll<HTMLElement>(blocks)) {
        const range = map && read(map, node.getBoundingClientRect());
        if (!range) set(node);
        else {
          const { tone, shade } = ink(
            ...range,
            home,
            node.classList.contains("digits") ? "large" : "text",
          );
          set(node, tone, shade);
        }
      }
    }
    function soon() {
      wait ||= window.setTimeout(apply, 120);
    }
    const changes = new MutationObserver(soon),
      size = new ResizeObserver(soon);
    changes.observe(app, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: [
        "style",
        "src",
        "data-theme",
        "data-ground",
        "data-visible",
      ],
    });
    size.observe(app);
    app.addEventListener("load", soon, true);
    app.addEventListener("loadeddata", soon, true);
    // Blocks slide into place, so measure again once they have landed.
    app.addEventListener("animationend", soon, true);
    soon();
    return () => {
      clearTimeout(wait);
      changes.disconnect();
      size.disconnect();
      app.removeEventListener("load", soon, true);
      app.removeEventListener("loadeddata", soon, true);
      app.removeEventListener("animationend", soon, true);
      app.querySelectorAll<HTMLElement>("[data-tone]").forEach((n) => set(n));
    };
  }, []);
}
